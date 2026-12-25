import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs/promises";
import path from "path";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { loadDataRepository } from "../src/config/dataLoader.js";

test("processed catalog passes JSON schema validation and maintains referential integrity", async () => {
  const repo = await loadDataRepository({ dataPath: "./data", validateSchema: true });

  assert.equal(repo.allServices.length, 72);
  assert.equal(repo.publishableServices.length, 69);
  assert.equal(repo.domains.length, 8);
  assert.equal(repo.locations.length, 28);

  const schemaRaw = JSON.parse(await fs.readFile(path.resolve("schemas/service.schema.json"), "utf8"));
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(schemaRaw);

  for (const service of repo.allServices) {
    assert.equal(validate(service), true, `Service ${service.id} failed schema`);
    for (const rel of service.related_services) {
      assert.ok(repo.findById(rel), `Broken related_service ${rel} in ${service.id}`);
    }
  }
});

test("quarantine isolates duplicates, outdated services, and corrupted subfields without fake verification", async () => {
  const repo = await loadDataRepository({ dataPath: "./data", validateSchema: false });

  // Zero services falsely marked verified without complete independent evidence
  const verifiedCount = repo.allServices.filter((s) => s.verification.status === "verified").length;
  assert.equal(verifiedCount, 0);

  // Outdated COVID certificate is deprecated and not publishable
  const covid = repo.findById("AO-SER-HLT-003");
  assert.ok(covid);
  assert.equal(covid.activity_status, "deprecated");
  assert.equal(covid.verification.publishable, false);

  // Semantic duplicates are quarantined (publishable: false) and linked to canonical IDs
  const dupInss = repo.findById("AO-SER-TRB-003");
  assert.equal(dupInss.verification.publishable, false);
  assert.equal(dupInss.verification.duplicate_of, "AO-SER-005");

  const dupConsular = repo.findById("AO-SER-MIG-011");
  assert.equal(dupConsular.verification.publishable, false);
  assert.equal(dupConsular.verification.duplicate_of, "AO-SER-020");

  // Corrupted legal_basis / validity_period were quarantined instead of serving false laws
  const investor = repo.findById("AO-SER-MIG-012");
  assert.equal(investor.legal_basis, null);
  assert.equal(investor.validity_period, null);
  assert.ok(investor.verification.review_reasons.includes("corrupted_legal_basis_quarantined"));
  assert.ok(investor.verification.review_reasons.includes("corrupted_validity_period_quarantined"));

  // AO-SER-HAB-007 had object related_services normalized to array
  const hab7 = repo.findById("AO-SER-HAB-007");
  assert.equal(Array.isArray(hab7.related_services), true);
  assert.deepEqual(hab7.related_services, ["AO-SER-HAB-001", "AO-SER-HAB-003"]);

  // Quarantine store preserves quarantined records and fields
  assert.equal(repo.quarantine.service_quarantines.length, 3);
  assert.ok(repo.quarantine.field_quarantines.length >= 40);
});
