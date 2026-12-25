import jwt from "jsonwebtoken";
import { getEnvConfig } from "../config/env.js";
import { errorResponse } from "../utils/httpResponse.js";

export function parseBearerAuth(req) {
  const authHeader = req.headers.authorization?.trim();
  if (!authHeader) return { provided: false };

  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return { provided: true, error: "Formato inválido. Use Bearer <token>" };
  }

  const { jwtSecret } = getEnvConfig();
  if (!jwtSecret) {
    return { provided: true, internalError: "Erro interno na autenticação" };
  }

  try {
    const payload = jwt.verify(parts[1], jwtSecret);

    // Reject refresh tokens on resource endpoints
    if (payload.type === "refresh") {
      return { provided: true, error: "Refresh token não pode ser usado para autenticação direta." };
    }

    if (payload.type === "machine") {
      return {
        provided: true,
        authContext: {
          type: "machine",
          appId: payload.appId,
          userId: payload.userId,
          clientId: payload.clientId,
          plan: payload.plan ?? "FREE",
          scopes: Array.isArray(payload.scopes) ? payload.scopes : ["read:services"],
        },
        user: {
          id: payload.userId,
          userId: payload.userId,
          plan: payload.plan ?? "FREE",
          email: null,
        },
      };
    }

    const userId = payload.userId ?? payload.id;
    const plan = payload.plan ?? "FREE";
    const defaultScopes = plan === "ADMIN" ? ["*"] : ["read:services"];

    return {
      provided: true,
      authContext: {
        type: "user",
        userId,
        plan,
        scopes: Array.isArray(payload.scopes) ? payload.scopes : defaultScopes,
      },
      user: {
        id: userId,
        userId,
        plan,
        email: payload.email ?? null,
      },
    };
  } catch {
    return { provided: true, error: "Token inválido ou expirado" };
  }
}

export default function auth(req, res, next) {
  const parsed = parseBearerAuth(req);

  if (!parsed.provided) {
    return errorResponse(res, {
      statusCode: 401,
      message: "Token de autenticação não fornecido",
      code: "MISSING_TOKEN",
    });
  }

  if (parsed.internalError) {
    return errorResponse(res, {
      statusCode: 500,
      message: parsed.internalError,
      code: "AUTH_CONFIG_ERROR",
    });
  }

  if (parsed.error) {
    return errorResponse(res, {
      statusCode: 401,
      message: parsed.error,
      code: "INVALID_TOKEN",
    });
  }

  req.authContext = parsed.authContext;
  req.user = parsed.user;
  return next();
}
