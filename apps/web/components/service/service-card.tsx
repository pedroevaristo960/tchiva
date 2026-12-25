import Link from "next/link";
import type { ServiceSummary } from "@/lib/api/types";
import { MODE_LABELS, formatCost, formatCoverage, formatDate, formatDuration, serviceHref } from "@/lib/service";
import { plural } from "@/lib/text";
import { CategoryIcon } from "../category-icon";
import { LinkPending } from "../link-pending";
import { VerificationBadge } from "./verification-badge";

/** Cartão de resultado: responde a "é isto?" e "quanto, quando, como?" sem abrir o detalhe. */
export function ServiceCard({ service }: { service: ServiceSummary }) {
  const cost = formatCost(service);
  const days = service.performance.processing_time_days;
  // Forma curta: as três colunas têm de caber em 320px.
  const duration = days ? plural(days, "dia", "dias") : formatDuration(days);
  const facts = [
    cost && { label: cost.label, value: cost.value },
    duration && { label: "Prazo estimado", value: duration },
    { label: "Atendimento", value: MODE_LABELS[service.availability.online_mode] },
  ].filter((fact) => fact !== null && fact !== "") as { label: string; value: string }[];

  return (
    <article className="group relative rounded-panel border border-line bg-surface transition-[border-color,box-shadow] duration-200 focus-within:border-brand hover:border-brand hover:shadow-raised">
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm text-ink-muted">
            <CategoryIcon name={service.category} className="size-4 text-brand" />
            {service.category}
          </span>
          <VerificationBadge status={service.verification.status} />
        </div>

        <h3 className="mt-2.5 text-lg leading-snug font-bold sm:text-xl">
          <Link
            href={serviceHref(service)}
            prefetch={false}
            className="after:absolute after:inset-0 after:rounded-panel group-hover:text-brand-strong focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand"
          >
            {service.name}
            <LinkPending className="ml-2 inline" />
          </Link>
        </h3>
        <p className="mt-1 text-sm text-ink-muted">
          {service.provider.name}
          {service.location.provinces.length > 0 && <> · {formatCoverage(service.location)}</>}
        </p>
        <p className="mt-2 line-clamp-2 max-w-prose text-ink-muted">{service.description}</p>
      </div>

      <dl className="grid auto-cols-fr grid-flow-col border-t border-dashed border-line-strong/60 px-4 py-3 text-[0.9375rem] sm:flex sm:px-5 sm:text-base">
        {facts.map((fact, index) => (
          <div
            key={fact.label}
            className={index > 0 ? "border-l border-dashed border-line-strong/60 pl-3 sm:ml-4 sm:pl-4" : "pr-2 sm:pr-0"}
          >
            <dt className="text-[0.8125rem] leading-snug text-ink-subtle">{fact.label}</dt>
            <dd className="leading-snug font-semibold">{fact.value}</dd>
          </div>
        ))}
        <div className="ml-auto hidden self-end text-[0.8125rem] text-ink-subtle lg:block">
          <dt className="sr-only">Atualização</dt>
          <dd>Atualizado em {formatDate(service.last_updated_at)}</dd>
        </div>
      </dl>
    </article>
  );
}
