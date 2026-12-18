import { z } from "zod";
import { ApiError } from "./api-error.js";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function parsePagination(query) {
  const parsed = querySchema.safeParse(query);
  if (!parsed.success) {
    throw new ApiError(400, "INVALID_QUERY", "Pagination values are invalid.");
  }
  return {
    page: parsed.data.page,
    limit: parsed.data.limit,
    skip: (parsed.data.page - 1) * parsed.data.limit,
  };
}
