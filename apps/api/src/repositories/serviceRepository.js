import Fuse from "fuse.js";
import { normalizeFoldText } from "../utils/normalizers.js";

const FUSE_KEYS = [
  { name: "name", weight: 0.35 },
  { name: "aliases", weight: 0.25 },
  { name: "id", weight: 0.15 },
  { name: "external_id", weight: 0.1 },
  { name: "description", weight: 0.12 },
  { name: "category", weight: 0.08 },
  { name: "subcategory", weight: 0.06 },
  { name: "provider.name", weight: 0.07 },
  { name: "provider.acronym", weight: 0.07 },
  { name: "requirements.eligibility", weight: 0.04 },
];

const FUSE_OPTIONS = {
  keys: FUSE_KEYS,
  threshold: 0.38,
  distance: 200,
  includeScore: true,
  minMatchCharLength: 2,
  ignoreLocation: true,
};

export function createServiceRepository({
  servicesByDomain,
  catalog,
  categories,
  locations,
  quarantine,
  qualityReport,
}) {
  const byId = new Map();
  const byExternalId = new Map();
  const byDomain = new Map();
  const allServices = [];

  for (const [domain, list] of Object.entries(servicesByDomain)) {
    byDomain.set(domain, list);
    for (const service of list) {
      allServices.push(service);
      byId.set(service.id.toUpperCase(), service);
      if (service.external_id) {
        byExternalId.set(service.external_id.toUpperCase(), service);
      }
    }
  }

  const publishableServices = allServices.filter((s) => s.verification.publishable);
  const fuseAll = new Fuse(allServices, FUSE_OPTIONS);
  const fusePublishable = new Fuse(publishableServices, FUSE_OPTIONS);

  const domainNames = Object.keys(servicesByDomain).sort();
  const categoriesIndex = (categories || []).map((cat) => ({
    ...cat,
    _folded: normalizeFoldText(cat.name),
  }));

  return {
    catalog,
    categories: categoriesIndex,
    locations: locations || [],
    quarantine: quarantine || { service_quarantines: [], field_quarantines: [] },
    qualityReport: qualityReport || null,
    domains: domainNames,
    allServices,
    publishableServices,
    byId,
    byExternalId,
    byDomain,
    searchIndex(query, includeUnpublishable = false) {
      const index = includeUnpublishable ? fuseAll : fusePublishable;
      return index.search(query);
    },
    findById(idOrExternalId) {
      if (!idOrExternalId || typeof idOrExternalId !== "string") return null;
      const key = idOrExternalId.trim().toUpperCase();
      return byId.get(key) || byExternalId.get(key) || null;
    },
  };
}
