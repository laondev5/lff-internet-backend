import { Router } from "express";
import { initializeFlutterwave, initializePaystack } from "../controllers/paymentController";
import { paymentInitLimiter } from "../middleware/rateLimit";

const router = Router();

router.post("/paystack/initialize", paymentInitLimiter, initializePaystack);
router.post("/flutterwave/initialize", paymentInitLimiter, initializeFlutterwave);

export default router;
