import { Schema, model, Document, Types } from "mongoose";

export type SessionStatus =
  | "pending_payment"
  | "paid"
  | "authorized"
  | "authorization_failed"
  | "failed"
  | "expired";

export type PaymentProviderName = "paystack" | "flutterwave";

export interface SessionDocument extends Document {
  clientMac: string;
  apMac?: string;
  ssid?: string;
  siteId?: string;
  planId: Types.ObjectId;
  email: string;
  status: SessionStatus;
  paymentProvider?: PaymentProviderName;
  paymentReference?: string;
  redirectUrl?: string;
  authorizedAt?: Date;
  expiresAt?: Date;
  graceExpiresAt?: Date;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<SessionDocument>(
  {
    clientMac: { type: String, required: true, index: true, lowercase: true, trim: true },
    apMac: { type: String, lowercase: true, trim: true },
    ssid: { type: String, trim: true },
    siteId: { type: String, trim: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    status: {
      type: String,
      enum: [
        "pending_payment",
        "paid",
        "authorized",
        "authorization_failed",
        "failed",
        "expired",
      ],
      default: "pending_payment",
      index: true,
    },
    paymentProvider: { type: String, enum: ["paystack", "flutterwave"] },
    paymentReference: { type: String, index: true },
    redirectUrl: { type: String },
    authorizedAt: { type: Date },
    expiresAt: { type: Date },
    graceExpiresAt: { type: Date },
    failureReason: { type: String },
  },
  { timestamps: true }
);

sessionSchema.index({ createdAt: -1 });
sessionSchema.index({ clientMac: 1, status: 1 });

export const Session = model<SessionDocument>("Session", sessionSchema);
