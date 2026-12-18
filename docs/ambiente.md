# Ambiente

## Como cada cópia se isola

| Recurso | Como |
|---|---|
| Banco | um projeto do Docker Compose por pasta (`balcao-<pasta>-<hash do caminho>`), com Postgres e volume próprios |
| Portas | banco, API e front em portas livres, guardadas em `.balcao/estado.json` e reaproveitadas |
| Anexos | `.balcao/anexos/`, dentro da própria cópia |
| Worker | um por cópia, ligado só ao banco dela |
| Front → API | `VITE_API_URL` aponta para a API da cópia; a API libera no CORS só o front da cópia |

API, worker e front rodam direto na máquina, recarregando quando o código muda. Cada um lidera um grupo de
processos, e `npm run derrubar` encerra só os grupos que ainda pertencem a esta pasta.

Os logs ficam em `.balcao/logs/` (`api.log`, `worker.log`, `web.log`).

Derrube a cópia antes de apagar a pasta dela (ou antes de `git worktree remove`), com
`npm run derrubar -- --apagar-dados`. Sem isso o volume do banco fica órfão.

## Testes

Unitários (sem banco) já rodam nos gates. Sozinhos, dentro de `api/`:

```bash
npm test
```

Caixa-preta, com a cópia no ar, dentro de `blackbox/`, trocando `<API>` pelo endereço que a subida imprimiu:

```bash
npm ci
API_URL=<API> npm test
```

Integração (opcional), usando um segundo banco no Postgres da cópia. `<projeto>` é o nome impresso em
"cópia ..." e `<porta>` é a porta do banco impresso. Na raiz:

```bash
docker compose -p <projeto> exec db psql -U balcao -c "CREATE DATABASE balcao_test"
cd api
DATABASE_URL=postgresql://balcao:balcao@127.0.0.1:<porta>/balcao_test npx prisma migrate deploy
DATABASE_URL_TEST=postgresql://balcao:balcao@127.0.0.1:<porta>/balcao_test npm run test:integration
```

## Problemas comuns

- **"o Docker não está respondendo"**: abra ou reinicie o Docker Desktop.
- **Chamado parado em "Em triagem"**: veja `.balcao/logs/worker.log` e rode `npm run subir`.
- **Começar do zero**: `npm run derrubar -- --apagar-dados` e `npm run subir`.
- **Windows**: desenvolva dentro do WSL, com o repositório no sistema de arquivos do Linux.
