import { Router } from "express";
import { getPublicEvent, listPublicEvents } from "../controllers/events.js";
import { asyncRoute } from "../utils/async-route.js";

const router = Router();

router.get("/", asyncRoute(listPublicEvents));
router.get("/:id", asyncRoute(getPublicEvent));

export default router;
