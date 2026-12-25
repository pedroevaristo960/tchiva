"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { searchHref, type Filters } from "@/lib/filters";
import { useOnline } from "../offline-banner";

type SearchNavigation = { navigate: (filters: Filters) => void; pending: boolean };

const Context = createContext<SearchNavigation | null>(null);

/**
 * O URL é a única fonte de verdade da pesquisa. A navegação corre numa
 * transição: os resultados anteriores ficam visíveis até chegarem os novos, e o
 * router descarta navegações ultrapassadas por outra mais recente.
 */
export function SearchNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const online = useOnline();
  const [pending, startTransition] = useTransition();
  const [blocked, setBlocked] = useState(false);

  const value = useMemo(
    () => ({
      pending,
      navigate(filters: Filters) {
        // Sem rede, o router faria um recarregamento completo e perdia a página.
        setBlocked(!online);
        if (online) startTransition(() => router.push(searchHref(filters), { scroll: false }));
      },
    }),
    [pending, online, router],
  );

  return (
    <Context value={value}>
      {blocked && !online && (
        <p role="alert" className="mb-4 rounded-control bg-review-soft px-4 py-3 text-sm font-medium text-review">
          Sem ligação: mantivemos os resultados anteriores. Volte a escolher o filtro quando tiver rede.
        </p>
      )}
      {children}
    </Context>
  );
}

export function useSearchNavigation(): SearchNavigation {
  const value = useContext(Context);
  if (!value) throw new Error("useSearchNavigation fora de SearchNavigationProvider");
  return value;
}

export function ResultsRegion({ children }: { children: ReactNode }) {
  const { pending } = useSearchNavigation();
  return (
    <div aria-busy={pending} className="relative">
      {pending && (
        <div className="absolute inset-x-0 -top-3 h-0.5 overflow-hidden rounded-full bg-brand-soft">
          <div className="h-full w-1/3 animate-progress bg-brand" />
        </div>
      )}
      <div className={`transition-opacity duration-200 ${pending ? "opacity-50" : ""}`}>{children}</div>
    </div>
  );
}
