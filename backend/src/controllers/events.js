import mongoose from "mongoose";
import Booking from "../models/booking.js";
import Event from "../models/event.js";
import { ApiError } from "../utils/api-error.js";
import { parsePagination } from "../utils/pagination.js";
import { getBookingClosesAt } from "../services/event-booking-window.js";
import { getActivePassCounts } from "../services/booking-capacity.js";
import {
  getCachedEventData,
  invalidateEventCache,
  setCachedEventData,
} from "../services/event-cache.js";

function addPublicBookingDetails(event, bookedPassCount) {
  const availableCount = Math.max(0, event.capacity - bookedPassCount);
  const { reservedCount, ...publicEvent } = event;
  return {
    ...publicEvent,
    bookedPassCount,
    availableCount,
    bookingClosesAt: getBookingClosesAt(event.startsAt, event.timeZone).toISOString(),
  };
}

function validateId(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "INVALID_ID", "Event ID is invalid.");
}

export async function listPublicEvents(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const city = req.query.city ? String(req.query.city).slice(0, 80) : "";
  const category = req.query.category ? String(req.query.category) : "";
  const cacheKey = `list:${page}:${limit}:${city || "All"}:${category || "All"}`;

  const cached = getCachedEventData(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  const now = new Date();
  const baseFilter = { status: "published", startsAt: { $gt: now } };
  const filter = { ...baseFilter };
  if (city && city !== "All") filter.city = city;
  if (category && category !== "All") filter.category = { $in: [category, "All"] };

  let cities = getCachedEventData("cities");
  const [items, total, fetchedCities] = await Promise.all([
    Event.find(filter)
      .select("-venue")
      .sort({ startsAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Event.countDocuments(filter),
    cities ? Promise.resolve(null) : Event.distinct("city", baseFilter),
  ]);

  if (!cities && fetchedCities) {
    cities = fetchedCities.filter(Boolean).sort();
    setCachedEventData("cities", cities);
  }

  const passCounts = await getActivePassCounts(items.map((event) => event._id));
  const data = items.map((event) => addPublicBookingDetails(
    event,
    passCounts.get(String(event._id)) || 0,
  ));
  const payload = {
    data,
    pagination: { page, limit, total, hasMore: skip + data.length < total },
    meta: { cities: cities || [] },
  };
  setCachedEventData(cacheKey, payload);
  return res.json(payload);
}

export async function getPublicEvent(req, res) {
  validateId(req.params.id);
  const cacheKey = `detail:${req.params.id}`;
  const cached = getCachedEventData(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  const event = await Event.findOne({
    _id: req.params.id,
    status: "published",
    startsAt: { $gt: new Date() },
  }).select("-venue");
  if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
  const passCounts = await getActivePassCounts([event._id]);
  const payload = {
    data: addPublicBookingDetails(event.toObject(), passCounts.get(String(event._id)) || 0),
  };
  setCachedEventData(cacheKey, payload);
  return res.json(payload);
}

export async function listAdminEvents(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.city) filter.city = String(req.query.city).slice(0, 80);
  const [items, total] = await Promise.all([
    Event.find(filter).select("+venue").sort({ startsAt: -1 }).skip(skip).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);
  const passCounts = await getActivePassCounts(items.map((event) => event._id));
  const data = items.map((event) => ({
    ...event,
    reservedCount: passCounts.get(String(event._id)) || 0,
  }));
  return res.json({ data, pagination: { page, limit, total } });
}

export async function getAdminEvent(req, res) {
  validateId(req.params.id);
  const event = await Event.findById(req.params.id).select("+venue");
  if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");
  const passCounts = await getActivePassCounts([event._id]);
  event.reservedCount = passCounts.get(String(event._id)) || 0;
  return res.json({ data: event });
}

export async function createEvent(req, res) {
  const event = await Event.create(req.body);
  invalidateEventCache();
  const result = await Event.findById(event.id).select("+venue");
  return res.status(201).json({ data: result });
}

export async function updateEvent(req, res) {
  validateId(req.params.id);
  const event = await Event.findById(req.params.id).select("+venue");
  if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");

  const nextCapacity = req.body.capacity ?? event.capacity;
  const passCounts = await getActivePassCounts([event._id]);
  const bookedPassCount = passCounts.get(String(event._id)) || 0;
  if (nextCapacity < bookedPassCount) {
    throw new ApiError(409, "CAPACITY_TOO_LOW", "Capacity cannot be below already reserved passes.");
  }
  event.reservedCount = bookedPassCount;
  Object.assign(event, req.body);
  await event.save();
  invalidateEventCache();
  return res.json({ data: event });
}

export async function deleteEvent(req, res) {
  validateId(req.params.id);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const event = await Event.findById(req.params.id).session(session);
      if (!event) throw new ApiError(404, "EVENT_NOT_FOUND", "Event not found.");

      const booking = await Booking.findOne({ eventId: event._id }).select("_id").session(session).lean();
      if (booking) {
        throw new ApiError(
          409,
          "EVENT_HAS_BOOKINGS",
          "This event has booking history and cannot be permanently deleted.",
        );
      }

      await Event.deleteOne({ _id: event._id }, { session });
    });
  } finally {
    await session.endSession();
  }
  invalidateEventCache();
  return res.json({ data: { id: req.params.id, deleted: true } });
}
