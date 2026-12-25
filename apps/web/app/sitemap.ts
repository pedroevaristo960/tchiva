import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCategories, listServices } from "@/lib/api/catalog";
import { searchHref } from "@/lib/filters";
import { serviceHref } from "@/lib/service";
import { SITE_URL } from "@/lib/site";
import { slugify } from "@/lib/text";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const categories = await getCategories();
  const services = [];
  for (let page = 1, more = true; more; page++) {
    const result = await listServices({ limit: 100, page, sort: "name_asc" });
    services.push(...result.items);
    more = result.pagination.hasNext;
  }
  return [
    ...["", "/pesquisa", "/categorias", "/confianca"].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...categories.map((c) => ({ url: `${SITE_URL}${searchHref({ category: slugify(c.name) })}` })),
    ...services.map((s) => ({ url: `${SITE_URL}${serviceHref(s)}`, lastModified: s.last_updated_at })),
  ];
}
