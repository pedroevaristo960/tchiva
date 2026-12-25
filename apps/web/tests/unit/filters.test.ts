import assert from "node:assert/strict";
import test from "node:test";
import { countActive, parseFilters, searchHref, strongMatchCount } from "../../lib/filters.ts";

test("ignora parâmetros inválidos em vez de os enviar à API", () => {
  const filters = parseFilters({ q: "a", modo: "x", estado: "rejected", ordem: "distance", pagina: "-2", aberto: "0" });
  assert.deepEqual(Object.values(filters).filter((v) => v !== undefined), []);
});

test("relevância exige termo de pesquisa", () => {
  assert.equal(parseFilters({ ordem: "relevance" }).sort, undefined);
  assert.equal(parseFilters({ q: "bi", ordem: "name_asc" }).sort, "name_asc");
});

test("o URL preserva toda a pesquisa (ida e volta)", () => {
  const href = searchHref({ q: "carta de condução", category: "saude", province: "huila", mode: "online", openNow: true, status: "needs_review", sort: "cost_asc", page: 3 });
  const params = Object.fromEntries(new URL(href, "http://x").searchParams);
  assert.equal(searchHref(parseFilters(params)), href);
  assert.equal(countActive(parseFilters(params)), 5);
});

test("separa correspondências fortes das fracas pelo relevance_score", () => {
  assert.equal(strongMatchCount([1, 0.42, 0.44]), 1);
  assert.equal(strongMatchCount([0.28, 0.31, 0.26, 0.02]), 3);
  assert.equal(strongMatchCount([undefined, undefined]), 2);
});
