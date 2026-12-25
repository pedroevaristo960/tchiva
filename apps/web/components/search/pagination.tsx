import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { Pagination as PaginationData } from "@/lib/api/types";
import { searchHref, type Filters } from "@/lib/filters";
import { LinkPending } from "../link-pending";

export function Pagination({ pagination, filters }: { pagination: PaginationData; filters: Filters }) {
  const { page, totalPages, hasNext, hasPrev } = pagination;
  if (totalPages <= 1) return null;
  const href = (target: number) => searchHref({ ...filters, page: target });

  return (
    <nav aria-label="Páginas de resultados" className="mt-6 flex items-center justify-between gap-3">
      {hasPrev ? (
        <Link href={href(page - 1)} rel="prev" className="btn btn-quiet">
          <ChevronLeft className="size-4" aria-hidden />
          Anterior
        </Link>
      ) : (
        <span className="hidden w-28 sm:block" />
      )}
      <p className="text-sm whitespace-nowrap text-ink-muted">
        Página <strong className="text-ink">{page}</strong> de {totalPages}
      </p>
      {hasNext ? (
        <Link href={href(page + 1)} rel="next" className="btn btn-quiet relative">
          Seguinte
          <ChevronRight className="size-4" aria-hidden />
          <LinkPending className="absolute -left-6" />
        </Link>
      ) : (
        <span className="hidden w-28 sm:block" />
      )}
    </nav>
  );
}
