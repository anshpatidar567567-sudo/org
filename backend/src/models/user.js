import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80, default: "Guest" },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true, maxlength: 254, default: undefined },
    phone: { type: String, unique: true, sparse: true, trim: true, maxlength: 30, default: undefined },
    passwordHash: { type: String, select: false, default: undefined },
    role: { type: String, enum: ["user", "admin"], default: "user", required: true },
    isGuest: { type: Boolean, default: false },
    ageConfirmedAt: { type: Date, required: true },
    disabledAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

userSchema.set("toJSON", {
  transform(_doc, ret) {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("User", userSchema);
