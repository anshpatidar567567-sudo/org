import mongoose from "mongoose";
import Booking from "../models/booking.js";
import { ApiError } from "../utils/api-error.js";
import { getExpiredPaymentFilter } from "./booking-expiry-utils.js";
import { refreshReservedPassCount } from "./booking-capacity.js";

async function releaseReservedCapacity(booking, session) {
  await refreshReservedPassCount(booking.eventId, session);
}

export async function markBookingPaid(orderId, payment) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({ lgpayOrderId: orderId }).session(session);
      if (!booking) throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking for this payment was not found.");
      if (
        String(payment.order_id) !== orderId
        || Number(payment.amount) !== booking.totalAmount * 100
        || payment.status !== "paid"
      ) {
        throw new ApiError(400, "PAYMENT_MISMATCH", "LGPay payment details do not match this booking.");
      }

      if (booking.paymentStatus === "paid") {
        if (booking.lgpayPaymentId !== payment.id) {
          throw new ApiError(409, "PAYMENT_ALREADY_APPLIED", "A different payment is already recorded for this booking.");
        }
        return;
      }
      if (booking.status !== "pending" || booking.paymentStatus !== "unpaid") {
        throw new ApiError(409, "BOOKING_NOT_PAYABLE", "This booking can no longer be paid.");
      }

      booking.status = "confirmed";
      booking.paymentStatus = "paid";
      booking.lgpayPaymentId = payment.id;
      await booking.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return booking;
}

export async function markRazorpayBookingPaid(orderId, paymentId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({ razorpayOrderId: orderId }).session(session);
      if (!booking) throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking for this payment was not found.");

      if (booking.paymentStatus === "paid") {
        if (booking.razorpayPaymentId && booking.razorpayPaymentId !== paymentId) {
          throw new ApiError(409, "PAYMENT_ALREADY_APPLIED", "A different payment is already recorded for this booking.");
        }
        return;
      }
      if (booking.status !== "pending" || booking.paymentStatus !== "unpaid") {
        throw new ApiError(409, "BOOKING_NOT_PAYABLE", "This booking can no longer be paid.");
      }

      booking.status = "confirmed";
      booking.paymentStatus = "paid";
      booking.razorpayPaymentId = paymentId;
      await booking.save({ session });
      await refreshReservedPassCount(booking.eventId, session);
    });
  } finally {
    await session.endSession();
  }
  return booking;
}

export async function releaseExpiredOrder(orderId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({
        lgpayOrderId: orderId,
        status: "pending",
        paymentStatus: "unpaid",
      }).session(session);
      if (!booking) return;
      booking.status = "failed";
      booking.paymentStatus = "failed";
      await booking.save({ session });
      await releaseReservedCapacity(booking, session);
    });
  } finally {
    await session.endSession();
  }
  return booking;
}

export async function failUnpaidBooking(bookingId) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOne({
        _id: bookingId,
        status: "pending",
        paymentStatus: "unpaid",
        lgpayOrderId: null,
        razorpayOrderId: null,
      }).session(session);
      if (!booking) return;
      booking.status = "failed";
      booking.paymentStatus = "failed";
      await booking.save({ session });
      await releaseReservedCapacity(booking, session);
    });
  } finally {
    await session.endSession();
  }
  return booking;
}

export async function failExpiredBooking(bookingId, now = new Date()) {
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOneAndUpdate(
        {
          _id: bookingId,
          status: "pending",
          paymentStatus: "unpaid",
          ...getExpiredPaymentFilter(now),
        },
        { $set: { status: "failed", paymentStatus: "failed" } },
        { returnDocument: "after", session },
      );
      if (!booking) return;
      await releaseReservedCapacity(booking, session);
    });
  } finally {
    await session.endSession();
  }
  return booking;
}
