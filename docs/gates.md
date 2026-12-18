# Gates

`npm run gates` roda todas as verificações, sem parar na primeira falha. Primeiro vêm os detalhes; no fim,
uma linha `<regra> <arquivo>` por violação (dependência sem uso traz também o nome). Sai com código 1 se
houver qualquer uma. O hook `.githooks/pre-commit` roda o mesmo comando antes de cada commit.

| Regra | O que barra | Ferramenta | Configuração |
|---|---|---|---|
| G1 | erro de tipo em `api/` e `web/` | `tsc` | `api/tsconfig.json`, `web/tsconfig.json` |
| G2 | erro ou warning de lint, `any` explícito, sobra, supressão | ESLint e busca de comentários | `eslint.config.mjs` |
| G3 | teste unitário falhando ou isolado com `.only` | Vitest | `api/vitest.config.mts` |
| G4 | `api/src/http/` importando Prisma ou `repositories/` | dependency-cruiser | `gates/dependencias.cjs` |
| G5 | ambiente lido fora de `src/config/` | ESLint, regra `balcao/env-so-em-config` | `gates/eslint-regras.mjs` |
| G6 | `services/` importando express, multer ou `http/` | dependency-cruiser | `gates/dependencias.cjs` |
| G7 | `openai` fora de `integrations/` | dependency-cruiser | `gates/dependencias.cjs` |
| G8 | `web/` importando `api/` | dependency-cruiser | `gates/dependencias.cjs` |
| G9 | import circular | dependency-cruiser | `gates/dependencias.cjs` |
| G10 | arquivo, export ou dependência sem uso | knip | `api/knip.json`, `web/knip.json` |
| R1 | endereço ou pasta fixa fora de `src/config/` | ESLint, regra `balcao/sem-endereco-fixo` | `gates/eslint-regras.mjs` |
| R2 | cliente do banco fora de `repositories/` | dependency-cruiser | `gates/dependencias.cjs` |

Imports só de tipo contam (G4, G6, G8, G9, R2): o dependency-cruiser roda com `tsPreCompilationDeps`, que lê
o código antes da compilação apagar os tipos.

## Regras próprias

### R1: nada de endereço fixo fora de `config/`

**Motivo.** O Balcão achava que era a única cópia no mundo: o CORS liberava só a porta 5173, o front repetia
o endereço da API em três arquivos e os anexos iam para a mesma pasta em `/tmp`. Uma segunda worktree
conversava com a API da primeira e dividia os anexos. A regra barra `localhost`, `127.0.0.1`, `0.0.0.0`,
`[::1]` e `/tmp` em texto dentro de `src/`.

**Exemplo:** `gates/exemplos/R1-endereco-fixo.patch`.

### R2: cliente do banco só em `repositories/`

**Motivo.** O worker criava o próprio `PrismaClient`, lendo `DATABASE_URL` por fora da configuração, e a rota
de estatísticas fazia consultas direto. A G4 só protege `http/`; sem a R2, o próximo job ou serviço repetiria
o atalho.

**Exemplo:** `gates/exemplos/R2-banco-fora-dos-repositorios.patch`.

## Como testar os gates

Exemplos das regras próprias, na raiz (o `apply -R` desfaz):

```bash
git apply gates/exemplos/R1-endereco-fixo.patch
npm run gates
git apply -R gates/exemplos/R1-endereco-fixo.patch
```

```bash
git apply gates/exemplos/R2-banco-fora-dos-repositorios.patch
npm run gates
git apply -R gates/exemplos/R2-banco-fora-dos-repositorios.patch
```

G1 a G10, com o kit do repositório (exige `git status` limpo):

```bash
bash kit-gates/verificar.sh . "npm run gates"
```

Rode o kit sempre que mexer na configuração de uma ferramenta: uma opção errada desliga a regra em silêncio.
