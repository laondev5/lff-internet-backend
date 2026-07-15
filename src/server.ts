import http from "http";
import { createApp } from "./app";
import { connectDB } from "./config/db";
import { initSockets } from "./sockets";
import { env } from "./config/env";
import { logger } from "./utils/logger";

async function main() {
  await connectDB();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSockets(httpServer);

  httpServer.listen(env.port, () => {
    logger.info(`LFF Internet backend listening on port ${env.port} (${env.nodeEnv})`);
    if (env.omada.mock) {
      logger.warn("OMADA_MOCK=true — using the mock Omada client, not a real controller");
    }
  });
}

main().catch((err) => {
  logger.error({ err }, "Fatal error during startup");
  process.exit(1);
});
