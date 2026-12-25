import prisma from "../config/db.js";
import logger from "../config/logger.js";

export default function usageLogger(req, res, next) {
  const appId = req.apiClient?.appId || req.authContext?.appId;

  if (!appId) {
    return next();
  }

  res.on("finish", async () => {
    try {
      await prisma.usageLog.create({
        data: {
          appId,
          endpoint: req.originalUrl,
          method: req.method,
          statusCode: res.statusCode,
          ipAddress: req.ip,
        },
      });
    } catch (error) {
      logger.warn("usage_log_failed", {
        requestId: req.requestId,
        appId,
        errorMessage: error.message,
      });
    }
  });

  return next();
}
