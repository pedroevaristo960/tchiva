import "server-only";
import { cache } from "react";
import { toServiceQuery, type Filters } from "../filters";
import { fromSlug } from "../text";
import { apiGet } from "./client";
import { ApiError } from "./errors";
import type {
  Category,
  Pagination,
  Province,
  ServiceDetail,
  ServiceQuery,
  ServiceSummary,
  VerificationStatus,
} from "./types";

export const PAGE_SIZE = 12;

export type ServicePage = { items: ServiceSummary[]; pagination: Pagination };

export async function listServices(query: ServiceQuery): Promise<ServicePage> {
  const { data, meta } = await apiGet<ServiceSummary[], { pagination: Pagination }>("/services", {
    query,
    // "Aberto agora" depende da hora; não pode ficar 5 minutos em cache.
    revalidate: query.availableNow ? 60 : 300,
  });
  if (!Array.isArray(data) || !meta?.pagination) {
    throw new ApiError("contract", "Lista de serviços sem paginação");
  }
  return { items: data, pagination: meta.pagination };
}

export const getCategories = cache(async (): Promise<Category[]> => {
  const { data } = await apiGet<Category[]>("/categories");
  return [...data].sort((a, b) => a.name.localeCompare(b.name, "pt"));
});

export const getProvinces = cache(async (): Promise<Province[]> => {
  const { data } = await apiGet<Province[]>("/provinces");
  return data;
});

export async function searchServices(filters: Filters): Promise<ServicePage> {
  const [categories, provinces] = await Promise.all([
    filters.category ? getCategories() : [],
    filters.province ? getProvinces() : [],
  ]);
  const category = filters.category && fromSlug(categories.map((c) => c.name), filters.category);
  const subcategories = categories.find((c) => c.name === category)?.subcategories ?? [];

  return listServices(
    toServiceQuery(
      filters,
      {
        category,
        subcategory: filters.subcategory && fromSlug(subcategories, filters.subcategory),
        province: filters.province && fromSlug(provinces.map((p) => p.province), filters.province),
      },
      PAGE_SIZE,
    ),
  );
}

/** `null` quando o registo não existe, está inativo ou não é publicável (a API devolve 404). */
export const getService = cache(async (id: string): Promise<ServiceDetail | null> => {
  try {
    const { data } = await apiGet<ServiceDetail>(`/services/${encodeURIComponent(id)}`);
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.kind === "not_found") return null;
    throw error;
  }
});

export async function getRelatedServices(ids: string[]): Promise<ServiceDetail[]> {
  const results = await Promise.allSettled(ids.slice(0, 4).map((id) => getService(id)));
  return results.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
}

export async function countByStatus(status: VerificationStatus): Promise<number> {
  const { pagination } = await listServices({ verificationStatus: status, limit: 1 });
  return pagination.total;
}
