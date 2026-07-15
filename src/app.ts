import express, { Request } from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { randomUUID } from "crypto";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

import healthRoutes from "./routes/health";
import planRoutes from "./routes/plans";
import sessionRoutes from "./routes/sessions";
import paymentRoutes from "./routes/payments";
import webhookRoutes from "./routes/webhooks";
import adminRoutes from "./routes/admin";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req.headers["x-request-id"] as string) ?? randomUUID(),
    })
  );

  // Captures the raw request body so payment webhook signatures (computed
  // over the exact bytes sent) can be verified downstream.
  app.use(
    express.json({
      verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use("/api/health", healthRoutes);
  app.use("/api/plans", planRoutes);
  app.use("/api/sessions", sessionRoutes);
  app.use("/api/payments", paymentRoutes);
  app.use("/api/webhooks", webhookRoutes);
  app.use("/api/admin", adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
