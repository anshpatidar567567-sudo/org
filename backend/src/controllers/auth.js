import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import User from "../models/user.js";
import { ApiError } from "../utils/api-error.js";

function issueToken(user) {
  const { JWT_SECRET, JWT_EXPIRES_IN } = getEnv();
  return jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

function authResponse(user) {
  return {
    token: issueToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email || "",
      phone: user.phone || "",
      role: user.role,
    },
  };
}

export async function register(req, res) {
  const passwordHash = await bcrypt.hash(req.body.password, 10);
  const user = await User.create({
    name: req.body.name,
    email: req.body.email.toLowerCase(),
    phone: req.body.phone,
    passwordHash,
    ageConfirmedAt: new Date(),
  });
  return res.status(201).json({ data: authResponse(user) });
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select("+passwordHash");
  const passwordMatches = user && user.passwordHash
    ? await bcrypt.compare(req.body.password, user.passwordHash)
    : false;
  if (!user || !passwordMatches || user.disabledAt) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  return res.json({ data: authResponse(user) });
}

export async function guestAuth(req, res) {
  const email = req.body.email ? req.body.email.toLowerCase() : undefined;
  const phone = req.body.phone ? req.body.phone : undefined;

  const lookupConditions = [];
  if (email) lookupConditions.push({ email });
  if (phone) lookupConditions.push({ phone });

  let user = await User.findOne({ $or: lookupConditions });

  if (user) {
    if (user.role === "admin") {
      throw new ApiError(403, "ADMIN_LOGIN_REQUIRED", "Admin accounts must sign in at /adminlogin.");
    }
    if (user.disabledAt) {
      throw new ApiError(401, "INVALID_SESSION", "This account is unavailable.");
    }

    let modified = false;
    if (email && !user.email) {
      user.email = email;
      modified = true;
    }
    if (phone && !user.phone) {
      user.phone = phone;
      modified = true;
    }
    if (modified) {
      try {
        await user.save();
      } catch (err) {
        // Ignore duplicate key if the second identifier already belongs to another user
        if (err?.code !== 11000) throw err;
      }
    }
  } else {
    const derivedName = email ? email.split("@")[0].slice(0, 40) : "Guest";
    const name = derivedName.length >= 2 ? derivedName : "Guest";
    user = await User.create({
      name,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      role: "user",
      isGuest: true,
      ageConfirmedAt: new Date(),
    });
  }

  return res.json({ data: authResponse(user) });
}

export function currentUser(req, res) {
  return res.json({
    data: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email || "",
      phone: req.user.phone || "",
      role: req.user.role,
    },
  });
}
