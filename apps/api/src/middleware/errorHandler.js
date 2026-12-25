import logger from "../config/logger.js";
import { getEnvConfig } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { errorResponse } from "../utils/httpResponse.js";

export function notFoundHandler(req, res) {
  return errorResponse(res, {
    statusCode: 404,
    message: "Rota não encontrada",
    code: "ROUTE_NOT_FOUND",
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const config = getEnvConfig();

  if (err instanceof AppError) {
    return errorResponse(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  // Malformed JSON body
  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return errorResponse(res, {
      statusCode: 400,
      message: "Corpo JSON inválido ou malformado.",
      code: "INVALID_JSON",
    });
  }

  // CORS origin rejection
  if (err?.code === "CORS_ORIGIN_FORBIDDEN" || err?.message === "Origem não permitida por CORS") {
    return errorResponse(res, {
      statusCode: 403,
      message: "Origem não permitida por CORS.",
      code: "CORS_FORBIDDEN",
    });
  }

  // Prisma known request errors
  if (err?.code === "P2025") {
    return errorResponse(res, {
      statusCode: 404,
      message: "Registo não encontrado.",
      code: "RECORD_NOT_FOUND",
    });
  }

  if (err?.code === "P2002") {
    return errorResponse(res, {
      statusCode: 409,
      message: "Conflito: registo duplicado.",
      code: "UNIQUE_CONSTRAINT",
    });
  }

  logger.error("unhandled_error", {
    requestId: req.requestId,
    errorName: err?.name,
    errorMessage: err?.message,
    stack: config.isProduction ? undefined : err?.stack,
  });

  const statusCode = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;

  return errorResponse(res, {
    statusCode,
    message: config.isProduction && statusCode >= 500 ? "Erro interno no servidor" : err?.message || "Erro interno no servidor",
    code: "INTERNAL_ERROR",
  });
}
