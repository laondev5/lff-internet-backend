import { Schema, model, Document } from "mongoose";

export interface GraceAccessDocument extends Document {
  clientMac: string;
  date: string;
  count: number;
  createdAt: Date;
  updatedAt: Date;
}

const graceAccessSchema = new Schema<GraceAccessDocument>(
  {
    clientMac: { type: String, required: true, trim: true, uppercase: true },
    date: { type: String, required: true },
    count: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

graceAccessSchema.index({ clientMac: 1, date: 1 }, { unique: true });

export const GraceAccess = model<GraceAccessDocument>("GraceAccess", graceAccessSchema);
