import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../config/db.js";
import { getEnvConfig } from "../config/env.js";
import logger from "../config/logger.js";
import {
  validateEmail,
  validateName,
  validatePassword,
  validateUUID,
} from "../utils/validation.js";
import { successResponse, errorResponse } from "../utils/httpResponse.js";
import {
  ensureDefaultAppForUser,
  getAppCredentialsSummaryByUserId,
  invalidateClientCache,
  resolvePlanPolicy,
  rotateApiKey,
  rotateClientSecret,
} from "../services/developerAppService.js";

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  plan: true,
  createdAt: true,
  updatedAt: true,
};

export default class UserController {
  async getAllUsers(req, res, next) {
    try {
      const users = await prisma.user.findMany({
        select: USER_PUBLIC_SELECT,
        orderBy: { createdAt: "desc" },
      });

      return successResponse(res, {
        message: "Usuários listados com sucesso",
        data: users,
        meta: { total: users.length },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getUserById(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.id, "ID do usuário");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const user = await prisma.user.findUnique({
        where: { id: idCheck.value },
        select: USER_PUBLIC_SELECT,
      });

      if (!user) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Usuário não encontrado!",
          code: "USER_NOT_FOUND",
        });
      }

      return successResponse(res, {
        message: "Usuário encontrado com sucesso",
        data: user,
      });
    } catch (error) {
      return next(error);
    }
  }

  async register(req, res, next) {
    try {
      const { name, email, password } = req.body || {};

      if ([name, email, password].some((field) => !field)) {
        return errorResponse(res, {
          statusCode: 400,
          message: "Todos os campos são obrigatórios!",
          code: "MISSING_FIELDS",
        });
      }

      const nameValidation = validateName(name);
      if (!nameValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: nameValidation.error,
          code: "INVALID_NAME",
        });
      }

      const emailValidation = validateEmail(email);
      if (!emailValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: emailValidation.error,
          code: "INVALID_EMAIL",
        });
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: passwordValidation.error,
          code: "INVALID_PASSWORD",
        });
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: emailValidation.value },
      });

      if (existingUser) {
        return errorResponse(res, {
          statusCode: 409,
          message: "Email já cadastrado!",
          code: "EMAIL_ALREADY_EXISTS",
        });
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = await prisma.user.create({
        data: {
          name: nameValidation.value,
          email: emailValidation.value,
          password: hashedPassword,
        },
        select: USER_PUBLIC_SELECT,
      });

      return successResponse(res, {
        statusCode: 201,
        message: "Usuário cadastrado com sucesso",
        data: newUser,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUser(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.id, "ID do usuário");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const { name, email, password } = req.body || {};
      if (!name && !email && !password) {
        return errorResponse(res, {
          statusCode: 400,
          message: "Envie pelo menos um campo para atualizar!",
          code: "EMPTY_UPDATE",
        });
      }

      const userExists = await prisma.user.findUnique({
        where: { id: idCheck.value },
      });

      if (!userExists) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Usuário não encontrado!",
          code: "USER_NOT_FOUND",
        });
      }

      const data = {};

      if (name) {
        const nameValidation = validateName(name);
        if (!nameValidation.valid) {
          return errorResponse(res, {
            statusCode: 400,
            message: nameValidation.error,
            code: "INVALID_NAME",
          });
        }
        data.name = nameValidation.value;
      }

      if (email) {
        const emailValidation = validateEmail(email);
        if (!emailValidation.valid) {
          return errorResponse(res, {
            statusCode: 400,
            message: emailValidation.error,
            code: "INVALID_EMAIL",
          });
        }

        const existingUser = await prisma.user.findUnique({
          where: { email: emailValidation.value },
        });

        if (existingUser && existingUser.id !== idCheck.value) {
          return errorResponse(res, {
            statusCode: 409,
            message: "Email já cadastrado!",
            code: "EMAIL_ALREADY_EXISTS",
          });
        }

        data.email = emailValidation.value;
      }

      if (password) {
        const passwordValidation = validatePassword(password);
        if (!passwordValidation.valid) {
          return errorResponse(res, {
            statusCode: 400,
            message: passwordValidation.error,
            code: "INVALID_PASSWORD",
          });
        }
        data.password = await bcrypt.hash(password, 10);
      }

      const updatedUser = await prisma.user.update({
        where: { id: idCheck.value },
        data,
        select: USER_PUBLIC_SELECT,
      });

      return successResponse(res, {
        message: "Usuário atualizado com sucesso",
        data: updatedUser,
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteUser(req, res, next) {
    try {
      const idCheck = validateUUID(req.params.id, "ID do usuário");
      if (!idCheck.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: idCheck.error,
          code: "INVALID_UUID",
        });
      }

      const userExists = await prisma.user.findUnique({
        where: { id: idCheck.value },
      });

      if (!userExists) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Usuário não encontrado!",
          code: "USER_NOT_FOUND",
        });
      }

      await prisma.user.delete({
        where: { id: idCheck.value },
      });

      invalidateClientCache({ userId: idCheck.value });

      return successResponse(res, {
        message: "Usuário excluído com sucesso",
        data: null,
      });
    } catch (error) {
      return next(error);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body || {};

      if (!email || !password) {
        return errorResponse(res, {
          statusCode: 400,
          message: "Campos obrigatórios",
          code: "MISSING_CREDENTIALS",
        });
      }

      const emailValidation = validateEmail(email);
      if (!emailValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: emailValidation.error,
          code: "INVALID_EMAIL",
        });
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: passwordValidation.error,
          code: "INVALID_PASSWORD",
        });
      }

      const user = await prisma.user.findUnique({
        where: { email: emailValidation.value },
      });

      if (!user) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Credenciais inválidas",
          code: "INVALID_CREDENTIALS",
        });
      }

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Credenciais inválidas",
          code: "INVALID_CREDENTIALS",
        });
      }

      const { jwtSecret } = getEnvConfig();
      if (!jwtSecret) {
        return errorResponse(res, {
          statusCode: 500,
          message: "Erro interno na autenticação",
          code: "AUTH_CONFIG_ERROR",
        });
      }

      const policy = await resolvePlanPolicy(user.plan);
      const token = jwt.sign(
        {
          userId: user.id,
          plan: user.plan,
          scopes: policy.scopes,
          type: "user",
        },
        jwtSecret,
        { expiresIn: "1h" }
      );

      const onboarding = await ensureDefaultAppForUser(user);

      const developerApp = {
        app_id: onboarding.app.id,
        client_id: onboarding.app.clientId,
        plan: onboarding.app.plan,
        scopes: onboarding.app.scopes,
        api_key_prefix: onboarding.app.apiKeys[0]?.keyPrefix || null,
      };

      return successResponse(res, {
        message: "Login realizado com sucesso",
        data: {
          token,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            plan: user.plan,
          },
          developer_app: developerApp,
          onboarding: {
            app_created: onboarding.created,
            credentials: onboarding.created ? onboarding.credentials : null,
            message: onboarding.created
              ? "Credenciais criadas automaticamente no primeiro login. Guarde o client_secret e api_key."
              : "Aplicação já existente para este utilizador.",
          },
        },
      });
    } catch (error) {
      logger.error("login_error", { requestId: req.requestId, errorMessage: error.message });
      return next(error);
    }
  }

  async getDeveloperCredentials(req, res, next) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return errorResponse(res, {
          statusCode: 401,
          message: "Não autenticado",
          code: "UNAUTHENTICATED",
        });
      }

      const summary = await getAppCredentialsSummaryByUserId(userId);
      if (!summary) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Aplicação não encontrada para este utilizador",
          code: "APP_NOT_FOUND",
        });
      }

      return successResponse(res, {
        message: "Credenciais da aplicação carregadas com sucesso",
        data: summary,
      });
    } catch (error) {
      return next(error);
    }
  }

  async rotateMyApiKey(req, res, next) {
    try {
      const userId = req.user?.userId;
      const app = await prisma.app.findFirst({
        where: { userId, status: { not: "REVOKED" } },
      });

      if (!app) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Aplicação não encontrada",
          code: "APP_NOT_FOUND",
        });
      }

      const newApiKey = await rotateApiKey(app.id);

      return successResponse(res, {
        message: "API key rotacionada com sucesso",
        data: {
          app_id: app.id,
          api_key: newApiKey,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async rotateMyClientSecret(req, res, next) {
    try {
      const userId = req.user?.userId;
      const app = await prisma.app.findFirst({
        where: { userId, status: { not: "REVOKED" } },
      });

      if (!app) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Aplicação não encontrada",
          code: "APP_NOT_FOUND",
        });
      }

      const newClientSecret = await rotateClientSecret(app.id);

      return successResponse(res, {
        message: "Client secret rotacionado com sucesso",
        data: {
          app_id: app.id,
          client_secret: newClientSecret,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async upgradeToPro(req, res, next) {
    try {
      const userId = req.user?.userId;
      const user = await prisma.user.findUnique({ where: { id: userId } });

      if (!user) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Usuário não encontrado",
          code: "USER_NOT_FOUND",
        });
      }

      const policy = await resolvePlanPolicy("PRO");

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: { plan: "PRO" },
      });

      await prisma.app.updateMany({
        where: { userId },
        data: { plan: "PRO", scopes: policy.scopes },
      });

      invalidateClientCache({ userId });

      return successResponse(res, {
        message: "Upgrade para PRO aplicado com sucesso",
        data: {
          user_id: updatedUser.id,
          plan: updatedUser.plan,
          rate_limit_per_minute: policy.requestsPerMinute,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}
