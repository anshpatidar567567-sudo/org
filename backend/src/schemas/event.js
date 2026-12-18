import { z } from "zod";
import { EVENT_CATEGORIES } from "../models/event.js";

const eventFields = {
  title: z.string().trim().min(3).max(120),
  category: z.enum(EVENT_CATEGORIES),
  city: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(80),
  venue: z.string().trim().min(3).max(240),
  description: z.string().trim().min(10).max(3000),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  timeZone: z.string().trim().min(1).max(80),
  price: z.number().int().min(1).max(10000000).optional(),
  ticketUnit: z.enum(["per_person", "per_couple"]).optional(),
  pricePerPerson: z.number().int().min(1).max(10000000).optional(),
  pricePerCouple: z.number().int().min(1).max(10000000).optional(),
  maxPerBooking: z.number().int().min(1).max(20),
  capacity: z.number().int().min(1).max(100000),
  status: z.enum(["draft", "published", "cancelled"]),
  images: z.array(
    z.string().trim().max(15 * 1024 * 1024).refine(
      (image) => /^https:\/\/.+/i.test(image) || /^data:image\/(jpeg|jpg|png|webp);base64,.+/i.test(image),
      "Images must be HTTPS URLs or uploaded JPEG, PNG, or WebP files.",
    ),
  ).max(3),
  artColorA: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  artColorB: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
};

export const createEventSchema = z.object({
  ...eventFields,
  images: eventFields.images.default([]),
  timeZone: eventFields.timeZone.default("Asia/Kolkata"),
  status: eventFields.status.default("draft"),
}).refine(
  (event) => event.endsAt > event.startsAt,
  { path: ["endsAt"], message: "Event end must be after its start." },
).refine(
  (event) => event.pricePerPerson !== undefined
    || event.pricePerCouple !== undefined
    || (event.price !== undefined && event.ticketUnit !== undefined),
  { path: ["pricePerPerson"], message: "Add at least one price: per person or per couple." },
);

export const updateEventSchema = z.object(
  Object.fromEntries(
    Object.entries(eventFields).map(([key, schema]) => [key, schema.optional()]),
  ),
).refine((value) => Object.keys(value).length > 0, "Provide at least one event field.");
