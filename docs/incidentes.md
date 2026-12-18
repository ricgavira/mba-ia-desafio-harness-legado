# Registro de incidentes

Erros reais do agente (Claude Code) enquanto montava este harness, e a mudança que impede a repetição.
Entrada nova vai no fim: o que aconteceu, o que mudou e o hash do commit.

## 1. Script de cópia com `rm -rf` em variável sem guarda

**O que aconteceu.** Para levar arquivos de uma pasta de rascunho ao repositório, o agente escreveu um script
que terminava em `rm -rf $S/*`. Com `S` vazio, o comando apagaria a partir da raiz. A trava de segurança da
ferramenta barrou o comando antes de rodar; nada foi apagado, mas o script inteiro se perdeu.

**Mudança no harness.** `AGENTS.md`, em "Cuidados": caminho com variável em `rm -r` leva guarda
(`"${DIR:?}"`).

**Commit:** `a3c8756`

## 2. Caminho de binário escrito de memória

**O que aconteceu.** O agente escreveu em `scripts/gates.mjs` o caminho
`dependency-cruiser/bin/dependency-cruise.mjs`, que não existe na versão instalada. As regras G4, G6 a G9 e R2
não rodaram, e a falha da ferramenta saiu na lista como se fosse uma violação G4.

**Mudança no harness.** `scripts/gates.mjs` lê o caminho de cada ferramenta no campo `bin` do `package.json`
do pacote, e falha de ferramenta deixou de se disfarçar de G4. A orientação também está no `AGENTS.md`.

**Commit:** `6739f2f`

## 3. Subida parada para sempre com o Docker travado

**O que aconteceu.** O motor do Docker Desktop travou. A primeira versão de `scripts/subir.mjs` chamava
`docker info` sem prazo e ficou 10 minutos sem escrever nada, até o agente perceber e matar o processo.

**Mudança no harness.** A checagem do Docker ganhou prazo de 30 segundos e uma mensagem que diz o que fazer.
A orientação também está no `AGENTS.md`.

**Commit:** `62f0fdb`
