import dotenv from "dotenv";

dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function bool(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return value.toLowerCase() === "true";
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:3000",
  // FRONTEND_URL plus any extra origins (e.g. an ngrok tunnel used to expose
  // the captive portal to real devices) that should be allowed by CORS.
  corsOrigins: [
    process.env.FRONTEND_URL ?? "http://localhost:3000",
    ...(process.env.ADDITIONAL_CORS_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? []),
  ],

  mongodbUri: required("MONGODB_URI", "mongodb://localhost:27017/lff-internet"),

  jwtSecret: required("JWT_SECRET", "dev-only-insecure-secret"),
  adminEmail: process.env.ADMIN_EMAIL ?? "admin@example.com",
  adminPassword: process.env.ADMIN_PASSWORD ?? "admin",

  paystack: {
    secretKey: process.env.PAYSTACK_SECRET_KEY ?? "",
    publicKey: process.env.PAYSTACK_PUBLIC_KEY ?? "",
  },
  flutterwave: {
    secretKey: process.env.FLUTTERWAVE_SECRET_KEY ?? "",
    publicKey: process.env.FLUTTERWAVE_PUBLIC_KEY ?? "",
    secretHash: process.env.FLUTTERWAVE_SECRET_HASH ?? "",
  },
  primaryPaymentProvider: (process.env.PRIMARY_PAYMENT_PROVIDER ?? "paystack") as
    | "paystack"
    | "flutterwave",

  omada: {
    baseUrl: process.env.OMADA_BASE_URL ?? "",
    clientId: process.env.OMADA_CLIENT_ID ?? "",
    clientSecret: process.env.OMADA_CLIENT_SECRET ?? "",
    omadacId: process.env.OMADA_OMADAC_ID ?? "",
    siteId: process.env.OMADA_SITE_ID ?? "",
    // Seeds the token cache so the first request after a restart can use
    // refresh_token instead of a fresh client_credentials login. Optional —
    // omit it and the client just falls back to client_credentials.
    refreshToken: process.env.OMADA_REFRESH_TOKEN ?? "",
    mock: bool("OMADA_MOCK", true),
  },

  defaultSessionTtlMinutes: Number(process.env.DEFAULT_SESSION_TTL_MINUTES ?? 15),

  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: bool("SMTP_SECURE", false),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.SMTP_FROM ?? "Event Wi-Fi <no-reply@lff-internet.com>",
  },
};
