import crypto from "crypto";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";

const DEFAULT_SCOPES = ["read:services"];
const CACHE_TTL_MS = 30 * 1000;

const clientCache = new Map();
const planPolicyCache = new Map();

function randomToken(size = 24) {
  return crypto.randomBytes(size).toString("hex");
}

function makeClientId(userId) {
  return `cli_${userId.slice(0, 8)}_${randomToken(4)}`;
}

function makeClientSecret() {
  return `sec_${randomToken(16)}`;
}

function makeApiKey() {
  return `tchv_${randomToken(20)}`;
}

function keyPrefix(apiKey) {
  return apiKey.slice(0, 12);
}

function normalizeScopes(scopes) {
  if (!Array.isArray(scopes) || scopes.length === 0) {
    return DEFAULT_SCOPES;
  }

  return [...new Set(scopes.map((scope) => String(scope).trim()).filter(Boolean))];
}

export function invalidateClientCache({ clientId = null, userId = null, appId = null } = {}) {
  if (!clientId && !userId && !appId) {
    clientCache.clear();
    return;
  }
  for (const [key, entry] of clientCache.entries()) {
    const val = entry.value;
    if (
      (clientId && key === clientId) ||
      (userId && val?.user_id === userId) ||
      (appId && val?.id === appId)
    ) {
      clientCache.delete(key);
    }
  }
}

export function invalidatePlanPolicyCache(plan = null) {
  if (!plan) {
    planPolicyCache.clear();
    return;
  }
  planPolicyCache.delete(plan);
}

export function maskCredential(value, visibleChars = 6) {
  if (!value || value.length <= visibleChars) {
    return value;
  }

  return `${value.slice(0, visibleChars)}${"*".repeat(10)}`;
}

export async function getActiveClientByClientId(clientId, { bypassCache = false } = {}) {
  const cached = !bypassCache ? clientCache.get(clientId) : null;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const app = await prisma.app.findUnique({
    where: { clientId },
  });

  if (!app) {
    return null;
  }

  const policy = await resolvePlanPolicy(app.plan);
  const scopes = normalizeScopes(policy?.isActive ? policy.scopes : app.scopes);

  const value = {
    id: app.id,
    client_id: app.clientId,
    client_secret_hash: app.clientSecretHash,
    status: app.status,
    scopes,
    user_id: app.userId,
    plan: app.plan,
  };

  clientCache.set(clientId, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return value;
}

export async function getAppById(appId) {
  const app = await prisma.app.findUnique({
    where: { id: appId },
  });
  if (!app) return null;
  const policy = await resolvePlanPolicy(app.plan);
  return {
    id: app.id,
    clientId: app.clientId,
    userId: app.userId,
    plan: app.plan,
    status: app.status,
    scopes: normalizeScopes(policy?.isActive ? policy.scopes : app.scopes),
  };
}

export async function ensureDefaultAppForUser(user) {
  const existing = await prisma.app.findFirst({
    where: {
      userId: user.id,
      status: {
        not: "REVOKED",
      },
    },
    include: {
      apiKeys: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (existing) {
    if (existing.plan !== user.plan) {
      await prisma.app.update({
        where: { id: existing.id },
        data: { plan: user.plan },
      });
      existing.plan = user.plan;
      invalidateClientCache({ appId: existing.id });
    }

    return {
      app: existing,
      created: false,
      credentials: null,
    };
  }

  const clientId = makeClientId(user.id);
  const clientSecret = makeClientSecret();
  const clientSecretHash = await bcrypt.hash(clientSecret, 10);
  const apiKey = makeApiKey();
  const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex");

  const app = await prisma.app.create({
    data: {
      name: `${user.name} Default App`,
      userId: user.id,
      plan: user.plan,
      clientId,
      clientSecretHash,
      scopes: DEFAULT_SCOPES,
      apiKeys: {
        create: {
          keyHash: apiKeyHash,
          keyPrefix: keyPrefix(apiKey),
          status: "ACTIVE",
        },
      },
    },
    include: {
      apiKeys: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return {
    app,
    created: true,
    credentials: {
      client_id: clientId,
      client_secret: clientSecret,
      api_key: apiKey,
    },
  };
}

export async function rotateApiKey(appId) {
  const apiKey = makeApiKey();
  const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex");

  await prisma.$transaction([
    prisma.apiKey.updateMany({
      where: { appId, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: new Date() },
    }),
    prisma.apiKey.create({
      data: {
        appId,
        keyHash: apiKeyHash,
        keyPrefix: keyPrefix(apiKey),
        status: "ACTIVE",
      },
    }),
  ]);

  invalidateClientCache({ appId });
  return apiKey;
}

export async function rotateClientSecret(appId) {
  const clientSecret = makeClientSecret();
  const clientSecretHash = await bcrypt.hash(clientSecret, 10);

  await prisma.app.update({
    where: { id: appId },
    data: { clientSecretHash },
  });

  invalidateClientCache({ appId });
  return clientSecret;
}

export async function getAppCredentialsSummaryByUserId(userId) {
  const app = await prisma.app.findFirst({
    where: {
      userId,
      status: {
        not: "REVOKED",
      },
    },
    include: {
      apiKeys: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!app) {
    return null;
  }

  return {
    appId: app.id,
    appName: app.name,
    status: app.status,
    plan: app.plan,
    client_id: app.clientId,
    scopes: normalizeScopes(app.scopes),
    active_api_key_prefix: app.apiKeys[0]?.keyPrefix || null,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

export const DEFAULT_PLAN_POLICIES = [
  { plan: "FREE", requestsPerMinute: 60, scopes: ["read:services"] },
  { plan: "PRO", requestsPerMinute: 5000, scopes: ["read:services", "read:analytics"] },
  { plan: "PREMIUM", requestsPerMinute: 10000, scopes: ["read:services", "read:analytics", "write:appointments"] },
  { plan: "ADMIN", requestsPerMinute: 10000, scopes: ["*"] },
];

export async function upsertDefaultPlanPolicies() {
  for (const item of DEFAULT_PLAN_POLICIES) {
    await prisma.planPolicy.upsert({
      where: { plan: item.plan },
      update: {
        requestsPerMinute: item.requestsPerMinute,
        scopes: item.scopes,
        isActive: true,
      },
      create: item,
    });
  }
  invalidatePlanPolicyCache();
}

export async function resolvePlanPolicy(plan) {
  const cached = planPolicyCache.get(plan);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let policy = null;
  try {
    policy = await prisma.planPolicy.findUnique({ where: { plan } });
  } catch {
    policy = null;
  }

  const defaultsMap = Object.fromEntries(DEFAULT_PLAN_POLICIES.map((p) => [p.plan, p]));
  const value = policy?.isActive
    ? policy
    : {
        plan,
        requestsPerMinute: defaultsMap[plan]?.requestsPerMinute || 60,
        scopes: defaultsMap[plan]?.scopes || ["read:services"],
        isActive: true,
      };

  planPolicyCache.set(plan, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return value;
}
