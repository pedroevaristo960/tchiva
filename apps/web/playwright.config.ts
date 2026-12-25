import { defineConfig } from "@playwright/test";

/**
 * Corre contra o build de produção e uma Tchiva API real (sem mocks).
 * Requer TCHIVA_API_URL e, conforme o modo da API, TCHIVA_API_KEY.
 */
// E2E_PORT permite testar um site já em execução, como o do Docker (3000).
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", locale: "pt-PT", trace: "retain-on-failure" },
  webServer: [
    {
      command: `node node_modules/next/dist/bin/next start -p ${PORT}`,
      url: `http://localhost:${PORT}/robots.txt`,
      reuseExistingServer: true,
    },
    {
      // Para os testes de falha: não há nada a responder na porta 9.
      command: "node node_modules/next/dist/bin/next start -p 3101",
      url: "http://localhost:3101/robots.txt",
      env: { TCHIVA_API_URL: "http://localhost:9" },
      reuseExistingServer: false,
    },
  ],
});
