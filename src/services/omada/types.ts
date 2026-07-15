export interface AuthorizeClientParams {
  siteId: string;
  clientMac: string;
  apMac?: string;
  ssid?: string;
  durationMinutes: number;
  speedProfile?: { downMbps: number; upMbps: number };
}

export interface AuthorizeClientResult {
  success: boolean;
  raw?: unknown;
  errorCode?: string | number;
  errorMessage?: string;
}

export interface OmadaClient {
  authorizeClient(params: AuthorizeClientParams): Promise<AuthorizeClientResult>;
}
