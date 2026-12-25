#!/bin/sh
set -eu

API_PORT="${API_PORT:-4000}"
WEB_PORT="${PORT:-3000}"

export TCHIVA_API_URL="${TCHIVA_API_URL:-http://127.0.0.1:${API_PORT}}"

echo "[tchiva] A aplicar migrações Prisma na base de dados..."
(cd /app/api && ./node_modules/.bin/prisma migrate deploy)

echo "[tchiva] A iniciar Tchiva API na porta ${API_PORT}..."
(cd /app/api && PORT="${API_PORT}" exec node src/server.js) &
API_PID=$!

cleanup() {
  echo "[tchiva] A encerrar serviços..."
  kill -TERM "${WEB_PID:-}" 2>/dev/null || true
  kill -TERM "${API_PID:-}" 2>/dev/null || true
  wait
}
trap cleanup INT TERM

echo "[tchiva] A aguardar readiness da API em http://127.0.0.1:${API_PORT}/ready..."
ATTEMPTS=0
until node -e "fetch('http://127.0.0.1:' + process.argv[1] + '/ready').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" "${API_PORT}"; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if ! kill -0 "${API_PID}" 2>/dev/null; then
    echo "[tchiva] Erro: o processo da API terminou inesperadamente." >&2
    exit 1
  fi
  if [ "${ATTEMPTS}" -ge 30 ]; then
    echo "[tchiva] Erro: timeout ao aguardar /ready da API." >&2
    kill -TERM "${API_PID}" 2>/dev/null || true
    exit 1
  fi
  sleep 1
done

echo "[tchiva] API pronta. A iniciar Tchiva Web na porta ${WEB_PORT}..."
(cd /app/web && PORT="${WEB_PORT}" HOSTNAME="0.0.0.0" exec node server.js) &
WEB_PID=$!

wait "${API_PID}" "${WEB_PID}"
