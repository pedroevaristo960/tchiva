import fs from "fs/promises";
import path from "path";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import {
  CANONICAL_CATEGORIES,
  normalizeCategory,
  normalizeDocumentFormat,
  normalizeEmail,
  normalizeFoldText,
  normalizeOnlineMode,
  normalizeOperatingHours,
  normalizePhone,
  normalizePriority,
  normalizeProvinceList,
  normalizeText,
  normalizeUrl,
} from "../src/utils/normalizers.js";

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, "data", "raw");
const PROCESSED_DIR = path.join(ROOT, "data", "processed");
const QUARANTINE_DIR = path.join(ROOT, "data", "quarantine");
const REPORTS_DIR = path.join(ROOT, "data", "reports");
const SCHEMAS_DIR = path.join(ROOT, "schemas");

const SHARED_REFERENCE_COORDS = new Set([
  "-8.8383,13.2344",
  "-8.8294,13.2306",
  "-8.8147,13.2302",
  "-8.838,13.234",
  "-8.839,13.234",
  "-8.835,13.234",
  "-8.8399,13.2894",
  "-8.808,13.2367",
]);

// Known semantic duplicate pairs detected in dataset audit
const DUPLICATE_RULES = new Map([
  [
    "AO-SER-TRB-003",
    {
      canonicalId: "AO-SER-005",
      reason: "Sobreposição direta com AO-SER-005 (Inscrição na Segurança Social - INSS). Além disso, apresenta validity_period copiado incorretamente de subsídio de desemprego.",
    },
  ],
  [
    "AO-SER-MIG-011",
    {
      canonicalId: "AO-SER-020",
      reason: "Duplicado semântico de AO-SER-020 (Inscrição Consular / MIREX), com taxas divergentes (15.000 Kz vs 12.000 Kz) e base legal/validade corrompidas da Lei da Nacionalidade.",
    },
  ],
]);

// Partial semantic overlaps requiring editorial clarification (kept publishable with warning)
const OVERLAP_RULES = new Map([
  ["AO-SER-TRB-002", ["AO-SER-MIG-002"]],
  ["AO-SER-MIG-002", ["AO-SER-TRB-002"]],
]);

// Corrupted legal_basis / validity_period records caused by index misalignment in raw v3.3.0
function detectCorruptedLegalAndValidity(raw) {
  const id = raw.id;
  const nameFold = normalizeFoldText(raw.service_name);
  const purposeFold = normalizeFoldText(raw.context?.service_purpose || "");
  const lawText = normalizeFoldText(
    `${raw.legal_basis?.law_number || ""} ${raw.legal_basis?.law_name || ""} ${raw.legal_basis?.article || ""}`
  );
  const validityNotes = normalizeFoldText(raw.validity_period?.notes || "");

  let legalCorrupted = false;
  let legalReason = null;
  let validityCorrupted = false;
  let validityReason = null;

  const explicitLegalAudit = {
    "AO-SER-TRB-006": "Base legal refere 'Sistema Nacional de Qualificações (Decreto Presidencial 6/16)' em vez de proteção no desemprego.",
    "AO-SER-TRB-007": "Base legal refere 'Lei Sindical (Lei 21-C/92)' em vez de subsídio de maternidade/paternidade.",
    "AO-SER-TRB-008": "Base legal cita genericamente 'Lei Geral do Trabalho Art. 264 a 280' para licenciamento comercial municipal.",
    "AO-SER-TRB-009": "Base legal cita 'Lei Geral do Trabalho Art. 281 a 295' (conflitos laborais) para certificação INEFOP.",
    "AO-SER-TRB-010": "Base legal refere 'Licenciamento de Agências de Emprego (Decreto Presidencial 52/13)' em vez de registo de empregador no INSS.",
    "AO-SER-TRB-011": "Base legal refere 'Regulamento de Estágios Profissionais (Decreto Presidencial 106/14)' em vez de inspeção/denúncia laboral.",
    "AO-SER-HAB-004": "Base legal refere 'Regulamento de Licenciamento de Obras (DP 59/07)' em vez de Certidão de Teor/Registo Predial.",
    "AO-SER-HAB-005": "Base legal refere 'Código do Registo Predial' em vez de licença municipal de habitabilidade/obras.",
    "AO-SER-HAB-006": "Base legal refere 'Código do Notariado' em vez de Atestado de Residência administrativo.",
    "AO-SER-HAB-008": "Base legal refere 'Regulamento do Programa de Habitação Social (DP 236/11)' quando o propósito cita Lei de Terras 9/04 e Decreto 58/07.",
    "AO-SER-HAB-009": "Base legal refere 'Regulamento de Licenciamento de Obras Art. 35-40' para regularização fundiária.",
    "AO-SER-HAB-010": "Base legal refere 'Regulamento de Licenciamento de Obras Art. 28-33' para certidão predial de não oneração.",
    "AO-SER-MIG-005": "Artigo da base legal refere 'Art. 63 (Autorização de Saída)' em vez de Visto de Estudo (Art. 24).",
    "AO-SER-MIG-006": "Base legal refere 'Regulamento Consular (Decreto 40/12)' em vez de Visto de Negócios.",
    "AO-SER-MIG-007": "Base legal refere 'Lei do Direito de Asilo e Estatuto do Refugiado (Lei 10/15)' em vez de Visto de Tratamento Médico.",
    "AO-SER-MIG-009": "Base legal refere 'Visto de Estudo (Art. 26)' em vez da Lei da Nacionalidade (Lei 1/05).",
    "AO-SER-MIG-010": "Base legal refere 'Art. 27 (Visto de Negócios)' em vez de controlo fronteiriço/declaração de entrada e saída.",
    "AO-SER-MIG-011": "Base legal refere 'Lei da Nacionalidade (Naturalização)' em vez de Registo Consular.",
    "AO-SER-MIG-012": "Base legal refere 'Lei do Direito de Asilo (Documentos de Viagem para Refugiados)' em vez de Visto de Investidor / Lei 10/18.",
  };

  const explicitValidityAudit = {
    "AO-SER-TRB-003": "Validade refere 'Benefício por período determinado (até 12 meses máx.)' (copiado de subsídio de desemprego).",
    "AO-SER-TRB-005": "Validade refere 'Inscrição permanente. Número de segurado vitalício' para uma declaração pontual de situação contributiva.",
    "AO-SER-TRB-006": "Validade refere 'Certificado válido 5 anos. Pode exigir reciclagem' (copiado de certificação profissional).",
    "AO-SER-TRB-007": "Validade refere 'Registo permanente enquanto sindicato activo' (copiado de registo sindical).",
    "AO-SER-TRB-008": "Validade refere 'Vigência conforme acordo colectivo' (copiado de acordo colectivo).",
    "AO-SER-TRB-009": "Validade refere 'Processo pontual até resolução do conflito' (copiado de mediação laboral).",
    "AO-SER-TRB-010": "Validade refere 'Licença válida 5 anos, renovável' (copiado de agência de emprego).",
    "AO-SER-TRB-011": "Validade refere 'Estágio de 6 a 12 meses, não renovável' (copiado de estágios profissionais).",
    "AO-SER-HAB-004": "Validade refere 'Licença permanente para o imóvel' (copiado de habitabilidade).",
    "AO-SER-HAB-005": "Validade refere 'Certidão válida 6 meses para efeitos legais' (copiado de certidão de teor).",
    "AO-SER-HAB-006": "Validade refere 'Escritura permanente. Documento original guardado no cartório' (copiado de escritura pública).",
    "AO-SER-HAB-007": "Validade refere 'Relatório de avaliação válido por 1 ano' (copiado de avaliação patrimonial).",
    "AO-SER-HAB-008": "Validade refere 'Atribuição permanente conforme programa' (copiado de programa habitacional).",
    "AO-SER-HAB-009": "Validade refere 'Licença válida 1 ano. Caduca se demolição não iniciar' (copiado de licença de demolição).",
    "AO-SER-HAB-010": "Validade refere 'Relatório pontual. Validade definida caso a caso' (copiado de vistoria técnica).",
    "AO-SER-MIG-005": "Validade refere 'Autorização pontual para cada saída' (copiado de autorização de saída).",
    "AO-SER-MIG-006": "Validade refere 'Cartão consular válido 2 anos' (copiado de registo consular).",
    "AO-SER-MIG-007": "Validade refere 'Estatuto de refugiado revisto a cada 5 anos' (copiado de pedido de asilo).",
    "AO-SER-MIG-009": "Validade refere 'Validade conforme duração do curso (renova anualmente)' (copiado de visto de estudo).",
    "AO-SER-MIG-010": "Validade refere 'Visto de entrada múltipla válido 90 dias' (copiado de visto de negócios).",
    "AO-SER-MIG-011": "Validade refere 'Nacionalidade é permanente e irrevogável após naturalização' (copiado de naturalização).",
    "AO-SER-MIG-012": "Validade refere 'Documento de viagem para refugiados válido 2 anos' (copiado de documento de viagem para refugiados).",
  };

  if (explicitLegalAudit[id]) {
    legalCorrupted = true;
    legalReason = explicitLegalAudit[id];
  } else if (
    (lawText.includes("asilo") && !nameFold.includes("asilo") && !nameFold.includes("refug")) ||
    (lawText.includes("sindical") && !nameFold.includes("sindic")) ||
    (lawText.includes("estagio") && !nameFold.includes("estagio"))
  ) {
    legalCorrupted = true;
    legalReason = "Incompatibilidade semântica detetada entre serviço e base legal declarada.";
  }

  if (explicitValidityAudit[id]) {
    validityCorrupted = true;
    validityReason = explicitValidityAudit[id];
  } else if (
    (validityNotes.includes("refugiad") && !nameFold.includes("refug")) ||
    (validityNotes.includes("demolicao") && !nameFold.includes("demol") && !purposeFold.includes("demol")) ||
    (validityNotes.includes("sindicato") && !nameFold.includes("sindic"))
  ) {
    validityCorrupted = true;
    validityReason = "Incompatibilidade semântica detetada entre serviço e período de validade declarado.";
  }

  return { legalCorrupted, legalReason, validityCorrupted, validityReason };
}

function sanitizeCoordinates(rawGps, coverageScope) {
  if (!rawGps || typeof rawGps !== "object") return null;
  const lat = rawGps.latitude;
  const lon = rawGps.longitude;
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  if (lat < -18.5 || lat > -4.3 || lon < 11.5 || lon > 24.5) return null;

  const key = `${lat},${lon}`;
  const note = normalizeText(rawGps.note);
  const noteFold = normalizeFoldText(note || "");
  const isReference =
    SHARED_REFERENCE_COORDS.has(key) ||
    coverageScope !== "provincial" ||
    noteFold.includes("referencia") ||
    noteFold.includes("exemplo") ||
    noteFold.includes("generica") ||
    noteFold.includes("sede");

  return {
    latitude: lat,
    longitude: lon,
    precision: isReference ? "reference_only" : "approximate",
    verified: false,
    note,
  };
}

function normalizeRelatedServices(rawRelated, allRawIds, selfId) {
  let list = [];
  let wasNonArray = false;

  if (Array.isArray(rawRelated)) {
    list = rawRelated;
  } else if (rawRelated && typeof rawRelated === "object") {
    wasNonArray = true;
    list = [
      ...(Array.isArray(rawRelated.depends_on) ? rawRelated.depends_on : []),
      ...(Array.isArray(rawRelated.related) ? rawRelated.related : []),
    ];
  }

  const valid = [...new Set(list.map((id) => normalizeText(id)).filter((id) => id && id !== selfId && allRawIds.has(id)))];
  return { related: valid, wasNonArray };
}

function computeCompletenessScore(service) {
  const checks = [
    Boolean(service.external_id),
    Boolean(service.description && service.description.length >= 15),
    Boolean(service.provider.name),
    Boolean(service.provider.website),
    Boolean(service.contacts.phone || service.contacts.email || service.contacts.support_url),
    Boolean(service.operating_hours.reliable),
    Boolean(service.location.coordinates),
    Boolean(service.requirements.mandatory_documents.length > 0),
    Boolean(service.process.steps.length > 0),
    service.financials.cost_kz !== null,
    Boolean(service.performance.processing_time_days !== null),
    Boolean(service.legal_basis),
    Boolean(service.validity_period),
  ];
  const passed = checks.filter(Boolean).length;
  return Math.round((passed / checks.length) * 100);
}

function computeConfidenceScore(criteria, operatingHoursReliable, hasCleanLegalBasis) {
  let score = 0;
  if (criteria.cost_verified) score += 25;
  if (criteria.website_verified) score += 20;
  if (criteria.email_verified) score += 15;
  if (criteria.phone_verified) score += 15;
  if (operatingHoursReliable) score += 10;
  if (hasCleanLegalBasis) score += 10;
  if (criteria.location_verified) score += 5;
  return score;
}

function sanitizeRecord(raw, domain, sourceMeta, allRawIds, quarantineCollector) {
  const changeNotes = [];
  const reviewReasons = [];

  const description =
    normalizeText(raw.context?.service_purpose) ||
    `Serviço público: ${normalizeText(raw.service_name)}`;

  const { category, subcategory } = normalizeCategory(domain, raw.context?.category);
  const priority = normalizePriority(raw.context?.service_priority);
  if (raw.context?.service_priority && raw.context.service_priority.toLowerCase() !== priority) {
    changeNotes.push(`Prioridade normalizada de '${raw.context.service_priority}' para '${priority}'.`);
  }

  // Activity status
  const isDeprecatedCovid = raw.id === "AO-SER-HLT-003";
  let activityStatus = raw.service_status?.active === false ? "inactive" : "active";
  if (raw.service_status?.suspended_until) activityStatus = "suspended";
  if (raw.service_status?.deprecation_date || isDeprecatedCovid) activityStatus = "deprecated";

  if (isDeprecatedCovid) {
    reviewReasons.push("outdated_service_possibly_discontinued");
    changeNotes.push("Marcado como 'deprecated' e não publicável devido a nota de descontinuação pós-pandemia.");
  }

  // Website & contacts
  const rawWebsite = raw.provider?.institution_website;
  const webNorm = normalizeUrl(rawWebsite);
  if (rawWebsite && webNorm.modified) {
    changeNotes.push(`Website normalizado de '${rawWebsite}' para '${webNorm.url ?? "null"}'.`);
  }

  const rawSupportContact = raw.feedback_and_updates?.feedback?.contact;
  let phone = normalizePhone(raw.provider?.call_center) || normalizePhone(rawSupportContact);
  let email = normalizeEmail(raw.provider?.institution_email) || normalizeEmail(rawSupportContact);
  const supportUrlNorm = normalizeUrl(rawSupportContact);
  let supportUrl = supportUrlNorm.url;
  if (!phone && !email && supportUrl && supportUrlNorm.modified) {
    changeNotes.push(`Contacto de suporte normalizado de '${rawSupportContact}' para URL '${supportUrl}'.`);
  }

  const rawFeedbackType = normalizeText(raw.feedback_and_updates?.feedback?.type)?.toLowerCase() || "";
  let channelType = "unknown";
  if (rawFeedbackType.includes("presencial") && (rawFeedbackType.includes("voz") || rawFeedbackType.includes("telefone"))) {
    channelType = "misto";
  } else if (rawFeedbackType.includes("voz") || rawFeedbackType.includes("telefone")) {
    channelType = "telefone";
  } else if (rawFeedbackType.includes("email") && rawFeedbackType.includes("online")) {
    channelType = "misto";
  } else if (rawFeedbackType.includes("email")) {
    channelType = "email";
  } else if (rawFeedbackType.includes("digital")) {
    channelType = "digital";
  } else if (rawFeedbackType.includes("presencial")) {
    channelType = "presencial";
  } else if (phone || email || supportUrl) {
    channelType = "digital";
  }

  // Online availability & URLs
  const rawOnlineForms = Array.isArray(raw.availability?.online?.online_forms)
    ? raw.availability.online.online_forms
    : raw.availability?.online?.url
      ? [raw.availability.online.url]
      : [];

  const onlineUrls = [];
  const appChannels = [];
  for (const entry of rawOnlineForms) {
    const parsed = normalizeUrl(entry);
    if (parsed.url) {
      if (!onlineUrls.includes(parsed.url)) onlineUrls.push(parsed.url);
      if (parsed.modified) changeNotes.push(`URL online normalizada de '${entry}' para '${parsed.url}'.`);
    } else if (parsed.appChannel) {
      appChannels.push(parsed.appChannel);
      changeNotes.push(`Canal não-URL '${entry}' movido de online_forms para app_channels.`);
    }
  }

  const onlineMode = normalizeOnlineMode(raw.availability?.online);

  // Operating hours
  const operatingHours = normalizeOperatingHours(raw.provider?.institution_hours);
  if (!operatingHours.reliable) {
    reviewReasons.push(operatingHours.raw ? "operating_hours_unstructured_or_ambiguous" : "missing_operating_hours");
  }

  // Location
  const rawJurisdiction = normalizeText(raw.availability?.jurisdiction)?.toLowerCase() || "";
  const { provinces, modified: provModified } = normalizeProvinceList(raw.availability?.provinces_served);
  if (provModified) {
    changeNotes.push("Lista provinces_served normalizada para nomenclatura canónica.");
  }

  let coverageScope = "national";
  if (rawJurisdiction.includes("internacional")) {
    coverageScope = "international";
  } else if (rawJurisdiction.includes("provincial") && !provinces.includes("ALL")) {
    coverageScope = "provincial";
  } else if (provinces.length > 0 && !provinces.includes("ALL")) {
    coverageScope = "provincial";
  }

  const coordinates = sanitizeCoordinates(raw.logistics?.gps, coverageScope);
  if (raw.logistics?.gps && Object.keys(raw.logistics.gps).length > 0 && !coordinates) {
    reviewReasons.push("invalid_gps_coordinates_removed");
    changeNotes.push("Coordenadas GPS inválidas removidas.");
  } else if (!coordinates) {
    reviewReasons.push("missing_gps_coordinates");
  } else if (coordinates.precision === "reference_only") {
    reviewReasons.push("coordinates_are_reference_only_not_verified");
  }

  const centers = Array.isArray(raw.logistics?.service_centers_referenced)
    ? [...new Set(raw.logistics.service_centers_referenced.map((c) => normalizeText(c)).filter(Boolean))]
    : [];

  // Requirements & process
  const mapDoc = (d) => ({
    name: normalizeText(d.name) || "Documento não especificado",
    format: normalizeDocumentFormat(d.documents_format),
    note: normalizeText(d.note),
  });

  const mandatoryDocs = (raw.requirements?.mandatory_documents || []).map(mapDoc);
  const optionalDocs = (raw.requirements?.optional_documents || []).map(mapDoc);

  const steps = Array.isArray(raw.process?.service_steps)
    ? raw.process.service_steps.map((s) => normalizeText(s)).filter(Boolean)
    : [];
  const checklist = Array.isArray(raw.process?.checklist_summary)
    ? raw.process.checklist_summary.map((s) => normalizeText(s)).filter(Boolean)
    : [];

  if (steps.length === 0) {
    reviewReasons.push("missing_process_steps");
  }

  // Legal basis & validity period corruption checks
  const { legalCorrupted, legalReason, validityCorrupted, validityReason } = detectCorruptedLegalAndValidity(raw);

  let legalBasis = null;
  if (legalCorrupted) {
    reviewReasons.push("corrupted_legal_basis_quarantined");
    changeNotes.push("Base legal desalinhada removida da publicação e movida para quarentena.");
    quarantineCollector.field_quarantines.push({
      service_id: raw.id,
      domain,
      service_name: raw.service_name,
      field: "legal_basis",
      reason: legalReason,
      quarantined_value: raw.legal_basis ?? null,
    });
  } else if (raw.legal_basis?.law_number && raw.legal_basis?.law_name) {
    const lawUrlNorm = normalizeUrl(raw.legal_basis.url);
    legalBasis = {
      law_number: normalizeText(raw.legal_basis.law_number),
      law_name: normalizeText(raw.legal_basis.law_name),
      publication_date: normalizeText(raw.legal_basis.publication_date),
      article: normalizeText(raw.legal_basis.article),
      url: lawUrlNorm.url,
    };
  } else {
    reviewReasons.push("missing_legal_basis");
  }

  let validityPeriod = null;
  if (validityCorrupted) {
    reviewReasons.push("corrupted_validity_period_quarantined");
    changeNotes.push("Período de validade desalinhado removido da publicação e movido para quarentena.");
    quarantineCollector.field_quarantines.push({
      service_id: raw.id,
      domain,
      service_name: raw.service_name,
      field: "validity_period",
      reason: validityReason,
      quarantined_value: raw.validity_period ?? null,
    });
  } else if (raw.validity_period && typeof raw.validity_period === "object") {
    validityPeriod = {
      duration_years: typeof raw.validity_period.duration_years === "number" ? raw.validity_period.duration_years : null,
      renewable: Boolean(raw.validity_period.renewable),
      renewal_advance_months:
        typeof raw.validity_period.renewal_advance_months === "number"
          ? raw.validity_period.renewal_advance_months
          : null,
      notes: normalizeText(raw.validity_period.notes),
    };
  } else {
    reviewReasons.push("missing_validity_period");
  }

  // Related services
  const { related, wasNonArray } = normalizeRelatedServices(raw.related_services, allRawIds, raw.id);
  if (wasNonArray) {
    changeNotes.push("Campo related_services normalizado de objeto para array de IDs.");
  }

  // Verification criteria (strictly reflecting real evidence only!)
  const costVerified = raw.financials?.cost_verified === true;
  const websiteVerified = Boolean(webNorm.url && raw.provider?.website_verified === true);
  const emailVerified = Boolean(email && raw.provider?.email_verified === true);
  const phoneVerified = Boolean(phone && raw.provider?.call_center_verified === true);

  if (!costVerified) reviewReasons.push("cost_not_verified");
  if (!webNorm.url) {
    reviewReasons.push("missing_official_website");
  } else if (!websiteVerified) {
    reviewReasons.push("website_not_verified");
  }
  if (!phone && !email && !supportUrl) {
    reviewReasons.push("missing_direct_contact");
  }
  if (!raw.feedback_and_updates?.last_reviewed) {
    reviewReasons.push("never_editorially_reviewed");
  }

  // Check duplicate / overlap
  const dupRule = DUPLICATE_RULES.get(raw.id);
  const overlapWith = OVERLAP_RULES.get(raw.id) || [];
  if (dupRule) {
    reviewReasons.push("duplicate_candidate");
  }
  if (overlapWith.length > 0) {
    reviewReasons.push("potential_semantic_overlap");
  }

  const criteria = {
    cost_verified: costVerified,
    website_verified: websiteVerified,
    email_verified: emailVerified,
    phone_verified: phoneVerified,
    hours_verified: false, // Nenhum horário possui verificação documental independente na origem
    location_verified: false, // Nenhuma morada/GPS possui verificação de campo na origem
    legal_basis_verified: false, // Nenhuma base legal possui auditoria jurídica formal registada
  };

  const isFullyVerified = Object.values(criteria).every(Boolean);
  const hasCriticalReviewIssue =
    legalCorrupted ||
    validityCorrupted ||
    isDeprecatedCovid ||
    Boolean(dupRule) ||
    !costVerified ||
    steps.length === 0 ||
    !raw.feedback_and_updates?.last_reviewed ||
    (!webNorm.url && !phone && !email && !supportUrl);

  let verificationStatus = "needs_review";
  if (isFullyVerified) {
    verificationStatus = "verified";
  } else if (!hasCriticalReviewIssue) {
    verificationStatus = "pending_validation";
  }

  const publishable = activityStatus === "active" && !dupRule;

  const serviceObj = {
    id: raw.id,
    external_id: normalizeText(raw.service_id_external),
    domain,
    name: normalizeText(raw.service_name),
    aliases: [...new Set((raw.service_aliases || []).map((a) => normalizeText(a)).filter(Boolean))],
    description,
    category,
    subcategory,
    priority,
    languages: (raw.context?.language_options || ["Português"]).map((l) =>
      l.toLowerCase().includes("portug") ? "pt-AO" : l.toLowerCase().includes("ingl") ? "en" : l
    ),
    activity_status: activityStatus,
    status_details: {
      suspended_until: raw.service_status?.suspended_until ?? null,
      deprecation_date: raw.service_status?.deprecation_date ?? null,
      note: normalizeText(raw.context?.status_note) || (isDeprecatedCovid ? "Serviço sinalizado como possivelmente descontinuado pós-pandemia na fonte original." : null),
    },
    verification: {
      status: verificationStatus,
      publishable,
      completeness_score: 0,
      confidence_score: computeConfidenceScore(criteria, operatingHours.reliable, Boolean(legalBasis)),
      criteria,
      verified_at: null,
      review_reasons: [...new Set(reviewReasons)],
      duplicate_of: dupRule?.canonicalId ?? null,
      potential_overlap_with: overlapWith,
    },
    provenance: {
      source_name: sourceMeta.data_authority || "Angola Public Services Raw Dataset v3.3.0",
      source_file: `data/raw/services/${domain}.json`,
      source_url: webNorm.url,
      collection_method: "curated_raw_json_import",
      collected_at: normalizeText(raw.feedback_and_updates?.last_reviewed) || normalizeText(sourceMeta.last_updated_global) || "2026-02-15",
      last_updated_at: normalizeText(raw.feedback_and_updates?.last_updated) || normalizeText(sourceMeta.last_updated) || "2026-02-15",
      last_reviewed_raw: normalizeText(raw.feedback_and_updates?.last_reviewed),
      last_verified_at: null,
      validation_status: publishable
        ? verificationStatus === "pending_validation"
          ? "valid"
          : "needs_review"
        : "quarantined",
      change_notes: changeNotes,
    },
    provider: {
      name: normalizeText(raw.provider?.entity_full_name) || "Entidade não informada",
      acronym: normalizeText(raw.provider?.acronym),
      ministry: normalizeText(raw.provider?.ministry),
      website: webNorm.url,
      notes: normalizeText(raw.provider?.note) || normalizeText(raw.provider?.location_notes) || normalizeText(raw.provider?.portal_note),
    },
    contacts: {
      phone,
      email,
      support_url: supportUrl,
      channel_name: normalizeText(raw.feedback_and_updates?.feedback?.channel_name),
      channel_type: channelType,
    },
    operating_hours: operatingHours,
    location: {
      country: "AO",
      coverage_scope: coverageScope,
      provinces,
      province: coverageScope === "provincial" && provinces.length === 1 ? provinces[0] : null,
      municipality: null,
      district: null,
      address: null,
      coverage_notes: normalizeText(raw.availability?.coverage_area_notes),
      coordinates,
      service_centers_referenced: centers,
    },
    availability: {
      online_available: Boolean(raw.availability?.online?.available),
      online_mode: onlineMode,
      online_urls: onlineUrls,
      app_channels: appChannels,
      notes: normalizeText(raw.availability?.online?.notes),
    },
    requirements: {
      eligibility: normalizeText(raw.requirements?.eligibility_notes),
      mandatory_documents: mandatoryDocs,
      optional_documents: optionalDocs,
    },
    process: {
      steps,
      checklist,
    },
    financials: {
      cost_kz: typeof raw.financials?.cost_kz === "number" ? raw.financials.cost_kz : null,
      currency: normalizeText(raw.financials?.currency) || "Kz",
      payment_method: normalizeText(raw.financials?.payment_method),
      cost_reference_year: typeof raw.financials?.cost_reference_year === "number" ? raw.financials.cost_reference_year : null,
      urgency_details: raw.financials?.urgency_details ?? null,
      notes: normalizeText(raw.financials?.notes),
    },
    performance: {
      average_wait_time_minutes:
        typeof raw.performance?.average_wait_time_minutes === "number"
          ? raw.performance.average_wait_time_minutes
          : null,
      processing_time_days:
        typeof raw.performance?.processing_time_days === "number"
          ? raw.performance.processing_time_days
          : null,
      success_rate_percent:
        typeof raw.performance?.service_success_rate_percent === "number"
          ? raw.performance.service_success_rate_percent
          : null,
      notes: normalizeText(raw.performance?.note),
    },
    legal_basis: legalBasis,
    validity_period: validityPeriod,
    related_services: related,
  };

  serviceObj.verification.completeness_score = computeCompletenessScore(serviceObj);

  if (dupRule) {
    quarantineCollector.service_quarantines.push({
      id: raw.id,
      domain,
      name: raw.service_name,
      category: "duplicate",
      canonical_id: dupRule.canonicalId,
      publishable: false,
      reason: dupRule.reason,
      preserved_record: serviceObj,
    });
  } else if (isDeprecatedCovid) {
    quarantineCollector.service_quarantines.push({
      id: raw.id,
      domain,
      name: raw.service_name,
      category: "outdated",
      canonical_id: null,
      publishable: false,
      reason: "Serviço sinalizado na fonte original como possivelmente descontinuado pós-pandemia e com portal inoperacional.",
      preserved_record: serviceObj,
    });
  }

  return serviceObj;
}

async function main() {
  const rawServicesDir = path.join(RAW_DIR, "services");
  const files = (await fs.readdir(rawServicesDir)).filter((f) => f.endsWith(".json")).sort();

  const rawByDomain = [];
  const allRawIds = new Set();

  for (const file of files) {
    const domain = path.basename(file, ".json");
    const content = JSON.parse(await fs.readFile(path.join(rawServicesDir, file), "utf8"));
    const reg = content.angola_public_services_api_registry;
    const services = reg?.services || [];
    for (const s of services) {
      allRawIds.add(s.id);
    }
    rawByDomain.push({ domain, file, metadata: reg?.metadata || {}, services });
  }

  const quarantineCollector = {
    generated_at: new Date().toISOString(),
    policy: "Registos com problemas graves, duplicados ou desatualizados não são eliminados silenciosamente; são isolados da publicação pública e preservados para auditoria/reconciliação.",
    service_quarantines: [],
    field_quarantines: [],
    overlap_candidates: [
      {
        services: ["AO-SER-TRB-002", "AO-SER-MIG-002"],
        reason: "Autorização de Trabalho (MAPTSS/SME) e Visto de Trabalho (SME) partilham o mesmo custo estimado (150.000 Kz) e entidade (SME), exigindo clarificação editorial da fronteira do fluxo.",
      },
    ],
  };

  const serviceSchema = JSON.parse(await fs.readFile(path.join(SCHEMAS_DIR, "service.schema.json"), "utf8"));
  const locationSchema = JSON.parse(await fs.readFile(path.join(SCHEMAS_DIR, "location.schema.json"), "utf8"));
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);
  const validateService = ajv.compile(serviceSchema);
  const validateLocation = ajv.compile(locationSchema);

  await fs.mkdir(path.join(PROCESSED_DIR, "services"), { recursive: true });
  await fs.mkdir(QUARANTINE_DIR, { recursive: true });
  await fs.mkdir(REPORTS_DIR, { recursive: true });

  const allProcessed = [];
  const byDomainStats = {};
  const centersMap = new Map();

  for (const { domain, metadata, services } of rawByDomain) {
    const normalizedList = [];
    for (const raw of services) {
      const sanitized = sanitizeRecord(raw, domain, metadata, allRawIds, quarantineCollector);
      const valid = validateService(sanitized);
      if (!valid) {
        throw new Error(`Schema validation failed for ${domain}:${raw.id}: ${JSON.stringify(validateService.errors)}`);
      }
      normalizedList.push(sanitized);
      allProcessed.push(sanitized);

      for (const centerId of sanitized.location.service_centers_referenced) {
        if (!centersMap.has(centerId)) {
          centersMap.set(centerId, {
            id: centerId,
            name: null,
            country: "AO",
            province: null,
            municipality: null,
            district: null,
            address: null,
            coordinates: null,
            verification_status: "unverified_reference",
            referenced_by_services: [],
            notes: "ID referenciado nos registos originais sem ficheiro mestre de infraestrutura ou endereço verificado disponível.",
          });
        }
        centersMap.get(centerId).referenced_by_services.push(sanitized.id);
      }
    }

    const publishableCount = normalizedList.filter((s) => s.verification.publishable).length;
    byDomainStats[domain] = {
      total: normalizedList.length,
      publishable: publishableCount,
      non_publishable: normalizedList.length - publishableCount,
      pending_validation: normalizedList.filter((s) => s.verification.status === "pending_validation").length,
      needs_review: normalizedList.filter((s) => s.verification.status === "needs_review").length,
      verified: normalizedList.filter((s) => s.verification.status === "verified").length,
    };

    const outputPayload = {
      domain,
      schema_version: "1.0.0",
      generated_at: quarantineCollector.generated_at,
      source_version: metadata.version || "3.3.0",
      total_services: normalizedList.length,
      publishable_services: publishableCount,
      services: normalizedList,
    };

    await fs.writeFile(
      path.join(PROCESSED_DIR, "services", `${domain}.json`),
      JSON.stringify(outputPayload, null, 2) + "\n",
      "utf8"
    );
  }

  // Build locations.json
  const locations = [...centersMap.values()].sort((a, b) => a.id.localeCompare(b.id));
  for (const loc of locations) {
    loc.referenced_by_services = [...new Set(loc.referenced_by_services)].sort();
    if (!validateLocation(loc)) {
      throw new Error(`Location schema validation failed for ${loc.id}: ${JSON.stringify(validateLocation.errors)}`);
    }
  }
  await fs.writeFile(
    path.join(PROCESSED_DIR, "locations.json"),
    JSON.stringify({ generated_at: quarantineCollector.generated_at, total: locations.length, locations }, null, 2) + "\n",
    "utf8"
  );

  // Build categories.json
  const categoriesSummary = CANONICAL_CATEGORIES.map((cat) => {
    const matching = allProcessed.filter((s) => s.category === cat);
    const publishable = matching.filter((s) => s.verification.publishable);
    const subcategories = [...new Set(matching.map((s) => s.subcategory).filter(Boolean))].sort();
    return {
      name: cat,
      subcategories,
      total_services: matching.length,
      publishable_services: publishable.length,
    };
  });
  await fs.writeFile(
    path.join(PROCESSED_DIR, "categories.json"),
    JSON.stringify({ generated_at: quarantineCollector.generated_at, categories: categoriesSummary }, null, 2) + "\n",
    "utf8"
  );

  // Build catalog.json
  const catalog = {
    name: "Tchiva Services Data Catalog",
    version: "1.0.0",
    source_dataset_version: "3.3.0",
    generated_at: quarantineCollector.generated_at,
    total_services: allProcessed.length,
    publishable_services: allProcessed.filter((s) => s.verification.publishable).length,
    domains: Object.entries(byDomainStats).map(([id, stats]) => ({
      id,
      file: `services/${id}.json`,
      ...stats,
    })),
  };
  await fs.writeFile(path.join(PROCESSED_DIR, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n", "utf8");

  // Save quarantine
  await fs.writeFile(path.join(QUARANTINE_DIR, "records.json"), JSON.stringify(quarantineCollector, null, 2) + "\n", "utf8");

  // Build data quality report
  const reasonCounts = {};
  for (const s of allProcessed) {
    for (const r of s.verification.review_reasons) {
      reasonCounts[r] = (reasonCounts[r] || 0) + 1;
    }
  }

  const avgCompleteness = Math.round(
    allProcessed.reduce((acc, s) => acc + s.verification.completeness_score, 0) / allProcessed.length
  );
  const avgConfidence = Math.round(
    allProcessed.reduce((acc, s) => acc + s.verification.confidence_score, 0) / allProcessed.length
  );

  const report = {
    generated_at: quarantineCollector.generated_at,
    source_version: "3.3.0",
    summary: {
      total_raw_records: allProcessed.length,
      total_processed_records: allProcessed.length,
      publishable_records: allProcessed.filter((s) => s.verification.publishable).length,
      non_publishable_records: allProcessed.filter((s) => !s.verification.publishable).length,
      valid_records: allProcessed.filter((s) => s.provenance.validation_status === "valid").length,
      incomplete_records: allProcessed.filter((s) => s.verification.completeness_score < 85).length,
      needs_review_records: allProcessed.filter((s) => s.verification.status === "needs_review").length,
      duplicate_records: quarantineCollector.service_quarantines.filter((q) => q.category === "duplicate").length,
      outdated_records: quarantineCollector.service_quarantines.filter((q) => q.category === "outdated").length,
      quarantined_records: quarantineCollector.service_quarantines.length,
      quarantined_fields: quarantineCollector.field_quarantines.length,
      average_completeness_score: avgCompleteness,
      average_confidence_score: avgConfidence,
    },
    by_domain: byDomainStats,
    by_verification_status: {
      verified: allProcessed.filter((s) => s.verification.status === "verified").length,
      pending_validation: allProcessed.filter((s) => s.verification.status === "pending_validation").length,
      needs_review: allProcessed.filter((s) => s.verification.status === "needs_review").length,
      rejected: allProcessed.filter((s) => s.verification.status === "rejected").length,
      unverified: allProcessed.filter((s) => s.verification.status === "unverified").length,
    },
    issues_detected: reasonCounts,
    quarantine_summary: quarantineCollector.service_quarantines.map((q) => ({
      id: q.id,
      domain: q.domain,
      name: q.name,
      category: q.category,
      canonical_id: q.canonical_id,
      reason: q.reason,
    })),
  };

  await fs.writeFile(path.join(REPORTS_DIR, "data-quality-report.json"), JSON.stringify(report, null, 2) + "\n", "utf8");

  const md = [
    "# Relatório de Qualidade dos Dados — Tchiva",
    "",
    `Gerado em: \`${report.generated_at}\` | Origem: \`data/raw\` (versão ${report.source_version})`,
    "",
    "## Resumo Executivo",
    "",
    "| Métrica | Valor |",
    "|---|---:|",
    `| Registos brutos analisados | ${report.summary.total_raw_records} |`,
    `| Registos normalizados | ${report.summary.total_processed_records} |`,
    `| Publicáveis na API | ${report.summary.publishable_records} |`,
    `| Não publicáveis (quarentena) | ${report.summary.non_publishable_records} |`,
    `| Verificados integralmente (\`verified\`) | ${report.by_verification_status.verified} |`,
    `| Pendentes de validação (\`pending_validation\`) | ${report.by_verification_status.pending_validation} |`,
    `| Necessitam revisão (\`needs_review\`) | ${report.by_verification_status.needs_review} |`,
    `| Duplicados isolados | ${report.summary.duplicate_records} |`,
    `| Desatualizados isolados | ${report.summary.outdated_records} |`,
    `| Subcampos corrompidos colocados em quarentena | ${report.summary.quarantined_fields} |`,
    `| Completude média | ${report.summary.average_completeness_score}% |`,
    `| Confiança média verificada | ${report.summary.average_confidence_score}% |`,
    "",
    "## Problemas Detetados nos Registos",
    "",
    "| Problema | Ocorrências |",
    "|---|---:|",
    ...Object.entries(reasonCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `| \`${k}\` | ${v} |`),
    "",
    "## Registos em Quarentena (Excluídos da Publicação Padrão)",
    "",
    ...report.quarantine_summary.map(
      (q) => `- **${q.id}** (${q.domain}) — *${q.name}* [${q.category}]: ${q.reason}`
    ),
    "",
    "## Nota de Integridade",
    "",
    "Nenhum serviço foi marcado como `verified` porque nenhum registo possui verificação independente completa de custo, canais de contacto, horários e localização física.",
  ].join("\n");

  await fs.writeFile(path.join(REPORTS_DIR, "data-quality-report.md"), md + "\n", "utf8");

  console.log(JSON.stringify(report.summary, null, 2));
}

main().catch((err) => {
  console.error("[INGEST_ERROR]", err);
  process.exit(1);
});
