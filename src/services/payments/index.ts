import { env } from "../../config/env";
import { PaymentProvider } from "./PaymentProvider";
import { PaystackProvider } from "./paystack";
import { FlutterwaveProvider } from "./flutterwave";

const providers: Record<string, PaymentProvider> = {
  paystack: new PaystackProvider(),
  flutterwave: new FlutterwaveProvider(),
};

export function getPaymentProvider(name?: string): PaymentProvider {
  const key = name ?? env.primaryPaymentProvider;
  const provider = providers[key];
  if (!provider) {
    throw new Error(`Unknown payment provider: ${key}`);
  }
  return provider;
}

export function getPrimaryProviderName(): "paystack" | "flutterwave" {
  return env.primaryPaymentProvider;
}

export * from "./PaymentProvider";
