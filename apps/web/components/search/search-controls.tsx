"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useOptimistic, useRef, useState, useTransition } from "react";
import type { ServiceSort } from "@/lib/api/types";
import { SORT_LABELS, countActive, defaultSort, type Filters } from "@/lib/filters";
import { STATUS_INFO } from "@/lib/service";
import { slugify } from "@/lib/text";
import { FilterFields, type FilterOptions } from "./filter-fields";
import { useSearchNavigation } from "./search-navigation";

type Props = { filters: Filters; options: FilterOptions };

/** Mantém só o que define a pesquisa, sem filtros. */
const withoutFilters = ({ q, sort }: Filters): Filters => ({ q, sort });

/** Coluna de filtros em ecrãs largos: cada escolha aplica-se de imediato. */
export function FilterSidebar({ filters, options }: Props) {
  const { navigate } = useSearchNavigation();
  const [shown, setShown] = useOptimistic(filters);
  const [, startTransition] = useTransition();

  return (
    <FilterFields
      value={shown}
      options={options}
      onChange={(next) =>
        startTransition(() => {
          setShown(next);
          navigate(next);
        })
      }
    />
  );
}

/** Em ecrãs pequenos os filtros aplicam-se em conjunto, num único pedido. */
export function FilterSheet({ filters, options }: Props) {
  const { navigate } = useSearchNavigation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Filters | null>(null);
  const active = countActive(filters);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(filters);
          dialog.current?.showModal();
        }}
        className="btn btn-quiet lg:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        Filtros
        {active > 0 && (
          <span className="grid size-5 place-items-center rounded-full bg-brand text-xs text-white">
            {active}
            <span className="sr-only"> ativos</span>
          </span>
        )}
      </button>

      <dialog
        ref={dialog}
        aria-label="Filtros"
        onClick={(event) => event.target === event.currentTarget && close()}
        className="sheet"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line py-2 pr-2 pl-4">
          <h2 className="text-lg font-bold">Filtros</h2>
          <button type="button" onClick={close} aria-label="Fechar filtros" className="grid size-11 place-items-center rounded-control">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4">
          {draft && <FilterFields value={draft} options={options} onChange={setDraft} />}
        </div>
        <div className="flex shrink-0 gap-3 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => setDraft(withoutFilters(filters))} className="btn btn-quiet disabled:opacity-50" disabled={!draft || !countActive(draft)}>
            Limpar
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              if (draft) navigate(draft);
            }}
            className="btn btn-primary flex-1"
          >
            Ver resultados
          </button>
        </div>
      </dialog>
    </>
  );
}

export function SortSelect({ filters }: { filters: Filters }) {
  const { navigate } = useSearchNavigation();
  const options = (Object.keys(SORT_LABELS) as ServiceSort[]).filter((sort) => sort !== "relevance" || filters.q);
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
      <span className="hidden text-sm whitespace-nowrap text-ink-muted sm:inline">Ordenar por</span>
      <select
        aria-label="Ordenar por"
        value={filters.sort ?? defaultSort(filters)}
        onChange={(event) => {
          const sort = event.target.value as ServiceSort;
          navigate({ ...filters, sort: sort === defaultSort(filters) ? undefined : sort, page: undefined });
        }}
        className="h-11 w-full min-w-0 rounded-control border border-line bg-surface px-3 text-[0.9375rem] font-semibold hover:border-brand"
      >
        {options.map((sort) => (
          <option key={sort} value={sort}>
            {SORT_LABELS[sort]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ActiveFilters({ filters, options }: Props) {
  const { navigate } = useSearchNavigation();
  const nameOf = (names: string[], slug: string) => names.find((name) => slugify(name) === slug) ?? slug;

  const chips: { label: string; without: Partial<Filters> }[] = [];
  if (filters.category) {
    const category = options.categories.find((c) => slugify(c.name) === filters.category);
    chips.push({
      label: category?.name ?? filters.category,
      without: { category: undefined, subcategory: undefined },
    });
    if (filters.subcategory) {
      chips.push({ label: nameOf(category?.subcategories ?? [], filters.subcategory), without: { subcategory: undefined } });
    }
  }
  if (filters.province) chips.push({ label: nameOf(options.provinces, filters.province), without: { province: undefined } });
  if (filters.mode) {
    chips.push({ label: filters.mode === "online" ? "Com opção online" : "Só presencial", without: { mode: undefined } });
  }
  if (filters.openNow) chips.push({ label: "Em horário agora", without: { openNow: undefined } });
  if (filters.status) chips.push({ label: STATUS_INFO[filters.status].label, without: { status: undefined } });

  if (!chips.length) return null;
  return (
    <ul aria-label="Filtros ativos" className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <li key={chip.label} className="animate-rise">
          <button
            type="button"
            onClick={() => navigate({ ...filters, ...chip.without, page: undefined })}
            className="flex min-h-11 items-center gap-1.5 rounded-full bg-brand-soft pr-3 pl-4 text-sm font-semibold text-brand-strong transition-colors hover:bg-brand-mist/50 lg:min-h-9"
          >
            {chip.label}
            <X className="size-4" aria-hidden />
            <span className="sr-only">(remover filtro)</span>
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={() => navigate(withoutFilters(filters))} className="link min-h-11 px-2 text-sm lg:min-h-9">
          Limpar filtros
        </button>
      </li>
    </ul>
  );
}
