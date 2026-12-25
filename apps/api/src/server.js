import "dotenv/config";
import app from "./app.js";
import prisma from "./config/db.js";
import logger from "./config/logger.js";
import { loadDataRepository } from "./config/dataLoader.js";
import { validateRequiredEnv } from "./config/env.js";
import { upsertDefaultPlanPolicies } from "./services/developerAppService.js";

async function startServer() {
  try {
    const envCheck = validateRequiredEnv();

    for (const warning of envCheck.warnings) {
      logger.warn("env_warning", { warning });
    }

    if (!envCheck.valid) {
      logger.error("env_validation_failed", { errors: envCheck.errors });
      process.exit(1);
    }

    const repository = await loadDataRepository();
    app.locals.dataRepository = repository;
    logger.info("catalog_loaded", {
      totalServices: repository.allServices.length,
      publishableServices: repository.publishableServices.length,
      domains: repository.domains,
    });

    await upsertDefaultPlanPolicies();

    const { port } = envCheck.config;
    const server = app.listen(port, () => {
      logger.info("server_started", { port, env: envCheck.config.nodeEnv });
    });

    const gracefulShutdown = (signal) => {
      logger.info("shutdown_initiated", { signal });
      server.close(async () => {
        try {
          await prisma.$disconnect();
        } catch {
          // ignore disconnect errors during shutdown
        }
        logger.info("server_stopped");
        process.exit(0);
      });

      setTimeout(() => {
        logger.error("shutdown_forced_timeout");
        process.exit(1);
      }, 10000).unref();
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  } catch (err) {
    logger.error("server_startup_failed", { errorMessage: err.message });
    process.exit(1);
  }
}

startServer();
