import { logger } from "../../utils/logger";
import { AuthorizeClientParams, AuthorizeClientResult, OmadaClient } from "./types";

/**
 * Stand-in Omada client used when OMADA_MOCK=true. Lets the full
 * payment -> authorization -> real-time push flow be exercised locally
 * without a real controller on the network.
 *
 * A clientMac ending in "ff" simulates a controller-side failure, so the
 * authorization_failed / retry path can be tested end-to-end too.
 */
export class MockOmadaClient implements OmadaClient {
  async authorizeClient(params: AuthorizeClientParams): Promise<AuthorizeClientResult> {
    await new Promise((resolve) => setTimeout(resolve, 400));

    if (params.clientMac.toLowerCase().endsWith("ff")) {
      logger.warn({ params }, "[mock omada] simulating authorization failure");
      return { success: false, errorMessage: "Simulated mock failure (MAC ends in ff)" };
    }

    logger.info({ params }, "[mock omada] client authorized");
    return { success: true, raw: { mock: true, ...params } };
  }
}
