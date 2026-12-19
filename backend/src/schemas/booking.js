import { z } from "zod";

export const createBookingSchema = z.object({
  eventId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().int().min(1).max(20),
  ticketUnit: z.enum(["per_person", "per_couple"]).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["confirmed", "failed", "cancelled"]),
});
