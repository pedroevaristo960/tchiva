# Tchiva Web (`apps/web`)

Interface pública de pesquisa e descoberta de serviços em Angola, construída com **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS 4** e **Lucide**.

> Para a documentação completa do projeto, fluxos, arquitetura e Docker, consulte o [README principal](../../README.md) e o [índice em `docs/`](../../docs/README.md).

## Arranque Rápido

Com a `apps/api` a correr na porta `4000`:

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local   # configurar TCHIVA_API_URL=http://localhost:4000
pnpm dev
```

## Scripts Principais

| Comando | Função |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Desenvolvimento, build standalone e produção |
| `pnpm lint` / `pnpm typecheck` | Verificação estática (ESLint + TypeScript) |
| `pnpm test` | Testes unitários da lógica de domínio (sem rede) |
| `pnpm test:e2e` | Testes E2E no Chrome (Playwright) contra uma API real |
| `pnpm types:api` | Regenera `lib/api/service.gen.ts` a partir de `../api/schemas/service.schema.json` |

## Documentação Relacionada

- [Documentação do Frontend](../../docs/FRONTEND.md)
- [Funcionalidades e Limites Conhecidos](../../docs/FUNCIONALIDADES.md)
- [Arquitetura do Sistema](../../docs/ARQUITETURA.md)
- [Docker e Deploy](../../docs/DOCKER_E_DEPLOY.md)
