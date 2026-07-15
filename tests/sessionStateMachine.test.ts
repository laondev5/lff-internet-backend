import { describe, expect, it } from "vitest";
import { canAuthorize, canTransition, VALID_TRANSITIONS } from "../src/utils/sessionStateMachine";

describe("session state machine", () => {
  it("allows pending_payment -> paid, failed, expired", () => {
    expect(canTransition("pending_payment", "paid")).toBe(true);
    expect(canTransition("pending_payment", "failed")).toBe(true);
    expect(canTransition("pending_payment", "expired")).toBe(true);
  });

  it("does not allow skipping straight from pending_payment to authorized", () => {
    expect(canTransition("pending_payment", "authorized")).toBe(false);
  });

  it("allows paid -> authorized and paid -> authorization_failed", () => {
    expect(canTransition("paid", "authorized")).toBe(true);
    expect(canTransition("paid", "authorization_failed")).toBe(true);
  });

  it("allows retrying from authorization_failed back to authorized", () => {
    expect(canTransition("authorization_failed", "authorized")).toBe(true);
  });

  it("treats authorized, failed and expired as terminal", () => {
    expect(VALID_TRANSITIONS.authorized).toHaveLength(0);
    expect(VALID_TRANSITIONS.failed).toHaveLength(0);
    expect(VALID_TRANSITIONS.expired).toHaveLength(0);
  });

  it("canAuthorize only allows paid or authorization_failed sessions", () => {
    expect(canAuthorize("paid")).toBe(true);
    expect(canAuthorize("authorization_failed")).toBe(true);
    expect(canAuthorize("pending_payment")).toBe(false);
    expect(canAuthorize("authorized")).toBe(false);
    expect(canAuthorize("failed")).toBe(false);
    expect(canAuthorize("expired")).toBe(false);
  });
});
