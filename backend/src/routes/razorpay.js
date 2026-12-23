import { Router } from "express";
import { z } from "zod";
import Booking from "../models/booking.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { markRazorpayBookingPaid } from "../services/booking-payment.js";
import { getRazorpayConfig, verifyRazorpaySignature } from "../services/razorpay.js";
import { ApiError } from "../utils/api-error.js";
import { asyncRoute } from "../utils/async-route.js";

const router = Router();

const verifySchema = z.object({
  bookingId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

router.post(
  "/verify",
  requireAuth,
  validateBody(verifySchema),
  asyncRoute(async (req, res) => {
    const { keySecret } = getRazorpayConfig();
    const {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body;

    const valid = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature,
      secret: keySecret,
    });
    if (!valid) {
      throw new ApiError(400, "INVALID_SIGNATURE", "Payment signature verification failed.");
    }

    const existing = await Booking.findOne({ razorpayOrderId: orderId });
    if (!existing) {
      throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking for this Razorpay order was not found.");
    }
    if (String(existing.userId) !== String(req.user.id)) {
      throw new ApiError(403, "FORBIDDEN", "You cannot verify another user's booking.");
    }

    const booking = await markRazorpayBookingPaid(orderId, paymentId);
    return res.json({ data: { booking } });
  }),
);

export default router;
