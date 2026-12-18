// Encerra o que `subir` iniciou nesta cópia. Os dados ficam; `--apagar-dados` remove o banco e os anexos.
import { rmSync } from 'node:fs'
import { compose, gravarEstado, lerEstado, pararProcessos, pastaAnexos, projeto } from './ambiente.mjs'

const apagar = process.argv.includes('--apagar-dados')
const estado = lerEstado()

await pararProcessos(estado)
gravarEstado(estado)

if (compose(['down', ...(apagar ? ['--volumes'] : [])]).status !== 0) {
  console.error('os processos foram encerrados, mas o Docker não derrubou o banco')
  process.exit(1)
}
if (apagar) rmSync(pastaAnexos, { recursive: true, force: true })

console.log(`cópia ${projeto} derrubada${apagar ? ', dados apagados' : ''}`)
