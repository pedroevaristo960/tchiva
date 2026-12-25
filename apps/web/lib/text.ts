export function fold(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function slugify(text: string): string {
  return fold(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Devolve o nome canónico correspondente a um slug, ou o próprio valor se não existir. */
export function fromSlug(names: string[], slug: string): string {
  return names.find((name) => slugify(name) === slugify(slug)) ?? slug;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
