# Fluxos do Sistema — Tchiva

Este documento descreve, de forma visual e organizada, todos os fluxos operacionais do Tchiva — desde a pesquisa feita por um cidadão até à ingestão de dados, autenticação de programadores, administração e arranque em Docker.

---

## 1. Fluxo Ponta-a-Ponta de Pesquisa e Descoberta

```mermaid
sequenceDiagram
    autonumber
    actor Cidadao as Cidadão (Browser)
    participant Web as Tchiva Web (Next.js Server)
    participant Api as Tchiva API (Express)
    participant Auth as serviceAuth + planRateLimit
    participant Repo as ServiceRepository (Fuse.js)

    Cidadao->>Web: GET /pesquisa?q=BI&province=Luanda&online=true
    Web->>Web: Normaliza filtros a partir do URL (lib/filters.ts)
    Web->>Api: GET /services?q=BI&province=Luanda&online=true<br/>Header: X-API-Key (server-only)
    Api->>Auth: Valida credencial/modo + aplica limite do plano
    alt Limite excedido ou credencial inválida
        Auth-->>Api: 401 / 403 / 429
        Api-->>Web: Erro padronizado { status: "error" }
        Web-->>Cidadao: Estado de erro resiliente com botão "Tentar novamente"
    else Autorizado
        Auth->>Repo: Pesquisa fuzzy + filtros facetados + ordenação determinística
        Repo-->>Api: Lista paginada + metadados
        Api-->>Web: 200 OK (Cache-Control: public, max-age=300)
        Api->>Api: usageLogger grava UsageLog no PostgreSQL (assíncrono no res.finish)
        Web->>Web: Aplica regras de honestidade (custos, horários, verificação)
        Web-->>Cidadao: HTML renderizado no servidor (SSR)
    end
```

---

## 2. Fluxo de Sugestões (Autocomplete) em Tempo Real

Como o browser nunca deve aceder diretamente à `TCHIVA_API_KEY`, as sugestões passam pelo proxy interno do Next.js:

```mermaid
sequenceDiagram
    actor Cidadao as Cidadão (Browser)
    participant Proxy as Next.js Route (/api/sugestoes)
    participant Api as Tchiva API

    Cidadao->>Proxy: GET /api/sugestoes?q=passaporte
    Proxy->>Api: GET /services?q=passaporte&limit=5 (X-API-Key)
    Proxy->>Api: GET /categories (X-API-Key)
    Api-->>Proxy: Serviços correspondentes + categorias
    Proxy-->>Cidadao: JSON compacto de sugestões (serviços + categorias)
```

---

## 3. Fluxo de Autenticação, Developer Portal e OAuth2

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Programador / Cliente
    participant Api as Tchiva API
    participant DB as PostgreSQL (Prisma)

    Dev->>Api: POST /auth/register (name, email, password)
    Api->>DB: Cria User (password com bcryptjs, plan: FREE)
    Api-->>Dev: 201 Created

    Dev->>Api: POST /auth/login (email, password)
    Api->>DB: Verifica credenciais + cria App default e ApiKey no 1.º login
    Api-->>Dev: 200 OK { token JWT, app: { clientId, clientSecret, apiKey } }

    Note over Dev,Api: Opção A — Usar X-API-Key em chamadas server-to-server
    Dev->>Api: GET /services (Header: X-API-Key)
    Api-->>Dev: 200 OK

    Note over Dev,Api: Opção B — Fluxo OAuth2 (client_credentials / refresh_token)
    Dev->>Api: POST /auth/oauth/token (grant_type=client_credentials, client_id, client_secret)
    Api->>DB: Valida App ativa e clientSecretHash
    Api-->>Dev: 200 OK { access_token, refresh_token, token_type: "Bearer" }

    Dev->>Api: GET /services (Header: Authorization: Bearer access_token)
    Api-->>Dev: 200 OK

    Dev->>Api: POST /auth/developer/rotate-api-key (Bearer JWT)
    Api->>DB: Revoga chave anterior, gera nova e invalida cache (30s)
    Api-->>Dev: 200 OK { apiKey }
```

---

## 4. Fluxo de Pipeline de Ingestão, Saneamento e Qualidade de Dados

```mermaid
flowchart TD
    RAW["data/raw/services/*.json<br/>(Fonte original imutável)"] --> INGEST["npm run data:ingest<br/>(scripts/ingest-and-sanitize.js)"]

    INGEST --> NORM["Normalização<br/>• Categorias e prioridades<br/>• Telefones (+244...) e URLs<br/>• Horários (reliable: true/false)<br/>• Coordenadas (reference_only)"]
    NORM --> CHECK{"Deteção de problemas<br/>• Duplicados semânticos?<br/>• Serviço descontinuado?<br/>• Subcampos corrompidos?"}

    CHECK -->|Registos limpos / publicáveis| PROC["data/processed/<br/>services/*.json, catalog.json,<br/>categories.json, locations.json"]
    CHECK -->|Duplicados, descontinuados ou subcampos corrompidos| QUAR["data/quarantine/records.json<br/>(Preservados sem apagar)"]
    INGEST --> REP["data/reports/<br/>data-quality-report.json & .md"]

    PROC --> VAL["npm run data:validate<br/>(scripts/validate-data.js)"]
    SCH["schemas/*.schema.json<br/>(Ajv draft-07)"] --> VAL
    VAL --> LOAD["Arranque da API<br/>dataLoader.js → serviceRepository.js"]
    LOAD --> IDX["Índice Fuse.js + Filtros em Memória"]
```

---

## 5. Fluxo Administrativo e Governação

Apenas utilizadores com plano/perfil `ADMIN` (via `Authorization: Bearer <JWT>`) acedem às rotas `/admin/*` e `/users/*`:

```mermaid
flowchart LR
    ADM[Administrador<br/>JWT ADMIN] --> MW["auth → planRateLimit → authorize(['ADMIN'])<br/>Cache-Control: no-store"]
    MW --> B1["PATCH /admin/apps/:appId/block<br/>PATCH /admin/apps/:appId/unblock"]
    MW --> B2["POST /admin/apps/:appId/revoke-keys"]
    MW --> B3["PATCH /admin/users/:userId/plan"]
    MW --> B4["GET /admin/usage<br/>(Métricas de UsageLog)"]
    MW --> B5["GET /admin/quarantine<br/>(Registos e campos isolados)"]
    MW --> B6["GET / PUT / DELETE /users/:id"]

    B1 & B2 & B3 --> INV[Invalidação imediata da cache<br/>em developerAppService]
```

---

## 6. Fluxo de Arranque e Orquestração Docker

### Via `docker-compose.yml` (3 contentores)

```mermaid
flowchart LR
    DB["db (postgres:17-alpine)<br/>healthcheck: pg_isready"] -->|service_healthy| API["api (target: api :4000)<br/>prisma migrate deploy → server.js<br/>healthcheck: GET /ready"]
    API -->|service_healthy| WEB["web (target: web :3000)<br/>Next.js standalone<br/>healthcheck: GET /robots.txt"]
```

### Via Imagem Principal (`Dockerfile` target `tchiva`)

```mermaid
flowchart LR
    ENT["docker/entrypoint.sh"] --> MIG["1. prisma migrate deploy"]
    MIG --> SAPI["2. Inicia Tchiva API (:4000)"]
    SAPI --> WAIT["3. Aguarda GET /ready (até 30s)"]
    WAIT --> SWEB["4. Inicia Tchiva Web (:3000)"]
    SWEB --> SIG["5. Trap SIGTERM/SIGINT<br/>encerra ambos de forma limpa"]
```
