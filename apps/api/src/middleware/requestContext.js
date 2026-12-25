import crypto from "crypto";
import logger from "../config/logger.js";

export function requestContext(req, res, next) {
  const incomingId = req.headers["x-request-id"];
  req.requestId = typeof incomingId === "string" && incomingId.trim() ? incomingId.trim() : crypto.randomUUID();
  res.set("X-Request-Id", req.requestId);

  const start = Date.now();
  res.on("finish", () => {
    logger.info("http_request", {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
    });
  });

  next();
}
