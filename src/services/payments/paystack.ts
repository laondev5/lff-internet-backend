import axios from "axios";
import crypto from "crypto";
import { Request } from "express";
import { env } from "../../config/env";
import { PlanDocument } from "../../models/Plan";
import { SessionDocument } from "../../models/Session";
import {
  InitializePaymentResult,
  ParsedWebhookEvent,
  PaymentProvider,
} from "./PaymentProvider";
import { timingSafeEqual } from "../../utils/timingSafeEqual";

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

export class PaystackProvider implements PaymentProvider {
  name = "paystack" as const;

  async initialize(
    session: SessionDocument,
    plan: PlanDocument
  ): Promise<InitializePaymentResult> {
    const reference = `lff-${session.id}-${Date.now()}`;

    const response = await axios.post<PaystackInitializeResponse>(
      "https://api.paystack.co/transaction/initialize",
      {
        email: session.email,
        amount: Math.round(plan.priceNaira * 100),
        currency: "NGN",
        reference,
        callback_url: `${env.frontendUrl}/pay/${session.id}`,
        metadata: { sessionId: session.id, planId: plan.id },
      },
      {
        headers: {
          Authorization: `Bearer ${env.paystack.secretKey}`,
          "Content-Type": "application/json",
        },
        timeout: 10_000,
      }
    );

    if (!response.data.status || !response.data.data) {
      throw new Error(`Paystack initialize failed: ${response.data.message}`);
    }

    return {
      reference: response.data.data.reference,
      authorizationUrl: response.data.data.authorization_url,
      accessCode: response.data.data.access_code,
      publicKey: env.paystack.publicKey,
    };
  }

  verifyWebhookSignature(req: Request): boolean {
    const signature = req.headers["x-paystack-signature"];
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (typeof signature !== "string" || !rawBody) return false;

    const hash = crypto
      .createHmac("sha512", env.paystack.secretKey)
      .update(rawBody)
      .digest("hex");

    return timingSafeEqual(hash, signature);
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent | null {
    const body = payload as {
      event?: string;
      data?: { reference?: string; amount?: number; currency?: string; status?: string };
    };
    const data = body?.data;
    if (!data?.reference) return null;

    const status = body.event === "charge.success" && data.status === "success"
      ? "success"
      : "failed";

    return {
      reference: data.reference,
      status,
      amount: (data.amount ?? 0) / 100,
      currency: data.currency ?? "NGN",
      raw: payload,
    };
  }
}
