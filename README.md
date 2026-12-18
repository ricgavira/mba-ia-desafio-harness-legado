# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo
plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma e o worker de triagem.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API.

## Como rodar

### Pré-requisitos

Linux ou macOS (no Windows, dentro do WSL), Git, Node.js 22 ou superior e Docker com `docker compose`.
Nada mais precisa estar instalado e nenhuma chave de IA é necessária.

### Comandos

Na raiz do repositório, a partir de um clone limpo:

```bash
npm run subir
```

Instala as dependências, sobe o Postgres, aplica as migrations, carrega a seed, inicia API, worker e front,
ativa o hook do Git e informa:

```text
Balcão no ar (cópia balcao-<pasta>-<hash>)

  API     http://localhost:<porta>
  Front   http://localhost:<porta>
  Banco   postgresql://balcao:balcao@127.0.0.1:<porta>/balcao
  Anexos  <repositório>/.balcao/anexos
  Logs    <repositório>/.balcao/logs
```

Pode rodar de novo sem derrubar. Cada cópia do repositório (por exemplo, cada `git worktree`) ganha as
próprias portas, o próprio banco, os próprios anexos e o próprio worker.

```bash
npm run derrubar
```

Encerra o que a subida desta cópia iniciou. Os dados ficam; `npm run derrubar -- --apagar-dados` os remove.

```bash
npm run gates
```

Roda todas as verificações. Exige que `npm run subir` já tenha instalado as dependências.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

O hook de pre-commit roda todos eles (tipos e lint incluídos). Detalhes e motivação das regras próprias em
[docs/gates.md](docs/gates.md).

| Regra | O que barra | Ferramenta |
|---|---|---|
| G1 | erro de tipo em `api/` e `web/` | TypeScript (`tsc`) |
| G2 | erro ou warning de lint, `any`, sobra, supressão | ESLint |
| G3 | teste unitário falhando | Vitest |
| G4 | `api/src/http/` importando Prisma ou `repositories/` | dependency-cruiser |
| G5 | ambiente lido fora de `config/` | ESLint (regra do projeto) |
| G6 | `services/` importando express, multer ou `http/` | dependency-cruiser |
| G7 | `openai` fora de `integrations/` | dependency-cruiser |
| G8 | `web/` importando `api/` | dependency-cruiser |
| G9 | import circular | dependency-cruiser |
| G10 | arquivo, export ou dependência sem uso | knip |
| R1 (própria) | endereço ou pasta fixa fora de `config/` | ESLint (regra do projeto) |
| R2 (própria) | cliente do banco fora de `repositories/` | dependency-cruiser |

### Exemplos de violação das regras próprias

Cada um é um patch: aplique, rode os gates (que devem falhar) e desfaça.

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

## Decisões

### Isolamento das cópias

Cada pasta vira um projeto do Docker Compose, com nome tirado do caminho: um Postgres e um volume só dela.
API, worker e front rodam direto na máquina, em portas livres. Os anexos ficam em `.balcao/anexos`. A API
recebe no CORS o endereço do front da própria cópia, e o front recebe o endereço da API dela.

Descartadas: um Postgres compartilhado com uma base por cópia (derrubar uma cópia passaria por um recurso
comum) e tudo em containers (mais lento para recarregar e rodar gates).

### Violações que já existiam

Nada foi suprimido nem excluído das verificações.

- Rotas que consultavam o banco passaram a usar serviços; `api/src/main.ts` monta repositórios e serviços.
- `HttpError` virou `AppError` em `domain/`, para serviços não dependerem de `http/`; o upload recebe o
  arquivo, não a requisição.
- A sugestão de resposta saiu da rota para um serviço e usa `integrations/`. No modo `openai`, ficou o texto
  de prompt que já estava na integração.
- Todo ambiente passou por `config/`; o worker passou a usar os repositórios.
- O ciclo entre os serviços de chamado e de notificação acabou com `formatTicketRef` no domínio.
- O front ganhou os próprios tipos em `web/src/domain/`, em vez de importar os da API.
- Saíram o código morto (`legacy-sla.ts`, funções sem uso) e as dependências sem uso (`lodash`, `axios`).
- A seed usa `upsert`, então pode rodar quantas vezes for.

As rotas, os corpos, os status e os códigos de erro são os mesmos. A única diferença visível é o log de
inicialização da API, que informa a porta em vez de um endereço fixo.

### Documentação para agentes

O `CLAUDE.md` antigo citava pastas e comandos que não existiam e mandava usar `any` e `kill -9`. Ele deu
lugar a um [AGENTS.md](AGENTS.md) curto, que funciona como índice para `docs/`, e hoje só aponta para ele.

## Registro de incidentes

[docs/incidentes.md](docs/incidentes.md): erros reais cometidos pelo agente durante este trabalho e o que
mudou no harness para não se repetirem.
