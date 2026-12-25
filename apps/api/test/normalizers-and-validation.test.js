import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCategory,
  normalizeDocumentFormat,
  normalizeEmail,
  normalizeOperatingHours,
  normalizePhone,
  normalizePriority,
  normalizeProvinceList,
  normalizeUrl,
} from "../src/utils/normalizers.js";
import {
  validateBI,
  validateEmail,
  validateNIF,
  validateServiceQuery,
  validateUUID,
} from "../src/utils/validation.js";

test("normalizers handle URLs, non-URL channels, phones, emails, and priorities cleanly", () => {
  assert.deepEqual(normalizeUrl("www.sepe.gov.ao"), {
    url: "https://www.sepe.gov.ao",
    appChannel: null,
    modified: true,
  });

  assert.deepEqual(normalizeUrl("App BAI Directo"), {
    url: null,
    appChannel: "App BAI Directo",
    modified: true,
  });

  assert.equal(normalizePhone("222 691 900"), "+244222691900");
  assert.equal(normalizePhone("+244 923 167 000"), "+244923167000");
  assert.equal(normalizePhone("Presencial"), null);

  assert.equal(normalizeEmail("  Apoio.AGT@minfin.gov.ao "), "apoio.agt@minfin.gov.ao");
  assert.equal(normalizeEmail("Presencial"), null);

  assert.equal(normalizePriority("Critica"), "critica");
  assert.equal(normalizePriority("Média"), "media");
  assert.equal(normalizePriority("desconhecida"), null);
});

test("normalizers handle operating hours strictly without guessing weekdays", () => {
  const explicit = normalizeOperatingHours("Segunda a Sexta: 08:00 - 15:30 | Sábado: 08:00 - 13:00");
  assert.equal(explicit.reliable, true);
  assert.equal(explicit.is_24h, false);
  assert.equal(explicit.schedule.length, 2);

  const online24 = normalizeOperatingHours("Portal 24h");
  assert.equal(online24.reliable, true);
  assert.equal(online24.is_24h, true);

  // Ambiguous hours without weekday specification must NOT be marked reliable
  const bareHours = normalizeOperatingHours("08:00 - 15:30");
  assert.equal(bareHours.reliable, false);

  const vague = normalizeOperatingHours("Geralmente 08:00 - 15:00");
  assert.equal(vague.reliable, false);
});

test("normalizers standardize categories, document formats, and provinces", () => {
  assert.deepEqual(normalizeCategory("finance", "Bancária"), {
    category: "Finanças e Banca",
    subcategory: "Serviços Bancários",
  });
  assert.equal(normalizeDocumentFormat("cópia autenticada"), "certified_copy");
  assert.equal(normalizeDocumentFormat("papel ou cartão"), "physical");

  const provs = normalizeProvinceList(["Todas as 18 províncias"]);
  assert.deepEqual(provs.provinces, ["ALL"]);
  assert.equal(provs.modified, true);
});

test("validators verify Angolan BI (14 chars), NIF checksum, UUIDs, and query filters", () => {
  const biOk = validateBI("000000000LA000");
  assert.equal(biOk.valid, true);
  assert.equal(biOk.province, "Luanda");

  const biBad = validateBI("000000000XX000");
  assert.equal(biBad.valid, false);

  assert.equal(validateNIF("1234567890").valid, true);
  assert.equal(validateNIF("1234567891").valid, false);
  assert.equal(validateEmail("maria@email.com").valid, true);
  assert.equal(validateUUID("123e4567-e89b-12d3-a456-426614174000").valid, true);
  assert.equal(validateUUID("not-a-uuid").valid, false);

  const qMissing = validateServiceQuery({}, { requireSearchTerm: true });
  assert.equal(qMissing.valid, false);

  const qFilterOnly = validateServiceQuery({ category: "Saúde", province: "Luanda" }, { requireSearchTerm: true });
  assert.equal(qFilterOnly.valid, true);
  assert.equal(qFilterOnly.value.province, "Luanda");

  const qInvalidLimit = validateServiceQuery({ limit: "500" });
  assert.equal(qInvalidLimit.valid, false);
});
