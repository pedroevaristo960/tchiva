# Documentação do Tchiva

Bem-vindo à documentação central do **Tchiva** — plataforma de pesquisa, descoberta e governação de serviços públicos em Angola.

## Mapa de Leitura

### Visão Geral e Produto
- [README Principal](../README.md) — Introdução, arranque rápido (Docker e local) e visão geral do repositório.
- [Funcionalidades](FUNCIONALIDADES.md) — Capacidades do frontend e do backend, regras de honestidade dos dados e limitações conhecidas.
- [Arquitetura do Sistema](ARQUITETURA.md) — Estrutura do monorepo, camadas, armazenamentos e decisões arquiteturais.
- [Fluxos do Sistema](FLUXOS.md) — Diagramas detalhados dos fluxos de pesquisa, autenticação, ingestão de dados, administração e arranque Docker.

### Engenharia — Backend e Dados
- [Documentação Completa do Backend](BACKEND.md) — Stack, estrutura de pastas, schema PostgreSQL/Prisma, middlewares, todos os endpoints da API, planos, rate limiting, cache e testes.
- [Dados, Ingestão e Qualidade](DADOS_E_QUALIDADE.md) — Separação `raw`/`processed`/`quarantine`/`reports`, JSON Schemas, pipeline idempotente, ciclo de verificação e métricas atuais do catálogo.

### Engenharia — Frontend
- [Documentação do Frontend](FRONTEND.md) — Next.js 16 App Router, componentes, integração server-side com a API, geração de tipos e testes unitários/E2E.

### Operações, Segurança e Governação
- [Docker e Deploy](DOCKER_E_DEPLOY.md) — Imagem Docker principal (`Dockerfile` multi-target), Docker Compose, GHCR e checklist de produção.
- [Segurança](SEGURANCA.md) — Autenticação (`SERVICE_AUTH_MODE`), proteção de API keys (`API_KEY_EXPOSURE_MODE`), CORS, TLS e divulgação responsável.
- [Changelog](CHANGELOG.md) — Histórico de alterações por versão.
- [Guia de Contribuição](../CONTRIBUTING.md) — Fluxo de PRs, verificações obrigatórias e regras de integridade de dados.

---

## Resumo por Perfil

| Perfil | Comece por |
| --- | --- |
| **Novo contribuidor** | [README](../README.md) → [Arquitetura](ARQUITETURA.md) → [Guia de Contribuição](../CONTRIBUTING.md) |
| **Programador Backend / Integrador API** | [Backend](BACKEND.md) → [Fluxos](FLUXOS.md) → [Segurança](SEGURANCA.md) → `GET /openapi.json` |
| **Programador Frontend** | [Frontend](FRONTEND.md) → [Funcionalidades](FUNCIONALIDADES.md) → [Backend](BACKEND.md) |
| **Curadoria e Qualidade de Dados** | [Dados e Qualidade](DADOS_E_QUALIDADE.md) → [Guia de Contribuição](../CONTRIBUTING.md) |
| **DevOps / Infraestrutura** | [Docker e Deploy](DOCKER_E_DEPLOY.md) → [Segurança](SEGURANCA.md) |
