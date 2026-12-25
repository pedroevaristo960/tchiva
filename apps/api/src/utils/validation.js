import Ajv from "ajv";
import addFormats from "ajv-formats";
import { CANONICAL_CATEGORIES, ANGOLA_PROVINCES, normalizeFoldText } from "./normalizers.js";

const PATTERNS = {
  // BI angolano: 9 dígitos + 2 letras (província) + 3 dígitos (ex: 000000000LA000)
  bi: /^[0-9]{9}[A-Z]{2}[0-9]{3}$/,
  nif: /^[0-9]{10}$/,
  passport: /^N[0-9]{7}$/,
  phone: /^\+244[0-9]{9}$/,
  carta_conducao: /^[A-Z]{2}[0-9]{6,8}$/,
  service_id: /^AO-SER-([A-Z]{2,4}-)?[0-9]{3}$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  hhmm: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
};

const PROVINCE_CODES = {
  LA: "Luanda",
  BE: "Benguela",
  HU: "Huambo",
  HL: "Huíla",
  CA: "Cabinda",
  LN: "Lunda Norte",
  LS: "Lunda Sul",
  MA: "Malanje",
  CU: "Cunene",
  NA: "Namibe",
  MO: "Moxico",
  UI: "Uíge",
  ZA: "Zaire",
  BI: "Bié",
  CN: "Cuanza Norte",
  CS: "Cuanza Sul",
  CC: "Cuando Cubango",
  BG: "Bengo",
};

const PROVINCES = ANGOLA_PROVINCES;

const PHONE_PREFIXES = {
  91: "UNITEL",
  92: "UNITEL",
  93: "UNITEL",
  94: "UNITEL",
  95: "Africell",
  99: "Movicel",
  22: "Fixo Luanda",
};

const CATEGORIES = CANONICAL_CATEGORIES;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_VERIFICATION_STATUSES = new Set([
  "verified",
  "pending_validation",
  "needs_review",
  "rejected",
  "unverified",
]);
const VALID_SORTS = new Set([
  "relevance",
  "verification",
  "name_asc",
  "name_desc",
  "cost_asc",
  "cost_desc",
  "updated_desc",
]);
const VALID_DAYS = new Set(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]);

function result(valid, error = null, details = {}) {
  return { valid, error, ...details };
}

export function validateUUID(value, fieldLabel = "ID") {
  if (!value || typeof value !== "string") {
    return result(false, `${fieldLabel} é obrigatório.`);
  }
  const trimmed = value.trim();
  if (!PATTERNS.uuid.test(trimmed)) {
    return result(false, `${fieldLabel} inválido. Esperado UUID válido.`);
  }
  return result(true, null, { value: trimmed });
}

export function validateBI(bi) {
  if (!bi || typeof bi !== "string") {
    return result(false, "Número de BI é obrigatório.");
  }

  const value = bi.trim().toUpperCase();

  if (!PATTERNS.bi.test(value)) {
    return result(
      false,
      "Formato de BI inválido. Esperado: 9 dígitos + 2 letras + 3 dígitos (ex: 000000000LA000)."
    );
  }

  const provinceCode = value.substring(9, 11);
  const province = PROVINCE_CODES[provinceCode];

  if (!province) {
    return result(false, `Código de província "${provinceCode}" não reconhecido.`);
  }

  return result(true, null, { province, value });
}

export function validateNIF(nif) {
  if (!nif || typeof nif !== "string") {
    return result(false, "NIF é obrigatório.");
  }

  const value = nif.trim();

  if (!PATTERNS.nif.test(value)) {
    return result(false, "Formato de NIF inválido. Esperado: 10 dígitos numéricos (ex: 0000000000).");
  }

  const digits = value.split("").map(Number);
  const checkDigit = digits[digits.length - 1];
  const weights = [9, 8, 7, 6, 5, 4, 3, 2, 1];
  const sum = digits.slice(0, 9).reduce((acc, d, i) => acc + d * weights[i], 0);
  const remainder = sum % 11;
  const expected = remainder < 2 ? 0 : 11 - remainder;

  if (checkDigit !== expected) {
    return result(false, "NIF inválido: dígito de controlo incorrecto.");
  }

  return result(true);
}

export function validatePassport(passport) {
  if (!passport || typeof passport !== "string") {
    return result(false, "Número de passaporte é obrigatório.");
  }

  const value = passport.trim().toUpperCase();

  if (!PATTERNS.passport.test(value)) {
    return result(false, "Formato de passaporte inválido. Esperado: N + 7 dígitos (ex: N0000000).");
  }

  return result(true);
}

export function validatePhone(phone) {
  if (!phone || typeof phone !== "string") {
    return result(false, "Número de telefone é obrigatório.");
  }

  const value = phone.trim();

  if (!PATTERNS.phone.test(value)) {
    return result(false, "Formato de telefone inválido. Esperado: +244 + 9 dígitos (ex: +244923000000).");
  }

  const prefix = value.substring(4, 6);
  const operator = PHONE_PREFIXES[prefix] ?? "Desconhecido";

  return result(true, null, { operator });
}

export function validateCartaConducao(carta) {
  if (!carta || typeof carta !== "string") {
    return result(false, "Número da carta de condução é obrigatório.");
  }

  const value = carta.trim().toUpperCase();

  if (!PATTERNS.carta_conducao.test(value)) {
    return result(false, "Formato inválido. Esperado: 2 letras + 6-8 dígitos (ex: LA00000000).");
  }

  const provinceCode = value.substring(0, 2);
  const province = PROVINCE_CODES[provinceCode];

  if (!province) {
    return result(false, `Código de província "${provinceCode}" não reconhecido.`);
  }

  return result(true, null, { province });
}

export function validateModule(moduleName, availableModules) {
  if (!moduleName || typeof moduleName !== "string") {
    return result(false, "Nome do módulo é obrigatório.");
  }

  const normalized = moduleName.trim().toLowerCase();
  if (!availableModules.includes(normalized)) {
    return result(
      false,
      `Módulo "${moduleName}" não encontrado. Disponíveis: ${availableModules.join(", ")}.`
    );
  }

  return result(true, null, { value: normalized });
}

export function validateServiceId(serviceId) {
  if (!serviceId || typeof serviceId !== "string") {
    return result(false, "ID do serviço é obrigatório.");
  }

  if (!PATTERNS.service_id.test(serviceId.trim().toUpperCase())) {
    return result(false, "Formato de ID inválido. Esperado: AO-SER-XXX ou AO-SER-MOD-XXX.");
  }

  return result(true);
}

export function validateCategory(category) {
  if (!category || typeof category !== "string") {
    return result(false, "Categoria é obrigatória.");
  }

  const normalized = normalizeFoldText(category);
  const match = CATEGORIES.find((c) => normalizeFoldText(c) === normalized);

  if (!match) {
    return result(false, `Categoria "${category}" não reconhecida. Disponíveis: ${CATEGORIES.join(", ")}.`);
  }

  return result(true, null, { value: match });
}

export function validateProvince(province) {
  if (!province || typeof province !== "string") {
    return result(false, "Província é obrigatória.");
  }

  const normalized = normalizeFoldText(province);
  const match = PROVINCES.find((p) => normalizeFoldText(p) === normalized);

  if (!match) {
    return result(false, `Província "${province}" não reconhecida. Disponíveis: ${PROVINCES.join(", ")}.`);
  }

  return result(true, null, { value: match });
}

export function validateServiceQuery(query, { requireSearchTerm = false, availableModules = [] } = {}) {
  if (!query || typeof query !== "object") {
    return result(false, "Parâmetros de pesquisa inválidos.");
  }

  const parsed = {};

  if (query.q !== undefined) {
    if (typeof query.q !== "string") {
      return result(false, "Termo de pesquisa (q) inválido.");
    }
    const q = query.q.trim();
    if (q.length > 0 && q.length < 2) {
      return result(false, "Termo de pesquisa (q) deve ter no mínimo 2 caracteres.");
    }
    if (q.length > 100) {
      return result(false, "Termo de pesquisa (q) não pode exceder 100 caracteres.");
    }
    if (q.length > 0) {
      parsed.q = q;
    }
  }

  const domainOrModule = query.domain ?? query.module;
  if (domainOrModule !== undefined && String(domainOrModule).trim() !== "") {
    const mod = String(domainOrModule).trim().toLowerCase();
    if (availableModules.length > 0 && !availableModules.includes(mod)) {
      return result(false, `Domínio/módulo "${domainOrModule}" inválido. Disponíveis: ${availableModules.join(", ")}.`);
    }
    parsed.domain = mod;
  }

  if (query.category !== undefined && String(query.category).trim() !== "") {
    parsed.category = String(query.category).trim();
  }

  if (query.subcategory !== undefined && String(query.subcategory).trim() !== "") {
    parsed.subcategory = String(query.subcategory).trim();
  }

  if (query.province !== undefined && String(query.province).trim() !== "") {
    const provCheck = validateProvince(String(query.province));
    if (!provCheck.valid) {
      return provCheck;
    }
    parsed.province = provCheck.value;
  }

  if (query.online !== undefined && String(query.online).trim() !== "") {
    const val = String(query.online).trim().toLowerCase();
    if (val !== "true" && val !== "false") {
      return result(false, 'Parâmetro "online" deve ser "true" ou "false".');
    }
    parsed.online = val === "true";
  }

  if (query.verifiedOnly !== undefined && String(query.verifiedOnly).trim() !== "") {
    const val = String(query.verifiedOnly).trim().toLowerCase();
    if (val !== "true" && val !== "false") {
      return result(false, 'Parâmetro "verifiedOnly" deve ser "true" ou "false".');
    }
    parsed.verifiedOnly = val === "true";
  }

  if (query.verificationStatus !== undefined && String(query.verificationStatus).trim() !== "") {
    const vs = String(query.verificationStatus).trim().toLowerCase();
    if (!VALID_VERIFICATION_STATUSES.has(vs)) {
      return result(
        false,
        `verificationStatus inválido. Valores permitidos: ${[...VALID_VERIFICATION_STATUSES].join(", ")}.`
      );
    }
    parsed.verificationStatus = vs;
  }

  if (query.availableNow !== undefined && String(query.availableNow).trim() !== "") {
    const val = String(query.availableNow).trim().toLowerCase();
    if (val !== "true" && val !== "false") {
      return result(false, 'Parâmetro "availableNow" deve ser "true" ou "false".');
    }
    parsed.availableNow = val === "true";
  }

  if (query.day !== undefined && String(query.day).trim() !== "") {
    const day = String(query.day).trim().toUpperCase();
    if (!VALID_DAYS.has(day)) {
      return result(false, `Parâmetro "day" inválido. Use: ${[...VALID_DAYS].join(", ")}.`);
    }
    parsed.day = day;
  }

  if (query.time !== undefined && String(query.time).trim() !== "") {
    const time = String(query.time).trim();
    if (!PATTERNS.hhmm.test(time)) {
      return result(false, 'Parâmetro "time" inválido. Esperado formato HH:MM (ex: 10:30).');
    }
    parsed.time = time;
  }

  if (query.sort !== undefined && String(query.sort).trim() !== "") {
    const sort = String(query.sort).trim().toLowerCase();
    if (!VALID_SORTS.has(sort)) {
      return result(false, `Ordenação inválida. Valores permitidos: ${[...VALID_SORTS].join(", ")}.`);
    }
    parsed.sort = sort;
  }

  if (query.activeOnly !== undefined && String(query.activeOnly).trim() !== "") {
    const val = String(query.activeOnly).trim().toLowerCase();
    if (val !== "true" && val !== "false") {
      return result(false, 'Parâmetro "activeOnly" deve ser "true" ou "false".');
    }
    parsed.activeOnly = val === "true";
  }

  if (query.includeUnpublishable !== undefined && String(query.includeUnpublishable).trim() !== "") {
    const val = String(query.includeUnpublishable).trim().toLowerCase();
    if (val !== "true" && val !== "false") {
      return result(false, 'Parâmetro "includeUnpublishable" deve ser "true" ou "false".');
    }
    parsed.includeUnpublishable = val === "true";
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return result(false, "Limite (limit) deve ser um número inteiro entre 1 e 100.");
    }
    parsed.limit = limit;
  } else {
    parsed.limit = 20;
  }

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1 || page > 1000) {
      return result(false, "Página (page) deve ser um número inteiro positivo (1 a 1000).");
    }
    parsed.page = page;
  } else {
    parsed.page = 1;
  }

  if (requireSearchTerm) {
    const hasFilters = Boolean(
      parsed.domain ||
        parsed.category ||
        parsed.subcategory ||
        parsed.province ||
        parsed.online !== undefined ||
        parsed.verifiedOnly ||
        parsed.verificationStatus ||
        parsed.availableNow ||
        parsed.day ||
        parsed.time
    );
    if (!parsed.q && !hasFilters) {
      return result(false, "Forneça um termo de pesquisa (q) com pelo menos 2 caracteres ou pelo menos um filtro.");
    }
  }

  return result(true, null, { value: parsed });
}

export function validateSearchQuery(query, opts = {}) {
  return validateServiceQuery(query, { requireSearchTerm: true, ...opts });
}

export function validateEmail(email) {
  if (!email || typeof email !== "string") {
    return result(false, "Email é obrigatório.");
  }

  const normalized = email.trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalized)) {
    return result(false, "Formato de email inválido.");
  }

  return result(true, null, { value: normalized });
}

export function validatePassword(password) {
  if (!password || typeof password !== "string") {
    return result(false, "Senha é obrigatória.");
  }

  if (password.length < 8) {
    return result(false, "A senha deve ter no mínimo 8 caracteres.");
  }

  return result(true);
}

export function validateName(name) {
  if (!name || typeof name !== "string") {
    return result(false, "Nome é obrigatório.");
  }

  const normalized = name.trim();

  if (normalized.length < 2 || normalized.length > 120) {
    return result(false, "Nome deve ter entre 2 e 120 caracteres.");
  }

  return result(true, null, { value: normalized });
}

const ajv = new Ajv({ allErrors: true, coerceTypes: false });
addFormats(ajv);

export function validateSchema(data, schema) {
  const validate = ajv.compile(schema);
  const valid = validate(data);

  return {
    valid,
    errors: valid
      ? null
      : validate.errors.map((err) => ({
          field: err.instancePath || "/",
          message: err.message,
          params: err.params,
        })),
  };
}

export { PROVINCE_CODES, PROVINCES, PHONE_PREFIXES, CATEGORIES, PATTERNS, EMAIL_PATTERN };
