import type { NextRequest } from "next/server";
import { getCategories, listServices } from "@/lib/api/catalog";
import { ApiError } from "@/lib/api/errors";
import { MAX_QUERY, MIN_QUERY, searchHref, strongMatchCount } from "@/lib/filters";
import { serviceHref } from "@/lib/service";
import type { Suggestions } from "@/lib/suggestions";
import { fold, slugify } from "@/lib/text";

/** Proxy fino para as sugestões: mantém a API key no servidor e devolve só o necessário. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, MAX_QUERY);
  if (q.length < MIN_QUERY) {
    return Response.json({ services: [], categories: [] } satisfies Suggestions);
  }

  try {
    const [{ items }, categories] = await Promise.all([listServices({ q, limit: 5 }), getCategories()]);
    const needle = fold(q);
    const strong = items.slice(0, strongMatchCount(items.map((item) => item.relevance_score)));
    const body: Suggestions = {
      services: strong.map((item) => ({
        name: item.name,
        detail: item.provider.name,
        category: item.category,
        href: serviceHref(item),
      })),
      categories: categories
        .filter((c) => needle.length > 2 && [c.name, ...c.subcategories].some((name) => fold(name).includes(needle)))
        .slice(0, 2)
        .map((c) => ({ name: c.name, total: c.total_services, href: searchHref({ category: slugify(c.name) }) })),
    };
    return Response.json(body, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch (error) {
    const status = error instanceof ApiError && error.kind === "rate_limit" ? 429 : 502;
    return Response.json({ error: "Sugestões indisponíveis" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
