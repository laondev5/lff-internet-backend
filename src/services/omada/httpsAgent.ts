import https from "https";

/**
 * Omada Controller software serves its Open API over HTTPS with a
 * self-signed certificate by default. This agent is scoped to Omada
 * requests only — payment provider calls elsewhere keep normal TLS
 * verification.
 */
export const omadaHttpsAgent = new https.Agent({ rejectUnauthorized: false });
