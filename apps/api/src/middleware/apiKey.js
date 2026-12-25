import crypto from "crypto";
import prisma from "../config/db.js";
import { getEnvConfig } from "../config/env.js";
import { getActiveClientByClientId } from "../services/developerAppService.js";
import { errorResponse } from "../utils/httpResponse.js";

export async function resolveApiKey(req) {
  const config = getEnvConfig();
  const isBrowserRequest = Boolean(req.headers.origin);

  if (config.apiKeyExposureMode === "proxy" && isBrowserRequest) {
    return {
      provided: true,
      statusCode: 403,
      code: "BROWSER_API_KEY_BLOCKED",
      error: "Acesso direto do navegador bloqueado para proteger a API key. Use um backend proxy (BFF).",
    };
  }

  const apiKey = req.headers["x-api-key"];
  if (!apiKey || typeof apiKey !== "string" || !apiKey.trim()) {
    return { provided: false };
  }

  const keyHash = crypto.createHash("sha256").update(apiKey.trim()).digest("hex");
  const keyRecord = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: {
      app: true,
    },
  });

  if (!keyRecord || keyRecord.status !== "ACTIVE") {
    return {
      provided: true,
      statusCode: 401,
      code: "INVALID_API_KEY",
      error: "Chave de API inválida.",
    };
  }

  if (keyRecord.app.status !== "ACTIVE") {
    return {
      provided: true,
      statusCode: 403,
      code: "APP_SUSPENDED",
      error: "Aplicação bloqueada. Contacte o suporte.",
    };
  }

  if (req.authContext?.type === "machine" && req.authContext?.appId !== keyRecord.appId) {
    return {
      provided: true,
      statusCode: 401,
      code: "CREDENTIAL_MISMATCH",
      error: "Token e API Key não pertencem à mesma aplicação.",
    };
  }

  return {
    provided: true,
    apiClient: {
      appId: keyRecord.app.id,
      userId: keyRecord.app.userId,
      plan: keyRecord.app.plan,
      status: keyRecord.app.status,
      scopes: keyRecord.app.scopes,
      clientId: keyRecord.app.clientId,
      apiKeyPrefix: keyRecord.keyPrefix,
    },
  };
}

export default async function apiKeyAuth(req, res, next) {
  try {
    const resolved = await resolveApiKey(req);
    if (!resolved.provided) {
      return errorResponse(res, {
        statusCode: 401,
        message: "Acesso não autorizado. Header X-API-Key não fornecido.",
        code: "MISSING_API_KEY",
      });
    }

    if (resolved.error) {
      return errorResponse(res, {
        statusCode: resolved.statusCode,
        message: resolved.error,
        code: resolved.code,
      });
    }

    req.apiClient = resolved.apiClient;
    return next();
  } catch {
    return errorResponse(res, {
      statusCode: 500,
      message: "Erro interno ao validar API key",
      code: "API_KEY_ERROR",
    });
  }
}

export async function getClientById(clientId) {
  return getActiveClientByClientId(clientId);
}
