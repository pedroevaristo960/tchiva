import express from "express";
import cors from "cors";
import helmet from "helmet";
import route from "./routes/route.js";
import CatalogMetaController from "./controllers/CatalogMetaController.js";
import { getEnvConfig } from "./config/env.js";
import { requestContext } from "./middleware/requestContext.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { buildOpenApiSpec } from "./docs/openapi.js";

const developmentOrigins = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
];

export function createApp({ dataRepository = null } = {}) {
  const app = express();
  const config = getEnvConfig();
  const metaController = new CatalogMetaController();

  if (dataRepository) {
    app.locals.dataRepository = dataRepository;
  }

  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.disable("x-powered-by");
  app.use(requestContext);

  const corsOrigins = config.isProduction
    ? config.allowedOrigins
    : [...new Set([...config.allowedOrigins, ...developmentOrigins])];

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }

        if (corsOrigins.includes(origin)) {
          return callback(null, true);
        }

        const corsErr = new Error("Origem não permitida por CORS");
        corsErr.code = "CORS_ORIGIN_FORBIDDEN";
        return callback(corsErr);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: config.jsonBodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: config.jsonBodyLimit }));
  app.use(helmet());

  // Operational and OpenAPI endpoints
  app.get("/health", metaController.getHealth.bind(metaController));
  app.get("/ready", metaController.getReady.bind(metaController));
  app.get("/openapi.json", (req, res) => {
    res.set("Cache-Control", "public, max-age=300");
    return res.status(200).json(buildOpenApiSpec());
  });
  app.get("/docs", (req, res) => {
    res.set("Cache-Control", "public, max-age=300");
    return res.status(200).type("html").send(`<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="utf-8" />
  <title>Tchiva API — Documentação</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #18181b; }
    code { background: #f4f4f5; padding: 2px 6px; border-radius: 4px; }
    a { color: #0f766e; }
  </style>
</head>
<body>
  <h1>Tchiva API</h1>
  <p>API de pesquisa, descoberta e governança de serviços públicos verificados em Angola.</p>
  <ul>
    <li>Especificação OpenAPI: <a href="/openapi.json"><code>/openapi.json</code></a></li>
    <li>Liveness: <a href="/health"><code>/health</code></a> | Readiness: <a href="/ready"><code>/ready</code></a></li>
    <li>Catálogo: <code>GET /services</code>, <code>GET /search</code>, <code>GET /categories</code>, <code>GET /modules</code>, <code>GET /provinces</code>, <code>GET /locations</code>, <code>GET /quality</code></li>
  </ul>
</body>
</html>`);
  });

  app.use(route);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
