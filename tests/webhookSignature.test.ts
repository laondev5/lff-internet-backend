import { describe, expect, it } from "vitest";
import crypto from "crypto";
import { Request } from "express";
import { env } from "../src/config/env";
import { PaystackProvider } from "../src/services/payments/paystack";
import { FlutterwaveProvider } from "../src/services/payments/flutterwave";

function fakeRequest(headers: Record<string, string>, rawBody?: Buffer): Request {
  return { headers, rawBody } as unknown as Request;
}

describe("PaystackProvider.verifyWebhookSignature", () => {
  env.paystack.secretKey = "test_paystack_secret";
  const provider = new PaystackProvider();

  it("accepts a signature computed correctly over the raw body", () => {
    const rawBody = Buffer.from(JSON.stringify({ event: "charge.success" }));
    const signature = crypto
      .createHmac("sha512", env.paystack.secretKey)
      .update(rawBody)
      .digest("hex");

    const req = fakeRequest({ "x-paystack-signature": signature }, rawBody);
    expect(provider.verifyWebhookSignature(req)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const rawBody = Buffer.from(JSON.stringify({ event: "charge.success" }));
    const signature = crypto
      .createHmac("sha512", env.paystack.secretKey)
      .update(rawBody)
      .digest("hex");

    const tamperedBody = Buffer.from(JSON.stringify({ event: "charge.failed" }));
    const req = fakeRequest({ "x-paystack-signature": signature }, tamperedBody);
    expect(provider.verifyWebhookSignature(req)).toBe(false);
  });

  it("rejects a missing signature header", () => {
    const req = fakeRequest({}, Buffer.from("{}"));
    expect(provider.verifyWebhookSignature(req)).toBe(false);
  });

  it("rejects when rawBody was never captured", () => {
    const req = fakeRequest({ "x-paystack-signature": "anything" });
    expect(provider.verifyWebhookSignature(req)).toBe(false);
  });
});

describe("FlutterwaveProvider.verifyWebhookSignature", () => {
  env.flutterwave.secretHash = "test_secret_hash";
  const provider = new FlutterwaveProvider();

  it("accepts a matching verif-hash header", () => {
    const req = fakeRequest({ "verif-hash": env.flutterwave.secretHash });
    expect(provider.verifyWebhookSignature(req)).toBe(true);
  });

  it("rejects a mismatched verif-hash header", () => {
    const req = fakeRequest({ "verif-hash": "wrong-hash" });
    expect(provider.verifyWebhookSignature(req)).toBe(false);
  });

  it("rejects a missing verif-hash header", () => {
    const req = fakeRequest({});
    expect(provider.verifyWebhookSignature(req)).toBe(false);
  });
});
