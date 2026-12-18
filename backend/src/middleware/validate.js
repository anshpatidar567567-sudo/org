import { ApiError } from "../utils/api-error.js";

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(new ApiError(400, "INVALID_INPUT", parsed.error.issues[0]?.message ?? "Invalid request body."));
    }
    req.body = parsed.data;
    return next();
  };
}
