# Changelog — Tchiva

Todas as alterações relevantes do projeto **Tchiva** são registadas neste ficheiro.

---

## [2.1.0] - 2026-12-25

### Monorepo Público, Docker Principal e Documentação
- Unificação de `tchiva-api` e `tchiva-front` num monorepo público organizado sob `apps/api` e `apps/web`.
- Adição da imagem Docker principal multi-target na raiz (`Dockerfile` com targets `api`, `web` e `tchiva` all-in-one + `docker/entrypoint.sh`).
- Promoção da orquestração completa para `docker-compose.yml` na raiz (`db` + `api` + `web`).
- Criação da documentação completa centralizada em `README.md` e `docs/` (Arquitetura, Fluxos, Funcionalidades, Backend, Frontend, Dados e Qualidade, Docker e Deploy, Segurança).
- Adição de licença MIT única na raiz (`LICENSE`), `CONTRIBUTING.md`, `SECURITY.md`, `.env.example`, `.gitignore`, `.dockerignore` e workflows GitHub Actions (`ci.yml` e `docker.yml` para GHCR).

---

## [2.0.0] - 2026-12-24

### Reestruturação de Dados e Qualidade (Backend)
- Separação explícita entre `data/raw/` (imutável), `data/processed/` (normalizado), `data/quarantine/` e `data/reports/`.
- JSON Schemas formais (`service.schema.json`, `location.schema.json`, `quality-report.schema.json`) validados via Ajv.
- Pipeline idempotente `npm run data:ingest` e `npm run data:validate`.
- Quarentena não destrutiva de 2 duplicados semânticos (`AO-SER-TRB-003`, `AO-SER-MIG-011`), 1 serviço descontinuado (`AO-SER-HLT-003`) e 41 subcampos corrompidos (`legal_basis` e `validity_period`).
- Critérios transparentes de verificação (`verified`, `pending_validation`, `needs_review`, `rejected`, `unverified`).

### Reestruturação da API e Frontend
- Arquitetura em camadas na API (Express 5 + Prisma + PostgreSQL + Fuse.js pré-indexado + OpenAPI 3.0.3).
- Paginação consistente, envelope uniforme (`status`, `message`, `data`, `meta`) e novos endpoints (`/modules`, `/provinces`, `/locations`, `/quality`, `/admin/quarantine`, `/openapi.json`, `/docs`).
- Endurecimento de segurança (`Cache-Control: no-store` em rotas privadas, bloqueio de refresh tokens como bearer tokens, validação live da app, invalidação de cache de credenciais, validação de BI angolano de 14 caracteres).
- Interface pública em Next.js 16 (App Router + React 19 + Tailwind CSS 4) com regras de honestidade dos dados, proxy server-side `/api/sugestoes` e testes unitários/E2E.
