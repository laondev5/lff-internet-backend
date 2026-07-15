import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/config/db";
import { Admin } from "../src/models/Admin";
import { env } from "../src/config/env";
import { logger } from "../src/utils/logger";

async function seed() {
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding the admin user");
  }

  await connectDB();

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);

  await Admin.findOneAndUpdate(
    { email: env.adminEmail.toLowerCase() },
    { email: env.adminEmail.toLowerCase(), passwordHash },
    { upsert: true, new: true }
  );

  logger.info(`Seeded admin user: ${env.adminEmail}`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  logger.error({ err }, "Admin seeding failed");
  process.exit(1);
});
