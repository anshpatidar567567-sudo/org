import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import User from "../src/models/user.js";

const { MONGODB_URI, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD } = process.env;

if (!MONGODB_URI || !BOOTSTRAP_ADMIN_EMAIL || !BOOTSTRAP_ADMIN_PASSWORD) {
  console.error("Set MONGODB_URI, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD in .env.");
  process.exitCode = 1;
} else if (BOOTSTRAP_ADMIN_PASSWORD.length < 8) {
  console.error("BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters.");
  process.exitCode = 1;
} else {
  try {
    await connectDatabase();
    const email = BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
    const exists = await User.exists({ email });
    if (exists) {
      throw new Error("An account with this email already exists; no account was changed.");
    }
    const passwordHash = await bcrypt.hash(BOOTSTRAP_ADMIN_PASSWORD, 12);
    await User.create({
      name: "Secret Service Admin",
      email,
      passwordHash,
      role: "admin",
      ageConfirmedAt: new Date(),
    });
    console.log(`Administrator created: ${email}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
