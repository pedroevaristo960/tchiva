# Documentação do Frontend (`apps/web`)

O **Tchiva Web** é a interface pública de pesquisa e descoberta de serviços em Angola, construída com **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 4** e **Lucide**.

---

## Organização de Pastas (`apps/web`)

| Caminho | Responsabilidade |
| --- | --- |
| `app/` | Páginas App Router (`page.tsx`, `pesquisa/`, `categorias/`, `confianca/`, `servicos/[slug]/`), rota local `/api/sugestoes`, `sitemap.ts`, `robots.ts`, `opengraph-image.tsx`, `error.tsx` e `not-found.tsx`. |
| `components/search/` | Caixa de pesquisa, autocomplete (`use-suggestions.ts`), filtros, controlos de ordenação e paginação. |
| `components/service/` | Cartões e linhas de serviço, selo de verificação, estado aberto/fechado, ações de contacto e partilha. |
| `components/` | Layout partilhado (`site-header.tsx`, `site-footer.tsx`, `logo.tsx`, `offline-banner.tsx`, `states.tsx`). |
| `lib/api/` | Único ponto de contacto com a Tchiva API (`client.ts`, `catalog.ts`, `errors.ts`, `types.ts`, `service.gen.ts`). **Executado apenas no servidor.** |
| `lib/` | Regras puras e testáveis: filtros ↔ URL (`filters.ts`), horários (`hours.ts`), contactos (`contact.ts`), formatação (`service.ts`, `text.ts`) e sugestões (`suggestions.ts`). |
| `tests/unit/` | Testes unitários sem rede (`node --test`). |
| `tests/e2e/` | Testes de navegador com Playwright contra o build e uma API real. |

---

## Integração com a Tchiva API

- **Comunicação exclusivamente server-side:** `TCHIVA_API_URL` e `TCHIVA_API_KEY` nunca devem ter prefixo `NEXT_PUBLIC_`. A API recusa `X-API-Key` vinda diretamente de browsers (`API_KEY_EXPOSURE_MODE=proxy`).
- **Proxy de sugestões:** o browser chama `/api/sugestoes` no próprio servidor Next.js, que consulta `GET /services?q=…&limit=5` e `GET /categories` na API.
- **Cache e resiliência:**
  - Cache de **300s** alinhado com o `Cache-Control` da API.
  - Cache de **60s** para consultas sensíveis ao tempo ("a atender agora").
  - Timeout de **8s** com **1 repetição automática** em falha transitória de rede.
- **Estado no URL:** pesquisa, filtros, ordenação e página são serializados no URL, permitindo partilha direta e navegação pelo botão "voltar".
- **Geração de tipos:** `pnpm types:api` regenera `lib/api/service.gen.ts` a partir de `apps/api/schemas/service.schema.json`.

---

## Variáveis de Ambiente (`apps/web/.env.local`)

| Variável | Escopo | Descrição |
| --- | --- | --- |
| `TCHIVA_API_URL` | Servidor | URL base da Tchiva API (obrigatória). Ex.: `http://localhost:4000`. |
| `TCHIVA_API_KEY` | Servidor | API Key de uma app Tchiva (dispensável com `SERVICE_AUTH_MODE=public`). **Em produção use plano PRO.** |
| `NEXT_PUBLIC_SITE_URL` | Público (build) | URL público do site usado em URLs canónicos, Open Graph e sitemap. |

---

## Comandos

```bash
cd apps/web
pnpm install --frozen-lockfile
pnpm dev          # Desenvolvimento (:3000)
pnpm build        # Build de produção (output standalone)
pnpm start        # Execução do build
pnpm lint         # ESLint
pnpm typecheck    # next typegen + tsc --noEmit
pnpm test         # Testes unitários (sem rede)
pnpm types:api    # Regenera tipos a partir do JSON Schema da API
```

### Testes E2E (Playwright)

Requerem um build compilado e uma API real acessível:

```bash
# Bash
TCHIVA_API_URL=http://localhost:4000 TCHIVA_API_KEY=... pnpm test:e2e

# PowerShell
$env:TCHIVA_API_URL="http://localhost:4000"
$env:TCHIVA_API_KEY="..."
pnpm test:e2e
```
