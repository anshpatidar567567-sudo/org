import mongoose from "mongoose";

export const EVENT_CATEGORIES = ["All", "Couples", "Singles Meetup", "Close Circle"];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: EVENT_CATEGORIES, required: true },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    area: { type: String, trim: true, maxlength: 80, default: "" },
    venue: { type: String, required: true, trim: true, maxlength: 240, select: false },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    timeZone: { type: String, required: true, default: "Asia/Kolkata" },
    price: { type: Number, min: 1, max: 10000000 },
    ticketUnit: { type: String, enum: ["per_person", "per_couple"] },
    pricePerPerson: { type: Number, min: 1, max: 10000000 },
    pricePerCouple: { type: Number, min: 1, max: 10000000 },
    maxPerBooking: { type: Number, required: true, min: 1, max: 20 },
    capacity: { type: Number, required: true, min: 1, max: 100000 },
    reservedCount: { type: Number, required: true, min: 0, default: 0 },
    status: { type: String, enum: ["draft", "published", "cancelled", "archived"], default: "draft" },
    artColorA: { type: String, default: "#8c2340", match: /^#[0-9a-fA-F]{6}$/ },
    artColorB: { type: String, default: "#3a1630", match: /^#[0-9a-fA-F]{6}$/ },
    images: {
      type: [{
        type: String,
        trim: true,
        maxlength: 15 * 1024 * 1024,
        validate: {
          validator: (image) => /^https:\/\/.+/i.test(image) || /^data:image\/(jpeg|jpg|png|webp);base64,.+/i.test(image),
          message: "Image must be an HTTPS URL or an uploaded image.",
        },
      }],
      default: [],
      validate: {
        validator: (images) => images.length <= 3,
        message: "An event can have at most 3 images.",
      },
    },
  },
  { timestamps: true, versionKey: false },
);

eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ city: 1, category: 1, status: 1 });

eventSchema.pre("validate", function validateDates() {
  if (this.endsAt && this.startsAt && this.endsAt <= this.startsAt) {
    this.invalidate("endsAt", "Event end must be after its start.");
  }
  if (this.capacity !== undefined && this.reservedCount > this.capacity) {
    this.invalidate("capacity", "Capacity cannot be below the number of reserved passes.");
  }
  const hasNewPrice = this.pricePerPerson !== undefined || this.pricePerCouple !== undefined;
  const hasLegacyPrice = this.price !== undefined && this.ticketUnit !== undefined;
  if (!hasNewPrice && !hasLegacyPrice) {
    this.invalidate("price", "At least one price for per person or per couple is required.");
  }
});

export default mongoose.model("Event", eventSchema);
