import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    passId: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    platformFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentProvider: { type: String, enum: ["lgpay", "razorpay"], default: "lgpay" },
    lgpayOrderId: { type: String, default: undefined, unique: true, sparse: true },
    lgpayPaymentId: { type: String, default: undefined, unique: true, sparse: true },
    lgpayPayUrl: { type: String, default: undefined },
    razorpayOrderId: { type: String, default: undefined, unique: true, sparse: true },
    razorpayPaymentId: { type: String, default: undefined, unique: true, sparse: true },
    paymentExpiresAt: { type: Date },
    status: { type: String, enum: ["pending", "confirmed", "cancelled", "failed"], default: "pending" },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded", "failed"], default: "unpaid" },
  },
  { timestamps: true, versionKey: false },
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ eventId: 1, createdAt: -1 });
bookingSchema.index({ status: 1, paymentStatus: 1, paymentExpiresAt: 1 });

export default mongoose.model("Booking", bookingSchema);
