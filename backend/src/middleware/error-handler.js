import { ApiError } from "../utils/api-error.js";

export function notFound(_req, _res, next) {
  next(new ApiError(404, "NOT_FOUND", "The requested resource was not found."));
}

export function errorHandler(error, _req, res, _next) {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: { code: "INVALID_JSON", message: "Request body must contain valid JSON." },
    });
  }

  if (error?.type === "entity.too.large") {
    return res.status(413).json({
      error: { code: "BODY_TOO_LARGE", message: "Request body exceeds the allowed size." },
    });
  }

  if (error?.code === 11000) {
    const message = error.keyPattern?.email
      ? "An account with that email already exists."
      : "A record with the same unique value already exists.";
    return res.status(409).json({
      error: { code: "DUPLICATE_VALUE", message },
    });
  }

  if (error?.name === "ValidationError") {
    return res.status(400).json({
      error: { code: "INVALID_DATA", message: "The submitted data is invalid." },
    });
  }

  const status = error instanceof ApiError ? error.status : 500;
  const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
  const message = error instanceof ApiError ? error.message : "An unexpected server error occurred.";

  if (status >= 500) console.error(error);
  return res.status(status).json({ error: { code, message } });
}
