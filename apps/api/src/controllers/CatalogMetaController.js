import prisma from "../config/db.js";
import {
  listCategoriesWithCounts,
  listProvincesWithCounts,
} from "../services/serviceCatalogService.js";
import { errorResponse, successResponse } from "../utils/httpResponse.js";

function getRepository(req) {
  return req.app.locals.dataRepository || null;
}

export default class CatalogMetaController {
  getCategories(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const categories = listCategoriesWithCounts(repo);
      return successResponse(res, {
        message: "Categorias listadas com sucesso",
        data: categories,
        meta: { total: categories.length },
      });
    } catch (error) {
      return next(error);
    }
  }

  getModules(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const domains = repo.domains.map((domain) => {
        const list = repo.byDomain.get(domain) || [];
        const publishable = list.filter((s) => s.verification.publishable).length;
        return {
          id: domain,
          total_services: list.length,
          publishable_services: publishable,
        };
      });

      return successResponse(res, {
        message: "Módulos listados com sucesso",
        data: domains,
        meta: { total: domains.length },
      });
    } catch (error) {
      return next(error);
    }
  }

  getProvinces(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const provinces = listProvincesWithCounts(repo);
      return successResponse(res, {
        message: "Províncias listadas com sucesso",
        data: provinces,
        meta: { total: provinces.length },
      });
    } catch (error) {
      return next(error);
    }
  }

  getLocations(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const { verificationStatus } = req.query;
      let locations = repo.locations || [];
      if (verificationStatus) {
        const target = String(verificationStatus).trim().toLowerCase();
        locations = locations.filter((l) => l.verification_status === target);
      }

      return successResponse(res, {
        message: "Locais e centros referenciados listados com sucesso",
        data: locations,
        meta: { total: locations.length },
      });
    } catch (error) {
      return next(error);
    }
  }

  getQualitySummary(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const report = repo.qualityReport;
      return successResponse(res, {
        message: "Relatório de qualidade de dados carregado com sucesso",
        data: report
          ? {
              generated_at: report.generated_at,
              source_version: report.source_version,
              summary: report.summary,
              by_verification_status: report.by_verification_status,
              by_domain: report.by_domain,
              issues_detected: report.issues_detected,
            }
          : null,
      });
    } catch (error) {
      return next(error);
    }
  }

  getHealth(req, res) {
    return successResponse(res, {
      message: "API is running",
      data: {
        uptime_seconds: Math.round(process.uptime()),
      },
    });
  }

  async getReady(req, res) {
    const repo = getRepository(req);
    const catalogLoaded = Boolean(repo && repo.allServices.length > 0);

    try {
      await prisma.$queryRaw`SELECT 1`;
      if (!catalogLoaded) {
        return errorResponse(res, {
          statusCode: 503,
          message: "API not ready: catálogo não carregado",
          code: "CATALOG_NOT_READY",
          data: {
            db: "up",
            catalog: "down",
          },
        });
      }

      return successResponse(res, {
        message: "API ready",
        data: {
          db: "up",
          catalog: "up",
          publishable_services: repo.publishableServices.length,
        },
        meta: {},
      });
    } catch {
      return errorResponse(res, {
        statusCode: 503,
        message: "API not ready",
        code: "DB_UNAVAILABLE",
        data: {
          db: "down",
          catalog: catalogLoaded ? "up" : "down",
        },
      });
    }
  }
}
