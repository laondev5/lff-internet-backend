import axios from "axios";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { CircuitBreaker } from "../../utils/circuitBreaker";
import { withRetry } from "../../utils/retry";
import { getOmadaAccessToken } from "./auth";
import { omadaHttpsAgent } from "./httpsAgent";
import { AuthorizeClientParams, AuthorizeClientResult, OmadaClient } from "./types";

/**
 * Real Omada Controller Open API (v5) client.
 *
 * Confirmed against this controller's own doc.html (Authorized Client ->
 * authClient): the guest-authorization call is
 *   POST /openapi/v1/{omadacId}/sites/{siteId}/hotspot/clients/{clientMac}/auth
 * with clientMac dash-formatted (AA-BB-CC-DD-EE-FF) and no request body.
 * The controller must already see the client as connected-but-unauthenticated
 * on that site (errorCode -41010 "This client does not exist" otherwise) —
 * it can't authorize a MAC that was never associated with a real AP.
 *
 * Session duration/speed for the authorized client come from the portal's
 * own configured Auth Timeout on the controller, not from this call — the
 * Open API auth endpoint takes no duration/speed parameters. After a
 * successful auth we look up the resulting authed-record and, if the
 * purchased plan's duration is longer than the portal's default timeout,
 * extend it via the authed-records/{id}/period endpoint (best-effort: it
 * can only extend, not shorten, so a plan shorter than the portal default
 * just grants the portal's default — never less than what was paid for).
 */
const breaker = new CircuitBreaker({
  name: "omada-controller",
  failureThreshold: 3,
  resetTimeoutMs: 30_000,
});

function toDashMac(mac: string): string {
  return mac.replace(/[:-]/g, "").toUpperCase().match(/.{1,2}/g)!.join("-");
}

function normalizeMac(mac: string): string {
  return mac.replace(/[:-]/g, "").toUpperCase();
}

/**
 * The authed-record's `start`/`end` fields aren't explicitly documented as
 * seconds or milliseconds, unlike `period` (explicitly ms). Detect by
 * magnitude: a ms epoch for "now" has 13 digits, a seconds epoch has 10.
 */
function toEpochMs(timestamp: number): number {
  return timestamp < 1e11 ? timestamp * 1000 : timestamp;
}

export class RealOmadaClient implements OmadaClient {
  async authorizeClient(params: AuthorizeClientParams): Promise<AuthorizeClientResult> {
    try {
      return await breaker.exec(() => this.doAuthorize(params));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown Omada error";
      logger.error({ err, params }, "Omada authorization failed after retries");
      return { success: false, errorMessage: message };
    }
  }

  private async doAuthorize(params: AuthorizeClientParams): Promise<AuthorizeClientResult> {
    return withRetry(
      async () => {
        const token = await getOmadaAccessToken();
        const url = `${env.omada.baseUrl}/openapi/v1/${env.omada.omadacId}/sites/${params.siteId}/hotspot/clients/${toDashMac(params.clientMac)}/auth`;

        const response = await axios.post(url, null, {
          timeout: 8000,
          headers: { Authorization: `AccessToken=${token}` },
          httpsAgent: omadaHttpsAgent,
        });

        if (response.data?.errorCode && response.data.errorCode !== 0) {
          throw new Error(
            `Omada authorize rejected: ${response.data.msg ?? response.data.errorCode}`
          );
        }

        await this.alignSessionDuration(token, params).catch((err) => {
          logger.warn(
            { err, params },
            "Omada client authorized but failed to align session duration with plan"
          );
        });

        return { success: true, raw: response.data };
      },
      { attempts: 3, baseDelayMs: 500 }
    );
  }

  private async alignSessionDuration(
    token: string,
    params: AuthorizeClientParams
  ): Promise<void> {
    if (!params.durationMinutes) return;

    const recordsUrl = `${env.omada.baseUrl}/openapi/v1/${env.omada.omadacId}/sites/${params.siteId}/hotspot/authed-records`;
    const recordsResponse = await axios.get(recordsUrl, {
      params: { page: 1, pageSize: 10, searchKey: params.clientMac },
      headers: { Authorization: `AccessToken=${token}` },
      httpsAgent: omadaHttpsAgent,
      timeout: 8000,
    });

    const targetMac = normalizeMac(params.clientMac);
    const records: Array<{ id?: string; mac?: string; end?: number }> =
      recordsResponse.data?.result?.data ?? [];
    const record = records.find((r) => r.mac && normalizeMac(r.mac) === targetMac);
    if (!record?.id || typeof record.end !== "number") return;

    const targetEndMs = Date.now() + params.durationMinutes * 60_000;
    const extendByMs = targetEndMs - toEpochMs(record.end);
    if (extendByMs < 60_000) return; // can only extend, never shorten

    const periodUrl = `${env.omada.baseUrl}/openapi/v1/${env.omada.omadacId}/sites/${params.siteId}/hotspot/authed-records/${record.id}/period`;
    await axios.post(
      periodUrl,
      { period: extendByMs },
      {
        headers: { Authorization: `AccessToken=${token}`, "Content-Type": "application/json" },
        httpsAgent: omadaHttpsAgent,
        timeout: 8000,
      }
    );
  }
}
