import mongoose from "mongoose";

export const PAYMENT_GATEWAYS = ["lgpay", "razorpay"];
const SETTING_KEY = "active_payment_gateway";

const paymentSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: SETTING_KEY },
    activeGateway: { type: String, enum: PAYMENT_GATEWAYS, required: true, default: "lgpay" },
  },
  { timestamps: true, versionKey: false },
);

const PaymentSetting = mongoose.model("PaymentSetting", paymentSettingSchema);

export async function getActivePaymentGateway() {
  const doc = await PaymentSetting.findOne({ key: SETTING_KEY }).lean();
  return doc?.activeGateway && PAYMENT_GATEWAYS.includes(doc.activeGateway)
    ? doc.activeGateway
    : "lgpay";
}

export async function setActivePaymentGateway(gateway) {
  const doc = await PaymentSetting.findOneAndUpdate(
    { key: SETTING_KEY },
    { $set: { activeGateway: gateway } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).lean();
  return doc.activeGateway;
}

export default PaymentSetting;
