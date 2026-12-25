import { Router } from "express";
import serviceAuth from "../middleware/serviceAuth.js";
import planRateLimit from "../middleware/planRateLimit.js";
import usageLogger from "../middleware/usageLogger.js";
import ServiceController from "../controllers/ServiceController.js";
import CatalogMetaController from "../controllers/CatalogMetaController.js";
import { errorResponse } from "../utils/httpResponse.js";

const router = Router();
const serviceController = new ServiceController();
const metaController = new CatalogMetaController();

const catalogMiddleware = [serviceAuth, planRateLimit, usageLogger];

function publicCatalogCache(req, res, next) {
  if (req.method === "GET" && req.query.includeUnpublishable !== "true") {
    res.set("Cache-Control", "public, max-age=300");
  } else {
    res.set("Cache-Control", "no-store");
  }
  next();
}

router.get("/services", publicCatalogCache, ...catalogMiddleware, serviceController.getAllServices.bind(serviceController));
router.get("/search", publicCatalogCache, ...catalogMiddleware, serviceController.searchServices.bind(serviceController));
router.get("/categories", publicCatalogCache, ...catalogMiddleware, metaController.getCategories.bind(metaController));
router.get("/modules", publicCatalogCache, ...catalogMiddleware, metaController.getModules.bind(metaController));
router.get("/provinces", publicCatalogCache, ...catalogMiddleware, metaController.getProvinces.bind(metaController));
router.get("/locations", publicCatalogCache, ...catalogMiddleware, metaController.getLocations.bind(metaController));
router.get("/quality", publicCatalogCache, ...catalogMiddleware, metaController.getQualitySummary.bind(metaController));

// Supports both GET /services/:module and GET /services/:id without path collision
router.get("/services/:target", publicCatalogCache, ...catalogMiddleware, (req, res, next) => {
  const repo = req.app.locals.dataRepository;
  if (!repo) {
    return errorResponse(res, {
      statusCode: 503,
      message: "Catálogo de serviços não carregado",
      code: "CATALOG_UNAVAILABLE",
    });
  }

  const target = req.params.target.trim();
  const lower = target.toLowerCase();

  if (repo.domains.includes(lower)) {
    req.params.module = lower;
    return serviceController.getModuleServices(req, res, next);
  }

  if (/^AO-SER-/i.test(target) || target.includes("-") || repo.findById(target)) {
    req.params.id = target;
    return serviceController.getServiceById(req, res, next);
  }

  return errorResponse(res, {
    statusCode: 404,
    message: `Módulo ou serviço "${target}" não encontrado. Módulos disponíveis: ${repo.domains.join(", ")}.`,
    code: "RESOURCE_NOT_FOUND",
  });
});

router.get(
  "/services/:module/:id",
  publicCatalogCache,
  ...catalogMiddleware,
  serviceController.getServiceById.bind(serviceController)
);

export default router;
