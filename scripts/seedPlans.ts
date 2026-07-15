import { connectDB } from "../src/config/db";
import { Plan } from "../src/models/Plan";
import { logger } from "../src/utils/logger";
import mongoose from "mongoose";

const defaultPlans = [
  {
    name: "30-Minute Free Trial",
    description: "A taste of the network — enough to check messages and email.",
    durationMinutes: 30,
    priceNaira: 0,
    speedProfile: { downMbps: 2, upMbps: 1 },
    sortOrder: 0,
  },
  {
    name: "1 Hour",
    description: "Good for a quick session.",
    durationMinutes: 60,
    priceNaira: 300,
    speedProfile: { downMbps: 5, upMbps: 2 },
    sortOrder: 1,
  },
  {
    name: "6 Hours",
    description: "Covers most of the event.",
    durationMinutes: 360,
    priceNaira: 1000,
    speedProfile: { downMbps: 8, upMbps: 3 },
    sortOrder: 2,
  },
  {
    name: "24 Hours",
    description: "A full day of access.",
    durationMinutes: 1440,
    priceNaira: 2000,
    speedProfile: { downMbps: 10, upMbps: 4 },
    sortOrder: 3,
  },
  {
    name: "Event Pass",
    description: "Unlimited access for the entire event.",
    durationMinutes: 4320,
    priceNaira: 3500,
    speedProfile: { downMbps: 10, upMbps: 4 },
    sortOrder: 4,
  },
];

async function seed() {
  await connectDB();

  for (const planData of defaultPlans) {
    await Plan.findOneAndUpdate(
      { name: planData.name },
      { ...planData, active: true },
      { upsert: true, new: true }
    );
    logger.info(`Seeded plan: ${planData.name}`);
  }

  await mongoose.disconnect();
  logger.info("Plan seeding complete");
}

seed().catch((err) => {
  logger.error({ err }, "Seeding failed");
  process.exit(1);
});
