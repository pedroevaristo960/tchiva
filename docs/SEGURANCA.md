# Segurança e Autenticação — Tchiva

---

## 1. Limites de Confiança

- **Catálogo (`apps/api/data/processed`):** dados públicos versionados; não devem conter segredos nem dados pessoais privados.
- **PostgreSQL:** armazena dados operacionais sensíveis (`User`, `App`, `ApiKey`, `PlanPolicy`, `UsageLog`). Proteja acessos de rede e backups.
- **Credenciais:** tokens JWT, `client_secret` e `X-API-Key` nunca devem ser commitados em Git, expostos em URLs, logs ou variáveis `NEXT_PUBLIC_*`.

---

## 2. Modos de Autenticação do Catálogo (`SERVICE_AUTH_MODE`)

| Valor | Comportamento |
| --- | --- |
| `either` *(padrão)* | Aceita um Bearer JWT válido **ou** uma `X-API-Key` válida (ou ambos da mesma app). |
| `both` | Exige Bearer JWT **e** `X-API-Key` válidos pertencentes à mesma aplicação. |
| `public` | Permite leitura pública do catálogo sem credencial; se credenciais forem enviadas, continuam a ser validadas. |

### Proteção de API Keys no Browser (`API_KEY_EXPOSURE_MODE`)

- **`proxy` (padrão recomendado):** bloqueia com HTTP `403` pedidos que contenham o header `Origin` (vindos de browsers) e enviem `X-API-Key`. Obriga a que a chave seja usada apenas no servidor (como faz `apps/web`).
- **`public`:** permite `X-API-Key` a partir de browsers — usar apenas conscientemente com chaves de privilégio mínimo.

### Rotas Privadas e Administrativas

- Rotas `/auth/developer/*`, `/auth/whoami`, `/users/*` e `/admin/*` exigem `Authorization: Bearer <JWT>`.
- Refresh tokens são explicitamente rejeitados como bearer tokens de acesso.
- `POST /auth/oauth/token` com `refresh_token` valida o estado atual da app no PostgreSQL em tempo real.
- Rotas `/admin/*` e `/users/*` exigem perfil `ADMIN` e aplicam `Cache-Control: no-store`.
- Bloqueio de app, revogação de chaves e rotação invalidam imediatamente a cache de credenciais em memória.

---

## 3. Requisitos de Produção

- Defina `JWT_SECRET` aleatório com pelo menos 16 caracteres (a API rejeita segredos fracos ou de exemplo em `NODE_ENV=production`).
- Configure `FRONTEND_ORIGINS` com as origens exatas autorizadas.
- Ative `TRUST_PROXY=true` apenas quando a API estiver atrás de um reverse proxy confiável com TLS.
- Mantenha `API_KEY_EXPOSURE_MODE=proxy` e evite `SERVICE_AUTH_MODE=public` quando pretender controlo de acesso estrito.
- Em caso de exposição de credenciais, execute rotação imediata (`POST /auth/developer/rotate-api-key` / `rotate-client-secret`) ou revogação administrativa (`POST /admin/apps/:appId/revoke-keys`).

---

## 4. Divulgação Responsável

Para reportar vulnerabilidades de segurança, consulte [SECURITY.md](../SECURITY.md).
