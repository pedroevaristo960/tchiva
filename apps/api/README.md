# Tchiva API (`apps/api`)

Backend oficial do **Tchiva** — API HTTP em Express 5, PostgreSQL + Prisma ORM, catálogo curado validado via JSON Schema e motor de pesquisa pré-indexado (Fuse.js).

> Para a documentação completa do projeto, fluxos, arquitetura e Docker, consulte o [README principal](../../README.md) e o [índice em `docs/`](../../docs/README.md).

## Arranque Rápido

```bash
npm ci
npx prisma generate
cp .env.example .env
npx prisma migrate deploy
npm run data:ingest
npm run data:validate
npm run dev
```

## Scripts Principais

| Comando | Função |
| --- | --- |
| `npm run dev` | Servidor em modo desenvolvimento (`nodemon`) |
| `npm start` | Servidor em modo produção |
| `npm run data:ingest` | Pipeline idempotente de ingestão, saneamento e relatórios |
| `npm run data:validate` | Validação dos ficheiros contra `schemas/*.schema.json` |
| `npm test` | Testes automatizados (`node --test` + `supertest`) |

## Documentação Relacionada

- [Documentação Completa do Backend](../../docs/BACKEND.md)
- [Dados, Ingestão e Qualidade](../../docs/DADOS_E_QUALIDADE.md)
- [Fluxos do Sistema](../../docs/FLUXOS.md)
- [Segurança](../../docs/SEGURANCA.md)
- [Docker e Deploy](../../docs/DOCKER_E_DEPLOY.md)
- Especificação OpenAPI em execução: `GET /openapi.json` e `GET /docs`
