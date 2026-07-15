import axios from "axios";
import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import { omadaHttpsAgent } from "./httpsAgent";

interface TokenResponse {
  errorCode: number;
  msg?: string;
  result?: {
    accessToken: string;
    refreshToken: string;
    tokenType: string;
    expiresIn: number;
  };
}

interface CachedToken {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

let cachedToken: CachedToken | null = null;

/**
 * Omada Open API v5 login. Token is cached in-memory and refreshed ~60s
 * before expiry so the payment webhook path never blocks on a fresh login
 * round-trip.
 *
 * Prefers the refresh_token grant (cheaper, doesn't need client_secret on
 * the wire) once we have one, falling back to client_credentials on first
 * boot or if the refresh token has gone stale/been revoked. Omada rotates
 * the refresh token on every use, so the new one is cached each time.
 */
export async function getOmadaAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - 60_000 > now) {
    return cachedToken.accessToken;
  }

  const refreshToken = cachedToken?.refreshToken ?? env.omada.refreshToken;

  if (refreshToken) {
    try {
      return await refreshWithToken(refreshToken, now);
    } catch (err) {
      logger.warn({ err }, "Omada refresh_token grant failed, falling back to client_credentials");
    }
  }

  return authorizeWithClientCredentials(now);
}

async function refreshWithToken(refreshToken: string, now: number): Promise<string> {
  const response = await requestToken(
    {
      omadacId: env.omada.omadacId,
      client_id: env.omada.clientId,
      client_secret: env.omada.clientSecret,
      refresh_token: refreshToken,
    },
    "refresh_token"
  );
  cacheToken(response, now);
  logger.debug("Omada access token refreshed via refresh_token grant");
  return response.accessToken;
}

async function authorizeWithClientCredentials(now: number): Promise<string> {
  const response = await requestToken(
    { omadacId: env.omada.omadacId, client_id: env.omada.clientId, client_secret: env.omada.clientSecret },
    "client_credentials"
  );
  cacheToken(response, now);
  logger.debug("Omada access token obtained via client_credentials grant");
  return response.accessToken;
}

async function requestToken(
  body: Record<string, string>,
  grantType: "client_credentials" | "refresh_token"
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
  const url = `${env.omada.baseUrl}/openapi/authorize/token`;
  const response = await axios.post<TokenResponse>(url, body, {
    params: { grant_type: grantType },
    timeout: 8000,
    headers: { "Content-Type": "application/json" },
    httpsAgent: omadaHttpsAgent,
  });

  if (response.data.errorCode !== 0 || !response.data.result) {
    throw new Error(`Omada token request failed: ${response.data.msg ?? "unknown error"}`);
  }

  return response.data.result;
}

function cacheToken(
  result: { accessToken: string; refreshToken: string; expiresIn: number },
  now: number
): void {
  cachedToken = {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresAt: now + result.expiresIn * 1000,
  };
}

export function clearOmadaTokenCache(): void {
  cachedToken = null;
}
