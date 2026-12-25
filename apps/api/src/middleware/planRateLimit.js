import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { resolvePlanPolicy } from "../services/developerAppService.js";

const windowMs = 60 * 1000;

const baseOptions = {
  windowMs,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Limite de requisições excedido. Tente mais tarde.",
    data: null,
  },
  keyGenerator: (req) => {
    const userId = req.user?.userId ?? req.user?.id;
    return userId ? `user:${userId}` : `ip:${ipKeyGenerator(req.ip)}`;
  },
};

const limiters = new Map();

function getLimiterForPlan(plan, maxLimit) {
  const key = `${plan}:${maxLimit}`;
  if (!limiters.has(key)) {
    limiters.set(
      key,
      rateLimit({
        ...baseOptions,
        max: maxLimit,
      })
    );
  }
  return limiters.get(key);
}

export default async function planRateLimit(req, res, next) {
  const plan = req.apiClient?.plan ?? req.user?.plan ?? "FREE";
  const policy = await resolvePlanPolicy(plan);
  const limiter = getLimiterForPlan(plan, policy.requestsPerMinute || 60);
  return limiter(req, res, next);
}
