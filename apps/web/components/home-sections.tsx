import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ServiceQuery, ServiceSummary } from "@/lib/api/types";
import { countByStatus, getCategories, getProvinces, listServices } from "@/lib/api/catalog";
import { STATUS_FILTERS, searchHref } from "@/lib/filters";
import { luandaNow, DAY_LABELS } from "@/lib/hours";
import { MODE_LABELS, STATUS_INFO, formatCost, formatDate, formatDuration } from "@/lib/service";
import { plural, slugify } from "@/lib/text";
import { CategoryIcon } from "./category-icon";
import { ServiceRow } from "./service/service-row";
import { VerificationBadge } from "./service/verification-badge";
import { ErrorState } from "./states";

async function optional(query: ServiceQuery) {
  return listServices(query).catch(() => null);
}

function summary(service: ServiceSummary): string {
  const cost = formatCost(service);
  return [
    service.provider.acronym ?? service.provider.name,
    cost && cost.known ? `${cost.value}${cost.confirmed ? "" : " (indicativo)"}` : null,
    formatDuration(service.performance.processing_time_days),
  ]
    .filter(Boolean)
    .join(" · ");
}

function ListSection({ title, intro, href, action, children }: {
  title: string;
  intro: string;
  href: string;
  action: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-1 text-ink-muted">{intro}</p>
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">{children}</ul>
      <Link href={href} className="link mt-3 inline-flex min-h-11 items-center gap-1.5 self-start">
        {action}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

/** Que serviços estão a atender, à hora de Luanda. */
export async function OpenNowPanel() {
  const page = await optional({ availableNow: true, limit: 4 });
  if (!page) return null;
  const { day, time } = luandaNow(new Date());
  const { total } = page.pagination;

  return (
    <section className="animate-rise rounded-panel bg-surface text-ink">
      <div className="px-4 pt-4 sm:px-5">
        <p className="text-sm text-ink-muted">
          {DAY_LABELS[day]}, {time} em Luanda
        </p>
        <h2 className="mt-1 flex items-center gap-2.5 text-lg font-bold">
          <span aria-hidden className={`size-3 rounded-full ${total ? "bg-open" : "border-2 border-ink-subtle"}`} />
          {total ? `${plural(total, "serviço", "serviços")} em horário de atendimento` : "Fora do horário de atendimento"}
        </h2>
      </div>
      {total > 0 ? (
        <ul className="mt-2 divide-y divide-line max-lg:[&>li:nth-child(n+3)]:hidden">
          {page.items.map((service) => (
            <ServiceRow key={service.id} service={service} meta={service.operating_hours.raw ?? service.provider.name} />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-ink-muted sm:px-5">
          Os balcões com horário conhecido estão fechados. Pode preparar os documentos ou ver o que se trata online.
        </p>
      )}
      <div className="border-t border-dashed border-line-strong/60 px-4 py-2 sm:px-5">
        <Link href={searchHref(total ? { openNow: true } : { mode: "online" })} className="link inline-flex min-h-11 items-center gap-1.5">
          {total ? "Ver todos os que estão a atender" : "Ver serviços com opção online"}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <p className="pb-2 text-[0.8125rem] text-ink-subtle">Segundo o horário registado. Não considera feriados.</p>
      </div>
    </section>
  );
}

export async function CategoryStrip() {
  let categories;
  try {
    categories = await getCategories();
  } catch (error) {
    return <ErrorState error={error} />;
  }
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 md:grid-cols-4 md:gap-x-6">
      {categories.map((category) => (
        <li key={category.name}>
          <Link
            href={searchHref({ category: slugify(category.name) })}
            prefetch={false}
            className="group -mx-2 flex min-h-16 items-center gap-3 rounded-control p-2 transition-colors hover:bg-brand-soft/60 active:bg-brand-soft"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong transition-colors group-hover:bg-brand group-hover:text-white sm:size-11">
              <CategoryIcon name={category.name} />
            </span>
            <span className="min-w-0">
              <span className="block text-[0.9375rem] leading-tight font-semibold hyphens-auto">{category.name}</span>
              <span className="text-sm text-ink-muted">{plural(category.total_services, "serviço", "serviços")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function DiscoveryLists() {
  const [verified, online, recent] = await Promise.all([
    optional({ verificationStatus: "verified", limit: 5 }),
    optional({ online: true, limit: 5 }),
    optional({ sort: "updated_desc", limit: 5 }),
  ]);

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-8">
      {verified && verified.items.length > 0 && (
        <ListSection
          title="Serviços verificados"
          intro="Com todos os dados essenciais confirmados."
          href={searchHref({ status: "verified" })}
          action="Ver todos os verificados"
        >
          {verified.items.map((service) => (
            <ServiceRow key={service.id} service={service} meta={summary(service)} />
          ))}
        </ListSection>
      )}
      {online && online.items.length > 0 && (
        <ListSection
          title="Comece sem sair de casa"
          intro="Serviços em que pelo menos uma parte se faz pela internet."
          href={searchHref({ mode: "online" })}
          action={`Ver os ${online.pagination.total} com opção online`}
        >
          {online.items.map((service) => (
            <ServiceRow
              key={service.id}
              service={service}
              meta={`${MODE_LABELS[service.availability.online_mode]} · ${service.provider.acronym ?? service.provider.name}`}
            />
          ))}
        </ListSection>
      )}
      {recent && recent.items.length > 0 && (
        <ListSection
          title="Atualizados mais recentemente"
          intro={`Última atualização do catálogo: ${formatDate(recent.items[0].last_updated_at)}.`}
          href={searchHref({ sort: "updated_desc" })}
          action="Ver por data de atualização"
        >
          {recent.items.map((service) => (
            <ServiceRow key={service.id} service={service} meta={summary(service)} />
          ))}
        </ListSection>
      )}
    </div>
  );
}

export async function ProvinceList() {
  const provinces = await getProvinces().catch(() => null);
  if (!provinces?.length) return null;
  return (
    <section>
      <h2 className="text-2xl font-bold">Por província</h2>
      <p className="mt-1 text-ink-muted">
        {provinces[0].national_services} serviços funcionam em todo o país. Escolha a sua província para juntar os que são só dela.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {provinces.map(({ province, provincial_services }) => (
          <li key={province}>
            <Link
              href={searchHref({ province: slugify(province) })}
              prefetch={false}
              className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 font-medium transition-colors hover:border-brand hover:text-brand-strong"
            >
              {province}
              {provincial_services > 0 && (
                <span className="text-sm text-ink-muted">+{provincial_services}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function StatusCounts() {
  const counts = await Promise.all(STATUS_FILTERS.map((status) => countByStatus(status).catch(() => null)));
  return (
    <ul className="divide-y divide-line border-y border-line">
      {STATUS_FILTERS.map((status, index) => (
        <li key={status} className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[13rem_1fr_auto] sm:items-center">
          <span>
            <VerificationBadge status={status} />
          </span>
          <p className="text-ink-muted">{STATUS_INFO[status].meaning}</p>
          {counts[index] !== null &&
            (counts[index] > 0 ? (
              <Link href={searchHref({ status })} className="link inline-flex min-h-11 items-center">
                {plural(counts[index], "serviço", "serviços")}
              </Link>
            ) : (
              <span className="font-semibold text-ink-muted">Nenhum, por agora</span>
            ))}
        </li>
      ))}
    </ul>
  );
}
