# Funcionalidades do Tchiva

Este documento apresenta todas as funcionalidades implementadas no **Tchiva** (frontend e backend), as regras de honestidade na apresentação dos dados e as limitações conhecidas atuais.

---

## 1. Funcionalidades do Frontend (`apps/web`)

### Descoberta e Navegação
- **Pesquisa de serviços (`/pesquisa`):** pesquisa textual com filtros combinados (categoria, subcategoria, província, disponibilidade online, apenas verificados, "a atender agora"), ordenação e paginação.
- **Sugestões em tempo real (`/api/sugestoes`):** autocomplete combinado de serviços e categorias via rota server-side protegida.
- **Exploração por categorias (`/categorias`):** navegação pelas 8 categorias canónicas e respetivas subcategorias com contagens reais vindas da API.
- **Página de detalhe do serviço (`/servicos/[slug]`):** apresenta descrição, entidade prestadora, requisitos e documentos obrigatórios, passos do processo, custos, horários, canais de contacto, cobertura geográfica, base legal, validade, estado de verificação, proveniência e serviços relacionados.
- **Página de confiança e transparência (`/confianca`):** explica os critérios de verificação, contagens reais por estado e metodologia de qualidade do Tchiva.
- **SEO e partilha:** URLs canónicos, metadados Open Graph dinâmicos (`opengraph-image.tsx`), `sitemap.ts`, `robots.ts` e botão de partilha.
- **Resiliência de interface:** deteção de estado offline (`offline-banner.tsx`), estados de erro recuperáveis (`error.tsx`, `retry-button.tsx`), páginas `not-found.tsx` e URL como fonte de estado da pesquisa.

### Regras de Honestidade dos Dados
O frontend segue regras estritas para **nunca apresentar informação incerta como confirmada**:
- **Estado de verificação:** exibe sempre o valor real de `verification.status` sem converter `pending_validation` ou `needs_review` em "Verificado".
- **Custos:** `cost_kz: 0` só é exibido como **"Gratuito"** se `criteria.cost_verified === true`; caso contrário aparece como **"Por confirmar"**. Outros valores não verificados surgem como **"Custo indicativo"**.
- **Horários:** o indicador **"Aberto agora / Fechado"** só é apresentado quando `operating_hours.reliable === true` (calculado no fuso `Africa/Luanda`).
- **Localização:** coordenadas com `precision: "reference_only"` são apresentadas como **"ponto de referência"**, nunca como direções verificadas.
- **Contactos:** links de WhatsApp só são sugeridos para números móveis válidos, com aviso explícito de que o canal não está confirmado.

---

## 2. Funcionalidades do Backend (`apps/api`)

### Catálogo, Pesquisa e Metadados
- **Motor de pesquisa híbrido:** Fuse.js pré-indexado no arranque combinado com correspondência exata e filtros facetados (`q`, `domain`/`module`, `category`, `subcategory`, `province`, `online`, `verifiedOnly`, `verificationStatus`, `availableNow`, `day`, `time`, `sort`).
- **Cobertura geográfica:** suporte a serviços provinciais e de cobertura nacional (`"ALL"`).
- **Disponibilidade horária em tempo real:** avaliação por dia/hora no fuso horário `Africa/Luanda`, restrita a registos com horários fiáveis (`reliable: true`).
- **8 domínios canónicos:** `identity`, `finance`, `health`, `education`, `transport`, `housing`, `employment` e `migration`.
- **Metadados dinâmicos:** endpoints dedicados para `/categories`, `/modules`, `/provinces`, `/locations` e `/quality`.
- **Contrato OpenAPI 3.0.3:** especificação servida em `GET /openapi.json` e resumo navegável em `GET /docs`.

### Autenticação, Portal de Programadores e Planos
- **Registo e login de utilizadores:** `POST /auth/register` e `POST /auth/login` (criação automática da aplicação developer default no primeiro login).
- **OAuth2:** `POST /auth/oauth/token` suportando `grant_type=client_credentials` e `grant_type=refresh_token` (com validação em tempo real da app e bloqueio de refresh tokens como bearer tokens).
- **Gestão de credenciais:** consulta de credenciais, rotação de API Key (`POST /auth/developer/rotate-api-key`) e rotação de Client Secret (`POST /auth/developer/rotate-client-secret`).
- **Modos flexíveis de acesso ao catálogo:** `SERVICE_AUTH_MODE` configurável entre `either` (JWT ou API Key), `both` (ambos da mesma app) ou `public` (leitura aberta).
- **Proteção contra exposição de chaves no browser:** `API_KEY_EXPOSURE_MODE=proxy` recusa pedidos com header `Origin` que enviem `X-API-Key`.
- **Planos e rate limiting:** suporte aos planos `FREE`, `PRO`, `PREMIUM` e `ADMIN`, com limites por minuto configurados em `PlanPolicy` no PostgreSQL e registo assíncrono em `UsageLog`.

### Administração e Governação
- Bloqueio e desbloqueio de aplicações developer (`PATCH /admin/apps/:appId/block` e `/unblock`).
- Revogação imediata de todas as API Keys de uma aplicação (`POST /admin/apps/:appId/revoke-keys`).
- Alteração de plano de utilizadores (`PATCH /admin/users/:userId/plan`) e CRUD de utilizadores (`/users`).
- Consulta de telemetria de uso (`GET /admin/usage`) e inspeção da quarentena de dados (`GET /admin/quarantine`).
- Acesso a registos não publicáveis via `includeUnpublishable=true` (restrito a `ADMIN` ou scope `read:internal`).

### Pipeline de Dados e Qualidade
- Separação entre dados imutáveis (`data/raw`), normalizados (`data/processed`), quarentena (`data/quarantine`) e relatórios (`data/reports`).
- Validação formal via Ajv contra `service.schema.json`, `location.schema.json` e `quality-report.schema.json`.
- Isolamento não destrutivo de duplicados, serviços descontinuados e subcampos corrompidos.

---

## 3. Mapeamento Frontend ↔ Backend

| Funcionalidade no Frontend | Endpoint na API |
| --- | --- |
| Resultados, filtros, ordenação e paginação | `GET /services` |
| Sugestões de pesquisa (`/api/sugestoes`) | `GET /services?q=…&limit=5` + `GET /categories` |
| Categorias e subcategorias | `GET /categories` |
| Províncias disponíveis | `GET /provinces` |
| Detalhe do serviço e relacionados | `GET /services/:id` |
| Contagens por estado de verificação | `GET /services?verificationStatus=…&limit=1` |

---

## 4. Limitações Conhecidas

Estas limitações refletem o estado real atual do sistema (sem prometer funcionalidades inexistentes):

| Área | Situação Atual |
| --- | --- |
| **Mapa e pesquisa por proximidade** | Os postos em `/locations` ainda não têm moradas/coordenadas físicas verificadas (`null`), e as coordenadas dos serviços são apenas de referência (`reference_only`). Não há pesquisa geoespacial. |
| **Filtro por município e bairro** | Depende do preenchimento verificado destes campos no catálogo e respetivos parâmetros na API. |
| **Contas de cidadão e favoritos** | A autenticação atual destina-se a programadores e administradores; não existem endpoints de favoritos ou perfil de cidadão. |
| **Fotografias, redes sociais e avaliações** | Não fazem parte do modelo de dados atual. |
| **Ranking por popularidade** | Ainda não existem métricas agregadas públicas de consultas por serviço. |
| **Divisão administrativa (21 províncias)** | A lista atual na API (`ANGOLA_PROVINCES`) tem 18 províncias (anterior à nova divisão administrativa de 2025). |
| **Schemas de resposta no OpenAPI** | `openapi.js` descreve endpoints e parâmetros; os tipos TypeScript do frontend são gerados diretamente a partir de `service.schema.json`. |
