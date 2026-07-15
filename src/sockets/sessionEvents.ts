import { EventEmitter } from "events";
import { SessionStatus } from "../models/Session";

export interface SessionStatusEvent {
  sessionId: string;
  status: SessionStatus;
  failureReason?: string;
}

/**
 * Decouples domain services from Socket.IO: services emit status changes
 * here, and the sockets layer subscribes and pushes them to guest clients.
 */
export const sessionEvents = new EventEmitter();

export function emitSessionStatus(event: SessionStatusEvent): void {
  sessionEvents.emit("session:status", event);
}
