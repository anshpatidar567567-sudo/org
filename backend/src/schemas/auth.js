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

export const guestAuthSchema = z.object({
  email: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().email("Please enter a valid email address.").max(254).optional(),
  ),
  phone: z.preprocess(
    (value) => {
      if (typeof value !== "string") return undefined;
      const cleaned = value.trim().replace(/[^\d+]/g, "");
      return cleaned === "" ? undefined : cleaned;
    },
    z.string()
      .refine((val) => {
        const digits = val.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      }, "Please enter a valid phone number.")
      .optional(),
  ),
}).refine(
  (data) => Boolean(data.email || data.phone),
  { message: "Please enter either an email address or a phone number.", path: ["email"] },
);
