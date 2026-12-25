# Arquitetura do Sistema — Tchiva

O **Tchiva** adota uma arquitetura em monorepo com separação clara entre **catálogo curado versionado**, **dados operacionais transacionais** e **interface web server-first**.

---

## Visão Geral dos Componentes

```mermaid
flowchart TB
    subgraph Cliente["Camada de Cliente"]
        B[Browser / Cidadão]
        EXT[Aplicação Externa / SDK]
    end

    subgraph Web["apps/web — Tchiva Web (Next.js 16)"]
        SSR[App Router SSR / RSC]
        PROXY[Route Handler /api/sugestoes]
        CLIENT[lib/api/client.ts<br/>Server-only + Cache + Retry]
    end

    subgraph Api["apps/api — Tchiva API (Express 5)"]
        MW[Middlewares<br/>requestContext, CORS, Helmet,<br/>serviceAuth, planRateLimit, usageLogger]
        CTRL[Controllers<br/>Service, CatalogMeta, Auth, Users, Admin]
        SVC[Services<br/>serviceCatalogService, developerAppService]
        REPO[In-Memory Repository<br/>Fuse.js + Índices]
        ORM[Prisma ORM]
    end

    subgraph Dados["Armazenamento e Artefactos"]
        PG[(PostgreSQL 17<br/>User, App, ApiKey,<br/>PlanPolicy, UsageLog)]
        JSON[(data/processed/*.json<br/>Validado via Ajv)]
    end

    B -->|HTTPS| SSR
    B -->|Autocomplete| PROXY
    SSR --> CLIENT
    PROXY --> CLIENT
    CLIENT -->|HTTP + X-API-Key| MW
    EXT -->|Bearer JWT / X-API-Key| MW
    MW --> CTRL
    CTRL --> SVC
    SVC --> REPO
    SVC --> ORM
    REPO --> JSON
    ORM --> PG
```

---

## Dois Armazenamentos com Responsabilidades Distintas

1. **Catálogo Curado em Ficheiros (`apps/api/data/processed`)**
   - Fonte de verdade para os serviços públicos em Angola, versionada em Git.
   - Separada rigorosamente dos dados originais (`data/raw`), dos registos isolados (`data/quarantine`) e dos relatórios de qualidade (`data/reports`).
   - Validada no arranque contra os JSON Schemas em `apps/api/schemas/` (via Ajv) e carregada num repositório em memória (`serviceRepository.js`) com índice Fuse.js pré-construído.

2. **Base de Dados Operacional (PostgreSQL + Prisma ORM)**
   - Armazena dados transacionais e de governação de acesso: `User`, `App`, `ApiKey`, `PlanPolicy` e `UsageLog`.
   - Permite gerir contas de programadores, credenciais OAuth2, chaves de API com rotação/revogação, limites por plano e auditoria de utilização.

---

## Decisões Arquiteturais Principais

| Decisão | Motivação |
| --- | --- |
| **API chamada apenas no servidor pelo frontend** | A API bloqueia `X-API-Key` vinda de browsers (`API_KEY_EXPOSURE_MODE=proxy`). Centralizar chamadas em `apps/web/lib/api/` protege credenciais e permite cache server-side consistente. |
| **Índice Fuse.js pré-construído no arranque** | Evita reconstruir índices textuais a cada pedido `GET /search` ou `GET /services?q=...`, mantendo latência baixa e previsível. |
| **Cache de credenciais com invalidação explícita** | `developerAppService` faz cache de curta duração (30s) de clientes OAuth e políticas de plano, invalidado imediatamente em bloqueio de app, rotação de chaves/segredos ou mudança de plano. |
| **Isolamento de `Cache-Control` HTTP** | Rotas públicas do catálogo enviam `public, max-age=300`; rotas de autenticação, utilizadores, administração e consultas com `includeUnpublishable=true` enviam sempre `no-store`. |
| **URL como estado da pesquisa no frontend** | Filtros, ordenação, pesquisa e paginação vivem nos query params do URL, garantindo links partilháveis, SEO e navegação nativa pelo histórico. |
| **Fail-fast na inicialização** | `src/config/env.js` valida variáveis críticas (incluindo força de `JWT_SECRET` em produção) antes de carregar o catálogo e inicializar políticas de plano no PostgreSQL. |
| **Contratos derivados de JSON Schema** | `apps/web` gera tipos TypeScript (`lib/api/service.gen.ts`) diretamente a partir de `apps/api/schemas/service.schema.json` via `pnpm types:api`. |

---

## Topologia de Execução

O projeto suporta dois modelos de execução em contentores (ver [Docker e Deploy](DOCKER_E_DEPLOY.md)):

- **Multi-serviço (recomendado para produção e `docker-compose.yml`):** 3 contentores isolados (`db`, `api`, `web`), comunicando numa rede interna Docker com healthchecks (`/ready` na API e `/robots.txt` no Web).
- **Imagem principal combinada (`Dockerfile` target `tchiva`):** 1 contentor com API + Web geridos pelo `docker/entrypoint.sh`, ligado a um PostgreSQL externo — ideal para deploys rápidos ou demonstrações self-hosted.
