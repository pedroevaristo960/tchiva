export function buildOpenApiSpec({ version = "2.0.0" } = {}) {
  return {
    openapi: "3.0.3",
    info: {
      title: "Tchiva API — Catálogo e Descoberta de Serviços Públicos",
      version,
      description:
        "API de produção para pesquisa, descoberta, consulta e governança de qualidade de serviços públicos em Angola.",
    },
    servers: [
      {
        url: "/",
        description: "Servidor atual",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
        ApiKeyAuth: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
        },
      },
      schemas: {
        StandardResponse: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["success", "error"] },
            message: { type: "string" },
            data: { nullable: true },
            meta: { type: "object", nullable: true },
          },
        },
        PaginationMeta: {
          type: "object",
          properties: {
            page: { type: "integer" },
            limit: { type: "integer" },
            total: { type: "integer" },
            totalPages: { type: "integer" },
            hasNext: { type: "boolean" },
            hasPrev: { type: "boolean" },
          },
        },
      },
    },
    paths: {
      "/health": {
        get: {
          tags: ["Operação"],
          summary: "Liveness check da API",
          responses: { 200: { description: "API operacional" } },
        },
      },
      "/ready": {
        get: {
          tags: ["Operação"],
          summary: "Readiness check (catálogo + PostgreSQL)",
          responses: {
            200: { description: "API pronta para servir pedidos" },
            503: { description: "Dependência indisponível" },
          },
        },
      },
      "/openapi.json": {
        get: {
          tags: ["Documentação"],
          summary: "Especificação OpenAPI 3.0.3 em JSON",
          responses: { 200: { description: "Especificação OpenAPI" } },
        },
      },
      "/docs": {
        get: {
          tags: ["Documentação"],
          summary: "Página HTML resumida da documentação",
          responses: { 200: { description: "Documento HTML" } },
        },
      },
      "/services": {
        get: {
          tags: ["Serviços"],
          summary: "Listar serviços publicáveis com filtros combinados e paginação",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          parameters: [
            { name: "q", in: "query", schema: { type: "string", minLength: 2, maxLength: 100 } },
            { name: "domain", in: "query", schema: { type: "string" } },
            { name: "module", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "subcategory", in: "query", schema: { type: "string" } },
            { name: "province", in: "query", schema: { type: "string" } },
            { name: "online", in: "query", schema: { type: "boolean" } },
            { name: "verifiedOnly", in: "query", schema: { type: "boolean" } },
            {
              name: "verificationStatus",
              in: "query",
              schema: {
                type: "string",
                enum: ["verified", "pending_validation", "needs_review", "rejected", "unverified"],
              },
            },
            { name: "availableNow", in: "query", schema: { type: "boolean" } },
            { name: "day", in: "query", schema: { type: "string", enum: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] } },
            { name: "time", in: "query", schema: { type: "string", example: "10:30" } },
            {
              name: "sort",
              in: "query",
              schema: {
                type: "string",
                enum: ["relevance", "verification", "name_asc", "name_desc", "cost_asc", "cost_desc", "updated_desc"],
              },
            },
            { name: "page", in: "query", schema: { type: "integer", default: 1, minimum: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, minimum: 1, maximum: 100 } },
          ],
          responses: {
            200: { description: "Lista paginada de serviços" },
            400: { description: "Parâmetros inválidos" },
            401: { description: "Não autenticado" },
          },
        },
      },
      "/search": {
        get: {
          tags: ["Serviços"],
          summary: "Pesquisar e filtrar serviços por termo e/ou facetas",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          parameters: [
            { name: "q", in: "query", schema: { type: "string" } },
            { name: "domain", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "province", in: "query", schema: { type: "string" } },
            { name: "online", in: "query", schema: { type: "boolean" } },
            { name: "availableNow", in: "query", schema: { type: "boolean" } },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          ],
          responses: {
            200: { description: "Resultados da pesquisa" },
            400: { description: "Parâmetros inválidos" },
            401: { description: "Não autenticado" },
          },
        },
      },
      "/services/{id}": {
        get: {
          tags: ["Serviços"],
          summary: "Obter detalhes completos de um serviço por ID ou external_id",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: { description: "Detalhes do serviço" },
            404: { description: "Serviço não encontrado ou não publicável" },
          },
        },
      },
      "/services/{module}": {
        get: {
          tags: ["Serviços"],
          summary: "Listar serviços publicáveis de um módulo específico com paginação e filtros",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          parameters: [
            { name: "module", in: "path", required: true, schema: { type: "string" } },
            { name: "page", in: "query", schema: { type: "integer", default: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20 } },
          ],
          responses: {
            200: { description: "Lista paginada de serviços do módulo" },
            404: { description: "Módulo não encontrado" },
          },
        },
      },
      "/services/{module}/{id}": {
        get: {
          tags: ["Serviços"],
          summary: "Obter detalhes completos de um serviço num módulo específico",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          parameters: [
            { name: "module", in: "path", required: true, schema: { type: "string" } },
            { name: "id", in: "path", required: true, schema: { type: "string" } },
          ],
          responses: {
            200: { description: "Detalhes do serviço" },
            404: { description: "Módulo ou serviço não encontrado" },
          },
        },
      },
      "/categories": {
        get: {
          tags: ["Catálogo"],
          summary: "Listar categorias canónicas, subcategorias e contagens",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          responses: { 200: { description: "Lista de categorias" } },
        },
      },
      "/modules": {
        get: {
          tags: ["Catálogo"],
          summary: "Listar domínios/módulos disponíveis e totais",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          responses: { 200: { description: "Lista de módulos" } },
        },
      },
      "/provinces": {
        get: {
          tags: ["Catálogo"],
          summary: "Listar províncias e quantidade de serviços disponíveis",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          responses: { 200: { description: "Lista de províncias" } },
        },
      },
      "/locations": {
        get: {
          tags: ["Catálogo"],
          summary: "Listar centros e locais referenciados",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          responses: { 200: { description: "Lista de locais referenciados" } },
        },
      },
      "/quality": {
        get: {
          tags: ["Qualidade de Dados"],
          summary: "Consultar relatório real de qualidade, completude e verificação do catálogo",
          security: [{ BearerAuth: [] }, { ApiKeyAuth: [] }],
          responses: { 200: { description: "Métricas reais de qualidade dos dados" } },
        },
      },
      "/auth/register": {
        post: {
          tags: ["Autenticação"],
          summary: "Registar novo utilizador",
          responses: {
            201: { description: "Utilizador criado" },
            400: { description: "Erro de validação" },
            409: { description: "Email já cadastrado" },
          },
        },
      },
      "/auth/login": {
        post: {
          tags: ["Autenticação"],
          summary: "Autenticar utilizador e criar aplicação default no primeiro login",
          responses: {
            200: { description: "Token JWT + dados de onboarding" },
            401: { description: "Credenciais inválidas" },
          },
        },
      },
      "/auth/oauth/token": {
        post: {
          tags: ["Autenticação"],
          summary: "Emitir ou renovar token OAuth machine-to-machine",
          responses: {
            200: { description: "Access token emitido" },
            400: { description: "Grant inválido" },
            401: { description: "Credenciais inválidas" },
          },
        },
      },
      "/auth/whoami": {
        get: {
          tags: ["Autenticação"],
          summary: "Obter utilizador e plano autenticados no token",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Dados do utilizador autenticado" } },
        },
      },
      "/auth/pro-area": {
        get: {
          tags: ["Autenticação"],
          summary: "Área restrita a planos PRO, PREMIUM e ADMIN",
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: "Acesso permitido" },
            403: { description: "Plano insuficiente" },
          },
        },
      },
      "/auth/developer/credentials": {
        get: {
          tags: ["Developer"],
          summary: "Consultar resumo das credenciais da aplicação",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Resumo da aplicação" } },
        },
      },
      "/auth/developer/rotate-api-key": {
        post: {
          tags: ["Developer"],
          summary: "Revogar API key ativa e gerar nova chave",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Nova API key gerada" } },
        },
      },
      "/auth/developer/rotate-client-secret": {
        post: {
          tags: ["Developer"],
          summary: "Gerar novo client_secret da aplicação",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Novo client_secret gerado" } },
        },
      },
      "/auth/upgrade/pro": {
        post: {
          tags: ["Developer"],
          summary: "Atualizar conta e aplicação para plano PRO",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Upgrade efetuado" } },
        },
      },
      "/users": {
        get: {
          tags: ["Administração"],
          summary: "Listar utilizadores (ADMIN)",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Lista de utilizadores" } },
        },
      },
      "/users/{id}": {
        get: {
          tags: ["Administração"],
          summary: "Obter utilizador por UUID (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Utilizador encontrado" }, 404: { description: "Não encontrado" } },
        },
        put: {
          tags: ["Administração"],
          summary: "Atualizar utilizador por UUID (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Utilizador atualizado" } },
        },
        delete: {
          tags: ["Administração"],
          summary: "Excluir utilizador por UUID (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Utilizador excluído" } },
        },
      },
      "/admin/apps/{appId}/block": {
        patch: {
          tags: ["Administração"],
          summary: "Suspender aplicação e revogar chaves ativas (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "appId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Aplicação bloqueada" } },
        },
      },
      "/admin/apps/{appId}/unblock": {
        patch: {
          tags: ["Administração"],
          summary: "Reativar aplicação suspensa (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "appId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Aplicação reativada" } },
        },
      },
      "/admin/apps/{appId}/revoke-keys": {
        post: {
          tags: ["Administração"],
          summary: "Revogar todas as API keys ativas de uma aplicação (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "appId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Chaves revogadas" } },
        },
      },
      "/admin/users/{userId}/plan": {
        patch: {
          tags: ["Administração"],
          summary: "Alterar plano de um utilizador (ADMIN)",
          security: [{ BearerAuth: [] }],
          parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: { 200: { description: "Plano atualizado" } },
        },
      },
      "/admin/usage": {
        get: {
          tags: ["Administração"],
          summary: "Consultar logs de utilização da API (ADMIN)",
          security: [{ BearerAuth: [] }],
          responses: { 200: { description: "Logs de utilização" } },
        },
      },
      "/admin/quarantine": {
        get: {
          tags: ["Administração"],
          summary: "Consultar registos e campos isolados em quarentena (ADMIN)",
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: "Registos em quarentena" },
            403: { description: "Acesso exclusivo ADMIN" },
          },
        },
      },
    },
  };
}
