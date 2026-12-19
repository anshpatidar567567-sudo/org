import Booking from "../models/booking.js";
import Event from "../models/event.js";
import { ApiError } from "../utils/api-error.js";
import { invalidateEventCache } from "./event-cache.js";

export async function getActivePassCounts(eventIds, session) {
  if (!eventIds.length) return new Map();
  const aggregate = Booking.aggregate([
    {
      $match: {
        eventId: { $in: eventIds },
        status: { $in: ["pending", "confirmed"] },
        paymentStatus: { $in: ["unpaid", "paid"] },
      },
    },
    {
      $group: {
        _id: "$eventId",
        passCount: { $sum: "$quantity" },
      },
    },
  ]);
  if (session) aggregate.session(session);
  const counts = await aggregate;
  return new Map(counts.map(({ _id, passCount }) => [String(_id), passCount]));
}

export async function refreshReservedPassCount(eventId, session) {
  const passCounts = await getActivePassCounts([eventId], session);
  const event = await Event.findOneAndUpdate(
    { _id: eventId },
    { $set: { reservedCount: passCounts.get(String(eventId)) || 0 } },
    { returnDocument: "after", session },
  );
  if (!event) throw new ApiError(409, "CAPACITY_INCONSISTENT", "Could not refresh reserved passes.");
  invalidateEventCache();
  return event;
}
