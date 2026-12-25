# Guia de Contribuição — Tchiva

Obrigado pelo interesse em contribuir para o **Tchiva**. Antes de abrir um Pull Request, garanta que o código, os testes, os dados e a documentação estão alinhados.

## Requisitos

- **Node.js 24**
- **npm** (usado em `apps/api`)
- **pnpm 10** (usado em `apps/web`)
- **PostgreSQL 17** (ou **Docker + Docker Compose**)

## Preparação do Ambiente

```bash
# 1. Backend (API)
cd apps/api
npm ci
npx prisma generate
cp .env.example .env

# 2. Frontend (Web)
cd ../web
pnpm install --frozen-lockfile
cp .env.example .env.local
```

## Verificações Obrigatórias antes de Submeter

### Alterações no Backend (`apps/api`)

```bash
cd apps/api
npm run data:ingest
npm run data:validate
npm test
```

### Alterações no Frontend (`apps/web`)

```bash
cd apps/web
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Se o schema de serviço (`apps/api/schemas/service.schema.json`) for alterado, regenere os tipos do frontend:

```bash
cd apps/web
pnpm types:api
```

## Regras de Qualidade de Dados e Honestidade

1. **Nunca altere ficheiros em `apps/api/data/raw/`** sem registar e preservar a proveniência original.
2. **Nunca invente informações** (moradas, telefones, emails, coordenadas GPS ou diplomas legais) para preencher campos vazios.
3. **Nunca marque um serviço como `verified`** sem evidência independente registada nos critérios de verificação.
4. **Mantenha a transparência no frontend**: não reinterprete `verification.status`, custos não confirmados ou coordenadas `reference_only`.
5. **Mantenha contratos sincronizados**: novos endpoints ou parâmetros devem ser refletidos em `apps/api/src/docs/openapi.js`, na pasta `docs/` e nos testes automatizados.

## Privacidade e Segurança

- Nunca submeta ficheiros `.env`, chaves de API, segredos JWT ou dados pessoais reais.
- Novas dependências devem ser justificadas e compatíveis com a licença [MIT](LICENSE).
