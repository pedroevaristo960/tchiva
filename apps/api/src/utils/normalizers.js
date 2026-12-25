export const CANONICAL_CATEGORIES = [
  "Identificação e Registo Civil",
  "Finanças e Banca",
  "Saúde",
  "Educação",
  "Transportes e Trânsito",
  "Habitação e Propriedade",
  "Trabalho e Emprego",
  "Migração e Fronteiras",
];

const CATEGORY_MAP = new Map([
  ["identificação civil", { category: "Identificação e Registo Civil", subcategory: "Identificação Civil" }],
  ["registo civil", { category: "Identificação e Registo Civil", subcategory: "Registo Civil" }],
  ["notariado", { category: "Identificação e Registo Civil", subcategory: "Notariado" }],
  ["consular", { category: "Identificação e Registo Civil", subcategory: "Serviços Consulares" }],
  ["migratório", { category: "Migração e Fronteiras", subcategory: "Passaportes e Viagem" }],
  ["migração", { category: "Migração e Fronteiras", subcategory: "Serviços Migratórios" }],
  ["finanças", { category: "Finanças e Banca", subcategory: "Fiscalidade" }],
  ["fiscal", { category: "Finanças e Banca", subcategory: "Fiscalidade" }],
  ["segurança social", { category: "Finanças e Banca", subcategory: "Segurança Social" }],
  ["bancária", { category: "Finanças e Banca", subcategory: "Serviços Bancários" }],
  ["saúde pública", { category: "Saúde", subcategory: "Saúde Pública" }],
  ["saúde pública internacional", { category: "Saúde", subcategory: "Saúde Internacional" }],
  ["saúde digital", { category: "Saúde", subcategory: "Saúde Digital" }],
  ["medicina legal e perícias", { category: "Saúde", subcategory: "Perícias Médicas" }],
  ["educação", { category: "Educação", subcategory: "Ensino e Formação" }],
  ["trânsito", { category: "Transportes e Trânsito", subcategory: "Trânsito e Condução" }],
  ["registo automóvel", { category: "Transportes e Trânsito", subcategory: "Registo Automóvel" }],
  ["habitação", { category: "Habitação e Propriedade", subcategory: "Habitação e Propriedade" }],
  ["trabalho", { category: "Trabalho e Emprego", subcategory: "Trabalho e Emprego" }],
]);

const DOMAIN_DEFAULT_CATEGORY = {
  identity: "Identificação e Registo Civil",
  finance: "Finanças e Banca",
  health: "Saúde",
  education: "Educação",
  transport: "Transportes e Trânsito",
  housing: "Habitação e Propriedade",
  employment: "Trabalho e Emprego",
  migration: "Migração e Fronteiras",
};

const DOC_FORMAT_MAP = new Map([
  ["original", "original"],
  ["copia", "copy"],
  ["cópia", "copy"],
  ["cópia autenticada", "certified_copy"],
  ["autenticado", "certified_copy"],
  ["digital", "digital"],
  ["fisico", "physical"],
  ["físico", "physical"],
  ["papel", "physical"],
  ["papel ou cartão", "physical"],
  ["impresso", "printed"],
  ["legal", "legal_document"],
  ["referencia", "reference"],
  ["referência", "reference"],
  ["numero", "reference"],
  ["número", "reference"],
  ["valor", "reference"],
  ["presencial", "in_person"],
  ["comprovativo", "receipt"],
]);

const PRIORITY_MAP = new Map([
  ["critica", "critica"],
  ["crítica", "critica"],
  ["alta", "alta"],
  ["media", "media"],
  ["média", "media"],
  ["baixa", "baixa"],
]);

const ONLINE_TYPE_MAP = new Map([
  ["total", "total"],
  ["parcial", "partial"],
  ["prioritaria", "priority"],
  ["prioritária", "priority"],
  ["mista", "mixed"],
  ["agendamento", "scheduling"],
  ["online", "total"],
  ["presencial", "none"],
  ["nenhuma", "none"],
]);

export const ANGOLA_PROVINCES = [
  "Bengo",
  "Benguela",
  "Bié",
  "Cabinda",
  "Cuando Cubango",
  "Cuanza Norte",
  "Cuanza Sul",
  "Cunene",
  "Huambo",
  "Huíla",
  "Luanda",
  "Lunda Norte",
  "Lunda Sul",
  "Malanje",
  "Moxico",
  "Namibe",
  "Uíge",
  "Zaire",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_LIKE_RE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?$/i;
const ANGOLA_LOCAL_PHONE_RE = /^(?:22|9[1-9])[0-9]{7}$/;

export function normalizeText(value) {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeUrl(value) {
  const text = normalizeText(value);
  if (!text) return { url: null, appChannel: null, modified: false };

  if (/^https?:\/\//i.test(text)) {
    try {
      const parsed = new URL(text);
      return { url: parsed.toString().replace(/\/$/, parsed.pathname === "/" ? "" : "/"), appChannel: null, modified: false };
    } catch {
      return { url: null, appChannel: null, modified: true };
    }
  }

  if (DOMAIN_LIKE_RE.test(text)) {
    const candidate = `https://${text}`;
    try {
      const parsed = new URL(candidate);
      return { url: parsed.toString().replace(/\/$/, parsed.pathname === "/" ? "" : "/"), appChannel: null, modified: true };
    } catch {
      return { url: null, appChannel: null, modified: true };
    }
  }

  // Non-URL reference like "App BAI Directo" or "Presencial"
  return { url: null, appChannel: text, modified: true };
}

export function normalizePhone(value) {
  const text = normalizeText(value);
  if (!text) return null;

  const compact = text.replace(/[\s\-().]/g, "");
  if (/^\+244[0-9]{9}$/.test(compact)) {
    return compact;
  }
  if (/^244[0-9]{9}$/.test(compact)) {
    return `+${compact}`;
  }
  if (ANGOLA_LOCAL_PHONE_RE.test(compact)) {
    return `+244${compact}`;
  }
  return null;
}

export function normalizeEmail(value) {
  const text = normalizeText(value);
  if (!text) return null;
  const lower = text.toLowerCase();
  return EMAIL_RE.test(lower) ? lower : null;
}

export function normalizePriority(value) {
  const text = normalizeText(value);
  if (!text) return null;
  return PRIORITY_MAP.get(text.toLowerCase()) ?? null;
}

export function normalizeCategory(domain, rawCategory) {
  const key = normalizeText(rawCategory)?.toLowerCase();
  if (key && CATEGORY_MAP.has(key)) {
    return CATEGORY_MAP.get(key);
  }
  return {
    category: DOMAIN_DEFAULT_CATEGORY[domain] || "Identificação e Registo Civil",
    subcategory: normalizeText(rawCategory),
  };
}

export function normalizeDocumentFormat(rawFormat) {
  const key = normalizeText(rawFormat)?.toLowerCase();
  if (!key) return "unspecified";
  return DOC_FORMAT_MAP.get(key) ?? "unspecified";
}

export function normalizeOnlineMode(onlineObj) {
  const available = Boolean(onlineObj?.available);
  const rawType = normalizeText(onlineObj?.type)?.toLowerCase();
  const mapped = rawType ? ONLINE_TYPE_MAP.get(rawType) : null;
  if (!available) {
    if (mapped && mapped !== "none") {
      return mapped;
    }
    return "none";
  }
  return mapped && mapped !== "none" ? mapped : "partial";
}

export function normalizeOperatingHours(rawHours) {
  const raw = normalizeText(rawHours);
  const base = {
    raw,
    reliable: false,
    is_24h: false,
    timezone: "Africa/Luanda",
    schedule: [],
  };

  if (!raw) return base;

  const lower = raw.toLowerCase();

  if (lower === "app 24h" || lower === "portal 24h" || lower.startsWith("24 horas")) {
    return {
      raw,
      reliable: true,
      is_24h: true,
      timezone: "Africa/Luanda",
      schedule: [
        {
          days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
          opens: "00:00",
          closes: "23:59",
        },
      ],
    };
  }

  // Only treat as reliable if weekdays are explicitly stated (never guess from bare "08:00 - 15:30" or "Geralmente ...")
  if (lower.includes("geralmente") || lower.includes("conforme")) {
    return base;
  }

  const segments = raw.split("|").map((s) => s.trim()).filter(Boolean);
  const schedule = [];

  for (const seg of segments) {
    const monFriMatch = seg.match(/^segunda\s+a\s+sexta\s*:\s*(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/i);
    if (monFriMatch) {
      schedule.push({
        days: ["MON", "TUE", "WED", "THU", "FRI"],
        opens: monFriMatch[1],
        closes: monFriMatch[2],
      });
      continue;
    }

    const satMatch = seg.match(/^s[áa]bado\s*:\s*(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/i);
    if (satMatch) {
      schedule.push({
        days: ["SAT"],
        opens: satMatch[1],
        closes: satMatch[2],
      });
    }
  }

  if (schedule.length > 0 && schedule.length === segments.length) {
    return {
      raw,
      reliable: true,
      is_24h: false,
      timezone: "Africa/Luanda",
      schedule,
    };
  }

  return base;
}

export function normalizeProvinceList(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    return { provinces: [], modified: false };
  }

  const out = [];
  let modified = false;

  for (const item of rawList) {
    const clean = normalizeText(item);
    if (!clean) {
      modified = true;
      continue;
    }
    if (/^todas/i.test(clean)) {
      if (!out.includes("ALL")) out.push("ALL");
      if (clean !== "ALL") modified = true;
      continue;
    }
    const canonical = ANGOLA_PROVINCES.find((p) => p.toLowerCase() === clean.toLowerCase());
    if (canonical) {
      if (!out.includes(canonical)) out.push(canonical);
      if (canonical !== clean) modified = true;
    } else {
      if (!out.includes(clean)) out.push(clean);
    }
  }

  return { provinces: out, modified };
}

export function normalizeFoldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
