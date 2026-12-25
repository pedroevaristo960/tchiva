import type { ServiceQuery, ServiceSort, VerificationStatus } from "./api/types";

/** Estado da pesquisa, tal como vive no URL. Categorias e províncias são slugs. */
export type Filters = {
  q?: string;
  category?: string;
  subcategory?: string;
  province?: string;
  mode?: "online" | "presencial";
  openNow?: boolean;
  status?: VerificationStatus;
  sort?: ServiceSort;
  page?: number;
};

export type RawParams = Record<string, string | string[] | undefined>;

export const MIN_QUERY = 2;
export const MAX_QUERY = 100;
const MAX_PAGE = 1000;

export const SORT_LABELS: Partial<Record<ServiceSort, string>> = {
  relevance: "Mais relevantes",
  verification: "Estado de verificação",
  updated_desc: "Atualizados recentemente",
  name_asc: "Nome (A–Z)",
  cost_asc: "Custo mais baixo",
  cost_desc: "Custo mais alto",
};

export const STATUS_FILTERS: VerificationStatus[] = ["verified", "pending_validation", "needs_review"];

function first(value: string | string[] | undefined): string | undefined {
  const text = (Array.isArray(value) ? value[0] : value)?.trim();
  return text || undefined;
}

export function defaultSort(filters: Pick<Filters, "q">): ServiceSort {
  return filters.q ? "relevance" : "verification";
}

export function parseFilters(params: RawParams): Filters {
  const q = first(params.q)?.slice(0, MAX_QUERY).trim();
  const mode = first(params.modo);
  const status = first(params.estado) as VerificationStatus | undefined;
  const sort = first(params.ordem) as ServiceSort | undefined;
  const page = Number(first(params.pagina));

  const filters: Filters = {
    q: q && q.length >= MIN_QUERY ? q : undefined,
    category: first(params.categoria),
    subcategory: first(params.subcategoria),
    province: first(params.provincia),
    mode: mode === "online" || mode === "presencial" ? mode : undefined,
    openNow: first(params.aberto) === "1" || undefined,
    status: status && STATUS_FILTERS.includes(status) ? status : undefined,
    page: Number.isInteger(page) && page > 1 && page <= MAX_PAGE ? page : undefined,
  };
  // "Relevância" só tem significado com um termo de pesquisa.
  if (sort && sort in SORT_LABELS && sort !== defaultSort(filters) && (sort !== "relevance" || filters.q)) {
    filters.sort = sort;
  }
  return filters;
}

export function searchHref(filters: Filters): string {
  const params = new URLSearchParams();
  const set = (key: string, value: string | undefined) => value && params.set(key, value);
  set("q", filters.q);
  set("categoria", filters.category);
  set("subcategoria", filters.category && filters.subcategory);
  set("provincia", filters.province);
  set("modo", filters.mode);
  set("aberto", filters.openNow ? "1" : undefined);
  set("estado", filters.status);
  set("ordem", filters.sort);
  set("pagina", filters.page && filters.page > 1 ? String(filters.page) : undefined);
  const query = params.toString();
  return query ? `/pesquisa?${query}` : "/pesquisa";
}

/** Filtros aplicados, sem contar termo, ordenação e página. */
export function countActive(filters: Filters): number {
  return [
    filters.category,
    filters.subcategory,
    filters.province,
    filters.mode,
    filters.openNow,
    filters.status,
  ].filter(Boolean).length;
}

export function toServiceQuery(
  filters: Filters,
  names: { category?: string; subcategory?: string; province?: string },
  limit: number,
): ServiceQuery {
  return {
    q: filters.q,
    ...names,
    online: filters.mode ? filters.mode === "online" : undefined,
    availableNow: filters.openNow,
    verificationStatus: filters.status,
    sort: filters.sort,
    page: filters.page,
    limit,
  };
}

/**
 * A pesquisa da API é tolerante e devolve muitas correspondências fracas.
 * Com base no `relevance_score` real, indica onde terminam as fortes.
 */
export function strongMatchCount(scores: (number | undefined)[]): number {
  const known = scores.map((score) => score ?? 0);
  const top = Math.max(0, ...known);
  if (top === 0) return scores.length;
  const cut = known.findIndex((score) => score < top * 0.5);
  return cut === -1 ? scores.length : cut;
}
