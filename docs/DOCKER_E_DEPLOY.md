# Docker e Deploy — Tchiva

O Tchiva disponibiliza uma **imagem Docker principal multi-target** na raiz ([`Dockerfile`](../Dockerfile)) e uma stack completa em [`docker-compose.yml`](../docker-compose.yml).

---

## 1. Imagem Docker Principal (`Dockerfile` na raiz)

O `Dockerfile` na raiz utiliza construção multi-stage sobre `node:24-slim` e expõe **3 targets**:

| Target | Conteúdo | Portas | Healthcheck | Uso Recomendado |
| --- | --- | --- | --- | --- |
| `tchiva` *(padrão)* | **Imagem principal completa** (API + Web + `docker/entrypoint.sh`) | `3000` (Web), `4000` (API) | `/ready` + `/robots.txt` | Deploy rápido single-container ou self-hosted com PostgreSQL externo. |
| `api` | Apenas **Tchiva API** (Express 5 + Prisma + catálogo) | `4000` | `GET /ready` | Produção com serviços escalados de forma independente / Docker Compose. |
| `web` | Apenas **Tchiva Web** (Next.js 16 standalone) | `3000` | `GET /robots.txt` | Produção com serviços escalados de forma independente / Docker Compose. |

### Construir localmente

```bash
# Imagem principal (target padrão: tchiva)
docker build -t tchiva:latest .

# Apenas API
docker build --target api -t tchiva-api:latest .

# Apenas Web (definindo o domínio público para SEO/sitemap)
docker build --target web \
  --build-arg NEXT_PUBLIC_SITE_URL=https://tchiva.ao \
  -t tchiva-web:latest .
```

### Executar a Imagem Principal (`tchiva:latest`)

A imagem principal aplica automaticamente `prisma migrate deploy`, inicia a API na porta `4000`, aguarda `/ready` e inicia o frontend na porta `3000`:

```bash
docker run -d --name tchiva \
  -p 3000:3000 \
  -p 4000:4000 \
  -e NODE_ENV=production \
  -e JWT_SECRET="substitua-por-um-segredo-aleatorio-forte" \
  -e DATABASE_URL="postgresql://user:pass@postgres-host:5432/tchiva" \
  -e DIRECT_URL="postgresql://user:pass@postgres-host:5432/tchiva" \
  -e FRONTEND_ORIGINS="https://tchiva.ao" \
  -e SERVICE_AUTH_MODE="either" \
  -e TCHIVA_API_KEY="sua-api-key-pro" \
  tchiva:latest
```

---

## 2. Orquestração com Docker Compose (Stack Completa)

A partir da raiz do repositório:

```bash
cp .env.example .env
docker compose up --build -d --wait
```

Serviços iniciados:
- `db` (`postgres:17-alpine`) com volume persistente `db-data` e healthcheck `pg_isready`.
- `api` (target `api`) ligado a `db`, exposto em `127.0.0.1:4000`.
- `web` (target `web`) ligado a `api`, exposto em `127.0.0.1:3000`.

Comandos úteis:

```bash
docker compose ps
docker compose logs -f api web
docker compose down          # preserva o volume PostgreSQL
docker compose down -v       # remove também o volume da base de dados
```

> **Aviso:** os valores por omissão do `docker-compose.yml` (`POSTGRES_PASSWORD=tchiva-local`, `JWT_SECRET=...`, `SERVICE_AUTH_MODE=public`) destinam-se **apenas a desenvolvimento local**. Nunca exponha esta configuração à Internet sem substituir os segredos e restringir o acesso.

---

## 3. Publicação Automática no GitHub Container Registry (GHCR)

O workflow [`.github/workflows/docker.yml`](../.github/workflows/docker.yml) constrói e publica automaticamente as imagens em push para `main`/`master` e tags `v*.*.*`:

- `ghcr.io/pedroevaristo960/tchiva:latest` (imagem principal)
- `ghcr.io/pedroevaristo960/tchiva-api:latest`
- `ghcr.io/pedroevaristo960/tchiva-web:latest`

---

## 4. Checklist de Produção

1. **Segredos:** gere um `JWT_SECRET` aleatório forte (>= 32 caracteres) e credenciais PostgreSQL exclusivas; nunca inclua `.env` nas imagens.
2. **Base de dados:** isole o PostgreSQL em rede privada e configure backups regulares.
3. **Autenticação e plano do frontend:** configure `SERVICE_AUTH_MODE=either` (ou `both`) e atribua ao frontend uma `TCHIVA_API_KEY` de uma aplicação com plano **PRO** (o plano FREE limita a 60 pedidos/minuto partilhados por todos os visitantes).
4. **Domínio e SEO:** passe `NEXT_PUBLIC_SITE_URL=https://seu-dominio` como `--build-arg` no build da imagem `web`/`tchiva`.
5. **CORS e Proxy:** defina `FRONTEND_ORIGINS` com as origens exatas permitidas, termine TLS num reverse proxy confiável (Nginx, Caddy, Traefik, Cloudflare) e ative `TRUST_PROXY=true`.
6. **Dados validados:** antes de cada release, execute `npm run data:ingest && npm run data:validate` em `apps/api` e reveja o relatório de qualidade.
7. **Verificação pós-deploy:** confirme `GET /health`, `GET /ready`, `GET /openapi.json` e os logs JSON estruturados com `requestId`.
