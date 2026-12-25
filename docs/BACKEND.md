# Documentação Completa do Backend (`apps/api`)

A **Tchiva API** é o núcleo de dados, validação, pesquisa, autenticação e governação do Tchiva.

---

## 1. Stack Tecnológica

- **Runtime:** Node.js 24 (ESM, `"type": "module"`)
- **Framework HTTP:** Express 5 (`express@^5.2.1`)
- **Base de Dados Operacional:** PostgreSQL 17 + Prisma ORM 6 (`@prisma/client@^6.15.0`)
- **Validação & Contratos:** Ajv 8 + `ajv-formats` (JSON Schema draft-07) e OpenAPI 3.0.3
- **Pesquisa Textual:** Fuse.js 7 (pré-indexado no arranque)
- **Segurança:** Helmet 8, CORS configurável, JWT (`jsonwebtoken`), `bcryptjs`, `express-rate-limit`
- **Testes:** `node --test` + `supertest`

---

## 2. Estrutura de Pastas (`apps/api`)

```text
apps/api/
├── data/
│   ├── raw/                  # Ficheiros originais imutáveis + manifest.legacy.json
│   ├── processed/            # Catálogo normalizado (services/*.json, catalog.json, categories.json, locations.json)
│   ├── quarantine/           # Registos duplicados, descontinuados e subcampos corrompidos
│   └── reports/              # data-quality-report.json e data-quality-report.md
├── prisma/
│   ├── migrations/           # Migrações SQL versionadas
│   └── schema.prisma         # Modelos PostgreSQL (User, App, ApiKey, PlanPolicy, UsageLog)
├── schemas/
│   ├── service.schema.json   # Contrato canónico de serviço
│   ├── location.schema.json  # Contrato de centros/locais referenciados
│   └── quality-report.schema.json
├── scripts/
│   ├── ingest-and-sanitize.js # Pipeline idempotente (npm run data:ingest)
│   └── validate-data.js       # Validador de schemas e integridade (npm run data:validate)
├── src/
│   ├── config/               # env.js, db.js, dataLoader.js, logger.js
│   ├── controllers/          # ServiceController, CatalogMetaController, AuthController, UsersController, AdminController
│   ├── docs/                 # openapi.js (especificação OpenAPI 3.0.3)
│   ├── middleware/           # requestContext, serviceAuth, auth, apiKey, authorize, planRateLimit, ratedLimit, usageLogger, errorHandler
│   ├── repositories/         # serviceRepository.js (índice em memória + Fuse.js)
│   ├── routes/               # route.js, serviceRoutes.js, authRoutes.js, userRoutes.js, adminRoutes.js
│   ├── services/             # serviceCatalogService.js, developerAppService.js
│   ├── utils/                # errors.js, httpResponse.js, normalizers.js, validation.js
│   ├── app.js                # Factory Express (createApp)
│   └── server.js             # Entrypoint HTTP, bootstrap do catálogo e Prisma
└── test/                     # Testes de API, auth/admin, ingestão/quarentena e normalizadores
```

---

## 3. Modelo de Dados Operacional (PostgreSQL / Prisma)

```mermaid
erDiagram
    User ||--o{ App : "possui"
    App ||--o{ ApiKey : "possui"
    App ||--o{ UsageLog : "regista"

    User {
        string id PK
        string name
        string email UK
        string password
        enum plan "FREE | PRO | PREMIUM | ADMIN"
        datetime createdAt
        datetime updatedAt
    }

    App {
        string id PK
        string name
        string clientId UK
        string clientSecretHash
        string[] scopes
        enum status "ACTIVE | SUSPENDED | REVOKED"
        enum plan "FREE | PRO | PREMIUM | ADMIN"
        string userId FK
        datetime createdAt
        datetime updatedAt
    }

    ApiKey {
        string id PK
        string keyHash UK
        string keyPrefix
        enum status "ACTIVE | REVOKED"
        string appId FK
        datetime createdAt
        datetime revokedAt
    }

    PlanPolicy {
        string id PK
        enum plan UK
        int requestsPerMinute
        string[] scopes
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    UsageLog {
        string id PK
        string appId FK
        string endpoint
        string method
        int statusCode
        string ipAddress
        datetime createdAt
    }
```

---

## 4. Modelo de Dados do Catálogo (`schemas/service.schema.json`)

Cada serviço normalizado em `apps/api/data/processed/services/*.json` segue o contrato validado por Ajv:

- **Identificação:** `id` (ex.: `AO-SER-001`), `external_id`, `domain`, `name`, `aliases`, `description`.
- **Classificação:** `category` (8 categorias canónicas), `subcategory`, `priority` (`critica` | `alta` | `media` | `baixa` | `null`), `languages`.
- **Atividade:** `activity_status` (`active` | `inactive` | `suspended` | `deprecated`) e `status_details` (`suspended_until`, `deprecation_date`, `note`).
- **Verificação (`verification`):** `status` (`verified` | `pending_validation` | `needs_review` | `rejected` | `unverified`), `publishable`, `completeness_score` (`0..100`), `confidence_score` (`0..100`), `criteria` (`cost_verified`, `website_verified`, `email_verified`, `phone_verified`, `hours_verified`, `location_verified`, `legal_basis_verified`), `review_reasons`, `duplicate_of`, `potential_overlap_with`.
- **Proveniência (`provenance`):** `source_name`, `source_file`, `source_url`, `collection_method`, `collected_at`, `last_updated_at`, `last_reviewed_raw`, `last_verified_at`, `validation_status`, `change_notes`.
- **Prestador e Contactos:** `provider` (`name`, `acronym`, `ministry`, `website`, `notes`) e `contacts` (`phone` no formato `+244XXXXXXXXX`, `email`, `support_url`, `channel_name`, `channel_type`).
- **Horários (`operating_hours`):** `raw`, `reliable`, `is_24h`, `timezone` (`Africa/Luanda`), `schedule` (`days`, `opens`, `closes`).
- **Localização (`location`):** `country`, `coverage_scope` (`national` | `provincial` | `international`), `provinces`, `province`, `municipality`, `district`, `address`, `coverage_notes`, `coordinates` (`latitude`, `longitude`, `precision`, `verified`, `note`), `service_centers_referenced`.
- **Operação e Legal:** `availability`, `requirements`, `process`, `financials`, `performance`, `legal_basis`, `validity_period`, `related_services`.

Os locais referenciados ficam em `data/processed/locations.json` segundo `schemas/location.schema.json`.

---

## 5. Pipeline de Middlewares HTTP

Todos os pedidos atravessam uma cadeia previsível definida em `src/app.js` e `src/routes/`:

1. `requestContext` — gera/propaga `X-Request-Id` e regista logs JSON estruturados.
2. `cors` — valida `FRONTEND_ORIGINS` (em desenvolvimento permite também `localhost:3000/5173` e `127.0.0.1:3000/5173`).
3. `express.json` + `express.urlencoded` — limite configurável via `JSON_BODY_LIMIT` (padrão `100kb`).
4. `helmet` — cabeçalhos de segurança HTTP (`x-powered-by` desativado).
5. **Controlo de cache:**
   - Catálogo público (`GET` sem `includeUnpublishable=true`): `Cache-Control: public, max-age=300`.
   - `/auth`, `/users`, `/admin` e `includeUnpublishable=true`: `Cache-Control: no-store`.
6. **Autenticação e limites por grupo de rotas:**
   - `/auth/*`: `ratedLimit` (proteção anti-abuso).
   - Catálogo (`/services`, `/search`, `/categories`, `/modules`, `/provinces`, `/locations`, `/quality`): `serviceAuth` → `planRateLimit` → `usageLogger`.
   - Developer / Utilizadores: `auth` → `planRateLimit` → `authorize([...])`.
   - Administração (`/admin/*`): `auth` → `planRateLimit` → `authorize(['ADMIN'])`.
7. `notFoundHandler` e `errorHandler` — garantem envelope JSON uniforme mesmo em exceções.

---

## 6. Envelope de Resposta e Códigos HTTP

Todas as respostas da API usam o mesmo envelope:

```json
{
  "status": "success",
  "message": "Descrição da operação",
  "data": {},
  "meta": {
    "requestId": "uuid",
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 69,
      "totalPages": 4,
      "hasNext": true,
      "hasPrev": false
    }
  }
}
```

**Códigos HTTP usados:** `200` OK · `201` Criado · `400` Pedido inválido · `401` Não autenticado · `403` Acesso negado · `404` Não encontrado · `409` Conflito (duplicado) · `429` Rate limit excedido · `500` Erro interno · `503` Dependência/catálogo indisponível.

---

## 7. Referência Completa de Endpoints

### 7.1 Operacionais e Documentação (Públicos)

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/health` | Liveness check do processo HTTP. |
| `GET` | `/ready` | Readiness check: confirma catálogo em memória e ligação PostgreSQL (`200` ou `503`). |
| `GET` | `/openapi.json` | Especificação OpenAPI 3.0.3 gerada por `src/docs/openapi.js`. |
| `GET` | `/docs` | Página HTML resumida com links operacionais. |

### 7.2 Catálogo, Pesquisa e Metadados

Autenticação controlada por `SERVICE_AUTH_MODE` (`either` | `both` | `public`).

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/services` | Lista serviços publicáveis com pesquisa, filtros facetados, ordenação e paginação. |
| `GET` | `/search` | Pesquisa com o mesmo motor de `/services`; exige `q` ou pelo menos um filtro. |
| `GET` | `/services/:module` | Lista serviços de um domínio específico (`identity`, `finance`, `health`, `education`, `transport`, `housing`, `employment`, `migration`). |
| `GET` | `/services/:id` | Detalhe completo de um serviço por `id` (`AO-SER-001`) ou `external_id`. |
| `GET` | `/services/:module/:id` | Detalhe completo de um serviço validando também o domínio. |
| `GET` | `/categories` | Categorias canónicas, subcategorias e contagens reais. |
| `GET` | `/modules` | Domínios disponíveis e totais reais. |
| `GET` | `/provinces` | Províncias e contagem de serviços disponíveis. |
| `GET` | `/locations` | Centros de atendimento referenciados (`locations.json`). |
| `GET` | `/quality` | Métricas reais do relatório de qualidade do catálogo. |

**Query Parameters suportados em `GET /services`, `GET /search` e `GET /services/:module`:**

| Parâmetro | Valores / Formato | Descrição |
| --- | --- | --- |
| `q` | string (`2..100` chars) | Pesquisa textual fuzzy (Fuse.js) + correspondência exata. |
| `domain` / `module` | `identity`, `finance`, `health`, `education`, `transport`, `housing`, `employment`, `migration` | Filtra por domínio. |
| `category` / `subcategory` | string | Filtra por categoria ou subcategoria canónica. |
| `province` | string | Filtra por província (inclui serviços nacionais `"ALL"`). |
| `online` | `true` \| `false` | Filtra por disponibilidade online. |
| `verifiedOnly` | `true` \| `false` | Retorna apenas registos `verified`. |
| `verificationStatus` | `verified` \| `pending_validation` \| `needs_review` \| `rejected` \| `unverified` | Filtra por estado de verificação. |
| `availableNow` | `true` \| `false` | Filtra serviços abertos agora (`Africa/Luanda`, apenas `operating_hours.reliable === true`). |
| `day` | `MON` \| `TUE` \| `WED` \| `THU` \| `FRI` \| `SAT` \| `SUN` | Dia da semana para filtro horário. |
| `time` | `HH:MM` | Hora específica para filtro horário. |
| `sort` | `relevance` \| `verification` \| `name_asc` \| `name_desc` \| `cost_asc` \| `cost_desc` \| `updated_desc` | Critério de ordenação determinística. |
| `page` / `limit` | `page: 1..1000` (default `1`), `limit: 1..100` (default `20`) | Paginação. |
| `includeUnpublishable` | `true` | Inclui registos não publicáveis/quarentena (apenas `ADMIN` ou scope `read:internal`). |

### 7.3 Autenticação e Developer Portal

| Método | Endpoint | Auth | Descrição |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Público | Cria utilizador (`201` ou `409` se email já existe). |
| `POST` | `/auth/login` | Público | Autentica utilizador; cria app default e API Key no primeiro login. |
| `POST` | `/auth/oauth/token` | Client Credentials / Refresh | Emite `access_token` e `refresh_token` (`grant_type=client_credentials` ou `refresh_token`). |
| `GET` | `/auth/whoami` | Bearer JWT | Retorna `userId` e `plan` autenticados. |
| `GET` | `/auth/pro-area` | Bearer JWT (`PRO`+) | Endpoint de verificação de acesso a planos pagos/admin. |
| `GET` | `/auth/developer/credentials` | Bearer JWT | Resumo da aplicação developer associada. |
| `POST` | `/auth/developer/rotate-api-key` | Bearer JWT | Gera nova API Key e revoga a anterior. |
| `POST` | `/auth/developer/rotate-client-secret` | Bearer JWT | Rotaciona `client_secret` da aplicação. |
| `POST` | `/auth/upgrade/pro` | Bearer JWT | Promove a conta/app para plano `PRO`. |

### 7.4 Administração e Utilizadores (`ADMIN`)

Todos exigem `Authorization: Bearer <JWT>` com perfil `ADMIN`.

| Método | Endpoint | Descrição |
| --- | --- | --- |
| `GET` | `/users` | Lista todos os utilizadores. |
| `GET` / `PUT` / `DELETE` | `/users/:id` | Consulta, atualiza ou remove um utilizador. |
| `PATCH` | `/admin/apps/:appId/block` | Bloqueia aplicação e invalida cache. |
| `PATCH` | `/admin/apps/:appId/unblock` | Desbloqueia aplicação. |
| `POST` | `/admin/apps/:appId/revoke-keys` | Revoga todas as API Keys ativas da aplicação. |
| `PATCH` | `/admin/users/:userId/plan` | Altera o plano de um utilizador e respetivas apps. |
| `GET` | `/admin/usage` | Consulta logs agregados de utilização (`UsageLog`). |
| `GET` | `/admin/quarantine` | Lista registos e subcampos isolados em quarentena. |

---

## 8. Exemplo Real de Chamada

```bash
curl -H "X-API-Key: sua_chave_api" "http://localhost:4000/services/AO-SER-001"
```

```json
{
  "status": "success",
  "message": "Detalhes do serviço recuperados com sucesso",
  "data": {
    "id": "AO-SER-001",
    "external_id": "DNIRN-BI-RENOV-2026",
    "domain": "identity",
    "name": "Renovação de Bilhete de Identidade (BI)",
    "category": "Identificação e Registo Civil",
    "subcategory": "Identificação Civil",
    "activity_status": "active",
    "verification": {
      "status": "pending_validation",
      "publishable": true,
      "completeness_score": 100,
      "confidence_score": 45
    },
    "contacts": {
      "phone": "+244222691900",
      "email": null,
      "support_url": null,
      "channel_name": "Linha de Apoio SIAC",
      "channel_type": "misto"
    }
  },
  "meta": {
    "requestId": "uuid",
    "domain": "identity"
  }
}
```

---

## 9. Variáveis de Ambiente (`apps/api/.env`)

| Variável | Obrigatória | Padrão | Descrição |
| --- | --- | --- | --- |
| `PORT` | Não | `3000` | Porta HTTP (`4000` recomendada quando corre junto com o frontend). |
| `NODE_ENV` | Não | `development` | `development`, `test` ou `production`. |
| `JWT_SECRET` | Sim | — | Segredo para assinatura JWT (mínimo 16 chars em produção; segredos fracos são rejeitados). |
| `DATABASE_URL` | Sim | — | URL PostgreSQL para o Prisma Client. |
| `DIRECT_URL` | Sim | — | URL direta PostgreSQL para migrações (`prisma migrate deploy`). |
| `DATA_PATH` | Não | `./data` | Diretório base do catálogo (`processed`, `quarantine`, `reports`). |
| `FRONTEND_ORIGINS` | Produção | `""` | Lista de origens CORS separadas por vírgula. |
| `API_KEY_EXPOSURE_MODE` | Não | `proxy` | `proxy` bloqueia `X-API-Key` vinda de browsers (`Origin`); `public` permite. |
| `SERVICE_AUTH_MODE` | Não | `either` | `either` (JWT ou API Key), `both` (ambos) ou `public`. |
| `TRUST_PROXY` | Não | `false` | Ativa `trust proxy` quando atrás de reverse proxy TLS. |
| `JSON_BODY_LIMIT` | Não | `100kb` | Limite máximo do corpo JSON. |

---

## 10. Scripts e Testes

```bash
cd apps/api
npm run data:ingest     # Executa ingestão, saneamento e relatórios
npm run data:validate   # Valida schemas e integridade referencial
npm test                # Executa a suíte em test/*.test.js (node --test + supertest)
npm run dev             # Servidor com nodemon
npm start               # Servidor em produção
```

A suíte `apps/api/test/` cobre:
- `catalog-api.test.js`: pesquisa, filtros, paginação, ordenação, metadados e `/ready`.
- `auth-and-admin.test.js`: registo, login, OAuth2, rotação de chaves, isolamento de cache e rotas admin.
- `ingestion-and-quarantine.test.js`: idempotência do pipeline, quarentena e relatórios.
- `normalizers-and-validation.test.js`: normalizadores de telefone/URL/horário e validação de BI angolano (`9 dígitos + 2 letras + 3 dígitos`).
