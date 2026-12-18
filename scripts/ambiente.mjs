// O que identifica uma cópia do projeto, usado por subir.mjs e derrubar.mjs.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as esperar } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

export const raiz = realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'))
export const pastaLocal = path.join(raiz, '.balcao')
export const pastaLogs = path.join(pastaLocal, 'logs')
export const pastaAnexos = path.join(pastaLocal, 'anexos')
const arquivoEstado = path.join(pastaLocal, 'estado.json')

const nomeDaPasta = path.basename(raiz).toLowerCase().replace(/[^a-z0-9]+/g, '-')
const resumo = createHash('sha1').update(raiz).digest('hex').slice(0, 6)
export const projeto = `balcao-${nomeDaPasta}-${resumo}`

export function lerEstado() {
  return existsSync(arquivoEstado) ? JSON.parse(readFileSync(arquivoEstado, 'utf8')) : { portas: {}, grupos: {} }
}

export function gravarEstado(estado) {
  mkdirSync(pastaLocal, { recursive: true })
  writeFileSync(arquivoEstado, JSON.stringify(estado, null, 2))
}

export function compose(args, { env = {}, capturar = false } = {}) {
  return spawnSync('docker', ['compose', '-p', projeto, ...args], {
    cwd: raiz,
    env: { ...process.env, ...env },
    stdio: capturar ? 'pipe' : 'inherit',
    encoding: 'utf8',
  })
}

// Processos do grupo que ainda são desta cópia. Depois de um reinício o número pode ter sido reusado.
function membrosDaCopia(grupo) {
  return execFileSync('ps', ['-A', '-o', 'pgid=,command='], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
    .split('\n')
    .map((linha) => linha.trim().match(/^(\d+)\s+(.*)$/))
    .filter((m) => m && Number(m[1]) === grupo && m[2].includes(raiz + path.sep))
}

function sinalizar(grupo, sinal) {
  try {
    process.kill(-grupo, sinal)
  } catch (erro) {
    if (erro.code !== 'ESRCH') throw erro
  }
}

export async function pararProcessos(estado) {
  const grupos = Object.values(estado.grupos).filter((grupo) => membrosDaCopia(grupo).length > 0)
  for (const grupo of grupos) sinalizar(grupo, 'SIGTERM')
  for (let i = 0; i < 50 && grupos.some((g) => membrosDaCopia(g).length > 0); i++) await esperar(100)
  for (const grupo of grupos) if (membrosDaCopia(grupo).length > 0) sinalizar(grupo, 'SIGKILL')
  estado.grupos = {}
}
