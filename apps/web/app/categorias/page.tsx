import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CategoryIcon } from "@/components/category-icon";
import { LinkPending } from "@/components/link-pending";
import { getCategories } from "@/lib/api/catalog";
import { searchHref } from "@/lib/filters";
import { plural, slugify } from "@/lib/text";

export const metadata: Metadata = {
  title: "Categorias",
  description: "Todas as categorias de serviços do catálogo Tchiva, com as respetivas subcategorias.",
  alternates: { canonical: "/categorias" },
};

export default async function CategoriesPage() {
  await connection();
  const categories = await getCategories();

  return (
    <div className="shell py-8 lg:py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">Categorias</h1>
      <ul className="mt-6 grid gap-x-10 border-t border-line md:grid-cols-2">
        {categories.map((category) => {
          const slug = slugify(category.name);
          return (
            <li key={category.name} className="flex gap-4 border-b border-line py-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong">
                <CategoryIcon name={category.name} />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg leading-snug font-bold">
                  <Link href={searchHref({ category: slug })} prefetch={false} className="inline-flex min-h-8 items-center gap-2 hover:text-brand-strong hover:underline">
                    {category.name}
                    <LinkPending />
                  </Link>
                </h2>
                <p className="text-sm text-ink-muted">{plural(category.total_services, "serviço", "serviços")}</p>
                {category.subcategories.length > 1 && (
                  <ul className="mt-1 flex flex-wrap gap-x-4">
                    {category.subcategories.map((name) => (
                      <li key={name}>
                        <Link
                          href={searchHref({ category: slug, subcategory: slugify(name) })}
                          prefetch={false}
                          className="link inline-flex min-h-10 items-center text-[0.9375rem]"
                        >
                          {name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
