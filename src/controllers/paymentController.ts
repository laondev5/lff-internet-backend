import { Request, Response } from "express";
import { Plan } from "../models/Plan";
import { Session } from "../models/Session";
import { initializePayment } from "../services/sessionService";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

function makeInitializeHandler(providerName: "paystack" | "flutterwave") {
  return asyncHandler(async (req: Request, res: Response) => {
    const { sessionId } = req.body ?? {};
    if (!sessionId) throw new AppError("sessionId is required", 400);

    const session = await Session.findById(sessionId);
    if (!session) throw new AppError("Session not found", 404);
    if (session.status !== "pending_payment") {
      throw new AppError(`Session is not awaiting payment (status: ${session.status})`, 409);
    }

    const plan = await Plan.findById(session.planId);
    if (!plan) throw new AppError("Plan not found for session", 404);

    const result = await initializePayment(session, plan, providerName);
    res.json(result);
  });
}

export const initializePaystack = makeInitializeHandler("paystack");
export const initializeFlutterwave = makeInitializeHandler("flutterwave");
