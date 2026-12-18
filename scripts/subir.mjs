// Sobe banco, API, worker e front desta cópia. Pode rodar quantas vezes for preciso.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import {
  compose,
  gravarEstado,
  lerEstado,
  pararProcessos,
  pastaAnexos,
  pastaLogs,
  projeto,
  raiz,
} from './ambiente.mjs'

function falhar(mensagem) {
  console.error(`\nsubida falhou: ${mensagem}`)
  process.exit(1)
}

function rodar(comando, args, pasta, env = {}) {
  const r = spawnSync(comando, args, { cwd: path.join(raiz, pasta), env: { ...process.env, ...env }, stdio: 'inherit' })
  if (r.status !== 0) falhar(`"${comando} ${args.join(' ')}" em ${pasta}`)
}

function instalar(pasta) {
  const lock = readFileSync(path.join(raiz, pasta, 'package-lock.json'))
  const esperado = createHash('sha1').update(lock).digest('hex')
  const marca = path.join(raiz, pasta, 'node_modules', '.balcao-lock')
  if (existsSync(marca) && readFileSync(marca, 'utf8') === esperado) return
  console.log(`instalando dependências de ${pasta === '.' ? 'gates' : pasta}...`)
  // `npm ci` respeita o lockfile como ele está.
  rodar('npm', ['ci', '--no-audit', '--no-fund'], pasta)
  writeFileSync(marca, esperado)
}

function portaLivre(porta = 0) {
  const tentar = (p, host) =>
    new Promise((resolve) => {
      const servidor = createServer()
      servidor.once('error', (erro) => resolve(erro.code === 'EADDRINUSE' ? null : p))
      servidor.listen(p, host, () => {
        const usada = servidor.address().port
        servidor.close(() => resolve(usada))
      })
    })
  return (async () => {
    const candidata = await tentar(porta, '0.0.0.0')
    if (!candidata) return null
    for (const host of ['127.0.0.1', '::']) if (!(await tentar(candidata, host))) return null
    return candidata
  })()
}

// Reaproveita a porta da subida anterior, se ainda estiver livre, para os endereços não mudarem.
async function escolherPorta(anterior) {
  if (anterior && (await portaLivre(anterior))) return anterior
  for (;;) {
    const porta = await portaLivre()
    if (porta) return porta
  }
}

function iniciar(nome, args, pasta, env) {
  const log = openSync(path.join(pastaLogs, `${nome}.log`), 'w')
  // detached: cada um lidera o próprio grupo, que derrubar.mjs encerra inteiro.
  const filho = spawn(process.execPath, args, {
    cwd: path.join(raiz, pasta),
    env: { ...process.env, ...env },
    stdio: ['ignore', log, log],
    detached: true,
  })
  filho.unref()
  return filho.pid
}

const lerLog = (nome) => readFileSync(path.join(pastaLogs, `${nome}.log`), 'utf8')

async function aguardar(nome, pronto) {
  for (let i = 0; i < 240; i++) {
    if (await pronto().catch(() => false)) return
    await esperar(250)
  }
  falhar(`${nome} não respondeu em 60s. Fim do log:\n${lerLog(nome).slice(-3000)}`)
}

if (Number(process.versions.node.split('.')[0]) < 22) falhar('é preciso Node.js 22 ou superior')
// Com o motor travado o Docker não responde nem erra: sem prazo, a subida esperaria para sempre.
const docker = spawnSync('docker', ['version', '--format', '{{.Server.Version}}'], { stdio: 'ignore', timeout: 30_000, killSignal: 'SIGKILL' })
if (docker.status !== 0) falhar('o Docker não está respondendo (reinicie o Docker e rode de novo)')

mkdirSync(pastaLogs, { recursive: true })
mkdirSync(pastaAnexos, { recursive: true })

const estado = lerEstado()
await pararProcessos(estado)
gravarEstado(estado)

for (const pasta of ['.', 'api', 'web']) instalar(pasta)

if (existsSync(path.join(raiz, '.git'))) rodar('git', ['config', 'core.hooksPath', '.githooks'], '.')

const emUso = compose(['port', 'db', '5432'], { capturar: true })
const portaDoBanco = Number(emUso.stdout?.trim().split(':').pop())
estado.portas.db = emUso.status === 0 && portaDoBanco ? portaDoBanco : await escolherPorta(estado.portas.db)
estado.portas.api = await escolherPorta(estado.portas.api)
estado.portas.web = await escolherPorta(estado.portas.web)
gravarEstado(estado)

const banco = `postgresql://balcao:balcao@127.0.0.1:${estado.portas.db}/balcao`
const enderecoApi = `http://localhost:${estado.portas.api}`
const enderecoWeb = `http://localhost:${estado.portas.web}`

if (compose(['up', '-d', '--wait', 'db'], { env: { BALCAO_DB_PORT: String(estado.portas.db) } }).status !== 0) {
  falhar('o banco não subiu')
}

const prisma = path.join('node_modules', 'prisma', 'build', 'index.js')
const tsx = path.join(raiz, 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
const envApi = {
  DATABASE_URL: banco,
  PORT: String(estado.portas.api),
  WEB_ORIGIN: enderecoWeb,
  UPLOAD_DIR: pastaAnexos,
  AI_MODE: process.env.AI_MODE || 'fake',
}
rodar(process.execPath, [prisma, 'generate'], 'api', envApi)
rodar(process.execPath, [prisma, 'migrate', 'deploy'], 'api', envApi)
rodar(process.execPath, [tsx, 'prisma/seed.ts'], 'api', envApi)

estado.grupos.api = iniciar('api', [tsx, 'watch', 'src/main.ts'], 'api', envApi)
estado.grupos.worker = iniciar('worker', [tsx, 'watch', 'src/jobs/triage-worker.ts'], 'api', envApi)
estado.grupos.web = iniciar(
  'web',
  [path.join(raiz, 'web', 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(estado.portas.web), '--strictPort'],
  'web',
  { VITE_API_URL: enderecoApi },
)
gravarEstado(estado)

await aguardar('api', async () => (await fetch(`${enderecoApi}/api/health`)).ok)
await aguardar('web', async () => (await fetch(enderecoWeb)).ok)
await aguardar('worker', async () => lerLog('worker').includes('worker de triagem rodando'))

console.log(`
Balcão no ar (cópia ${projeto})

  API     ${enderecoApi}
  Front   ${enderecoWeb}
  Banco   ${banco}
  Anexos  ${pastaAnexos}
  Logs    ${pastaLogs}

Para derrubar esta cópia: npm run derrubar
`)
