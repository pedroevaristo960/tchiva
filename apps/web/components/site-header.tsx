"use client";

import { LayoutGrid, Menu, Search, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Logo } from "./logo";
import { SearchBox } from "./search/search-box";

const NAV = [
  { href: "/pesquisa", label: "Explorar serviços", icon: Search },
  { href: "/categorias", label: "Categorias", icon: LayoutGrid },
  { href: "/confianca", label: "Como verificamos", icon: ShieldCheck },
];

export function SiteHeader() {
  const pathname = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  // A página inicial e a de resultados já têm a sua própria pesquisa em destaque.
  const showSearch = pathname !== "/" && pathname !== "/pesquisa";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-surface">
      <div className="shell flex h-16 items-center gap-4">
        <Link href="/" className="flex shrink-0 rounded-control" aria-label="Tchiva, página inicial">
          <Logo />
        </Link>

        {showSearch && (
          <div className="hidden max-w-md flex-1 md:block">
            <SearchBox key={pathname} size="compact" />
          </div>
        )}

        <nav aria-label="Principal" className="ml-auto hidden items-center gap-1 md:flex">
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="rounded-control px-3 py-2.5 text-[0.9375rem] font-medium text-ink-muted transition-colors hover:bg-canvas hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-brand-strong"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 md:hidden">
          {showSearch && (
            <Link href="/pesquisa" aria-label="Pesquisar serviços" className="grid size-11 place-items-center rounded-control">
              <Search className="size-5" aria-hidden />
            </Link>
          )}
          <button
            type="button"
            aria-label="Abrir menu"
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
            className="grid size-11 place-items-center rounded-control"
          >
            <Menu className="size-6" aria-hidden />
          </button>
        </div>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        onClick={(event) => event.target === event.currentTarget && close()}
        className="sheet"
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <Logo />
          <button type="button" onClick={close} aria-label="Fechar menu" className="grid size-11 place-items-center rounded-control">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <nav aria-label="Menu" className="px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onClick={close}
              aria-current={pathname === href ? "page" : undefined}
              className="flex min-h-13 items-center gap-3 rounded-control px-3 text-lg font-medium active:bg-canvas aria-[current=page]:text-brand-strong"
            >
              <Icon className="size-5 text-brand" strokeWidth={1.75} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </dialog>
    </header>
  );
}
