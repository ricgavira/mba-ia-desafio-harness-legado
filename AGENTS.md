# AGENTS.md

Balcão: central de chamados. `api/` (Express, Prisma, Postgres e worker de triagem), `web/` (React, Vite)
e `blackbox/` (contrato HTTP da API). Responda em português.

## Comandos (na raiz)

| Para | Comando |
|---|---|
| subir esta cópia (instala, migra, semeia; pode repetir) | `npm run subir` |
| derrubar esta cópia (`-- --apagar-dados` zera banco e anexos) | `npm run derrubar` |
| rodar todos os gates | `npm run gates` |

A subida imprime os endereços, o banco, os anexos e os logs da cópia. As portas mudam de cópia para cópia:
use as impressas. Não mate processo nem contêiner de outra cópia.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Camadas

- `api/src/main.ts` monta tudo: é o único que liga repositórios a serviços.
- `api/src/http/` fala com `services/` e `domain/`. Nunca com `repositories/` nem Prisma.
- `api/src/services/` não conhece Express, multer nem `http/`. Erro de negócio é `AppError`, de `domain/`.
- `api/src/repositories/` é o único que usa o cliente do banco.
- `api/src/integrations/` é o único que importa `openai`.
- Variável de ambiente, porta, endereço e pasta só em `api/src/config/` e `web/src/config/`.
- `web/` não importa nada de `api/`; os tipos do front ficam em `web/src/domain/`.

## Antes de dizer que terminou

1. `npm run gates` passa. Corrija a causa: comentário de supressão e exclusão de arquivo não valem.
2. Mudou a API? Com a cópia no ar, rode a suíte caixa-preta (veja `docs/ambiente.md`). Rotas, corpos,
   status e códigos de erro não mudam sem pedido explícito.
3. Errou de um jeito que pode se repetir? Feche a brecha no harness e registre em `docs/incidentes.md`.

## Cuidados

- Em shell, caminho com variável em `rm -r` leva guarda: `"${DIR:?}"`.
- Não escreva caminho de binário de cabeça: confira o campo `bin` do `package.json` do pacote.
- Comando que depende do Docker leva prazo: motor travado não responde nem erra.
- Instale dependências com `npm ci`, que respeita o lockfile.

## Onde está o detalhe

- `docs/arquitetura.md`: fluxo de uma requisição, triagem e onde pôr código novo.
- `docs/ambiente.md`: isolamento entre cópias, logs, testes e problemas comuns.
- `docs/gates.md`: cada regra, a ferramenta, o motivo e como configurar.
- `docs/incidentes.md`: erros que já aconteceram e o que impede a repetição.
