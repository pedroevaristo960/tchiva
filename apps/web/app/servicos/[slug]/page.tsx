import { ChevronRight, CircleCheck, CircleDashed, ExternalLink, MapPin, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { ReactNode } from "react";
import { ContactBar, ContactList } from "@/components/service/contact-actions";
import { OpenStatus } from "@/components/service/open-status";
import { ServiceRow } from "@/components/service/service-row";
import { ShareButton } from "@/components/service/share-button";
import { VerificationBadge } from "@/components/service/verification-badge";
import { getRelatedServices, getService } from "@/lib/api/catalog";
import type { RequiredDocument, ServiceDetail, VerificationCriteria } from "@/lib/api/types";
import { contactActions, mapLink } from "@/lib/contact";
import { searchHref } from "@/lib/filters";
import { weekTable } from "@/lib/hours";
import {
  CRITERIA_LABELS,
  DOCUMENT_FORMATS,
  MODE_LABELS,
  STATUS_INFO,
  formatCost,
  formatCoverage,
  formatDate,
  formatDuration,
  idFromSlug,
  isOlderThanMonths,
  serviceHref,
  stripStepNumber,
} from "@/lib/service";
import { SITE_URL } from "@/lib/site";
import { slugify } from "@/lib/text";

type Props = PageProps<"/servicos/[slug]">;

async function load(params: Props["params"]) {
  const { slug } = await params;
  const id = idFromSlug(slug);
  const service = id && (await getService(id));
  if (!service) notFound();
  return { slug, service };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { service } = await load(params);
  const url = serviceHref(service);
  return {
    title: service.name,
    description: service.description,
    alternates: { canonical: url },
    openGraph: { title: service.name, description: service.description, url, type: "article", images: "/opengraph-image" },
  };
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-6">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Documents({ items }: { items: RequiredDocument[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((doc, index) => {
        const format = DOCUMENT_FORMATS[doc.format];
        return (
          <li key={`${doc.name}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <span className="min-w-0 flex-1 basis-56">
              <span className="font-semibold">{doc.name}</span>
              {doc.note && <span className="block text-sm text-ink-muted">{doc.note}</span>}
            </span>
            {format && <span className="text-sm text-ink-muted">{format}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div className="border-dashed border-line-strong/60 py-3 not-first:border-t sm:flex-1 sm:px-5 sm:py-1 sm:not-first:border-t-0 sm:not-first:border-l">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="text-lg leading-snug font-bold">{value}</dd>
      {note && <dd className="mt-1 text-sm text-ink-muted">{note}</dd>}
    </div>
  );
}

const URGENCY_LABELS: Record<string, string> = {
  normal: "Normal",
  urgente: "Urgente",
  imediato: "Imediato",
  express: "Expresso",
  siac_fee: "Taxa SIAC",
};

/** Schema.org só com factos que o registo contém. */
function structuredData(service: ServiceDetail) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    category: service.category,
    url: `${SITE_URL}${serviceHref(service)}`,
    areaServed: service.location.provinces.includes("ALL") ? "Angola" : service.location.provinces,
    provider: {
      "@type": "Organization",
      name: service.provider.name,
      ...(service.provider.website && { url: service.provider.website }),
    },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug, service } = await load(params);
  const canonical = serviceHref(service);
  if (`/servicos/${slug}` !== canonical) permanentRedirect(canonical);

  const related = await getRelatedServices(service.related_services);
  const { verification, provenance, location, requirements, financials, operating_hours: hours } = service;

  const cost = formatCost(service);
  const duration = formatDuration(service.performance.processing_time_days);
  const wait = service.performance.average_wait_time_minutes;
  const actions = contactActions(service);
  const map = mapLink(location);
  const urgency = Object.entries(financials.urgency_details ?? {}).filter(([, value]) => typeof value === "string");
  const address = [location.address, location.district, location.municipality, location.province].filter(Boolean).join(", ");
  const criteria = Object.entries(verification.criteria) as [keyof VerificationCriteria, boolean][];
  const steps = service.process.steps.map(stripStepNumber);
  const validity = service.validity_period;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(service)).replace(/</g, "\\u003c") }}
      />

      <div className="border-b border-line bg-surface">
        <div className="shell py-5 lg:py-8">
          <nav aria-label="Localização no site" className="no-print -mt-2 flex flex-wrap items-center gap-x-1 text-sm text-ink-muted">
            <Link href="/pesquisa" className="inline-flex min-h-10 items-center hover:text-brand-strong hover:underline">
              Serviços
            </Link>
            <ChevronRight className="size-4" aria-hidden />
            <Link
              href={searchHref({ category: slugify(service.category) })}
              className="inline-flex min-h-10 items-center hover:text-brand-strong hover:underline"
            >
              {service.category}
            </Link>
          </nav>

          <div className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <VerificationBadge status={verification.status} />
              <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">{service.name}</h1>
              <p className="mt-2 text-ink-muted">
                {service.provider.name} · {formatCoverage(location)}
              </p>
              <p className="mt-3 max-w-prose text-lg">{service.description}</p>
            </div>
            <ShareButton title={service.name} className="no-print self-start" />
          </div>

          {service.activity_status !== "active" && (
            <p className="mt-5 flex gap-2 rounded-control bg-danger-soft p-4 font-medium text-danger">
              <TriangleAlert className="size-5 shrink-0" aria-hidden />
              {service.status_details.note ?? "Este serviço não está ativo neste momento."}
            </p>
          )}

          <dl className="mt-6 rounded-panel border border-line-strong/50 px-4 sm:flex sm:px-0 sm:py-4">
            {cost && (
              <Fact label={cost.label} value={cost.value} note={[cost.value, "N/A"].includes(financials.payment_method ?? "") ? null : financials.payment_method} />
            )}
            {duration && <Fact label="Prazo" value={duration} note={service.performance.notes} />}
            <Fact label="Atendimento" value={MODE_LABELS[service.availability.online_mode]} note={service.availability.notes} />
          </dl>
        </div>
      </div>

      <div
        className="shell grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-5"
      >
        <div className="min-w-0 space-y-8 max-lg:order-2 lg:row-span-2">
          {requirements.eligibility && (
            <section>
              <h2 className="text-xl font-bold">Quem pode pedir</h2>
              <p className="mt-2 max-w-prose">{requirements.eligibility}</p>
            </section>
          )}

          {requirements.mandatory_documents.length > 0 && (
            <Section id="documentos" title="O que levar">
              <Documents items={requirements.mandatory_documents} />
              {requirements.optional_documents.length > 0 && (
                <>
                  <h3 className="mt-5 font-bold">Só em alguns casos</h3>
                  <Documents items={requirements.optional_documents} />
                </>
              )}
            </Section>
          )}

          {steps.length > 0 && (
            <Section id="passos" title="Passo a passo">
              <ol className="space-y-4">
                {steps.map((step, index) => (
                  <li key={step} className="flex gap-4">
                    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-strong">
                      {index + 1}
                    </span>
                    <span className="max-w-prose pt-1">{step}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          {service.process.checklist.length > 0 && (
            <Section id="antes" title="Confirme antes de sair">
              <ul className="space-y-2">
                {service.process.checklist.map((item) => (
                  <li key={item} className="flex gap-3">
                    <CircleCheck className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {(financials.notes || urgency.length > 0) && (
            <Section id="custos" title="Sobre o custo">
              {financials.notes && <p className="max-w-prose">{financials.notes}</p>}
              {urgency.length > 0 && (
                <dl className="mt-3 divide-y divide-line">
                  {urgency.map(([key, value]) => (
                    <div key={key} className="flex flex-wrap gap-x-4 py-2">
                      <dt className="w-24 text-ink-muted">{URGENCY_LABELS[key] ?? key}</dt>
                      <dd className="font-semibold">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {financials.cost_reference_year && (
                <p className="mt-2 text-sm text-ink-muted">Valores de referência de {financials.cost_reference_year}.</p>
              )}
            </Section>
          )}

          {(validity || service.legal_basis) && (
            <Section id="legal" title="Validade e base legal">
              <div className="max-w-prose space-y-2">
                {validity && (validity.notes || validity.duration_years) && (
                  <p>{validity.notes ?? `Válido por ${validity.duration_years} anos.`}</p>
                )}
                {service.legal_basis && (
                  <p>
                    {service.legal_basis.law_number}, {service.legal_basis.law_name}
                    {service.legal_basis.article && ` (${service.legal_basis.article})`}
                    {!verification.criteria.legal_basis_verified && (
                      <span className="block text-sm text-ink-muted">Referência legal por confirmar.</span>
                    )}
                  </p>
                )}
              </div>
            </Section>
          )}

          {related.length > 0 && (
            <Section id="relacionados" title="Pode também precisar de">
              <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
                {related.map((item) => (
                  <ServiceRow key={item.id} service={item} meta={item.provider.name} />
                ))}
              </ul>
            </Section>
          )}
        </div>

          <section aria-labelledby="contactos" className="max-lg:order-1 rounded-panel border border-line bg-surface p-4 sm:p-5">
            <h2 id="contactos" className="text-lg font-bold">
              {actions.length > 0 ? "Contactar" : "Onde tratar"}
            </h2>
            {actions.length > 0 ? (
              <div className="mt-2">
                <ContactList actions={actions} />
              </div>
            ) : (
              <p className="mt-2 text-ink-muted">
                Ainda não temos telefone, email ou website para este serviço. O pedido faz-se junto da entidade:{" "}
                <strong className="text-ink">{service.contacts.channel_name ?? service.provider.name}</strong>.
              </p>
            )}

            <div className="mt-4 space-y-2 border-t border-dashed border-line-strong/60 pt-4">
              <h3 className="font-bold">Local</h3>
              {address && <p>{address}</p>}
              {location.coverage_notes && <p>{location.coverage_notes}</p>}
              {service.provider.notes && <p className="text-ink-muted">{service.provider.notes}</p>}
              {!address && !location.coverage_notes && !map && (
                <p className="text-ink-muted">Ainda não temos moradas dos postos de atendimento.</p>
              )}
              {map && (
                <div>
                  <a
                    href={map.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link inline-flex min-h-11 items-center gap-2"
                  >
                    <MapPin className="size-4" aria-hidden />
                    {map.exact ? "Obter direções" : "Ver ponto de referência no mapa"}
                    <ExternalLink className="size-3.5" aria-label="abre num novo separador" />
                  </a>
                  {!map.exact && (
                    <p className="text-sm text-ink-muted">
                      {map.note && `${map.note}. `}Localização aproximada: confirme o balcão antes de ir.
                    </p>
                  )}
                </div>
              )}
            </div>

            {(hours.raw || hours.reliable) && (
              <div className="mt-4 space-y-2 border-t border-dashed border-line-strong/60 pt-4">
                <h3 className="font-bold">Horário</h3>
                <OpenStatus hours={{ reliable: hours.reliable, is_24h: hours.is_24h, schedule: hours.schedule }} />
                {hours.reliable && !hours.is_24h && hours.schedule.length > 0 ? (
                  <table className="w-full text-[0.9375rem]">
                    <tbody>
                      {weekTable(hours).map((row) => (
                        <tr key={row.label}>
                          <th scope="row" className="py-1 text-left font-normal text-ink-muted">
                            {row.label}
                          </th>
                          <td className={`py-1 text-right ${row.hours ? "font-semibold" : "text-ink-subtle"}`}>
                            {row.hours || "Fechado"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>{hours.raw}</p>
                )}
                {!hours.reliable && <p className="text-sm text-ink-muted">Os dias exatos não estão confirmados.</p>}
                {wait !== null && wait > 0 && (
                  <p className="text-sm text-ink-muted">Espera média indicada: {wait} minutos.</p>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="confianca" className="self-start max-lg:order-3 rounded-panel border border-line bg-surface p-4 sm:p-5">
            <h2 id="confianca" className="text-lg font-bold">
              Posso confiar nesta informação?
            </h2>
            <p className="mt-2 text-ink-muted">{(STATUS_INFO[verification.status] ?? STATUS_INFO.unverified).meaning}</p>
            <details className="group mt-3">
              <summary className="link inline-flex min-h-11 list-none items-center gap-1">
                <ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden />
                {criteria.filter(([, ok]) => ok).length} de {criteria.length} pontos confirmados
              </summary>
              <ul className="mt-1 space-y-1.5">
                {criteria.map(([key, ok]) => (
                  <li key={key} className="flex items-center gap-2">
                    {ok ? (
                      <CircleCheck className="size-4 text-brand" aria-hidden />
                    ) : (
                      <CircleDashed className="size-4 text-ink-subtle" aria-hidden />
                    )}
                    <span className={ok ? "font-semibold" : "text-ink-muted"}>
                      {CRITERIA_LABELS[key]}: {ok ? "confirmado" : "por confirmar"}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
            <dl className="mt-3 space-y-3 border-t border-dashed border-line-strong/60 pt-4 text-[0.9375rem]">
              <div>
                <dt className="text-ink-muted">Última atualização</dt>
                <dd className="font-semibold">{formatDate(provenance.last_updated_at)}</dd>
                {isOlderThanMonths(provenance.last_updated_at, 6) && (
                  <dd className="mt-1 text-sm text-review">Há mais de 6 meses. Confirme custos e horários antes de ir.</dd>
                )}
              </div>
              {provenance.last_verified_at && (
                <div>
                  <dt className="text-ink-muted">Última verificação</dt>
                  <dd className="font-semibold">{formatDate(provenance.last_verified_at)}</dd>
                </div>
              )}
              <div>
                <dt className="text-ink-muted">Origem</dt>
                <dd className="font-semibold">{provenance.source_name}</dd>
              </div>
            </dl>
            <Link href="/confianca" className="link mt-3 inline-flex min-h-11 items-center text-[0.9375rem]">
              Como verificamos
            </Link>
          </section>
      </div>

      {actions.length > 0 && <ContactBar actions={actions} />}
    </>
  );
}
