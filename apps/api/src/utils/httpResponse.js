export function successResponse(res, { statusCode = 200, message, data = null, meta = undefined }) {
  const payload = {
    status: "success",
    message,
    data,
  };

  if (meta !== undefined) {
    payload.meta = {
      requestId: res.req?.requestId || null,
      ...meta,
    };
  }

  return res.status(statusCode).json(payload);
}

export function paginatedResponse(res, { statusCode = 200, message, data, pagination, filters = undefined, sort = undefined }) {
  const meta = {
    requestId: res.req?.requestId || null,
    pagination,
  };

  if (filters !== undefined) meta.filters = filters;
  if (sort !== undefined) meta.sort = sort;

  return res.status(statusCode).json({
    status: "success",
    message,
    data,
    meta,
  });
}

export function errorResponse(res, { statusCode = 400, message, data = null, code = undefined, details = undefined }) {
  const payload = {
    status: "error",
    message,
    data,
  };

  const meta = {
    requestId: res.req?.requestId || null,
  };

  if (code) meta.code = code;
  if (details !== undefined && details !== null) meta.details = details;
  payload.meta = meta;

  return res.status(statusCode).json(payload);
}
