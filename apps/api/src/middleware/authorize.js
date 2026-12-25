import { errorResponse } from "../utils/httpResponse.js";

export default function authorize(allowedPlans = [], requiredScopes = []) {
  const allowed = new Set(allowedPlans);

  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, {
        statusCode: 401,
        message: "Não autenticado",
        code: "UNAUTHENTICATED",
      });
    }

    const plan = req.user.plan;

    if (allowed.size > 0 && !allowed.has(plan)) {
      return errorResponse(res, {
        statusCode: 403,
        message: "Acesso negado para o seu plano",
        code: "FORBIDDEN_PLAN",
      });
    }

    if (requiredScopes.length > 0 && plan !== "ADMIN") {
      const scopes = new Set(req.authContext?.scopes || req.apiClient?.scopes || []);
      if (!scopes.has("*")) {
        const missing = requiredScopes.filter((s) => !scopes.has(s));
        if (missing.length > 0) {
          return errorResponse(res, {
            statusCode: 403,
            message: `Permissão insuficiente. Escopos necessários: ${missing.join(", ")}`,
            code: "INSUFFICIENT_SCOPE",
          });
        }
      }
    }

    return next();
  };
}
