import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional().default(""),
  password: z.string().min(8).max(128),
  confirmAdult: z.literal(true, { errorMap: () => ({ message: "Age confirmation is required." }) }),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});
