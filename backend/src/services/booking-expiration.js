import Booking from "../models/booking.js";
import { queryLgPayOrder } from "./lgpay.js";
import { failExpiredBooking, markBookingPaid } from "./booking-payment.js";
import { getExpiredPaymentFilter } from "./booking-expiry-utils.js";

export async function expirePendingBooking(bookingId, now = new Date()) {
  const booking = await Booking.findOne({
    _id: bookingId,
    status: "pending",
    paymentStatus: "unpaid",
    ...getExpiredPaymentFilter(now),
  }).lean();
  if (!booking) return null;

  if (booking.lgpayOrderId) {
    const result = await queryLgPayOrder(booking.lgpayOrderId);
    if (result?.status === 1 && String(result?.data?.money) === String(booking.totalAmount * 100)) {
      return markBookingPaid(booking.lgpayOrderId, {
        order_id: booking.lgpayOrderId,
        amount: result.data.money,
        status: "paid",
        id: String(result.data.order_sn || result.data.transaction_id || booking.lgpayOrderId),
      });
    }
  }

  return failExpiredBooking(booking._id, now);
}

async function expireDuePendingBookings() {
  const now = new Date();
  const dueBookings = await Booking.find({
    status: "pending",
    paymentStatus: "unpaid",
    ...getExpiredPaymentFilter(now),
  })
    .sort({ createdAt: 1 })
    .limit(100)
    .select("_id")
    .lean();

  for (const booking of dueBookings) {
    try {
      await expirePendingBooking(booking._id, now);
    } catch (error) {
      console.error("Could not expire pending booking.", {
        bookingId: String(booking._id),
        error,
      });
    }
  }
}

export function startBookingExpirationWorker() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await expireDuePendingBookings();
    } catch (error) {
      console.error("Could not scan for expired bookings.", error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, 1_000);
  timer.unref();
  void tick();
  return timer;
}
