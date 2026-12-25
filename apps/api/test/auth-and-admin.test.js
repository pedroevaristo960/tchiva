import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

process.env.JWT_SECRET = "test-secret-with-safe-length-12345";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://test:test@localhost:5432/test";
process.env.DIRECT_URL = process.env.DIRECT_URL || "postgresql://test:test@localhost:5432/test";
process.env.NODE_ENV = "test";

const { createApp } = await import("../src/app.js");
const { loadDataRepository } = await import("../src/config/dataLoader.js");
const { default: prisma } = await import("../src/config/db.js");
const { resolvePlanPolicy, invalidatePlanPolicyCache } = await import("../src/services/developerAppService.js");

const origPlanPolicyFindUnique = prisma.planPolicy.findUnique;
prisma.planPolicy.findUnique = async ({ where }) => ({
  plan: where.plan,
  requestsPerMinute: where.plan === "ADMIN" ? 10000 : 60,
  scopes: where.plan === "ADMIN" ? ["*"] : ["read:services"],
  isActive: true,
});

const dataRepository = await loadDataRepository({ dataPath: "./data", validateSchema: false });
const app = createApp({ dataRepository });

const freeToken = jwt.sign(
  { userId: "11111111-1111-4111-8111-111111111111", plan: "FREE", scopes: ["read:services"], type: "user" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

const adminToken = jwt.sign(
  { userId: "22222222-2222-4222-8222-222222222222", plan: "ADMIN", scopes: ["*"], type: "user" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

test("OAuth token endpoint handles validation, client_credentials, and strict refresh_token validation", async () => {
  const invalidGrant = await request(app)
    .post("/auth/oauth/token")
    .send({ grant_type: "invalid_type" });
  assert.equal(invalidGrant.status, 400);
  assert.equal(invalidGrant.body.status, "error");

  // Reject user/machine token passed as refresh_token
  const wrongTokenType = await request(app)
    .post("/auth/oauth/token")
    .send({ grant_type: "refresh_token", refresh_token: freeToken });
  assert.equal(wrongTokenType.status, 401);
  assert.equal(wrongTokenType.body.meta.code, "INVALID_TOKEN_TYPE");

  const secretHash = await bcrypt.hash("super-secret-value", 4);
  const origAppFindUnique = prisma.app.findUnique;
  const origPolicyFindUnique = prisma.planPolicy.findUnique;
  prisma.planPolicy.findUnique = async () => ({ plan: "PRO", requestsPerMinute: 5000, scopes: ["read:services", "read:analytics"], isActive: true });
  prisma.app.findUnique = async ({ where }) => {
    if (where.clientId === "cli_test_01" || where.id === "44444444-4444-4444-8444-444444444444") {
      return {
        id: "44444444-4444-4444-8444-444444444444",
        clientId: "cli_test_01",
        clientSecretHash: secretHash,
        status: "ACTIVE",
        userId: "11111111-1111-4111-8111-111111111111",
        plan: "PRO",
        scopes: ["read:services"],
      };
    }
    return null;
  };

  try {
    const tokenRes = await request(app)
      .post("/auth/oauth/token")
      .send({
        grant_type: "client_credentials",
        client_id: "cli_test_01",
        client_secret: "super-secret-value",
      });
    assert.equal(tokenRes.status, 200);
    assert.ok(tokenRes.body.data.access_token);
    assert.ok(tokenRes.body.data.refresh_token);
    assert.equal(tokenRes.headers["cache-control"], "no-store");

    // Valid refresh_token succeeds
    const refreshed = await request(app)
      .post("/auth/oauth/token")
      .send({
        grant_type: "refresh_token",
        refresh_token: tokenRes.body.data.refresh_token,
      });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.body.data.access_token);

    // If app gets suspended, refresh_token is immediately rejected with 403
    prisma.app.findUnique = async () => ({
      id: "44444444-4444-4444-8444-444444444444",
      clientId: "cli_test_01",
      status: "SUSPENDED",
      userId: "11111111-1111-4111-8111-111111111111",
      plan: "PRO",
      scopes: ["read:services"],
    });
    const suspendedRefresh = await request(app)
      .post("/auth/oauth/token")
      .send({
        grant_type: "refresh_token",
        refresh_token: tokenRes.body.data.refresh_token,
      });
    assert.equal(suspendedRefresh.status, 403);
  } finally {
    prisma.app.findUnique = origAppFindUnique;
    prisma.planPolicy.findUnique = origPolicyFindUnique;
  }
});

test("User registration, authorization guards, and no-store cache headers work properly", async () => {
  const origUserFindUnique = prisma.user.findUnique;
  const origUserCreate = prisma.user.create;

  prisma.user.findUnique = async ({ where }) => {
    if (where.email === "existing@tchiva.ao") {
      return { id: "u1", email: "existing@tchiva.ao" };
    }
    return null;
  };
  prisma.user.create = async ({ data }) => ({
    id: "55555555-5555-4555-8555-555555555555",
    name: data.name,
    email: data.email,
    plan: "FREE",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  try {
    const duplicate = await request(app)
      .post("/auth/register")
      .send({ name: "Maria", email: "existing@tchiva.ao", password: "password123" });
    assert.equal(duplicate.status, 409);

    const created = await request(app)
      .post("/auth/register")
      .send({ name: "João Silva", email: "joao@tchiva.ao", password: "password123" });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.email, "joao@tchiva.ao");
  } finally {
    prisma.user.findUnique = origUserFindUnique;
    prisma.user.create = origUserCreate;
  }

  const whoami = await request(app)
    .get("/auth/whoami")
    .set("Authorization", `Bearer ${freeToken}`);
  assert.equal(whoami.status, 200);
  assert.equal(whoami.headers["cache-control"], "no-store");

  const proDenied = await request(app)
    .get("/auth/pro-area")
    .set("Authorization", `Bearer ${freeToken}`);
  assert.equal(proDenied.status, 403);
});

test("Admin endpoints validate UUIDs, handle P2025 as 404, and expose quarantine data", async () => {
  const badUuid = await request(app)
    .patch("/admin/apps/not-a-uuid/block")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(badUuid.status, 400);
  assert.equal(badUuid.body.meta.code, "INVALID_UUID");

  const origAppUpdate = prisma.app.update;
  prisma.app.update = async () => {
    const err = new Error("Record not found");
    err.code = "P2025";
    throw err;
  };
  try {
    const missingApp = await request(app)
      .patch("/admin/apps/44444444-4444-4444-8444-444444444444/block")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(missingApp.status, 404);
    assert.equal(missingApp.body.meta.code, "RECORD_NOT_FOUND");
  } finally {
    prisma.app.update = origAppUpdate;
  }

  const quarantine = await request(app)
    .get("/admin/quarantine")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(quarantine.status, 200);
  assert.equal(quarantine.body.data.service_quarantines.length, 3);
  assert.equal(quarantine.headers["cache-control"], "no-store");
});

test("resolvePlanPolicy degrades gracefully when database query fails", async () => {
  invalidatePlanPolicyCache();
  prisma.planPolicy.findUnique = async () => {
    throw new Error("Connection refused");
  };
  try {
    const policy = await resolvePlanPolicy("PRO");
    assert.equal(policy.plan, "PRO");
    assert.equal(policy.requestsPerMinute, 5000);
    assert.equal(policy.isActive, true);
  } finally {
    invalidatePlanPolicyCache();
    prisma.planPolicy.findUnique = origPlanPolicyFindUnique;
  }
});
