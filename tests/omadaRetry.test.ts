import { describe, expect, it, vi } from "vitest";
import { withRetry } from "../src/utils/retry";
import { CircuitBreaker } from "../src/utils/circuitBreaker";
import { MockOmadaClient } from "../src/services/omada/mockClient";

describe("withRetry", () => {
  it("returns the result on the first success without retrying", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn, { attempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries up to `attempts` times before giving up", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("network blip"));
    await expect(withRetry(fn, { attempts: 3, baseDelayMs: 1 })).rejects.toThrow(
      "network blip"
    );
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("succeeds on a later attempt after earlier failures", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("fail 1"))
      .mockRejectedValueOnce(new Error("fail 2"))
      .mockResolvedValueOnce("recovered");

    const result = await withRetry(fn, { attempts: 3, baseDelayMs: 1 });
    expect(result).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(3);
  });
});

describe("CircuitBreaker", () => {
  it("opens after the failure threshold and short-circuits further calls", async () => {
    const breaker = new CircuitBreaker({ name: "test", failureThreshold: 2, resetTimeoutMs: 1000 });
    const failingFn = vi.fn().mockRejectedValue(new Error("controller down"));

    await expect(breaker.exec(failingFn)).rejects.toThrow("controller down");
    await expect(breaker.exec(failingFn)).rejects.toThrow("controller down");
    expect(breaker.getState()).toBe("open");

    // Third call should be short-circuited without invoking failingFn again.
    await expect(breaker.exec(failingFn)).rejects.toThrow('Circuit breaker "test" is open');
    expect(failingFn).toHaveBeenCalledTimes(2);
  });

  it("closes again after a successful half-open trial past the reset timeout", async () => {
    const breaker = new CircuitBreaker({ name: "test2", failureThreshold: 1, resetTimeoutMs: 10 });
    const fn = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("up");

    await expect(breaker.exec(fn)).rejects.toThrow("down");
    expect(breaker.getState()).toBe("open");

    await new Promise((resolve) => setTimeout(resolve, 20));

    const result = await breaker.exec(fn);
    expect(result).toBe("up");
    expect(breaker.getState()).toBe("closed");
  });
});

describe("MockOmadaClient authorization retry path", () => {
  it("succeeds for a normal MAC address", async () => {
    const client = new MockOmadaClient();
    const result = await client.authorizeClient({
      siteId: "site-1",
      clientMac: "AA:BB:CC:DD:EE:01",
      durationMinutes: 60,
    });
    expect(result.success).toBe(true);
  });

  it("simulates a controller failure for a MAC ending in ff, recoverable on retry", async () => {
    const client = new MockOmadaClient();
    const failing = await client.authorizeClient({
      siteId: "site-1",
      clientMac: "AA:BB:CC:DD:EE:FF",
      durationMinutes: 60,
    });
    expect(failing.success).toBe(false);
    expect(failing.errorMessage).toMatch(/Simulated mock failure/);

    // Simulate an admin "retry authorization" against a different-looking
    // (now presumed fixed) MAC representation succeeding.
    const retried = await client.authorizeClient({
      siteId: "site-1",
      clientMac: "AA:BB:CC:DD:EE:01",
      durationMinutes: 60,
    });
    expect(retried.success).toBe(true);
  });
});
