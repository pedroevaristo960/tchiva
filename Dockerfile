# syntax=docker/dockerfile:1
#
# Imagem Docker principal do Tchiva (multi-target)
#
# Targets disponíveis:
#   - api    : apenas a Tchiva API (Express 5 + Prisma + catálogo)
#   - web    : apenas o frontend Tchiva (Next.js 16 standalone)
#   - tchiva : imagem principal combinada (API + Web no mesmo contentor; requer PostgreSQL externo)
#
# Exemplos:
#   docker build -t tchiva:latest .                     # imagem principal (target tchiva)
#   docker build --target api -t tchiva-api:latest .    # apenas API
#   docker build --target web -t tchiva-web:latest .    # apenas Web

# ==============================================================================
# Stage 1: Dependências e build da API
# ==============================================================================
FROM node:24-slim AS api-build
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app/api

COPY apps/api/package.json apps/api/package-lock.json ./
COPY apps/api/prisma ./prisma
RUN npm ci --no-audit --no-fund && npx prisma generate

COPY apps/api/data ./data
COPY apps/api/schemas ./schemas
COPY apps/api/src ./src

# ==============================================================================
# Stage 2: Build do Frontend (Next.js standalone)
# ==============================================================================
FROM node:24-slim AS web-build
WORKDIR /app/web
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
RUN npm install -g pnpm@10.33.2

COPY apps/web/package.json apps/web/pnpm-lock.yaml apps/web/pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY apps/web ./
# Lida no build: gravada nos URLs canónicos, Open Graph e sitemap.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN pnpm build

# ==============================================================================
# Target: api (serviço isolado da Tchiva API)
# ==============================================================================
FROM api-build AS api
ENV NODE_ENV=production PORT=4000
USER node
EXPOSE 4000
HEALTHCHECK --interval=5s --timeout=3s --start-period=30s --retries=10 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node src/server.js"]

# ==============================================================================
# Target: web (serviço isolado do Tchiva Web)
# ==============================================================================
FROM node:24-slim AS web
WORKDIR /app/web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=web-build --chown=node:node /app/web/.next/standalone ./
COPY --from=web-build --chown=node:node /app/web/.next/static ./.next/static
COPY --from=web-build --chown=node:node /app/web/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --start-period=15s --retries=10 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/robots.txt').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]

# ==============================================================================
# Target padrão: tchiva (imagem principal — API + Web)
# ==============================================================================
FROM node:24-slim AS tchiva
LABEL org.opencontainers.image.title="Tchiva" \
      org.opencontainers.image.description="Plataforma de pesquisa, descoberta e governação de serviços públicos em Angola" \
      org.opencontainers.image.source="https://github.com/pedroevaristo960/tchiva" \
      org.opencontainers.image.licenses="MIT"

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY --from=api-build --chown=node:node /app/api ./api
COPY --from=web-build --chown=node:node /app/web/.next/standalone ./web
COPY --from=web-build --chown=node:node /app/web/.next/static ./web/.next/static
COPY --from=web-build --chown=node:node /app/web/public ./web/public
COPY --chown=node:node docker/entrypoint.sh /usr/local/bin/tchiva-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/tchiva-entrypoint.sh && chmod +x /usr/local/bin/tchiva-entrypoint.sh

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    API_PORT=4000 \
    TCHIVA_API_URL=http://127.0.0.1:4000

USER node
EXPOSE 3000 4000
HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=10 \
  CMD ["node", "-e", "Promise.all([fetch('http://127.0.0.1:' + (process.env.API_PORT || 4000) + '/ready'), fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/robots.txt')]).then((rs) => process.exit(rs.every((r) => r.ok) ? 0 : 1), () => process.exit(1))"]
ENTRYPOINT ["/usr/local/bin/tchiva-entrypoint.sh"]
