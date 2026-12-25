import { expect, test } from "@playwright/test";

const BI = "/servicos/renovacao-de-bilhete-de-identidade-bi-ao-ser-001";

test("pesquisa a partir da página inicial até ao contacto", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("combobox", { name: "O que precisa" }).fill("bilhete perdido");
  await page.getByRole("button", { name: "Pesquisar", exact: true }).click();
  await expect(page).toHaveURL(/q=bilhete\+perdido/);
  await page.getByRole("link", { name: /Renovação de Bilhete/ }).first().click();
  await expect(page).toHaveURL(BI);
  await expect(page.getByText("Pendente de verificação")).toBeVisible();
  await expect(page.getByRole("link", { name: /Ligar/ }).first()).toHaveAttribute("href", "tel:+244222691900");
  await expect(page.getByRole("link", { name: /Visitar website/ }).first()).toHaveAttribute("rel", /noopener/);
  await expect(page.getByRole("link", { name: /ponto de referência/ })).toHaveAttribute("href", /google\.com\/maps/);
  await expect(page.getByText("+244 222 691 900")).toBeVisible();
  // Número fixo: não se oferece WhatsApp.
  await expect(page.getByText("WhatsApp")).toHaveCount(0);
});

test("sugestões: debounce, teclado e respostas antigas descartadas", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => r.url().includes("/api/sugestoes") && requests.push(r.url()));
  // Atrasa só a primeira resposta real, para chegar depois da segunda.
  await page.route(/sugestoes\?q=visto$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => {});
  });
  await page.goto("/");
  const input = page.getByRole("combobox", { name: "O que precisa" });
  const firstRequest = page.waitForRequest(/q=visto$/);
  await input.pressSequentially("visto", { delay: 30 });
  await firstRequest;
  await input.fill("passaporte");
  await expect(page.getByRole("option", { name: /Passaporte Ordinário/ })).toBeVisible();
  await page.waitForTimeout(1600);
  await expect(page.getByRole("option", { name: /Visto de/ })).toHaveCount(0);
  expect(requests).toHaveLength(2);

  await input.press("ArrowDown");
  await expect(page.getByRole("listbox").getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/servicos\/passaporte-ordinario-ao-ser-002/);
});

test("texto escrito antes de o JavaScript carregar não se perde", async ({ page }) => {
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const input = page.getByRole("combobox", { name: "O que precisa" });
  await input.pressSequentially("passaporte");
  await expect(page.getByRole("option", { name: /Passaporte Ordinário/ })).toBeVisible();
  await input.press("Enter");
  await expect(page).toHaveURL("/pesquisa?q=passaporte");
});

test("filtros combinados, limpeza e paginação refletem a API", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pesquisa");
  const total = page.getByRole("status").filter({ hasText: /serviços?/ });
  await expect(total).toContainText("69 serviços");
  await page.getByRole("link", { name: "Seguinte" }).click();
  await expect(page).toHaveURL(/pagina=2/);
  await expect(total).toContainText("13–24");

  await page.getByLabel("Migração e Fronteiras").click();
  await expect(page).not.toHaveURL(/pagina/);
  await expect(total).toContainText("12 serviços");
  await page.getByLabel("Com opção online").click();
  await expect(page).toHaveURL(/categoria=migracao-e-fronteiras&modo=online/);
  await page.getByRole("combobox", { name: "Província" }).selectOption("benguela");
  await expect(page).toHaveURL(/provincia=benguela/);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).toHaveURL("/pesquisa");
  await expect(total).toContainText("69 serviços");
});

test("cliques rápidos nos filtros não se perdem", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pesquisa");
  await page.getByLabel("Com opção online").click();
  await page.getByLabel("Finanças e Banca").click();
  await expect(page).toHaveURL(/categoria=financas-e-banca&modo=online/);
  await expect(page.getByLabel("Com opção online")).toBeChecked();
});

test("telemóvel: filtros aplicam-se em conjunto e a barra de contacto não tapa o fim", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/pesquisa?q=visto");
  await page.getByRole("button", { name: "Filtros" }).click();
  const sheet = page.getByRole("dialog", { name: "Filtros" });
  await sheet.getByLabel("Com opção online").check();
  await sheet.getByLabel("Migração e Fronteiras").check();
  await expect(page).toHaveURL("/pesquisa?q=visto");
  await sheet.getByRole("button", { name: "Ver resultados" }).click();
  await expect(page).toHaveURL(/q=visto&categoria=migracao-e-fronteiras&modo=online/);
  await expect(sheet).toBeHidden();

  await page.goto(BI);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const footer = await page.getByRole("contentinfo").getByRole("link", { name: "Categorias" }).boundingBox();
  const bar = await page.locator(".fixed.bottom-0").boundingBox();
  expect(footer!.y + footer!.height).toBeLessThanOrEqual(bar!.y);
});

test("sem resultados oferece saídas e o estado verificado é honesto", async ({ page }) => {
  await page.goto("/pesquisa?q=xyzqwk");
  await expect(page.getByRole("heading", { name: /Não encontrámos/ })).toBeVisible();
  await page.goto("/pesquisa?estado=verified");
  await expect(page.getByText(/nenhum serviço está no estado “Verificado”/)).toBeVisible();
});

test("endereços: 404 real, redirecionamento canónico e quarentena", async ({ request }) => {
  expect((await request.get("/servicos/nada")).status()).toBe(404);
  // Existe no catálogo, mas a API não o publica.
  expect((await request.get("/servicos/x-ao-ser-hlt-003")).status()).toBe(404);
  const redirect = await request.get("/servicos/errado-ao-ser-001", { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe(BI);
});

test("a API key nunca chega ao browser", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => bodies.push(await r.text().catch(() => "")));
  await page.goto("/pesquisa?q=visto", { waitUntil: "networkidle" });
  expect(bodies.length).toBeGreaterThan(3);
  expect(bodies.join("")).not.toMatch(/tchv_[0-9a-f]{8}/);
});

test("sem ligação, mantém os resultados e avisa", async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pesquisa?q=visto");
  await context.setOffline(true);
  await expect(page.getByText("Sem ligação à internet")).toBeVisible();
  await page.getByLabel("Com opção online").click();
  await expect(page.getByText(/mantivemos os resultados/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Visto de Turismo" })).toBeVisible();
});
