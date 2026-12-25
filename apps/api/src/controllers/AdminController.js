import prisma from "../config/db.js";
import {
  invalidateClientCache,
  resolvePlanPolicy,
} from "../services/developerAppService.js";
import { validateUUID } from "../utils/validation.js";
import { successResponse, errorResponse } from "../utils/httpResponse.js";

export default class AdminController {
  async blockApp(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.appId, "ID da aplicação");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const app = await prisma.app.update({
        where: { id: idCheck.value },
        data: { status: "SUSPENDED" },
      });

      await prisma.apiKey.updateMany({
        where: { appId: idCheck.value, status: "ACTIVE" },
        data: { status: "REVOKED", revokedAt: new Date() },
      });

      invalidateClientCache({ appId: idCheck.value });

      return successResponse(res, {
        message: "Aplicação bloqueada e chaves revogadas",
        data: {
          app_id: app.id,
          status: app.status,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async unblockApp(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.appId, "ID da aplicação");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const app = await prisma.app.update({
        where: { id: idCheck.value },
        data: { status: "ACTIVE" },
      });

      invalidateClientCache({ appId: idCheck.value });

      return successResponse(res, {
        message: "Aplicação reativada com sucesso",
        data: {
          app_id: app.id,
          status: app.status,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async setUserPlan(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.userId, "ID do utilizador");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const { plan } = req.body || {};
      const allowedPlans = new Set(["FREE", "PRO", "PREMIUM", "ADMIN"]);

      if (!allowedPlans.has(plan)) {
        return errorResponse(res, {
          statusCode: 400,
          message: "Plano inválido",
          code: "INVALID_PLAN",
        });
      }

      const policy = await resolvePlanPolicy(plan);

      const user = await prisma.user.update({
        where: { id: idCheck.value },
        data: { plan },
      });

      await prisma.app.updateMany({
        where: { userId: idCheck.value },
        data: { plan, scopes: policy.scopes },
      });

      invalidateClientCache({ userId: idCheck.value });

      return successResponse(res, {
        message: "Plano atualizado com sucesso",
        data: {
          user_id: user.id,
          plan: user.plan,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async revokeAppKeys(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.appId, "ID da aplicação");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const appExists = await prisma.app.findUnique({ where: { id: idCheck.value } });
      if (!appExists) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Aplicação não encontrada",
          code: "APP_NOT_FOUND",
        });
      }

      const result = await prisma.apiKey.updateMany({
        where: {
          appId: idCheck.value,
          status: "ACTIVE",
        },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
        },
      });

      invalidateClientCache({ appId: idCheck.value });

      return successResponse(res, {
        message: "Chaves ativas revogadas com sucesso",
        data: {
          app_id: idCheck.value,
          revoked_keys: result.count,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getUsage(req, res, next) {
    try {
      const { appId, limit = "100" } = req.query;
      if (appId) {
        const idCheck = validateUUID(String(appId), "appId");
        if (!idCheck.valid) {
          return errorResponse(res, {
            statusCode: 400,
            message: idCheck.error,
            code: "INVALID_UUID",
          });
        }
      }

      const parsedLimit = Number.parseInt(String(limit), 10);
      const safeLimit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 500) : 100;

      const logs = await prisma.usageLog.findMany({
        where: appId ? { appId: String(appId).trim() } : undefined,
        orderBy: { createdAt: "desc" },
        take: safeLimit,
      });

      return successResponse(res, {
        message: "Logs de uso carregados com sucesso",
        data: logs,
        meta: { total: logs.length, limit: safeLimit },
      });
    } catch (error) {
      return next(error);
    }
  }

  getQuarantine(req, res, next) {
    try {
      const repo = req.app.locals.dataRepository;
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      return successResponse(res, {
        message: "Registos em quarentena carregados com sucesso",
        data: repo.quarantine,
      });
    } catch (error) {
      return next(error);
    }
  }
}
