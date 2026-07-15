import { Request, Response } from "express";
import { getPaymentProvider } from "../services/payments";
import { handleVerifiedWebhook } from "../services/sessionService";
import { AuditLog } from "../models/AuditLog";
import { asyncHandler } from "../utils/asyncHandler";
import { logger } from "../utils/logger";

function makeWebhookHandler(providerName: "paystack" | "flutterwave") {
  return asyncHandler(async (req: Request, res: Response) => {
    const provider = getPaymentProvider(providerName);

    if (!provider.verifyWebhookSignature(req)) {
      logger.warn({ providerName }, "Webhook signature verification failed");
      await AuditLog.create({
        eventType: "webhook_rejected",
        message: `Rejected ${providerName} webhook: invalid signature`,
      });
      res.status(401).json({ error: "Invalid signature" });
      return;
    }

    const event = provider.parseWebhookEvent(req.body);
    if (!event) {
      res.status(200).json({ received: true, ignored: true });
      return;
    }

    await AuditLog.create({
      eventType: "webhook_received",
      message: `Verified ${providerName} webhook for reference ${event.reference} (${event.status})`,
    });

    // Acknowledge immediately; processing is fast but we never want the
    // provider to retry-storm us over a slow downstream (Omada) call.
    res.status(200).json({ received: true });

    handleVerifiedWebhook(providerName, event, req.body).catch((err) => {
      logger.error({ err, providerName, reference: event.reference }, "Webhook processing failed");
    });
  });
}

export const paystackWebhook = makeWebhookHandler("paystack");
export const flutterwaveWebhook = makeWebhookHandler("flutterwave");
