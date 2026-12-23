import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import Booking from "../models/booking.js";
import Event from "../models/event.js";
import User from "../models/user.js";
import { createLgPayOrder, getLgPayConfig, queryLgPayOrder } from "../services/lgpay.js";
import { createRazorpayOrder, getRazorpayConfig } from "../services/razorpay.js";
import { getActivePaymentGateway } from "../models/payment-setting.js";
import {
  failUnpaidBooking,
  markBookingPaid,
} from "../services/booking-payment.js";
import { expirePendingBooking } from "../services/booking-expiration.js";
import { isPaymentWindowExpired, PAYMENT_WINDOW_MS } from "../services/booking-expiry-utils.js";
import { ApiError } from "../utils/api-error.js";
import { parsePagination } from "../utils/pagination.js";
import { getBookingClosesAt } from "../services/event-booking-window.js";
import { getActivePassCounts, refreshReservedPassCount } from "../services/booking-capacity.js";

function passCode() {
  return `SS-${randomBytes(6).toString("hex").toUpperCase()}`;
}

async function reconcileExpiredPayment(bookingId) {
  const reconciled = await expirePendingBooking(bookingId);
  if (reconciled?.paymentStatus === "paid") return reconciled;
  return Booking.findOne({ _id: bookingId, paymentStatus: "paid" });
}

async function reserveEvent(session, eventId, quantity) {
  const now = new Date();
  const currentEvent = await Event.findOne({
    _id: eventId,
    status: "published",
    startsAt: { $gt: now },
  }).session(session);
  if (!currentEvent) {
    throw new ApiError(409, "EVENT_UNAVAILABLE", "Event is unavailable or does not have enough passes.");
  }
  const bookingClosesAt = getBookingClosesAt(currentEvent.startsAt, currentEvent.timeZone);
  if (now >= bookingClosesAt) {
    throw new ApiError(409, "BOOKING_CLOSED", "Bookings for this event are closed.");
  }
  const passCounts = await getActivePassCounts([currentEvent._id], session);
  const bookedPassCount = passCounts.get(String(currentEvent._id)) || 0;

  const event = await Event.findOneAndUpdate(
    {
      _id: currentEvent._id,
      status: "published",
      startsAt: { $gt: now },
      timeZone: currentEvent.timeZone,
      $expr: { $lte: [{ $add: [bookedPassCount, quantity] }, "$capacity"] },
      maxPerBooking: { $gte: quantity },
    },
    { $set: { reservedCount: bookedPassCount + quantity } },
    { returnDocument: "after", session },
  );
  if (!event) {
    throw new ApiError(409, "EVENT_UNAVAILABLE", "Event is unavailable or does not have enough passes.");
  }
  return event;
}

export async function createBooking(req, res) {
  const activeGateway = await getActivePaymentGateway();
  if (activeGateway === "razorpay") {
    getRazorpayConfig();
  } else {
    getLgPayConfig();
  }

  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const event = await reserveEvent(session, req.body.eventId, req.body.quantity);
      const personPrice = event.pricePerPerson ?? (event.ticketUnit === "per_person" ? event.price : undefined);
      const couplePrice = event.pricePerCouple ?? (event.ticketUnit === "per_couple" ? event.price : undefined);
      const availableUnits = [
        ...(personPrice !== undefined ? ["per_person"] : []),
        ...(couplePrice !== undefined ? ["per_couple"] : []),
      ];
      const ticketUnit = req.body.ticketUnit || (availableUnits.length === 1 ? availableUnits[0] : undefined);
      if (!ticketUnit || !availableUnits.includes(ticketUnit)) {
        throw new ApiError(409, "TICKET_UNIT_REQUIRED", "Choose an available ticket unit for this event.");
      }
      const unitPrice = ticketUnit === "per_couple" ? couplePrice : personPrice;
      if (!unitPrice || unitPrice < 1) {
        throw new ApiError(409, "PAID_PRICE_REQUIRED", "Online payment requires the event to have a price of at least ₹1.");
      }
      const subtotal = unitPrice * req.body.quantity;
      const platformFee = Math.round(subtotal * 0.05);
      const [created] = await Booking.create(
        [{
          passId: passCode(),
          userId: req.user.id,
          eventId: event.id,
          quantity: req.body.quantity,
          unitPrice,
          subtotal,
          platformFee,
          totalAmount: subtotal + platformFee,
          paymentProvider: activeGateway,
        }],
        { session },
      );
      booking = created;
    });
  } finally {
    await session.endSession();
  }

  const bookingId = booking._id;
  if (activeGateway === "razorpay") {
    const { keyId } = getRazorpayConfig();
    let order;
    try {
      order = await createRazorpayOrder({
        amountPaise: booking.totalAmount * 100,
        receipt: booking.passId,
        notes: { passId: booking.passId, bookingId: String(booking._id) },
      });
      booking = await Booking.findOneAndUpdate(
        { _id: booking._id, status: "pending", paymentStatus: "unpaid" },
        {
          $set: {
            paymentProvider: "razorpay",
            razorpayOrderId: order.id,
            paymentExpiresAt: new Date(Date.now() + PAYMENT_WINDOW_MS),
          },
        },
        { returnDocument: "after" },
      );
      if (!booking) throw new Error("Could not link the Razorpay order to the booking.");
    } catch (error) {
      try {
        await failUnpaidBooking(bookingId);
      } catch (cleanupError) {
        console.error("Could not release capacity after Razorpay order creation failed.", cleanupError);
      }
      console.error("Razorpay order creation failed.", { code: error?.code, message: error?.message });
      throw new ApiError(502, "PAYMENT_ORDER_FAILED", "Could not start Razorpay payment. Please try again.");
    }

    return res.status(201).json({
      data: {
        provider: "razorpay",
        booking,
        order: {
          id: order.id,
          amount: order.amount,
          currency: order.currency || "INR",
          keyId,
        },
      },
    });
  }

  const { serverUrl } = getLgPayConfig();
  let order;
  try {
    order = await createLgPayOrder({
      orderSn: booking.passId,
      amountPaise: booking.totalAmount * 100,
      notifyUrl: `${serverUrl.replace(/\/$/, "")}/api/payment/lgpay/notify`,
      ip: req.ip || "127.0.0.1",
      remark: `Secret Service booking ${booking.passId}`,
    });
    booking = await Booking.findOneAndUpdate(
      { _id: booking._id, status: "pending", paymentStatus: "unpaid" },
      {
        $set: {
          paymentProvider: "lgpay",
          lgpayOrderId: order.orderSn,
          lgpayPayUrl: order.payUrl,
          paymentExpiresAt: new Date(Date.now() + PAYMENT_WINDOW_MS),
        },
      },
      { returnDocument: "after" },
    );
    if (!booking) throw new Error("Could not link the LGPay order to the booking.");
  } catch (error) {
    try {
      await failUnpaidBooking(bookingId);
    } catch (cleanupError) {
      console.error("Could not release capacity after LGPay order creation failed.", cleanupError);
      throw new AggregateError([error, cleanupError], "LGPay order creation and booking cleanup failed.");
    }
    console.error("LGPay order creation failed.", { code: error?.code, message: error?.message });
    throw new ApiError(502, "PAYMENT_ORDER_FAILED", "Could not start online payment. Please try again.");
  }

  return res.status(201).json({
    data: {
      provider: "lgpay",
      booking,
      order: { id: order.orderSn, payUrl: order.payUrl, amount: booking.totalAmount * 100, currency: "INR" },
    },
  });
}

export async function resumeBookingCheckout(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "INVALID_ID", "Booking ID is invalid.");
  const booking = await Booking.findOne({
    _id: req.params.id,
    userId: req.user.id,
  }).populate({ path: "eventId", select: "title" });
  if (!booking) {
    throw new ApiError(404, "PAYMENT_ORDER_NOT_FOUND", "An unpaid payment order for this booking was not found.");
  }
  if (booking.status === "failed") {
    throw new ApiError(410, "PAYMENT_WINDOW_EXPIRED", "The 30-second payment window expired. Please create a new booking.");
  }

  if (booking.paymentProvider === "razorpay" || booking.razorpayOrderId) {
    if (booking.status !== "pending" || booking.paymentStatus !== "unpaid" || !booking.razorpayOrderId) {
      throw new ApiError(404, "PAYMENT_ORDER_NOT_FOUND", "An unpaid payment order for this booking was not found.");
    }
    const { keyId } = getRazorpayConfig();
    return res.json({
      data: {
        provider: "razorpay",
        booking,
        order: {
          id: booking.razorpayOrderId,
          amount: booking.totalAmount * 100,
          currency: "INR",
          keyId,
        },
      },
    });
  }

  getLgPayConfig();
  if (booking.status !== "pending" || booking.paymentStatus !== "unpaid" || !booking.lgpayOrderId) {
    throw new ApiError(404, "PAYMENT_ORDER_NOT_FOUND", "An unpaid payment order for this booking was not found.");
  }
  if (isPaymentWindowExpired(booking)) {
    const paidBooking = await reconcileExpiredPayment(booking._id);
    if (paidBooking) {
      throw new ApiError(409, "PAYMENT_ALREADY_CAPTURED", "Payment is already captured. Refresh your bookings.");
    }
    throw new ApiError(410, "PAYMENT_WINDOW_EXPIRED", "The 30-second payment window expired. Please create a new booking.");
  }

  const result = await queryLgPayOrder(booking.lgpayOrderId);
  if (result?.status === 1 && Number(result?.data?.money) === booking.totalAmount * 100) {
    const paid = await markBookingPaid(booking.lgpayOrderId, {
      order_id: booking.lgpayOrderId,
      amount: result.data.money,
      status: "paid",
      id: String(result.data.order_sn || result.data.transaction_id || booking.lgpayOrderId),
    });
    return res.json({ data: paid });
  }
  return res.json({
    data: {
      provider: "lgpay",
      booking,
      order: { id: booking.lgpayOrderId, payUrl: booking.lgpayPayUrl, amount: booking.totalAmount * 100, currency: "INR" },
    },
  });
}

export async function listMyBookings(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const [items, total] = await Promise.all([
    Booking.find({ userId: req.user.id })
      .populate({ path: "eventId", select: "title city area startsAt endsAt timeZone category" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments({ userId: req.user.id }),
  ]);
  return res.json({ data: items, pagination: { page, limit, total } });
}

export async function cancelMyBooking(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "INVALID_ID", "Booking ID is invalid.");
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      booking = await Booking.findOneAndUpdate(
        {
          _id: req.params.id,
          userId: req.user.id,
          status: "pending",
          paymentStatus: "unpaid",
          lgpayOrderId: null,
          razorpayOrderId: null,
        },
        { $set: { status: "cancelled" } },
        { returnDocument: "after", session },
      );
      if (!booking) {
        throw new ApiError(409, "BOOKING_NOT_CANCELLABLE", "An active online payment order cannot be cancelled.");
      }
      await refreshReservedPassCount(booking.eventId, session);
    });
  } finally {
    await session.endSession();
  }
  return res.json({ data: booking });
}

export async function listAdminBookings(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.eventId) {
    if (!mongoose.isValidObjectId(req.query.eventId)) throw new ApiError(400, "INVALID_ID", "Event ID is invalid.");
    filter.eventId = req.query.eventId;
  }
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate({ path: "userId", select: "name email phone role createdAt" })
      .populate({ path: "eventId", select: "title city area startsAt endsAt timeZone +venue" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return res.json({ data: items, pagination: { page, limit, total } });
}

export async function updateAdminBooking(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(400, "INVALID_ID", "Booking ID is invalid.");
  const nextStatus = req.body.status;
  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      const current = await Booking.findById(req.params.id).session(session);
      if (!current) throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");

      current.status = nextStatus;
      if (nextStatus === "confirmed") {
        current.paymentStatus = "paid";
      } else if (nextStatus === "failed") {
        current.paymentStatus = "failed";
      } else if (nextStatus === "cancelled") {
        current.paymentStatus = current.paymentStatus === "paid" ? "refunded" : "failed";
      }

      await current.save({ session });
      await refreshReservedPassCount(current.eventId, session);
      booking = current;
    });
  } finally {
    await session.endSession();
  }
  return res.json({ data: booking });
}

export async function listAdminUsers(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { role: "user" };
  if (req.query.search) {
    const escaped = String(req.query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
    ];
  }
  const [items, total] = await Promise.all([
    (async () => {
      const users = await User
        .find(filter)
        .select("name email phone role ageConfirmedAt createdAt disabledAt")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
      const counts = await Booking.aggregate([
        { $match: { userId: { $in: users.map((user) => user._id) } } },
        {
          $group: {
            _id: "$userId",
            total: { $sum: 1 },
            confirmed: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] } },
          },
        },
      ]);
      const countByUser = new Map(counts.map((item) => [String(item._id), item]));
      return users.map((user) => {
        const countsForUser = countByUser.get(String(user._id));
        const bookingStats = {
          total: countsForUser?.total ?? 0,
          confirmed: countsForUser?.confirmed ?? 0,
          failed: countsForUser?.failed ?? 0,
          pending: countsForUser?.pending ?? 0,
          cancelled: countsForUser?.cancelled ?? 0,
        };
        return { ...user, bookingCount: bookingStats.total, bookingStats };
      });
    })(),
    User.countDocuments(filter),
  ]);
  return res.json({ data: items, pagination: { page, limit, total } });
}
