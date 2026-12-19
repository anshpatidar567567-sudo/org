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
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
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
  const passwordMatches = user ? await bcrypt.compare(req.body.password, user.passwordHash) : false;
  if (!user || !passwordMatches || user.disabledAt) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  return res.json({ data: authResponse(user) });
}

export function currentUser(req, res) {
  return res.json({
    data: { id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role },
  });
}
