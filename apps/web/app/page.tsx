import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CategoryStrip, DiscoveryLists, OpenNowPanel, ProvinceList, StatusCounts } from "@/components/home-sections";
import { SearchBox } from "@/components/search/search-box";
import { Skeleton } from "@/components/states";
import { getProvinces } from "@/lib/api/catalog";
import { searchHref } from "@/lib/filters";

/** Exemplos de linguagem do dia a dia que a pesquisa da API resolve bem. */
const EXAMPLES = ["bilhete perdido", "carta de condução", "abrir conta", "desemprego"];

export default async function HomePage() {
  // Depende da API e da hora atual: não faz sentido congelar no build.
  await connection();
  const provinces = await getProvinces().catch(() => []);

  return (
    <>
      <section className="on-brand bg-brand-deep text-white">
        <div className="shell grid gap-8 py-8 sm:py-12 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:py-16">
          <div className="lg:pt-4">
            <h1 className="text-[2rem] leading-[1.1] font-extrabold tracking-tight sm:text-5xl">
              Saiba o que levar, quanto custa e onde ir.
            </h1>
            <p className="mt-3 max-w-lg text-lg text-brand-mist sm:mt-4">
              Do bilhete de identidade à carta de condução, encontre num só lugar como tratar cada serviço em Angola.
            </p>
            <div className="relative z-10 mt-6 sm:mt-8">
              <SearchBox size="hero" provinces={provinces.map((p) => p.province)} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 text-[0.9375rem]">
              <span className="text-brand-mist">Experimente:</span>
              {EXAMPLES.map((example) => (
                <Link
                  key={example}
                  href={searchHref({ q: example })}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center font-medium underline decoration-brand-mist/50 underline-offset-4 hover:decoration-white"
                >
                  {example}
                </Link>
              ))}
            </div>
          </div>
          <div className="lg:min-h-96">
            <Suspense fallback={<Skeleton className="h-96 rounded-panel! opacity-20" />}>
              <OpenNowPanel />
            </Suspense>
          </div>
        </div>
      </section>

      <section aria-labelledby="categorias" className="border-b border-line bg-surface">
        <div className="shell py-8">
          <h2 id="categorias" className="mb-3 text-2xl font-bold">
            Explorar por categoria
          </h2>
          <Suspense fallback={<Skeleton className="h-36 w-full" />}>
            <CategoryStrip />
          </Suspense>
        </div>
      </section>

      <div className="shell space-y-14 py-12">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <DiscoveryLists />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <ProvinceList />
        </Suspense>
        <section>
          <h2 className="text-2xl font-bold">Saiba sempre em que pé está a informação</h2>
          <p className="mt-1 max-w-prose text-ink-muted">
            Ter todos os campos preenchidos não faz de um serviço verificado. Cada página mostra o estado, a origem e a
            data dos dados.{" "}
            <Link href="/confianca" className="link">
              Como verificamos
            </Link>
          </p>
          <div className="mt-4">
            <Suspense fallback={<Skeleton className="h-48 w-full" />}>
              <StatusCounts />
            </Suspense>
          </div>
        </section>
      </div>
    </>
  );
}
