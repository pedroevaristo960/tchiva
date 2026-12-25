import { ANGOLA_PROVINCES, normalizeFoldText } from "../utils/normalizers.js";

const VERIFICATION_RANK = {
  verified: 4,
  pending_validation: 3,
  needs_review: 2,
  unverified: 1,
  rejected: 0,
};

const LUANDA_WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

export function getCurrentLuandaDayAndTime(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Luanda",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
  const weekdayMap = {
    Sun: "SUN",
    Mon: "MON",
    Tue: "TUE",
    Wed: "WED",
    Thu: "THU",
    Fri: "FRI",
    Sat: "SAT",
  };
  return {
    day: weekdayMap[parts.weekday] || LUANDA_WEEKDAYS[now.getUTCDay()],
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function isServiceAvailableAt(service, day, time) {
  const hours = service.operating_hours;
  // Never guess availability when hours are missing or unstructured/unreliable
  if (!hours || !hours.reliable) {
    return false;
  }

  if (hours.is_24h) {
    return true;
  }

  if (!Array.isArray(hours.schedule) || hours.schedule.length === 0) {
    return false;
  }

  return hours.schedule.some((slot) => {
    const dayMatches = !day || slot.days.includes(day);
    if (!dayMatches) return false;
    if (!time) return true;
    return time >= slot.opens && time <= slot.closes;
  });
}

export function formatServiceSummary(service, relevanceScore = null) {
  return {
    id: service.id,
    external_id: service.external_id,
    domain: service.domain,
    name: service.name,
    description: service.description,
    category: service.category,
    subcategory: service.subcategory,
    priority: service.priority,
    activity_status: service.activity_status,
    verification: {
      status: service.verification.status,
      publishable: service.verification.publishable,
      confidence_score: service.verification.confidence_score,
      completeness_score: service.verification.completeness_score,
      verified_at: service.verification.verified_at,
      criteria: service.verification.criteria,
    },
    provider: {
      name: service.provider.name,
      acronym: service.provider.acronym,
      website: service.provider.website,
    },
    location: {
      country: service.location.country,
      coverage_scope: service.location.coverage_scope,
      provinces: service.location.provinces,
    },
    availability: {
      online_available: service.availability.online_available,
      online_mode: service.availability.online_mode,
    },
    operating_hours: {
      raw: service.operating_hours.raw,
      reliable: service.operating_hours.reliable,
      is_24h: service.operating_hours.is_24h,
    },
    financials: {
      cost_kz: service.financials.cost_kz,
      currency: service.financials.currency,
    },
    performance: {
      processing_time_days: service.performance.processing_time_days,
    },
    last_updated_at: service.provenance.last_updated_at,
    ...(relevanceScore !== null && { relevance_score: relevanceScore }),
  };
}

export function formatServiceDetail(service) {
  // Expose structured product & provenance details while keeping internal pipeline change_notes concise
  return {
    id: service.id,
    external_id: service.external_id,
    domain: service.domain,
    name: service.name,
    aliases: service.aliases,
    description: service.description,
    category: service.category,
    subcategory: service.subcategory,
    priority: service.priority,
    languages: service.languages,
    activity_status: service.activity_status,
    status_details: service.status_details,
    verification: service.verification,
    provenance: {
      source_name: service.provenance.source_name,
      source_url: service.provenance.source_url,
      collection_method: service.provenance.collection_method,
      collected_at: service.provenance.collected_at,
      last_updated_at: service.provenance.last_updated_at,
      last_reviewed_raw: service.provenance.last_reviewed_raw,
      last_verified_at: service.provenance.last_verified_at,
      validation_status: service.provenance.validation_status,
    },
    provider: service.provider,
    contacts: service.contacts,
    operating_hours: service.operating_hours,
    location: service.location,
    availability: service.availability,
    requirements: service.requirements,
    process: service.process,
    financials: service.financials,
    performance: service.performance,
    legal_basis: service.legal_basis,
    validity_period: service.validity_period,
    related_services: service.related_services,
  };
}

export function queryServices(repository, filters = {}, now = new Date()) {
  const {
    q,
    domain,
    category,
    subcategory,
    province,
    online,
    verifiedOnly = false,
    verificationStatus,
    availableNow = false,
    day,
    time,
    activeOnly = true,
    includeUnpublishable = false,
    sort,
    page = 1,
    limit = 20,
  } = filters;

  const scoreById = new Map();
  let candidates;

  if (q) {
    const fuseMatches = repository.searchIndex(q, includeUnpublishable);
    const qFold = normalizeFoldText(q);
    candidates = fuseMatches.map(({ item, score }) => {
      let relevance = Number((1 - (score ?? 0)).toFixed(4));
      // Exact or prefix match boost
      if (item.id.toLowerCase() === qFold || item.external_id?.toLowerCase() === qFold) {
        relevance = 1.0;
      } else if (normalizeFoldText(item.name).includes(qFold)) {
        relevance = Math.min(1, Number((relevance + 0.12).toFixed(4)));
      }
      scoreById.set(item.id, relevance);
      return item;
    });

    // Also capture exact substring matches that Fuse threshold might miss on long titles
    const seen = new Set(candidates.map((c) => c.id));
    const pool = includeUnpublishable ? repository.allServices : repository.publishableServices;
    for (const s of pool) {
      if (seen.has(s.id)) continue;
      const haystack = normalizeFoldText(`${s.id} ${s.external_id || ""} ${s.name} ${s.aliases.join(" ")}`);
      if (haystack.includes(qFold)) {
        scoreById.set(s.id, 0.72);
        candidates.push(s);
      }
    }
  } else {
    candidates = includeUnpublishable
      ? [...repository.allServices]
      : [...repository.publishableServices];
  }

  // Apply structured filters
  const filtered = candidates.filter((s) => {
    if (!includeUnpublishable && !s.verification.publishable) return false;
    if (activeOnly && s.activity_status !== "active") return false;
    if (domain && s.domain !== domain) return false;

    if (category) {
      const target = normalizeFoldText(category);
      if (
        normalizeFoldText(s.category) !== target &&
        normalizeFoldText(s.subcategory || "") !== target
      ) {
        return false;
      }
    }

    if (subcategory) {
      if (normalizeFoldText(s.subcategory || "") !== normalizeFoldText(subcategory)) {
        return false;
      }
    }

    if (province) {
      const provList = s.location.provinces || [];
      const targetProv = normalizeFoldText(province);
      const hasProvince =
        provList.includes("ALL") ||
        provList.some((p) => normalizeFoldText(p) === targetProv);
      if (!hasProvince) return false;
    }

    if (online !== undefined && s.availability.online_available !== online) {
      return false;
    }

    if (verifiedOnly && s.verification.status !== "verified") {
      return false;
    }

    if (verificationStatus && s.verification.status !== verificationStatus) {
      return false;
    }

    if (availableNow || day || time) {
      const current = getCurrentLuandaDayAndTime(now);
      const targetDay = day || (availableNow ? current.day : null);
      const targetTime = time || (availableNow ? current.time : null);
      if (!isServiceAvailableAt(s, targetDay, targetTime)) {
        return false;
      }
    }

    return true;
  });

  // Sort consistently (always prioritizing verified services when sort is default)
  const effectiveSort = sort || (q ? "relevance" : "verification");

  filtered.sort((a, b) => {
    const rankDiff = (VERIFICATION_RANK[b.verification.status] || 0) - (VERIFICATION_RANK[a.verification.status] || 0);
    const confDiff = b.verification.confidence_score - a.verification.confidence_score;

    if (effectiveSort === "relevance" && q) {
      const sa = scoreById.get(a.id) || 0;
      const sb = scoreById.get(b.id) || 0;
      if (Math.abs(sb - sa) > 0.05) return sb - sa;
      if (rankDiff !== 0) return rankDiff;
      if (confDiff !== 0) return confDiff;
      return a.name.localeCompare(b.name, "pt");
    }

    if (effectiveSort === "name_asc") {
      return a.name.localeCompare(b.name, "pt");
    }
    if (effectiveSort === "name_desc") {
      return b.name.localeCompare(a.name, "pt");
    }
    if (effectiveSort === "cost_asc") {
      const ca = a.financials.cost_kz ?? Number.MAX_SAFE_INTEGER;
      const cb = b.financials.cost_kz ?? Number.MAX_SAFE_INTEGER;
      return ca !== cb ? ca - cb : a.name.localeCompare(b.name, "pt");
    }
    if (effectiveSort === "cost_desc") {
      const ca = a.financials.cost_kz ?? -1;
      const cb = b.financials.cost_kz ?? -1;
      return ca !== cb ? cb - ca : a.name.localeCompare(b.name, "pt");
    }
    if (effectiveSort === "updated_desc") {
      const ua = a.provenance.last_updated_at || "";
      const ub = b.provenance.last_updated_at || "";
      return ua !== ub ? ub.localeCompare(ua) : a.name.localeCompare(b.name, "pt");
    }

    // Default: "verification"
    if (rankDiff !== 0) return rankDiff;
    if (confDiff !== 0) return confDiff;
    return a.name.localeCompare(b.name, "pt");
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const slice = filtered.slice(offset, offset + limit);

  return {
    items: slice.map((item) => formatServiceSummary(item, q ? scoreById.get(item.id) ?? null : null)),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
    sort: effectiveSort,
  };
}

export function listCategoriesWithCounts(repository, { includeUnpublishable = false } = {}) {
  const pool = includeUnpublishable ? repository.allServices : repository.publishableServices;
  const map = new Map();

  for (const cat of repository.categories) {
    map.set(cat.name, {
      name: cat.name,
      subcategories: new Set(),
      total_services: 0,
    });
  }

  for (const service of pool) {
    if (!map.has(service.category)) {
      map.set(service.category, {
        name: service.category,
        subcategories: new Set(),
        total_services: 0,
      });
    }
    const entry = map.get(service.category);
    entry.total_services += 1;
    if (service.subcategory) {
      entry.subcategories.add(service.subcategory);
    }
  }

  return [...map.values()]
    .filter((entry) => entry.total_services > 0)
    .map((entry) => ({
      name: entry.name,
      subcategories: [...entry.subcategories].sort((a, b) => a.localeCompare(b, "pt")),
      total_services: entry.total_services,
    }))
    .sort((a, b) => a.name.localeCompare(b, "pt"));
}

export function listProvincesWithCounts(repository) {
  const pool = repository.publishableServices;
  const nationalCount = pool.filter((s) => s.location.provinces.includes("ALL")).length;

  return ANGOLA_PROVINCES.map((prov) => {
    const specificCount = pool.filter(
      (s) => !s.location.provinces.includes("ALL") && s.location.provinces.includes(prov)
    ).length;
    return {
      province: prov,
      services_available: nationalCount + specificCount,
      national_services: nationalCount,
      provincial_services: specificCount,
    };
  });
}
