import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="no-print mt-auto border-t border-line bg-surface">
      <div className="shell flex flex-col gap-6 py-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <Logo />
          <p className="mt-3 text-sm text-ink-muted">
            O Tchiva organiza informação pública sobre serviços em Angola. Não é um portal do Estado nem substitui as
            entidades que prestam os serviços.
          </p>
        </div>
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 text-sm font-medium">
          <Link href="/pesquisa" className="py-2 hover:text-brand-strong hover:underline">Explorar serviços</Link>
          <Link href="/categorias" className="py-2 hover:text-brand-strong hover:underline">Categorias</Link>
          <Link href="/confianca" className="py-2 hover:text-brand-strong hover:underline">Como verificamos</Link>
        </nav>
      </div>
    </footer>
  );
}
