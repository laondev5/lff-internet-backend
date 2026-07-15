import { Request } from "express";
import { PlanDocument } from "../../models/Plan";
import { SessionDocument } from "../../models/Session";

export interface InitializePaymentResult {
  reference: string;
  authorizationUrl: string;
  accessCode?: string;
  publicKey?: string;
}

export interface ParsedWebhookEvent {
  reference: string;
  status: "success" | "failed";
  amount: number;
  currency: string;
  raw: unknown;
}

export interface PaymentProvider {
  name: "paystack" | "flutterwave";

  initialize(session: SessionDocument, plan: PlanDocument): Promise<InitializePaymentResult>;

  /** Verifies the provider's webhook signature against the raw request. */
  verifyWebhookSignature(req: Request): boolean;

  /** Extracts a normalized event shape from a verified webhook payload. */
  parseWebhookEvent(payload: unknown): ParsedWebhookEvent | null;
}
