# Tchiva

Plataforma aberta de **pesquisa, descoberta e governação de serviços públicos e essenciais em Angola**.

[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-0f766e.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-24-339933.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000.svg)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/Express-5-404d59.svg)](https://expressjs.com/)
[![Docker](https://img.shields.io/badge/Docker-Multi--Target-2496ed.svg)](Dockerfile)

---

## Sobre o Projeto

O **Tchiva** centraliza informação estruturada sobre serviços públicos em Angola — requisitos, custos, horários, canais de contacto, atendimento digital e base legal — com **proveniência explícita** e **critérios rastreáveis de verificação**.

O projeto está organizado como um monorepo composto por:

- **`apps/api` (Tchiva API):** backend em Node.js (Express 5 + Prisma + PostgreSQL) com catálogo curado validado via JSON Schema, motor de pesquisa pré-indexado (Fuse.js), autenticação JWT / OAuth2 / API Keys, rate limiting por plano e especificação OpenAPI 3.0.3.
- **`apps/web` (Tchiva Web):** interface pública em Next.js 16 (App Router + React 19 + Tailwind CSS 4) que consome a API exclusivamente no servidor, preserva o estado de pesquisa no URL e apresenta os dados com transparência sobre o nível de verificação.

```mermaid
flowchart LR
    U[Cidadão / Browser] --> W[Tchiva Web<br/>Next.js 16 :3000]
    W -->|Server-side /api/sugestoes & SSR| A[Tchiva API<br/>Express 5 :4000]
    DEV[Programadores / Integradores] -->|Bearer JWT / X-API-Key| A
    A --> CAT[(Catálogo Curado<br/>JSON + Fuse.js)]
    A --> DB[(PostgreSQL 17<br/>Prisma ORM)]
```

---

## Arranque Rápido

### 1. Stack completa com Docker Compose (recomendado)

Na raiz do repositório:

```bash
cp .env.example .env
docker compose up --build -d --wait
```

Serviços disponíveis:
- **Frontend (Web):** `http://localhost:3000`
- **API:** `http://localhost:4000`
- **Documentação OpenAPI:** `http://localhost:4000/docs` e `http://localhost:4000/openapi.json`
- **Healthcheck / Readiness:** `http://localhost:4000/health` e `http://localhost:4000/ready`

Para ver registos ou parar a stack:

```bash
docker compose logs -f
docker compose down
```

### 2. Imagem Docker Principal (All-in-One ou Targets Isolados)

O `Dockerfile` na raiz é **multi-target** e permite construir a imagem principal completa (`tchiva`) ou imagens isoladas por serviço (`api` e `web`):

```bash
# Imagem principal (API + Web no mesmo contentor; requer PostgreSQL externo)
docker build -t tchiva:latest .

# Apenas a Tchiva API
docker build --target api -t tchiva-api:latest .

# Apenas o Frontend Web
docker build --target web -t tchiva-web:latest .
```

Exemplo de execução da imagem principal apontando para um PostgreSQL existente:

```bash
docker run -d --name tchiva \
  -p 3000:3000 -p 4000:4000 \
  -e JWT_SECRET="um-segredo-aleatorio-com-pelo-menos-32-caracteres" \
  -e DATABASE_URL="postgresql://user:pass@host:5432/tchiva" \
  -e DIRECT_URL="postgresql://user:pass@host:5432/tchiva" \
  -e SERVICE_AUTH_MODE="public" \
  tchiva:latest
```

> Imagens publicadas automaticamente via GitHub Actions em `ghcr.io/pedroevaristo960/tchiva`, `ghcr.io/pedroevaristo960/tchiva-api` e `ghcr.io/pedroevaristo960/tchiva-web`. Veja o guia completo em [docs/DOCKER_E_DEPLOY.md](docs/DOCKER_E_DEPLOY.md).

### 3. Desenvolvimento Local (sem Docker)

Requer **Node.js 24**, **npm**, **pnpm 10** e **PostgreSQL 17**.

```bash
# 1. Preparar e iniciar o Backend (porta 4000)
cd apps/api
npm ci
npx prisma generate
cp .env.example .env          # configurar DATABASE_URL, DIRECT_URL, JWT_SECRET e PORT=4000
npx prisma migrate deploy
npm run data:ingest
npm run data:validate
npm run dev

# 2. Num segundo terminal, preparar e iniciar o Frontend (porta 3000)
cd apps/web
pnpm install --frozen-lockfile
cp .env.example .env.local    # configurar TCHIVA_API_URL=http://localhost:4000
pnpm dev
```

---

## Estrutura do Repositório

```text
tchiva/
├── .github/
│   └── workflows/              # CI (testes/validação) e publicação de imagens Docker (GHCR)
├── apps/
│   ├── api/                    # Backend Express 5 + Prisma + Catálogo curado + Pipeline de dados
│   │   ├── data/               # raw/ (imutável), processed/, quarantine/, reports/
│   │   ├── prisma/             # Schema PostgreSQL e migrações
│   │   ├── schemas/            # JSON Schemas formais (service, location, quality-report)
│   │   ├── scripts/            # Pipeline idempotente de ingestão e validação
│   │   ├── src/                # Código-fonte em camadas (routes, controllers, services, repositories...)
│   │   └── test/               # Testes automatizados (node --test + supertest)
│   └── web/                    # Frontend Next.js 16 (App Router + React 19 + Tailwind CSS 4)
│       ├── app/                # Páginas, /api/sugestoes, sitemap, robots, Open Graph
│       ├── components/         # Componentes de pesquisa, cartões de serviço e estados UI
│       ├── lib/                # Cliente API (só servidor) e regras puras de domínio
│       └── tests/              # Testes unitários e E2E (Playwright)
├── docker/
│   └── entrypoint.sh           # Entrypoint da imagem Docker principal (API + Web)
├── docs/                       # Documentação técnica completa do projeto
├── Dockerfile                  # Imagem Docker principal (multi-target: api, web, tchiva)
├── docker-compose.yml          # Stack local completa (PostgreSQL + API + Web)
├── .env.example                # Modelo de variáveis de ambiente
├── CONTRIBUTING.md             # Guia de contribuição e qualidade de dados
├── SECURITY.md                 # Política de segurança e divulgação responsável
└── LICENSE                     # Licença MIT
```

---

## Documentação Completa

Toda a documentação detalhada está centralizada em [`docs/`](docs/README.md):

| Documento | Conteúdo |
| --- | --- |
| [Índice da Documentação](docs/README.md) | Mapa de leitura organizado por perfil (utilizador, backend, frontend, dados, DevOps). |
| [Arquitetura do Sistema](docs/ARQUITETURA.md) | Visão geral do monorepo, camadas, armazenamentos e decisões técnicas. |
| [Fluxos do Sistema](docs/FLUXOS.md) | Diagramas completos: pesquisa, sugestões, autenticação/OAuth2, pipeline de dados, admin e Docker. |
| [Funcionalidades](docs/FUNCIONALIDADES.md) | Tudo o que o Tchiva oferece no frontend e backend, regras de honestidade e limites conhecidos. |
| [Documentação do Backend](docs/BACKEND.md) | Referência completa da API, middlewares, modelo Prisma, contratos, planos, rate limit e testes. |
| [Dados e Qualidade](docs/DADOS_E_QUALIDADE.md) | Pipeline `data:ingest` / `data:validate`, critérios de verificação e política de quarentena. |
| [Documentação do Frontend](docs/FRONTEND.md) | App Router, integração server-side, cache, geração de tipos e testes unitários/E2E. |
| [Docker e Deploy](docs/DOCKER_E_DEPLOY.md) | Imagem Docker principal, targets, Docker Compose, variáveis de ambiente e produção. |
| [Segurança](docs/SEGURANCA.md) | Limites de confiança, modos de acesso, proteção de API keys, CORS e produção segura. |
| [Changelog](docs/CHANGELOG.md) | Histórico de versões e marcos relevantes do projeto. |

---

## Testes e Verificação

```bash
# Backend: pipeline de dados + testes automatizados
cd apps/api && npm run data:validate && npm test

# Frontend: lint + typecheck + testes unitários + build
cd apps/web && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

---

## Contribuição

Contribuições são bem-vindas! Leia o [Guia de Contribuição](CONTRIBUTING.md) antes de abrir um Pull Request, especialmente as regras sobre proveniência e verificação de dados.

---

## Licença

Este projeto é distribuído sob a licença **[MIT](LICENSE)**, com copyright de **Pedro Tchandjangombe**.

> O código-fonte e a documentação são licenciados sob a licença MIT. Os registos e ficheiros em `apps/api/data/` podem estar sujeitos a termos próprios das respetivas fontes institucionais identificadas na proveniência; confirme esses direitos antes de redistribuir dados de terceiros. As dependências mantêm as respetivas licenças.
