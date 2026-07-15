import nodemailer, { Transporter } from "nodemailer";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!env.smtp.host) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  return transporter;
}

export interface PaymentConfirmationEmailInput {
  to: string;
  planName: string;
  priceNaira: number;
  durationMinutes: number;
  reference?: string;
  expiresAt?: Date;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}h ${remaining}m` : `${hours} hour${hours === 1 ? "" : "s"}`;
}

/**
 * Best-effort: a guest's Wi-Fi access does not depend on this succeeding, so
 * failures are logged and swallowed rather than propagated to the caller.
 */
export async function sendPaymentConfirmationEmail(
  input: PaymentConfirmationEmailInput
): Promise<void> {
  const client = getTransporter();
  if (!client) {
    logger.warn({ to: input.to }, "SMTP not configured — skipping confirmation email");
    return;
  }

  const priceLabel = input.priceNaira === 0 ? "Free" : `₦${input.priceNaira.toLocaleString("en-NG")}`;
  const durationLabel = formatDuration(input.durationMinutes);

  try {
    await client.sendMail({
      from: env.smtp.from,
      to: input.to,
      subject: "Your Event Wi-Fi access is confirmed",
      text: [
        "You're connected!",
        "",
        `Plan: ${input.planName}`,
        `Duration: ${durationLabel}`,
        `Amount: ${priceLabel}`,
        input.reference ? `Reference: ${input.reference}` : undefined,
        input.expiresAt ? `Access expires: ${input.expiresAt.toLocaleString()}` : undefined,
      ]
        .filter(Boolean)
        .join("\n"),
      html: `
        <p>You're connected!</p>
        <table cellpadding="4">
          <tr><td>Plan</td><td><strong>${input.planName}</strong></td></tr>
          <tr><td>Duration</td><td>${durationLabel}</td></tr>
          <tr><td>Amount</td><td>${priceLabel}</td></tr>
          ${input.reference ? `<tr><td>Reference</td><td>${input.reference}</td></tr>` : ""}
          ${
            input.expiresAt
              ? `<tr><td>Access expires</td><td>${input.expiresAt.toLocaleString()}</td></tr>`
              : ""
          }
        </table>
      `,
    });
  } catch (err) {
    logger.error({ err, to: input.to }, "Failed to send payment confirmation email");
  }
}
