# Arquitetura

## Processos

- **API** (`api/src/main.ts`): Express.
- **Worker** (`api/src/jobs/triage-worker.ts`): processo separado que, a cada intervalo, classifica os
  chamados com triagem pendente.
- **Front** (`web/src/main.tsx`): React com Vite.

## Uma requisição

`http/routes/` → `services/` → `repositories/` → Postgres.

- A rota valida a forma da entrada quando precisa, chama um serviço e monta o JSON de resposta.
- O serviço decide a regra de negócio e lança `AppError(status, código, mensagem)` (`domain/errors.ts`).
- `http/errors.ts` converte o erro em `{"error": "...", "message": "..."}`.
- O repositório é um objeto que cumpre uma interface; o serviço recebe a interface no construtor, o que
  permite testar sem banco.

O usuário autenticado fica em `res.locals` e é lido com `currentUser(res)`.

## Onde pôr código novo

| O quê | Onde |
|---|---|
| Rota | `api/src/http/routes/`, registrada em `api/src/http/app.ts` |
| Regra de negócio | `api/src/services/`, com o teste ao lado (`*.test.ts`) |
| Consulta ao banco | `api/src/repositories/` |
| Serviço ligado a repositório | montagem em `api/src/main.ts` |
| Tipo compartilhado dentro da API | `api/src/domain/` |
| Chamada a serviço externo | `api/src/integrations/` |
| Configuração | `api/src/config/` ou `web/src/config/` |
| Chamada HTTP do front | `web/src/api/` |

`api/` e `web/` não compartilham código: o contrato entre eles é o HTTP, coberto por `blackbox/`.

## IA

`AI_MODE=fake` (padrão) classifica por palavras-chave, sem chave. O título com `[falha-ia]` força uma falha
de triagem. `AI_MODE=openai` exige `OPENAI_API_KEY`.

## Banco

O schema e as migrations ficam em `api/prisma/`. Não edite uma migration já aplicada: crie outra, dentro de
`api/`, com a `DATABASE_URL` que a subida imprimiu:

```bash
DATABASE_URL=<banco> npx prisma migrate dev --name <nome>
```

A seed (`api/prisma/seed.ts`) usa `upsert`: toda subida a roda de novo.
