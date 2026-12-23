import { Router } from "express";
import { currentUser, guestAuth, login, register } from "../controllers/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { guestAuthSchema, loginSchema, registerSchema } from "../schemas/auth.js";
import { asyncRoute } from "../utils/async-route.js";

const router = Router();

router.post("/register", validateBody(registerSchema), asyncRoute(register));
router.post("/login", validateBody(loginSchema), asyncRoute(login));
router.post("/guest", validateBody(guestAuthSchema), asyncRoute(guestAuth));
router.get("/me", requireAuth, currentUser);

export default router;
