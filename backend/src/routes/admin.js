import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getAdminEvent,
  listAdminEvents,
  updateEvent,
} from "../controllers/events.js";
import {
  listAdminBookings,
  listAdminUsers,
  updateAdminBooking,
} from "../controllers/bookings.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createEventSchema, updateEventSchema } from "../schemas/event.js";
import { updateBookingStatusSchema } from "../schemas/booking.js";
import { asyncRoute } from "../utils/async-route.js";
import Booking from "../models/booking.js";
import Event from "../models/event.js";
import User from "../models/user.js";

const router = Router();

router.use(requireAuth, requireAdmin);

router.get("/summary", asyncRoute(async (_req, res) => {
  const [eventCount, publishedEvents, userCount, bookingGroups] = await Promise.all([
    Event.countDocuments({ status: { $ne: "archived" } }),
    Event.countDocuments({ status: "published" }),
    User.countDocuments({ role: "user" }),
    Booking.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          confirmed: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
          paidAmount: {
            $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$totalAmount", 0] },
          },
        },
      },
    ]),
  ]);
  const bookings = bookingGroups[0] ?? { total: 0, pending: 0, confirmed: 0, cancelled: 0, failed: 0, paidAmount: 0 };
  return res.json({
    data: {
      events: { total: eventCount, published: publishedEvents },
      users: { total: userCount },
      bookings: {
        total: bookings.total,
        pending: bookings.pending,
        confirmed: bookings.confirmed,
        cancelled: bookings.cancelled,
        failed: bookings.failed,
        paidAmount: bookings.paidAmount,
      },
    },
  });
}));

router.get("/events", asyncRoute(listAdminEvents));
router.post("/events", validateBody(createEventSchema), asyncRoute(createEvent));
router.get("/events/:id", asyncRoute(getAdminEvent));
router.patch("/events/:id", validateBody(updateEventSchema), asyncRoute(updateEvent));
router.delete("/events/:id", asyncRoute(deleteEvent));

router.get("/bookings", asyncRoute(listAdminBookings));
router.patch("/bookings/:id", validateBody(updateBookingStatusSchema), asyncRoute(updateAdminBooking));
router.get("/users", asyncRoute(listAdminUsers));

export default router;
