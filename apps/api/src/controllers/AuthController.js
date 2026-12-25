import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { getEnvConfig } from "../config/env.js";
import logger from "../config/logger.js";
import {
  getActiveClientByClientId,
  getAppById,
} from "../services/developerAppService.js";
import { errorResponse, successResponse } from "../utils/httpResponse.js";

export default class AuthController {
  async oauthToken(req, res) {
    const { grant_type, client_id, client_secret, refresh_token } = req.body || {};
    const { jwtSecret } = getEnvConfig();

    if (!jwtSecret) {
      logger.error("missing_jwt_secret", { requestId: req.requestId });
      return errorResponse(res, {
        statusCode: 500,
        message: "Erro interno",
        code: "AUTH_CONFIG_ERROR",
      });
    }

    try {
      if (grant_type === "refresh_token") {
        if (!refresh_token || typeof refresh_token !== "string") {
          return errorResponse(res, {
            statusCode: 400,
            message: "refresh_token obrigatório",
            code: "MISSING_REFRESH_TOKEN",
          });
        }

        let decoded;
        try {
          decoded = jwt.verify(refresh_token, jwtSecret);
        } catch {
          return errorResponse(res, {
            statusCode: 401,
            message: "refresh_token inválido ou expirado",
            code: "INVALID_REFRESH_TOKEN",
          });
        }

        if (decoded.type !== "refresh" || !decoded.appId) {
          return errorResponse(res, {
            statusCode: 401,
            message: "Token fornecido não é um refresh_token válido",
            code: "INVALID_TOKEN_TYPE",
          });
        }

        // Always re-check live app status, plan, and scopes from DB
        const app = await getAppById(decoded.appId);
        if (!app) {
          return errorResponse(res, {
            statusCode: 401,
            message: "Aplicação não encontrada",
            code: "APP_NOT_FOUND",
          });
        }

        if (app.status !== "ACTIVE") {
          return errorResponse(res, {
            statusCode: 403,
            message: "Aplicação bloqueada ou revogada",
            code: "APP_BLOCKED",
          });
        }

        const newAccessToken = jwt.sign(
          {
            appId: app.id,
            clientId: app.clientId,
            userId: app.userId,
            plan: app.plan,
            scopes: app.scopes,
            type: "machine",
          },
          jwtSecret,
          { expiresIn: "1h" }
        );

        return successResponse(res, {
          message: "Token renovado com sucesso",
          data: {
            access_token: newAccessToken,
            token_type: "Bearer",
            expires_in: 3600,
          },
        });
      }

      if (grant_type !== "client_credentials") {
        return errorResponse(res, {
          statusCode: 400,
          message: "grant_type inválido",
          code: "INVALID_GRANT_TYPE",
        });
      }

      if (!client_id || !client_secret) {
        return errorResponse(res, {
          statusCode: 400,
          message: "client_id e client_secret obrigatórios",
          code: "MISSING_CLIENT_CREDENTIALS",
        });
      }

      const client = await getActiveClientByClientId(String(client_id).trim());

      if (!client) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Credenciais inválidas",
          code: "INVALID_CREDENTIALS",
        });
      }

      if (client.status !== "ACTIVE") {
        return errorResponse(res, {
          statusCode: 403,
          message: "Aplicação bloqueada",
          code: "APP_BLOCKED",
        });
      }

      const validSecret = await bcrypt.compare(String(client_secret), client.client_secret_hash);

      if (!validSecret) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Credenciais inválidas",
          code: "INVALID_CREDENTIALS",
        });
      }

      const accessToken = jwt.sign(
        {
          appId: client.id,
          clientId: client.client_id,
          userId: client.user_id,
          plan: client.plan,
          scopes: client.scopes,
          type: "machine",
        },
        jwtSecret,
        { expiresIn: "1h" }
      );

      const signedRefreshToken = jwt.sign(
        {
          appId: client.id,
          clientId: client.client_id,
          userId: client.user_id,
          type: "refresh",
        },
        jwtSecret,
        { expiresIn: "7d" }
      );

      return successResponse(res, {
        message: "Token gerado com sucesso",
        data: {
          access_token: accessToken,
          refresh_token: signedRefreshToken,
          token_type: "Bearer",
          expires_in: 3600,
        },
      });
    } catch (error) {
      logger.error("oauth_token_error", {
        requestId: req.requestId,
        errorMessage: error.message,
      });

      return errorResponse(res, {
        statusCode: 500,
        message: "Erro interno na autenticação",
        code: "OAUTH_INTERNAL_ERROR",
      });
    }
  }
}
