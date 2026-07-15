import { Router } from "express";
import { getSessionStatus, postSession } from "../controllers/sessionController";
import { sessionCreationLimiter } from "../middleware/rateLimit";

const router = Router();

router.post("/", sessionCreationLimiter, postSession);
router.get("/:id/status", getSessionStatus);

export default router;
