import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { sessionEvents, SessionStatusEvent } from "./sessionEvents";

/**
 * Guests join a room named after their sessionId right after creating the
 * session, then receive a single push the moment payment is confirmed and
 * Omada authorization completes/fails — no polling needed on the happy path.
 */
export function initSockets(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: { origin: env.corsOrigins, methods: ["GET", "POST"] },
  });

  io.on("connection", (socket) => {
    socket.on("session:subscribe", (sessionId: string) => {
      if (typeof sessionId === "string" && sessionId.length > 0) {
        socket.join(roomFor(sessionId));
      }
    });
  });

  sessionEvents.on("session:status", (event: SessionStatusEvent) => {
    io.to(roomFor(event.sessionId)).emit("session:status", event);
  });

  logger.info("Socket.IO server initialized");
  return io;
}

function roomFor(sessionId: string): string {
  return `session:${sessionId}`;
}
