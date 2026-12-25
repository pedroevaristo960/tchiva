import { expect, test } from "@playwright/test";

// Segunda instância do site, apontada a uma porta onde não há API.
test.use({ baseURL: "http://localhost:3101" });

test("API em baixo: mensagem clara, pesquisa preservada e nova tentativa", async ({ page }) => {
  await page.goto("/pesquisa?q=passaporte");
  await expect(page.getByRole("heading", { name: "Não conseguimos chegar ao catálogo" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "O que precisa" })).toHaveValue("passaporte");
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeEnabled();
  await expect(page.locator("body")).not.toContainText(/ECONNREFUSED|localhost:9/);
});

test("API em baixo: início continua utilizável e o detalhe responde 500", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("combobox", { name: "O que precisa" })).toBeVisible();
  const response = await page.goto("/servicos/passaporte-ordinario-ao-ser-002");
  expect(response?.status()).toBe(500);
  await expect(page.getByRole("heading", { name: "Não conseguimos abrir esta página" })).toBeVisible();
});
