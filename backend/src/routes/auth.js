import { Router } from "express";
import { currentUser, login, register } from "../controllers/auth.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../schemas/auth.js";
import { asyncRoute } from "../utils/async-route.js";

const router = Router();

router.post("/register", validateBody(registerSchema), asyncRoute(register));
router.post("/login", validateBody(loginSchema), asyncRoute(login));
router.get("/me", requireAuth, currentUser);

export default router;
