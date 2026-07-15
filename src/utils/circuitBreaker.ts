import { logger } from "./logger";

type State = "closed" | "open" | "half_open";

interface CircuitBreakerOptions {
  failureThreshold: number;
  resetTimeoutMs: number;
  name: string;
}

/**
 * Minimal circuit breaker: after `failureThreshold` consecutive failures it
 * trips OPEN and short-circuits calls for `resetTimeoutMs`, then allows one
 * HALF_OPEN trial call before closing again. Protects the payment flow from
 * a flaky/offline on-site Omada controller.
 */
export class CircuitBreaker {
  private state: State = "closed";
  private consecutiveFailures = 0;
  private openedAt = 0;

  constructor(private options: CircuitBreakerOptions) {}

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      const elapsed = Date.now() - this.openedAt;
      if (elapsed < this.options.resetTimeoutMs) {
        throw new Error(`Circuit breaker "${this.options.name}" is open`);
      }
      this.state = "half_open";
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess() {
    this.consecutiveFailures = 0;
    if (this.state !== "closed") {
      logger.info({ breaker: this.options.name }, "Circuit breaker closed after success");
    }
    this.state = "closed";
  }

  private onFailure() {
    this.consecutiveFailures += 1;
    if (
      this.state === "half_open" ||
      this.consecutiveFailures >= this.options.failureThreshold
    ) {
      this.state = "open";
      this.openedAt = Date.now();
      logger.warn(
        { breaker: this.options.name, consecutiveFailures: this.consecutiveFailures },
        "Circuit breaker opened"
      );
    }
  }

  getState(): State {
    return this.state;
  }
}
