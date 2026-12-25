import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FilterSheet, FilterSidebar, ActiveFilters, SortSelect } from "@/components/search/search-controls";
import { Pagination } from "@/components/search/pagination";
import { ResultsRegion, SearchNavigationProvider } from "@/components/search/search-navigation";
import { SearchBox } from "@/components/search/search-box";
import { ServiceCard } from "@/components/service/service-card";
import { EmptyState, ErrorState, ResultsSkeleton } from "@/components/states";
import { getCategories, getProvinces, searchServices, type ServicePage } from "@/lib/api/catalog";
import type { Category } from "@/lib/api/types";
import { countActive, parseFilters, searchHref, strongMatchCount, type Filters } from "@/lib/filters";
import { STATUS_INFO } from "@/lib/service";
import { fromSlug, plural, slugify } from "@/lib/text";

type Props = PageProps<"/pesquisa">;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = parseFilters(await searchParams);
  if (filters.q) return { title: `“${filters.q}”`, robots: { index: false, follow: true } };
  if (filters.category) {
    const categories = await getCategories().catch(() => []);
    const name = fromSlug(categories.map((c) => c.name), filters.category);
    const onlyCategory = countActive(filters) === 1 && !filters.sort && !filters.page;
    return {
      title: `Serviços de ${name}`,
      description: `Documentos, custos, prazos e contactos dos serviços de ${name} em Angola.`,
      alternates: { canonical: searchHref({ category: filters.category }) },
      robots: { index: onlyCategory, follow: true },
    };
  }
  return {
    title: "Explorar serviços",
    alternates: { canonical: "/pesquisa" },
    robots: { index: !countActive(filters), follow: true },
  };
}

export default async function SearchPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  // Se falharem, a pesquisa continua a funcionar; só perde estas opções.
  const [categories, provinces] = await Promise.all([
    getCategories().catch(() => []),
    getProvinces().then((list) => list.map((p) => p.province)).catch(() => []),
  ]);
  const options = { categories, provinces };
  const heading = filters.q
    ? `Resultados para “${filters.q}”`
    : filters.category
      ? fromSlug(categories.map((c) => c.name), filters.category)
      : "Explorar serviços";

  return (
    <SearchNavigationProvider>
      <div className="border-b border-line bg-surface">
        <div className="shell py-4">
          <SearchBox key={searchHref(filters)} filters={filters} />
        </div>
      </div>

      <div className="shell grid gap-8 py-6 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:py-8">
        <aside aria-label="Filtros" className="hidden lg:block">
          <FilterSidebar filters={filters} options={options} />
        </aside>

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight wrap-anywhere sm:text-3xl">{heading}</h1>
          <div className="mt-4 flex gap-3">
            <FilterSheet filters={filters} options={options} />
            <SortSelect filters={filters} />
          </div>
          <div className="mt-3 mb-5">
            <ActiveFilters filters={filters} options={options} />
          </div>
          <ResultsRegion>
            <Suspense fallback={<ResultsSkeleton />}>
              <Results filters={filters} categories={categories} />
            </Suspense>
          </ResultsRegion>
        </div>
      </div>
    </SearchNavigationProvider>
  );
}

async function Results({ filters, categories }: { filters: Filters; categories: Category[] }) {
  let page: ServicePage;
  try {
    page = await searchServices(filters);
  } catch (error) {
    return (
      <ErrorState error={error}>
        {countActive(filters) > 0 && (
          <Link href={searchHref({ q: filters.q })} className="btn btn-quiet">
            Limpar filtros
          </Link>
        )}
      </ErrorState>
    );
  }

  const { items, pagination } = page;
  if (pagination.total > 0 && items.length === 0) {
    redirect(searchHref({ ...filters, page: pagination.totalPages }));
  }
  if (items.length === 0) return <NoResults filters={filters} categories={categories} />;

  const byRelevance = filters.q && !filters.sort && pagination.page === 1;
  const strong = byRelevance ? strongMatchCount(items.map((s) => s.relevance_score)) : items.length;
  const first = (pagination.page - 1) * pagination.limit + 1;

  return (
    <>
      <p role="status" className="mb-3 text-ink-muted">
        <strong className="text-ink">{plural(pagination.total, "serviço", "serviços")}</strong>
        {pagination.totalPages > 1 && ` · a mostrar ${first}–${first + items.length - 1}`}
      </p>
      <ul className="space-y-3">
        {items.slice(0, strong).map((service) => (
          <li key={service.id}>
            <ServiceCard service={service} />
          </li>
        ))}
      </ul>
      {strong < items.length && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-bold">Menos parecidos com a sua pesquisa</h2>
          <ul className="space-y-3">
            {items.slice(strong).map((service) => (
              <li key={service.id}>
                <ServiceCard service={service} />
              </li>
            ))}
          </ul>
        </>
      )}
      <Pagination pagination={pagination} filters={filters} />
    </>
  );
}

function NoResults({ filters, categories }: { filters: Filters; categories: Category[] }) {
  const active = countActive(filters);
  const onlyStatus = filters.status && active === 1 && !filters.q;
  return (
    <EmptyState title={filters.q ? `Não encontrámos “${filters.q}”` : "Nenhum serviço com estes filtros"}>
      {onlyStatus ? (
        <p>
          Neste momento nenhum serviço está no estado “{STATUS_INFO[filters.status!].label}”.{" "}
          <Link href="/confianca" className="link">
            Veja como verificamos a informação
          </Link>
          .
        </p>
      ) : (
        <p>
          {active > 0
            ? "Pode haver resultados se remover algum filtro ou escolher outra província."
            : "Verifique a ortografia ou use uma palavra mais geral, como “visto”, “certidão” ou “conta”."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {active > 0 && (
          <Link href={searchHref({ q: filters.q })} className="btn btn-primary">
            Limpar filtros
          </Link>
        )}
        {filters.q && (
          <Link href="/pesquisa" className="btn btn-quiet">
            Ver todos os serviços
          </Link>
        )}
      </div>
      {categories.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-4">
          <span>Ou explore:</span>
          {categories.map((c) => (
            <Link key={c.name} href={searchHref({ category: slugify(c.name) })} className="link inline-flex min-h-11 items-center">
              {c.name}
            </Link>
          ))}
        </p>
      )}
    </EmptyState>
  );
}
