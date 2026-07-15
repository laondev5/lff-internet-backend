import { Schema, model, Document } from "mongoose";

export interface SpeedProfile {
  downMbps: number;
  upMbps: number;
}

export interface PlanDocument extends Document {
  name: string;
  description?: string;
  durationMinutes: number;
  priceNaira: number;
  speedProfile: SpeedProfile;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const speedProfileSchema = new Schema<SpeedProfile>(
  {
    downMbps: { type: Number, required: true },
    upMbps: { type: Number, required: true },
  },
  { _id: false }
);

const planSchema = new Schema<PlanDocument>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    durationMinutes: { type: Number, required: true, min: 1 },
    priceNaira: { type: Number, required: true, min: 0 },
    speedProfile: { type: speedProfileSchema, required: true },
    active: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Plan = model<PlanDocument>("Plan", planSchema);
