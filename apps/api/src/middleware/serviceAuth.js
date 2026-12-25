import { getEnvConfig } from "../config/env.js";
import { errorResponse } from "../utils/httpResponse.js";
import { parseBearerAuth } from "./auth.js";
import { resolveApiKey } from "./apiKey.js";

export default async function serviceAuth(req, res, next) {
  try {
    const { serviceAuthMode } = getEnvConfig();
    const bearer = parseBearerAuth(req);

    if (bearer.internalError) {
      return errorResponse(res, {
        statusCode: 500,
        message: bearer.internalError,
        code: "AUTH_CONFIG_ERROR",
      });
    }

    if (bearer.provided && bearer.error) {
      return errorResponse(res, {
        statusCode: 401,
        message: bearer.error,
        code: "INVALID_TOKEN",
      });
    }

    if (bearer.provided) {
      req.authContext = bearer.authContext;
      req.user = bearer.user;
    }

    const hasApiKeyHeader = Boolean(req.headers["x-api-key"]);
    let apiKeyResult = { provided: false };

    if (hasApiKeyHeader || serviceAuthMode === "both") {
      apiKeyResult = await resolveApiKey(req);
      if (apiKeyResult.error) {
        return errorResponse(res, {
          statusCode: apiKeyResult.statusCode,
          message: apiKeyResult.error,
          code: apiKeyResult.code,
        });
      }
      if (apiKeyResult.provided) {
        req.apiClient = apiKeyResult.apiClient;
      }
    }

    if (serviceAuthMode === "both") {
      if (!bearer.provided) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Token de autenticação não fornecido",
          code: "MISSING_TOKEN",
        });
      }
      if (!apiKeyResult.provided) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Acesso não autorizado. Header X-API-Key não fornecido.",
          code: "MISSING_API_KEY",
        });
      }
    } else if (serviceAuthMode === "either") {
      if (!bearer.provided && !apiKeyResult.provided) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Autenticação necessária. Forneça Authorization (Bearer) ou X-API-Key.",
          code: "AUTHENTICATION_REQUIRED",
        });
      }
    }

    // Ensure req.authContext exists when authenticated solely via X-API-Key
    if (!req.authContext && req.apiClient) {
      req.authContext = {
        type: "api_key",
        appId: req.apiClient.appId,
        userId: req.apiClient.userId,
        clientId: req.apiClient.clientId,
        plan: req.apiClient.plan ?? "FREE",
        scopes: Array.isArray(req.apiClient.scopes) ? req.apiClient.scopes : ["read:services"],
      };
      req.user = {
        id: req.apiClient.userId,
        userId: req.apiClient.userId,
        plan: req.apiClient.plan ?? "FREE",
        email: null,
      };
    }

    return next();
  } catch {
    return errorResponse(res, {
      statusCode: 500,
      message: "Erro interno na autenticação do serviço",
      code: "SERVICE_AUTH_ERROR",
    });
  }
}
