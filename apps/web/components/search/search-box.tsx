"use client";

import { LoaderCircle, MapPin, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { MAX_QUERY, MIN_QUERY, searchHref, type Filters } from "@/lib/filters";
import { slugify } from "@/lib/text";
import { CategoryIcon } from "../category-icon";
import { useSuggestions } from "./use-suggestions";

type Props = {
  size?: "hero" | "regular" | "compact";
  /** Filtros a preservar quando o termo muda. */
  filters?: Filters;
  /** Quando presente, mostra o seletor de província ao lado do termo. */
  provinces?: string[];
};

type Option = { key: string; href: string; title: string; detail?: string; category?: string };

export function SearchBox({ size = "regular", filters = {}, provinces }: Props) {
  const router = useRouter();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  const [text, setText] = useState(filters.q ?? "");
  const [province, setProvince] = useState(filters.province ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [hint, setHint] = useState(false);
  const [pending, startTransition] = useTransition();

  // Em ligações lentas escreve-se antes de o JavaScript carregar: recupera o que já está nos campos.
  useEffect(() => {
    const typed = input.current;
    if (typed?.value) {
      setText(typed.value);
      setOpen(document.activeElement === typed);
    }
    if (select.current?.value) setProvince(select.current.value);
  }, []);

  const term = text.trim();
  const { data, loading } = useSuggestions(text, open);

  const resultsHref = (q: string) =>
    searchHref({
      ...filters,
      q: q || undefined,
      province: provinces ? province || undefined : filters.province,
      sort: filters.sort === "relevance" ? undefined : filters.sort,
      page: undefined,
    });

  const options: Option[] = [];
  if (open && term.length >= MIN_QUERY) {
    data?.services.forEach((s) =>
      options.push({ key: s.href, href: s.href, title: s.name, detail: s.detail, category: s.category }),
    );
    data?.categories.forEach((c) =>
      options.push({
        key: c.href,
        href: c.href,
        title: c.name,
        detail: `Categoria com ${c.total} serviços`,
        category: c.name,
      }),
    );
    options.push({ key: "all", href: resultsHref(term), title: `Ver todos os resultados para “${term}”` });
  }
  const expanded = options.length > 0;

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    input.current?.blur();
    startTransition(() => router.push(href));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const selected = options[active];
    if (selected) return go(selected.href);
    if (term.length === 1) {
      setHint(true);
      return;
    }
    go(resultsHref(term));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if (expanded && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      // -1 representa o próprio campo, para poder voltar ao texto escrito.
      setActive((current) => ((current + 1 + step + options.length + 1) % (options.length + 1)) - 1);
    }
  }

  const height = { hero: "h-14 sm:h-16 text-lg", regular: "h-13", compact: "h-11" }[size];
  const label = "O que precisa de tratar?";

  return (
    <form action="/pesquisa" role="search" onSubmit={submit} className="relative">
      <div
        className={`flex rounded-panel border border-line-strong bg-surface text-ink transition-shadow focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/25 ${
          provinces ? "flex-col sm:flex-row" : ""
        }`}
      >
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-4 size-5 text-ink-subtle" aria-hidden />
          <label htmlFor={`${id}-q`} className="sr-only">
            {label}
          </label>
          <input
            ref={input}
            id={`${id}-q`}
            name="q"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={MAX_QUERY}
            value={text}
            placeholder={size === "compact" ? "Pesquisar serviços" : "Ex.: renovar BI ou visto"}
            role="combobox"
            aria-expanded={expanded}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
            aria-describedby={hint ? `${id}-hint` : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setOpen(true);
              setActive(-1);
              setHint(false);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={onKeyDown}
            className={`w-full min-w-0 rounded-panel bg-transparent pr-11 pl-12 outline-none placeholder:text-ink-subtle ${height}`}
          />
          {text && (
            <button
              type="button"
              aria-label="Apagar texto"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setText("");
                setActive(-1);
                input.current?.focus();
              }}
              className="absolute right-0 grid h-full w-11 place-items-center rounded-control text-ink-subtle hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </div>

        {provinces && (
          <div className="relative flex items-center border-t border-line sm:w-48 sm:border-t-0 sm:border-l">
            <MapPin className="pointer-events-none absolute left-4 size-5 text-ink-subtle" aria-hidden />
            <label htmlFor={`${id}-p`} className="sr-only">
              Província
            </label>
            <select
              ref={select}
              id={`${id}-p`}
              name="provincia"
              value={province}
              onChange={(event) => setProvince(event.target.value)}
              className={`w-full appearance-none truncate rounded-panel bg-transparent pr-3 pl-12 outline-none ${height}`}
            >
              <option value="">Todo o país</option>
              {provinces.map((name) => (
                <option key={name} value={slugify(name)}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className={size === "compact" ? "p-1" : "p-1.5"}>
          <button
            type="submit"
            aria-label="Pesquisar"
            className={`btn btn-primary h-full ${size === "compact" ? "min-h-9 px-3" : "w-full px-3.5 sm:px-5"}`}
          >
            {pending ? (
              <LoaderCircle className="size-5 animate-spin" aria-hidden />
            ) : (
              size !== "hero" && <Search className={`size-5 ${size === "regular" ? "sm:hidden" : ""}`} aria-hidden />
            )}
            {size !== "compact" && <span className={size === "regular" ? "max-sm:hidden" : ""}>Pesquisar</span>}
          </button>
        </div>
      </div>

      {hint && (
        <p id={`${id}-hint`} role="alert" className="mt-2 text-sm font-medium">
          Escreva pelo menos {MIN_QUERY} letras.
        </p>
      )}

      <div
        className={`absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-panel border border-line bg-surface text-ink shadow-overlay ${
          expanded ? "animate-rise" : "hidden"
        }`}
      >
        {loading && (
          <div className="h-0.5 overflow-hidden bg-brand-soft">
            <div className="h-full w-1/3 animate-progress bg-brand" />
          </div>
        )}
        <ul id={`${id}-list`} role="listbox" aria-label="Sugestões" className="max-h-[60vh] overflow-y-auto py-1.5">
          {options.map((option, index) => (
            <li
              key={option.key}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(option.href)}
              className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 aria-selected:bg-brand-soft"
            >
              <span className="text-brand">
                {option.category ? <CategoryIcon name={option.category} /> : <Search className="size-5" strokeWidth={1.75} aria-hidden />}
              </span>
              <span className="min-w-0">
                <span className={`block leading-snug ${option.category ? "font-semibold" : "font-medium text-brand-strong"}`}>
                  {option.title}
                </span>
                {option.detail && <span className="block truncate text-sm text-ink-muted">{option.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p role="status" className="sr-only">
        {expanded && !loading ? `${options.length} sugestões disponíveis` : ""}
      </p>
    </form>
  );
}
