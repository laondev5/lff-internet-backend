import { Plan, PlanDocument } from "../models/Plan";
import { Session, SessionDocument } from "../models/Session";
import { Transaction } from "../models/Transaction";
import { AuditLog } from "../models/AuditLog";
import { GraceAccess } from "../models/GraceAccess";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { env } from "../config/env";
import { omadaClient } from "./omada";
import { getPaymentProvider, ParsedWebhookEvent } from "./payments";
import { emitSessionStatus } from "../sockets/sessionEvents";
import { canAuthorize } from "../utils/sessionStateMachine";
import { sendPaymentConfirmationEmail } from "./email/mailer";

const GRACE_DURATION_MINUTES = 3;
const GRACE_DAILY_LIMIT = 5;

function normalizeMacKey(mac: string): string {
  return mac.replace(/[:-]/g, "").toUpperCase();
}

async function tryConsumeGraceAllowance(clientMac: string): Promise<boolean> {
  const date = new Date().toISOString().slice(0, 10);
  const key = normalizeMacKey(clientMac);

  const incremented = await GraceAccess.findOneAndUpdate(
    { clientMac: key, date, count: { $lt: GRACE_DAILY_LIMIT } },
    { $inc: { count: 1 } },
    { new: true }
  );
  if (incremented) return true;

  try {
    await GraceAccess.create({ clientMac: key, date, count: 1 });
    return true;
  } catch {
    return false; // already has GRACE_DAILY_LIMIT grants today
  }
}

/**
 * Grants a short pre-payment "grace" authorization so the guest's browser
 * can actually reach the payment gateway's domain (Paystack/Flutterwave) —
 * an unauthorized captive-portal client otherwise has no general internet
 * access at all, so it can never complete checkout. The real duration comes
 * from the site's portal Auth Timeout on the controller (the Open API
 * authorize call takes no duration parameter) — this just triggers that
 * same call early; make sure that timeout is configured to roughly
 * GRACE_DURATION_MINUTES on the controller. authorizeSession() extends it
 * to the full plan duration afterward. Best-effort: failures here don't
 * block session creation, they just mean the guest keeps whatever access
 * (or lack of it) they already had. Capped per MAC per day so the grace
 * mechanism itself can't be looped for free internet.
 */
async function grantGraceAccess(session: SessionDocument): Promise<void> {
  if (env.omada.mock) return;

  const allowed = await tryConsumeGraceAllowance(session.clientMac);
  if (!allowed) {
    await AuditLog.create({
      sessionId: session.id,
      eventType: "omada_grace_skipped",
      message: `Daily grace-access limit reached for ${session.clientMac}`,
    });
    return;
  }

  const result = await omadaClient.authorizeClient({
    siteId: session.siteId ?? env.omada.siteId,
    clientMac: session.clientMac,
    apMac: session.apMac,
    ssid: session.ssid,
    durationMinutes: GRACE_DURATION_MINUTES,
    speedProfile: undefined,
  });

  await AuditLog.create({
    sessionId: session.id,
    eventType: result.success ? "omada_grace_granted" : "omada_grace_failed",
    message: result.success
      ? `Granted ${GRACE_DURATION_MINUTES}-minute grace access to ${session.clientMac}`
      : `Grace authorization failed for ${session.clientMac}: ${result.errorMessage}`,
    metadata: result.raw,
  });
}

export interface CreateSessionInput {
  clientMac: string;
  apMac?: string;
  ssid?: string;
  siteId?: string;
  redirectUrl?: string;
  planId: string;
  email: string;
}

export async function createSession(input: CreateSessionInput): Promise<{
  session: SessionDocument;
  plan: PlanDocument;
}> {
  const plan = await Plan.findOne({ _id: input.planId, active: true });
  if (!plan) {
    throw new AppError("Selected plan is not available", 404);
  }

  const session = await Session.create({
    clientMac: input.clientMac,
    apMac: input.apMac,
    ssid: input.ssid,
    siteId: input.siteId ?? env.omada.siteId,
    redirectUrl: input.redirectUrl,
    planId: plan.id,
    email: input.email,
    status: "pending_payment",
    // The captive-portal grace window is a fixed clock from creation time,
    // independent of whether the real Omada authorize call ran (it's
    // skipped in mock mode) — the frontend timer needs a target regardless.
    graceExpiresAt: new Date(Date.now() + GRACE_DURATION_MINUTES * 60_000),
  });

  await AuditLog.create({
    sessionId: session.id,
    eventType: "session_created",
    message: `Session created for ${input.clientMac} with plan ${plan.name}`,
  });

  await grantGraceAccess(session);

  // Free plans (e.g. a 30-minute trial) skip the payment gateway entirely —
  // there is nothing for Paystack/Flutterwave to charge.
  if (plan.priceNaira === 0) {
    session.status = "paid";
    await session.save();
    emitSessionStatus({ sessionId: session.id, status: session.status });
    const authorizedSession = await authorizeSession(session.id);
    return { session: authorizedSession, plan };
  }

  return { session, plan };
}

export async function initializePayment(
  session: SessionDocument,
  plan: PlanDocument,
  providerName?: string
) {
  const provider = getPaymentProvider(providerName);
  const result = await provider.initialize(session, plan);

  session.paymentProvider = provider.name;
  session.paymentReference = result.reference;
  await session.save();

  await Transaction.create({
    sessionId: session.id,
    provider: provider.name,
    reference: result.reference,
    amount: plan.priceNaira,
    currency: "NGN",
    status: "pending",
  });

  return result;
}

/**
 * Idempotent webhook handler. Uses the payment reference as the idempotency
 * key: if a transaction has already reached a terminal status, the webhook
 * is acknowledged without reprocessing (protects against provider retries
 * double-authorizing or double-logging).
 */
export async function handleVerifiedWebhook(
  providerName: "paystack" | "flutterwave",
  event: ParsedWebhookEvent,
  rawPayload: unknown
): Promise<void> {
  const transaction = await Transaction.findOne({ reference: event.reference });
  if (!transaction) {
    logger.warn({ reference: event.reference }, "Webhook for unknown transaction reference");
    return;
  }

  if (transaction.status !== "pending") {
    logger.info(
      { reference: event.reference, status: transaction.status },
      "Duplicate webhook received — already processed, skipping"
    );
    return;
  }

  transaction.status = event.status;
  transaction.rawWebhookPayload = rawPayload;
  transaction.verifiedAt = new Date();
  await transaction.save();

  const session = await Session.findById(transaction.sessionId);
  if (!session) {
    logger.error({ sessionId: transaction.sessionId }, "Session not found for transaction");
    return;
  }

  await AuditLog.create({
    sessionId: session.id,
    eventType: "payment_verified",
    message: `Payment ${event.status} via ${providerName} (ref ${event.reference})`,
  });

  if (event.status !== "success") {
    session.status = "failed";
    session.failureReason = "Payment not successful";
    await session.save();
    emitSessionStatus({ sessionId: session.id, status: session.status });
    return;
  }

  session.status = "paid";
  await session.save();
  emitSessionStatus({ sessionId: session.id, status: session.status });

  await authorizeSession(session.id);
}

export async function authorizeSession(sessionId: string): Promise<SessionDocument> {
  const session = await Session.findById(sessionId);
  if (!session) {
    throw new AppError("Session not found", 404);
  }
  if (!canAuthorize(session.status)) {
    throw new AppError(`Cannot authorize a session in status "${session.status}"`, 409);
  }

  const plan = await Plan.findById(session.planId);
  if (!plan) {
    throw new AppError("Plan for session no longer exists", 404);
  }

  await AuditLog.create({
    sessionId: session.id,
    eventType: "omada_authorize_attempt",
    message: `Attempting Omada authorization for ${session.clientMac}`,
  });

  const result = await omadaClient.authorizeClient({
    siteId: session.siteId ?? env.omada.siteId,
    clientMac: session.clientMac,
    apMac: session.apMac,
    ssid: session.ssid,
    durationMinutes: plan.durationMinutes,
    speedProfile: plan.speedProfile,
  });

  if (result.success) {
    session.status = "authorized";
    session.authorizedAt = new Date();
    session.expiresAt = new Date(Date.now() + plan.durationMinutes * 60_000);
    session.failureReason = undefined;
    await session.save();

    await AuditLog.create({
      sessionId: session.id,
      eventType: "omada_authorize_success",
      message: `Omada authorized ${session.clientMac} for ${plan.durationMinutes} minutes`,
      metadata: result.raw,
    });

    await sendPaymentConfirmationEmail({
      to: session.email,
      planName: plan.name,
      priceNaira: plan.priceNaira,
      durationMinutes: plan.durationMinutes,
      reference: session.paymentReference,
      expiresAt: session.expiresAt,
    });
  } else {
    session.status = "authorization_failed";
    session.failureReason = result.errorMessage ?? "Unknown Omada error";
    await session.save();

    await AuditLog.create({
      sessionId: session.id,
      eventType: "omada_authorize_failure",
      message: `Omada authorization failed for ${session.clientMac}: ${session.failureReason}`,
      metadata: result.raw,
    });
  }

  emitSessionStatus({
    sessionId: session.id,
    status: session.status,
    failureReason: session.failureReason,
  });

  return session;
}

export async function retryAuthorization(sessionId: string): Promise<SessionDocument> {
  await AuditLog.create({
    sessionId,
    eventType: "omada_authorize_retry",
    message: "Manual retry triggered from admin dashboard",
  });
  return authorizeSession(sessionId);
}

/**
 * Lazily expires a pending_payment session that has sat unpaid past the
 * configured TTL, so /status polling reflects reality without a cron job.
 */
export async function expireIfStale(session: SessionDocument): Promise<SessionDocument> {
  if (session.status !== "pending_payment") return session;

  const ttlMs = env.defaultSessionTtlMinutes * 60_000;
  const age = Date.now() - session.createdAt.getTime();
  if (age > ttlMs) {
    session.status = "expired";
    await session.save();
  }
  return session;
}
