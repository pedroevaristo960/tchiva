import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "crypto";

process.env.JWT_SECRET = "test-secret-with-safe-length-12345";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://test:test@localhost:5432/test";
process.env.DIRECT_URL = process.env.DIRECT_URL || "postgresql://test:test@localhost:5432/test";
process.env.NODE_ENV = "test";

const { createApp } = await import("../src/app.js");
const { loadDataRepository } = await import("../src/config/dataLoader.js");
const { default: prisma } = await import("../src/config/db.js");

prisma.planPolicy.findUnique = async ({ where }) => ({
  plan: where.plan,
  requestsPerMinute: where.plan === "PRO" ? 5000 : 10000,
  scopes: ["read:services"],
  isActive: true,
});

const dataRepository = await loadDataRepository({ dataPath: "./data", validateSchema: true });
const app = createApp({ dataRepository });

const userToken = jwt.sign(
  { userId: "11111111-1111-4111-8111-111111111111", plan: "PRO", scopes: ["read:services"], type: "user" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

const adminToken = jwt.sign(
  { userId: "22222222-2222-4222-8222-222222222222", plan: "ADMIN", scopes: ["*"], type: "user" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

const refreshToken = jwt.sign(
  { appId: "33333333-3333-4333-8333-333333333333", userId: "11111111-1111-4111-8111-111111111111", type: "refresh" },
  process.env.JWT_SECRET,
  { expiresIn: "7d" }
);

test("operational endpoints (/health, /ready, /openapi.json, /docs, 404, bad JSON, CORS)", async () => {
  const health = await request(app).get("/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.status, "success");
  assert.ok(health.headers["x-request-id"]);

  // Mock DB failure on /ready -> 503
  const originalQueryRaw = prisma.$queryRaw;
  prisma.$queryRaw = async () => {
    throw new Error("DB down");
  };
  try {
    const readyDown = await request(app).get("/ready");
    assert.equal(readyDown.status, 503);
    assert.equal(readyDown.body.status, "error");
    assert.equal(readyDown.body.data.db, "down");
    assert.equal(readyDown.body.data.catalog, "up");
  } finally {
    prisma.$queryRaw = originalQueryRaw;
  }

  // Mock DB healthy on /ready -> 200
  prisma.$queryRaw = async () => [{ "?column?": 1 }];
  try {
    const readyUp = await request(app).get("/ready");
    assert.equal(readyUp.status, 200);
    assert.equal(readyUp.body.data.db, "up");
    assert.equal(readyUp.body.data.publishable_services, 69);
  } finally {
    prisma.$queryRaw = originalQueryRaw;
  }

  const openapi = await request(app).get("/openapi.json");
  assert.equal(openapi.status, 200);
  assert.equal(openapi.body.openapi, "3.0.3");
  assert.ok(openapi.body.paths["/services"]);
  assert.ok(openapi.body.paths["/services/{module}"]);
  assert.ok(openapi.body.paths["/admin/quarantine"]);

  const docs = await request(app).get("/docs");
  assert.equal(docs.status, 200);

  const notFound = await request(app).get("/unknown-route");
  assert.equal(notFound.status, 404);
  assert.equal(notFound.body.status, "error");
  assert.equal(notFound.body.meta.code, "ROUTE_NOT_FOUND");

  const badJson = await request(app)
    .post("/auth/login")
    .set("Content-Type", "application/json")
    .send("{invalid");
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.meta.code, "INVALID_JSON");

  const badCors = await request(app)
    .get("/health")
    .set("Origin", "https://evil.example.com");
  assert.equal(badCors.status, 403);
  assert.equal(badCors.body.meta.code, "CORS_FORBIDDEN");
});

test("catalog routes enforce authentication, reject refresh tokens, and protect proxy API keys", async () => {
  const noAuth = await request(app).get("/services");
  assert.equal(noAuth.status, 401);

  const withRefresh = await request(app)
    .get("/services")
    .set("Authorization", `Bearer ${refreshToken}`);
  assert.equal(withRefresh.status, 401);

  const browserApiKey = await request(app)
    .get("/services")
    .set("Origin", "http://localhost:5173")
    .set("X-API-Key", "tchv_fake_key");
  assert.equal(browserApiKey.status, 403);
  assert.equal(browserApiKey.body.meta.code, "BROWSER_API_KEY_BLOCKED");

  // Valid X-API-Key (mocked Prisma lookup + usageLog)
  const testApiKey = "tchv_test_api_key_value";
  const expectedHash = crypto.createHash("sha256").update(testApiKey).digest("hex");
  const origFindUnique = prisma.apiKey.findUnique;
  const origLogCreate = prisma.usageLog.create;
  prisma.apiKey.findUnique = async ({ where }) => {
    if (where.keyHash !== expectedHash) return null;
    return {
      status: "ACTIVE",
      appId: "app-1",
      keyPrefix: "tchv_test_ap",
      app: {
        id: "app-1",
        userId: "user-1",
        plan: "PRO",
        status: "ACTIVE",
        scopes: ["read:services"],
        clientId: "cli_1",
      },
    };
  };
  prisma.usageLog.create = async () => ({ id: "log-1" });

  try {
    const res = await request(app)
      .get("/services?limit=5")
      .set("X-API-Key", testApiKey);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 5);
    assert.equal(res.body.meta.pagination.total, 69);
  } finally {
    prisma.apiKey.findUnique = origFindUnique;
    prisma.usageLog.create = origLogCreate;
  }
});

test("GET /services, /search, /services/:module, and /services/:id support pagination, filters, and exclude quarantined records", async () => {
  // Pagination + default publishable exclusion (69 instead of 72)
  const page1 = await request(app)
    .get("/services?page=1&limit=10")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(page1.status, 200);
  assert.equal(page1.body.data.length, 10);
  assert.equal(page1.body.meta.pagination.total, 69);
  assert.equal(page1.body.meta.pagination.totalPages, 7);
  assert.equal(page1.body.meta.pagination.hasNext, true);
  assert.equal(page1.body.meta.pagination.hasPrev, false);
  // Prioritizes pending_validation before needs_review
  assert.equal(page1.body.data[0].verification.status, "pending_validation");

  // Search with q + domain + online filter
  const search = await request(app)
    .get("/search?q=diploma&domain=education&online=true")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(search.status, 200);
  assert.ok(search.body.data.length >= 1);
  assert.equal(search.body.data[0].id, "AO-SER-010");
  assert.equal(typeof search.body.data[0].relevance_score, "number");

  // Search with filters only (no q)
  const filterOnly = await request(app)
    .get("/search?category=Educação&province=Luanda")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(filterOnly.status, 200);
  assert.equal(filterOnly.body.meta.pagination.total, 6);

  // Availability filter on Saturday morning only returns services with reliable Saturday schedule (e.g., AO-SER-001 BI and 24h services)
  const satOpen = await request(app)
    .get("/services?day=SAT&time=10:00&limit=50")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(satOpen.status, 200);
  const satIds = satOpen.body.data.map((s) => s.id);
  assert.ok(satIds.includes("AO-SER-001"));
  assert.equal(satOpen.body.data.every((s) => s.operating_hours.reliable === true), true);

  // Direct lookup by ID (without module) and by module+ID
  const byId = await request(app)
    .get("/services/AO-SER-001")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(byId.status, 200);
  assert.equal(byId.body.data.id, "AO-SER-001");
  assert.equal(byId.body.data.domain, "identity");

  const byModId = await request(app)
    .get("/services/identity/AO-SER-001")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(byModId.status, 200);
  assert.equal(byModId.body.data.id, "AO-SER-001");

  // Module listing
  const byMod = await request(app)
    .get("/services/education?limit=5")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(byMod.status, 200);
  assert.equal(byMod.body.meta.pagination.total, 6);

  // Quarantined service is hidden from normal consumers (404)
  const hiddenCovid = await request(app)
    .get("/services/AO-SER-HLT-003")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(hiddenCovid.status, 404);

  // Non-admin cannot pass includeUnpublishable=true (403)
  const forbiddenInternal = await request(app)
    .get("/services?includeUnpublishable=true")
    .set("Authorization", `Bearer ${userToken}`);
  assert.equal(forbiddenInternal.status, 403);

  // Admin can inspect all 72 including quarantined
  const adminInternal = await request(app)
    .get("/services?includeUnpublishable=true&activeOnly=false&limit=100")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminInternal.status, 200);
  assert.equal(adminInternal.body.meta.pagination.total, 72);
});

test("metadata endpoints (/categories, /modules, /provinces, /locations, /quality) return real catalog stats", async () => {
  const [cats, mods, provs, locs, quality] = await Promise.all([
    request(app).get("/categories").set("Authorization", `Bearer ${userToken}`),
    request(app).get("/modules").set("Authorization", `Bearer ${userToken}`),
    request(app).get("/provinces").set("Authorization", `Bearer ${userToken}`),
    request(app).get("/locations").set("Authorization", `Bearer ${userToken}`),
    request(app).get("/quality").set("Authorization", `Bearer ${userToken}`),
  ]);

  assert.equal(cats.status, 200);
  assert.equal(cats.body.data.length, 8);
  assert.equal(cats.headers["cache-control"], "public, max-age=300");

  assert.equal(mods.status, 200);
  assert.equal(mods.body.data.length, 8);

  assert.equal(provs.status, 200);
  assert.equal(provs.body.data.length, 18);

  assert.equal(locs.status, 200);
  assert.equal(locs.body.data.length, 28);

  assert.equal(quality.status, 200);
  assert.equal(quality.body.data.summary.publishable_records, 69);
  assert.equal(quality.body.data.by_verification_status.verified, 0);
});
