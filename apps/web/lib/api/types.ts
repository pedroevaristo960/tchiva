/**
 * Contratos da Tchiva API.
 *
 * `service.gen.ts` é gerado a partir de `apps/api/schemas/service.schema.json`
 * (`pnpm types:api`). O OpenAPI da API não descreve o corpo das respostas, por
 * isso os restantes tipos derivam do schema segundo as projeções que os
 * controladores fazem (`formatServiceSummary` / `formatServiceDetail`).
 */
import type { TchivaNormalizedServiceSchema as ServiceRecord } from "./service.gen";

export type VerificationStatus = ServiceRecord["verification"]["status"];
export type VerificationCriteria = ServiceRecord["verification"]["criteria"];
export type OnlineMode = ServiceRecord["availability"]["online_mode"];
export type OperatingHours = ServiceRecord["operating_hours"];
export type RequiredDocument = ServiceRecord["requirements"]["mandatory_documents"][number];

/** `GET /services/:id` */
export type ServiceDetail = Omit<ServiceRecord, "provenance"> & {
  provenance: Omit<ServiceRecord["provenance"], "source_file" | "change_notes">;
};

/** Item de `GET /services` e `GET /search` */
export type ServiceSummary = Pick<
  ServiceRecord,
  | "id"
  | "external_id"
  | "domain"
  | "name"
  | "description"
  | "category"
  | "subcategory"
  | "priority"
  | "activity_status"
> & {
  verification: Pick<
    ServiceRecord["verification"],
    "status" | "publishable" | "confidence_score" | "completeness_score" | "verified_at" | "criteria"
  >;
  provider: Pick<ServiceRecord["provider"], "name" | "acronym" | "website">;
  location: Pick<ServiceRecord["location"], "country" | "coverage_scope" | "provinces">;
  availability: Pick<ServiceRecord["availability"], "online_available" | "online_mode">;
  operating_hours: Pick<OperatingHours, "raw" | "reliable" | "is_24h">;
  financials: Pick<ServiceRecord["financials"], "cost_kz" | "currency">;
  performance: Pick<ServiceRecord["performance"], "processing_time_days">;
  last_updated_at: string;
  /** Só presente quando a pesquisa inclui `q`. */
  relevance_score?: number;
};

export type Category = { name: string; subcategories: string[]; total_services: number };

export type Province = {
  province: string;
  services_available: number;
  national_services: number;
  provincial_services: number;
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

export type ServiceSort =
  | "relevance"
  | "verification"
  | "name_asc"
  | "name_desc"
  | "cost_asc"
  | "cost_desc"
  | "updated_desc";

/** Parâmetros aceites por `GET /services` e `GET /search`. */
export type ServiceQuery = {
  q?: string;
  category?: string;
  subcategory?: string;
  province?: string;
  online?: boolean;
  availableNow?: boolean;
  verificationStatus?: VerificationStatus;
  sort?: ServiceSort;
  page?: number;
  limit?: number;
};

export type Envelope<T, M = object> = {
  status: "success" | "error";
  message: string;
  data: T;
  meta?: { requestId?: string | null; code?: string } & M;
};
