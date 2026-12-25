import type { OnlineMode, RequiredDocument, ServiceDetail, ServiceSummary, VerificationStatus } from "./api/types";
import { slugify } from "./text.ts";

export function serviceHref(service: { id: string; name: string }): string {
  return `/servicos/${slugify(service.name)}-${service.id.toLowerCase()}`;
}

export function idFromSlug(slug: string): string | null {
  const match = /(?:^|-)(ao-ser-(?:[a-z]{2,4}-)?\d{3})$/i.exec(slug);
  return match ? match[1].toUpperCase() : null;
}

export const STATUS_INFO: Record<VerificationStatus, { label: string; short: string; meaning: string }> = {
  verified: {
    label: "Verificado",
    short: "Verificado",
    meaning: "Custo, contactos, horário, local e base legal foram confirmados de forma independente.",
  },
  pending_validation: {
    label: "Pendente de verificação",
    short: "Pendente",
    meaning: "O registo está completo e sem conflitos conhecidos, mas ainda aguarda confirmação institucional.",
  },
  needs_review: {
    label: "Precisa de revisão",
    short: "Em revisão",
    meaning: "Falta informação ou há dados por confirmar. Use como orientação e confirme antes de se deslocar.",
  },
  unverified: {
    label: "Não verificado",
    short: "Não verificado",
    meaning: "Este registo ainda não foi avaliado.",
  },
  rejected: {
    label: "Informação inválida",
    short: "Inválido",
    meaning: "A informação deste registo foi considerada inválida.",
  },
};

export const CRITERIA_LABELS: Record<keyof ServiceDetail["verification"]["criteria"], string> = {
  cost_verified: "Custo",
  phone_verified: "Telefone",
  email_verified: "Email",
  website_verified: "Website",
  hours_verified: "Horário",
  location_verified: "Local de atendimento",
  legal_basis_verified: "Base legal",
};

export const MODE_LABELS: Record<OnlineMode, string> = {
  total: "Totalmente online",
  partial: "Parte online",
  mixed: "Online e presencial",
  priority: "Sobretudo online",
  scheduling: "Agendamento online",
  none: "Presencial",
};

export const DOCUMENT_FORMATS: Record<RequiredDocument["format"], string | null> = {
  original: "Original",
  copy: "Cópia",
  certified_copy: "Cópia autenticada",
  digital: "Digital",
  physical: "Em papel",
  printed: "Impresso",
  legal_document: "Documento legal",
  reference: "Número ou referência",
  in_person: "Presença da pessoa",
  receipt: "Comprovativo",
  unspecified: null,
};

const number = new Intl.NumberFormat("pt-PT", { useGrouping: "always" } as Intl.NumberFormatOptions);

/**
 * A API guarda `0` tanto para serviços gratuitos como para custos que não
 * soube quantificar. Só dizemos "Gratuito" quando o custo foi confirmado.
 */
export function formatCost(service: {
  financials: Pick<ServiceSummary["financials"], "cost_kz" | "currency">;
  verification: { criteria: { cost_verified: boolean } };
}): { label: string; value: string; confirmed: boolean; known: boolean } | null {
  const { cost_kz: cost, currency } = service.financials;
  const confirmed = service.verification.criteria.cost_verified;
  if (cost === null) return null;
  if (cost === 0) {
    return { label: "Custo", value: confirmed ? "Gratuito" : "Por confirmar", confirmed, known: confirmed };
  }
  return {
    label: confirmed ? "Custo" : "Custo indicativo",
    value: `${number.format(cost).replace(/\s/g, ".")} ${currency}`,
    confirmed,
    known: true,
  };
}

export function formatDuration(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return "No próprio dia";
  return `Cerca de ${days} ${days === 1 ? "dia" : "dias"}`;
}

export function formatCoverage(location: Pick<ServiceSummary["location"], "coverage_scope" | "provinces">): string {
  if (location.provinces.includes("ALL")) return "Todo o país";
  if (location.provinces.length) return location.provinces.join(", ");
  return location.coverage_scope === "international" ? "Fora de Angola" : "Cobertura por confirmar";
}

const dateFormat = new Intl.DateTimeFormat("pt-PT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(`${iso}T00:00:00Z`));
}

export function isOlderThanMonths(iso: string, months: number, now = new Date()): boolean {
  const limit = new Date(`${iso}T00:00:00Z`);
  limit.setUTCMonth(limit.getUTCMonth() + months);
  return limit < now;
}

export function formatPhone(phone: string): string {
  return phone.replace(/^(\+244)(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
}

/** Remove a numeração incluída no texto da API ("1. Agendamento…"). */
export function stripStepNumber(step: string): string {
  return step.replace(/^\s*\d+\s*[.)ºª-]+\s*/, "");
}
