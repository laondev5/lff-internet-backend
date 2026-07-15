import { Request, Response } from "express";
import { Session } from "../models/Session";
import { createSession, expireIfStale } from "../services/sessionService";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const postSession = asyncHandler(async (req: Request, res: Response) => {
  const { clientMac, apMac, ssid, siteId, redirectUrl, planId, email } = req.body ?? {};

  if (!clientMac || !planId) {
    throw new AppError("clientMac and planId are required", 400);
  }
  if (!email || !EMAIL_PATTERN.test(String(email))) {
    throw new AppError("A valid email address is required", 400);
  }

  const { session, plan } = await createSession({
    clientMac,
    apMac,
    ssid,
    siteId,
    redirectUrl,
    planId,
    email: String(email).toLowerCase().trim(),
  });

  res.status(201).json({
    sessionId: session.id,
    status: session.status,
    graceExpiresAt: session.graceExpiresAt,
    plan: {
      id: plan.id,
      name: plan.name,
      priceNaira: plan.priceNaira,
      durationMinutes: plan.durationMinutes,
    },
  });
});

export const getSessionStatus = asyncHandler(async (req: Request, res: Response) => {
  const session = await Session.findById(req.params.id);
  if (!session) {
    throw new AppError("Session not found", 404);
  }

  await expireIfStale(session);

  res.json({
    sessionId: session.id,
    status: session.status,
    failureReason: session.failureReason,
    authorizedAt: session.authorizedAt,
    expiresAt: session.expiresAt,
    graceExpiresAt: session.graceExpiresAt,
    clientMac: session.clientMac,
    apMac: session.apMac,
    ssid: session.ssid,
    siteId: session.siteId,
  });
});
