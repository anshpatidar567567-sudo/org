import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";
import { asyncRoute } from "../utils/async-route.js";
import User from "../models/user.js";

export const requireAuth = asyncRoute(async (req, _res, next) => {
  const authorization = req.get("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
  }

  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), getEnv().JWT_SECRET);
  } catch {
    throw new ApiError(401, "INVALID_TOKEN", "Your session is invalid or expired.");
  }

  const user = await User.findById(payload.sub).select("_id name email phone role disabledAt");
  if (!user || user.disabledAt) {
    throw new ApiError(401, "INVALID_SESSION", "This account is unavailable.");
  }

  req.user = user;
  next();
});

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== "admin") {
    return next(new ApiError(403, "ADMIN_REQUIRED", "Administrator access is required."));
  }
  return next();
}
