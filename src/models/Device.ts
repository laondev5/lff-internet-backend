import { Schema, model, Document } from "mongoose";

export interface DeviceDocument extends Document {
  siteId: string;
  siteName: string;
  omadaBaseUrl: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<DeviceDocument>(
  {
    siteId: { type: String, required: true, unique: true },
    siteName: { type: String, required: true },
    omadaBaseUrl: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Device = model<DeviceDocument>("Device", deviceSchema);
