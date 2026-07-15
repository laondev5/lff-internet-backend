import { Schema, model, Document, Types } from "mongoose";

export type AuditEventType =
  | "webhook_received"
  | "webhook_rejected"
  | "session_created"
  | "payment_verified"
  | "omada_authorize_attempt"
  | "omada_authorize_success"
  | "omada_authorize_failure"
  | "omada_authorize_retry"
  | "omada_grace_granted"
  | "omada_grace_failed"
  | "omada_grace_skipped";

export interface AuditLogDocument extends Document {
  sessionId?: Types.ObjectId;
  eventType: AuditEventType;
  message: string;
  metadata?: unknown;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: "Session", index: true },
    eventType: { type: String, required: true, index: true },
    message: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = model<AuditLogDocument>("AuditLog", auditLogSchema);
