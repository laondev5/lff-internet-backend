import { Router } from "express";
import { flutterwaveWebhook, paystackWebhook } from "../controllers/webhookController";

const router = Router();

router.post("/paystack", paystackWebhook);
router.post("/flutterwave", flutterwaveWebhook);

export default router;
