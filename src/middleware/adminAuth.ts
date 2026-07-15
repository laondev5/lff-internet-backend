import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

export interface AdminTokenPayload {
  email: string;
}

export function requireAdminAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new AppError("Missing admin authorization token", 401);
  }

  const token = header.slice("Bearer ".length);
  try {
    jwt.verify(token, env.jwtSecret) as AdminTokenPayload;
    next();
  } catch {
    throw new AppError("Invalid or expired admin token", 401);
  }
}
