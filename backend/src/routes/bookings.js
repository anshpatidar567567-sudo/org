import { Router } from "express";
import {
  cancelMyBooking,
  createBooking,
  listMyBookings,
  resumeBookingCheckout,
} from "../controllers/bookings.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createBookingSchema } from "../schemas/booking.js";
import { asyncRoute } from "../utils/async-route.js";

const router = Router();

router.use(requireAuth);
router.post("/", validateBody(createBookingSchema), asyncRoute(createBooking));
router.get("/mine", asyncRoute(listMyBookings));
router.post("/:id/checkout", asyncRoute(resumeBookingCheckout));
router.patch("/:id/cancel", asyncRoute(cancelMyBooking));

export default router;
