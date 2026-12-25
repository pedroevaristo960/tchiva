const REQUIRED_ENV_VARS = ["JWT_SECRET", "DATABASE_URL", "DIRECT_URL"];
const INSECURE_SECRETS = new Set([
  "change-me-with-a-long-random-secret",
  "secret",
  "test-secret",
]);

export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const port = Number.parseInt(process.env.PORT || "3000", 10);
  const dataPath = (process.env.DATA_PATH || "./data").trim();
  const apiKeyExposureMode = (process.env.API_KEY_EXPOSURE_MODE || "proxy").trim().toLowerCase();
  const serviceAuthMode = (process.env.SERVICE_AUTH_MODE || "either").trim().toLowerCase();
  const allowedOrigins = (process.env.FRONTEND_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    isTest: nodeEnv === "test",
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    jwtSecret: process.env.JWT_SECRET || "",
    dataPath,
    apiKeyExposureMode: apiKeyExposureMode === "public" ? "public" : "proxy",
    serviceAuthMode: ["either", "both", "public"].includes(serviceAuthMode) ? serviceAuthMode : "either",
    allowedOrigins,
    trustProxy: process.env.TRUST_PROXY === "true",
    jsonBodyLimit: process.env.JSON_BODY_LIMIT || "100kb",
  };
}

export function validateRequiredEnv() {
  const missing = REQUIRED_ENV_VARS.filter((name) => {
    const value = process.env[name];
    return !value || value.trim() === "";
  });

  const config = getEnvConfig();
  const warnings = [];
  const errors = [];

  if (missing.length > 0) {
    errors.push(`Variáveis de ambiente em falta: ${missing.join(", ")}`);
  }

  if (config.jwtSecret && (config.jwtSecret.length < 16 || INSECURE_SECRETS.has(config.jwtSecret))) {
    if (config.isProduction) {
      errors.push("JWT_SECRET fraco ou placeholder não é permitido em produção.");
    } else {
      warnings.push("JWT_SECRET fraco ou de desenvolvimento detectado.");
    }
  }

  if (config.isProduction && config.allowedOrigins.length === 0) {
    warnings.push("FRONTEND_ORIGINS vazio em produção: chamadas de browser com Origin serão bloqueadas por CORS.");
  }

  return {
    valid: errors.length === 0,
    missing,
    errors,
    warnings,
    config,
  };
}
