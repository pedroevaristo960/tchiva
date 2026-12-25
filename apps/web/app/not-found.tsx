import type { Metadata } from "next";
import Link from "next/link";
import { SearchBox } from "@/components/search/search-box";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <div className="shell py-12 lg:py-20">
      <h1 className="text-3xl font-extrabold tracking-tight">Não encontrámos esta página</h1>
      <p className="mt-2 max-w-prose text-ink-muted">
        O serviço pode ter sido retirado do catálogo ou o endereço estar incompleto. Procure-o pelo nome.
      </p>
      <div className="mt-6 max-w-xl">
        <SearchBox />
      </div>
      <Link href="/categorias" className="link mt-4 inline-flex min-h-11 items-center">
        Ver todas as categorias
      </Link>
    </div>
  );
}
