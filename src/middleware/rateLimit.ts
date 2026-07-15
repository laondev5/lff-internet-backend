import rateLimit from "express-rate-limit";
import { Request } from "express";

/**
 * Keys on clientMac when present (from the captive-portal redirect params)
 * so one guest device can't spin up unlimited sessions/payment inits, and
 * otherwise falls back to IP.
 */
function keyGenerator(req: Request): string {
  const mac =
    (req.body?.clientMac as string | undefined) ??
    (req.query?.clientMac as string | undefined);
  return mac ? `mac:${mac.toLowerCase()}` : `ip:${req.ip}`;
}

export const sessionCreationLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  message: { error: "Too many session attempts. Please wait a few minutes and try again." },
});

export const paymentInitLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  message: { error: "Too many payment attempts. Please wait a few minutes and try again." },
});
