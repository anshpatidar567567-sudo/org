import { Router } from "express";
import Booking from "../models/booking.js";
import { getLgPayConfig, verifyLgPaySignature } from "../services/lgpay.js";
import { markBookingPaid } from "../services/booking-payment.js";

const router = Router();

router.post("/notify", async (req, res) => {
  const { key } = getLgPayConfig();
  const params = req.body || {};
  if (!verifyLgPaySignature(params, key)) {
    return res.status(400).type("text/plain").send("invalid signature");
  }

  const orderSn = String(params.order_sn || "");
  const money = Number(params.money);
  if (!orderSn || !Number.isInteger(money) || String(params.status) !== "1") {
    return res.status(400).type("text/plain").send("invalid notification");
  }

  const booking = await Booking.findOne({ lgpayOrderId: orderSn });
  if (!booking) {
    return res.status(404).type("text/plain").send("unknown order");
  }
  if (money !== booking.totalAmount * 100) {
    return res.status(400).type("text/plain").send("amount mismatch");
  }

  await markBookingPaid(orderSn, {
    order_id: orderSn,
    amount: money,
    status: "paid",
    id: String(params.transaction_id || params.pay_id || params.order_sn),
  });
  return res.status(200).type("text/plain").send("ok");
});

export default router;
