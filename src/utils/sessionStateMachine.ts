import { SessionStatus } from "../models/Session";

/**
 * Single source of truth for which Session status transitions are legal.
 * Kept separate from sessionService so it can be unit tested without a
 * database, and so every transition check (webhook, authorize, retry, admin
 * retry) agrees on the same rules.
 */
export const VALID_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  pending_payment: ["paid", "failed", "expired"],
  paid: ["authorized", "authorization_failed"],
  authorization_failed: ["authorized", "authorization_failed"],
  authorized: [],
  failed: [],
  expired: [],
};

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canAuthorize(status: SessionStatus): boolean {
  return status === "paid" || status === "authorization_failed";
}
