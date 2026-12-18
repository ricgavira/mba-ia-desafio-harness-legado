// Roda todas as verificações, sem parar na primeira falha, e lista `<regra> <arquivo>`.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const relativo = (arquivo, base = raiz) => path.relative(raiz, path.resolve(base, arquivo)).split(path.sep).join('/')

// O caminho do binário sai do package.json da ferramenta, nunca escrito à mão.
function binario(pacote, instalacao = '.') {
  const pasta = path.join(raiz, instalacao, 'node_modules', pacote)
  const { bin } = JSON.parse(readFileSync(path.join(pasta, 'package.json'), 'utf8'))
  return path.join(pasta, typeof bin === 'string' ? bin : bin[pacote === 'typescript' ? 'tsc' : Object.keys(bin)[0]])
}

function node(script, args, pasta = raiz) {
  return new Promise((resolve) => {
    const filho = spawn(process.execPath, [script, ...args], { cwd: pasta })
    let stdout = ''
    let stderr = ''
    filho.stdout.setEncoding('utf8').on('data', (d) => (stdout += d))
    filho.stderr.setEncoding('utf8').on('data', (d) => (stderr += d))
    filho.on('close', (codigo) => resolve({ codigo, stdout, stderr }))
  })
}

const violacao = (regra, arquivo, detalhe = '') => ({ regra, arquivo, detalhe })
const saidaDe = (r) => (r.stdout + r.stderr).trim()

async function tipos(pasta) {
  const r = await node(binario('typescript', pasta), [
    '-p', `${pasta}/tsconfig.json`, '--noEmit', '--pretty', 'false',
  ])
  const achadas = []
  for (const linha of r.stdout.split('\n')) {
    const m = linha.match(/^(.+?)\((\d+),\d+\): error (.*)$/)
    if (m) achadas.push(violacao('G1', relativo(m[1]), `linha ${m[2]}: ${m[3]}`))
  }
  if (r.codigo !== 0 && achadas.length === 0) achadas.push(violacao('G1', `${pasta}/tsconfig.json`, saidaDe(r)))
  return achadas
}

const REGRA_DO_LINT = { 'balcao/env-so-em-config': 'G5', 'balcao/sem-endereco-fixo': 'R1' }

async function lint() {
  const r = await node(binario('eslint'), ['api', 'web', '--format', 'json', '--max-warnings', '0'])
  let resultado
  try {
    resultado = JSON.parse(r.stdout)
  } catch {
    return [violacao('G2', 'eslint.config.mjs', saidaDe(r))]
  }
  return resultado.flatMap((arquivo) =>
    arquivo.messages.map((m) =>
      violacao(REGRA_DO_LINT[m.ruleId] ?? 'G2', relativo(arquivo.filePath), `linha ${m.line}: ${m.message}`),
    ),
  )
}

async function testes() {
  const pasta = mkdtempSync(path.join(tmpdir(), 'balcao-vitest-'))
  const saida = path.join(pasta, 'resultado.json')
  const r = await node(
    binario('vitest', 'api'),
    ['run', '--config', 'vitest.config.mts', '--allowOnly=false', '--reporter=json', `--outputFile=${saida}`],
    path.join(raiz, 'api'),
  )
  const achadas = []
  if (existsSync(saida)) {
    for (const suite of JSON.parse(readFileSync(saida, 'utf8')).testResults) {
      if (suite.status === 'passed') continue
      const falhas = suite.assertionResults.filter((a) => a.status === 'failed').map((a) => a.fullName)
      achadas.push(violacao('G3', relativo(suite.name), falhas.join('; ') || suite.message))
    }
  }
  if (r.codigo !== 0 && achadas.length === 0) achadas.push(violacao('G3', 'api/vitest.config.mts', saidaDe(r)))
  rmSync(pasta, { recursive: true, force: true })
  return achadas
}

async function dependencias() {
  const r = await node(binario('dependency-cruiser'), [
    '--config', 'gates/dependencias.cjs', '--output-type', 'json', 'api/src', 'api/prisma', 'api/test', 'web',
  ])
  let resumo
  try {
    resumo = JSON.parse(r.stdout).summary
  } catch {
    return [violacao('GATES', 'gates/dependencias.cjs', saidaDe(r))]
  }
  return resumo.violations.map((v) => {
    const ciclo = v.cycle?.map((c) => c.name ?? c)
    return violacao(v.rule.name, v.from, ciclo ? `ciclo: ${v.from} -> ${ciclo.join(' -> ')}` : `importa ${v.to}`)
  })
}

const TIPOS_DE_SOBRA = [
  'files', 'dependencies', 'devDependencies', 'optionalPeerDependencies',
  'exports', 'types', 'nsExports', 'nsTypes', 'enumMembers', 'duplicates',
]

async function codigoMorto(pasta) {
  const r = await node(binario('knip'), [
    '--directory', pasta, '--reporter', 'json', '--no-progress', '--include', TIPOS_DE_SOBRA.join(','),
  ])
  let relatorio
  try {
    relatorio = JSON.parse(r.stdout)
  } catch {
    return [violacao('G10', `${pasta}/knip.json`, saidaDe(r))]
  }
  const achadas = []
  for (const arquivo of relatorio.files ?? []) achadas.push(violacao('G10', `${pasta}/${arquivo}`, 'arquivo sem uso'))
  for (const item of relatorio.issues ?? []) {
    const arquivo = `${pasta}/${item.file}`
    for (const tipo of TIPOS_DE_SOBRA) {
      for (const sobra of [item[tipo] ?? []].flat(2)) {
        const nome = sobra.name ?? sobra.symbol ?? String(sobra)
        if (tipo === 'files') achadas.push(violacao('G10', arquivo, 'arquivo sem uso'))
        else if (/ependencies$/.test(tipo)) achadas.push(violacao('G10', `${arquivo} ${nome}`, 'dependência sem uso'))
        else achadas.push(violacao('G10', arquivo, `export sem uso: ${nome}`))
      }
    }
  }
  if (r.codigo !== 0 && achadas.length === 0) achadas.push(violacao('G10', `${pasta}/knip.json`, saidaDe(r)))
  return achadas
}

// Supressão esconde violação; o ESLint já ignora as dele, isto acusa o comentário.
const SUPRESSAO = /eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck/

async function supressoes() {
  return ['api/src', 'web/src'].flatMap((pasta) =>
    readdirSync(path.join(raiz, pasta), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => path.join(e.parentPath, e.name))
      .filter((arquivo) => SUPRESSAO.test(readFileSync(arquivo, 'utf8')))
      .map((arquivo) => violacao('G2', relativo(arquivo), 'comentário de supressão')),
  )
}

const faltando = ['node_modules', 'api/node_modules', 'web/node_modules'].filter(
  (p) => !existsSync(path.join(raiz, p)),
)
if (faltando.length > 0) {
  console.error(`Faltam dependências (${faltando.join(', ')}). Rode: npm run subir`)
  process.exit(2)
}

const verificacoes = [
  tipos('api'), tipos('web'), lint(), testes(), dependencias(), codigoMorto('api'), codigoMorto('web'), supressoes(),
]
const violacoes = (
  await Promise.all(verificacoes.map((v) => v.catch((e) => [violacao('GATES', 'scripts/gates.mjs', String(e.stack))])))
).flat()

if (violacoes.length === 0) {
  console.log('gates: tudo passou (G1-G10, R1, R2)')
} else {
  const ordem = (v) => `${v.regra.replace(/\d+/, (n) => n.padStart(2, '0'))} ${v.arquivo}`
  violacoes.sort((a, b) => ordem(a).localeCompare(ordem(b)))
  console.log('--- detalhes ---')
  for (const v of violacoes) console.log(`[${v.regra}] ${v.arquivo}: ${v.detalhe}`)
  const linhas = [...new Set(violacoes.map((v) => `${v.regra} ${v.arquivo}`))]
  console.log(`\n--- ${linhas.length} violações ---`)
  for (const linha of linhas) console.log(linha)
  process.exitCode = 1
}
