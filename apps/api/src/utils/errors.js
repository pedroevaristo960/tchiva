export class AppError extends Error {
  constructor(message, statusCode = 500, { code = "INTERNAL_ERROR", details = null } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Requisição inválida", details = null, code = "BAD_REQUEST") {
    super(message, 400, { code, details });
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Não autorizado", code = "UNAUTHORIZED") {
    super(message, 401, { code });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Acesso negado", code = "FORBIDDEN") {
    super(message, 403, { code });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado", code = "NOT_FOUND") {
    super(message, 404, { code });
  }
}

export class ConflictError extends AppError {
  constructor(message = "Conflito de dados", code = "CONFLICT") {
    super(message, 409, { code });
  }
}
