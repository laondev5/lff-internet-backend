import axios from "axios";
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

interface FlutterwaveInitializeResponse {
  status: string;
  message: string;
  data?: { link: string };
}

export class FlutterwaveProvider implements PaymentProvider {
  name = "flutterwave" as const;

  async initialize(
    session: SessionDocument,
    plan: PlanDocument
  ): Promise<InitializePaymentResult> {
    const reference = `lff-${session.id}-${Date.now()}`;

    const response = await axios.post<FlutterwaveInitializeResponse>(
      "https://api.flutterwave.com/v3/payments",
      {
        tx_ref: reference,
        amount: plan.priceNaira,
        currency: "NGN",
        redirect_url: `${env.frontendUrl}/pay/${session.id}`,
        customer: {
          email: session.email,
        },
        meta: { sessionId: session.id, planId: plan.id },
        customizations: { title: "Event Wi-Fi Access" },
      },
      {
        headers: {
          Authorization: `Bearer ${env.flutterwave.secretKey}`,
          "Content-Type": "application/json",
        },
        timeout: 10_000,
      }
    );

    if (response.data.status !== "success" || !response.data.data) {
      throw new Error(`Flutterwave initialize failed: ${response.data.message}`);
    }

    return {
      reference,
      authorizationUrl: response.data.data.link,
      publicKey: env.flutterwave.publicKey,
    };
  }

  verifyWebhookSignature(req: Request): boolean {
    const signature = req.headers["verif-hash"];
    if (typeof signature !== "string" || !env.flutterwave.secretHash) return false;
    return timingSafeEqual(signature, env.flutterwave.secretHash);
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent | null {
    const body = payload as {
      event?: string;
      data?: { tx_ref?: string; amount?: number; currency?: string; status?: string };
    };
    const data = body?.data;
    if (!data?.tx_ref) return null;

    const status = data.status === "successful" ? "success" : "failed";

    return {
      reference: data.tx_ref,
      status,
      amount: data.amount ?? 0,
      currency: data.currency ?? "NGN",
      raw: payload,
    };
  }
}
