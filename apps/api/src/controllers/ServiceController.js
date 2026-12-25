import {
  formatServiceDetail,
  queryServices,
} from "../services/serviceCatalogService.js";
import { validateModule, validateServiceQuery } from "../utils/validation.js";
import { errorResponse, paginatedResponse, successResponse } from "../utils/httpResponse.js";

function getRepository(req) {
  return req.app.locals.dataRepository || null;
}

function canReadInternal(req) {
  if (req.user?.plan === "ADMIN") return true;
  const scopes = req.authContext?.scopes || req.apiClient?.scopes || [];
  return scopes.includes("*") || scopes.includes("read:internal");
}

export default class ServiceController {
  getAllServices(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const validation = validateServiceQuery(req.query, {
        requireSearchTerm: false,
        availableModules: repo.domains,
      });

      if (!validation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: validation.error,
          code: "INVALID_QUERY",
        });
      }

      const filters = validation.value;
      if (filters.includeUnpublishable && !canReadInternal(req)) {
        return errorResponse(res, {
          statusCode: 403,
          message: "Apenas administradores podem consultar registos não publicáveis.",
          code: "FORBIDDEN",
        });
      }

      const result = queryServices(repo, filters);

      return paginatedResponse(res, {
        message: "Serviços listados com sucesso",
        data: result.items,
        pagination: result.pagination,
        filters,
        sort: result.sort,
      });
    } catch (error) {
      return next(error);
    }
  }

  searchServices(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const validation = validateServiceQuery(req.query, {
        requireSearchTerm: true,
        availableModules: repo.domains,
      });

      if (!validation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: validation.error,
          code: "INVALID_SEARCH_QUERY",
        });
      }

      const filters = validation.value;
      if (filters.includeUnpublishable && !canReadInternal(req)) {
        return errorResponse(res, {
          statusCode: 403,
          message: "Apenas administradores podem consultar registos não publicáveis.",
          code: "FORBIDDEN",
        });
      }

      const result = queryServices(repo, filters);

      return paginatedResponse(res, {
        message: "Pesquisa concluída",
        data: result.items,
        pagination: result.pagination,
        filters,
        sort: result.sort,
      });
    } catch (error) {
      return next(error);
    }
  }

  getModuleServices(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const modValidation = validateModule(req.params.module, repo.domains);
      if (!modValidation.valid) {
        return errorResponse(res, {
          statusCode: 404,
          message: modValidation.error,
          code: "MODULE_NOT_FOUND",
        });
      }

      const queryValidation = validateServiceQuery(req.query, {
        requireSearchTerm: false,
        availableModules: repo.domains,
      });

      if (!queryValidation.valid) {
        return errorResponse(res, {
          statusCode: 400,
          message: queryValidation.error,
          code: "INVALID_QUERY",
        });
      }

      const filters = {
        ...queryValidation.value,
        domain: modValidation.value,
      };

      if (filters.includeUnpublishable && !canReadInternal(req)) {
        return errorResponse(res, {
          statusCode: 403,
          message: "Apenas administradores podem consultar registos não publicáveis.",
          code: "FORBIDDEN",
        });
      }

      const result = queryServices(repo, filters);

      return paginatedResponse(res, {
        message: `Serviços do módulo "${modValidation.value}" listados com sucesso`,
        data: result.items,
        pagination: result.pagination,
        filters,
        sort: result.sort,
      });
    } catch (error) {
      return next(error);
    }
  }

  getServiceById(req, res, next) {
    try {
      const repo = getRepository(req);
      if (!repo) {
        return errorResponse(res, {
          statusCode: 503,
          message: "Catálogo de serviços não carregado",
          code: "CATALOG_UNAVAILABLE",
        });
      }

      const { module: moduleParam, id } = req.params;
      if (moduleParam) {
        const modValidation = validateModule(moduleParam, repo.domains);
        if (!modValidation.valid) {
          return errorResponse(res, {
            statusCode: 404,
            message: modValidation.error,
            code: "MODULE_NOT_FOUND",
          });
        }
      }

      const service = repo.findById(id);
      if (!service || (moduleParam && service.domain !== moduleParam.trim().toLowerCase())) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Serviço não encontrado",
          code: "SERVICE_NOT_FOUND",
        });
      }

      const allowUnpublishable = req.query.includeUnpublishable === "true";
      if (allowUnpublishable && !canReadInternal(req)) {
        return errorResponse(res, {
          statusCode: 403,
          message: "Apenas administradores podem consultar registos não publicáveis.",
          code: "FORBIDDEN",
        });
      }

      if (!service.verification.publishable && !allowUnpublishable) {
        return errorResponse(res, {
          statusCode: 404,
          message: "Serviço não encontrado ou indisponível para publicação.",
          code: "SERVICE_NOT_PUBLISHABLE",
        });
      }

      return successResponse(res, {
        message: "Detalhes do serviço recuperados com sucesso",
        data: formatServiceDetail(service),
        meta: {
          domain: service.domain,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}
