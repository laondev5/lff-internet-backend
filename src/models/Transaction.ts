import { Schema, model, Document, Types } from "mongoose";
import { PaymentProviderName } from "./Session";

export type TransactionStatus = "pending" | "success" | "failed";

export interface TransactionDocument extends Document {
  sessionId: Types.ObjectId;
  provider: PaymentProviderName;
  reference: string;
  amount: number;
  currency: string;
  status: TransactionStatus;
  rawWebhookPayload?: unknown;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<TransactionDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "Session", required: true, index: true },
    provider: { type: String, enum: ["paystack", "flutterwave"], required: true },
    reference: { type: String, required: true, unique: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "NGN" },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
    rawWebhookPayload: { type: Schema.Types.Mixed },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

export const Transaction = model<TransactionDocument>("Transaction", transactionSchema);
