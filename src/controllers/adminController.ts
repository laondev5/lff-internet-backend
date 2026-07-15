import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Admin } from "../models/Admin";
import { Session } from "../models/Session";
import { Transaction } from "../models/Transaction";
import { retryAuthorization } from "../services/sessionService";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";
import { env } from "../config/env";

export const adminLogin = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const admin = await Admin.findOne({ email: String(email).toLowerCase() });
  if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
    throw new AppError("Invalid credentials", 401);
  }

  const token = jwt.sign({ email: admin.email }, env.jwtSecret, { expiresIn: "12h" });
  res.json({ token });
});

export const listSessionsAdmin = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(Number(req.query.page ?? 1), 1);
  const limit = Math.min(Number(req.query.limit ?? 25), 100);
  const { status, siteId, search, from, to } = req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (siteId) filter.siteId = siteId;
  if (search) {
    filter.$or = [
      { clientMac: new RegExp(search, "i") },
      { paymentReference: new RegExp(search, "i") },
    ];
  }
  if (from || to) {
    filter.createdAt = {
      ...(from ? { $gte: new Date(from) } : {}),
      ...(to ? { $lte: new Date(to) } : {}),
    };
  }

  const [sessions, total] = await Promise.all([
    Session.find(filter)
      .populate("planId", "name priceNaira durationMinutes")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Session.countDocuments(filter),
  ]);

  res.json({ sessions, total, page, limit });
});

export const dashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const since = new Date();
  since.setHours(0, 0, 0, 0);

  const [liveSessions, todaysRevenueAgg, totalSessionsToday] = await Promise.all([
    Session.countDocuments({ status: "authorized" }),
    Transaction.aggregate([
      { $match: { status: "success", createdAt: { $gte: since } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Session.countDocuments({ createdAt: { $gte: since } }),
  ]);

  res.json({
    liveSessions,
    revenueTodayNaira: todaysRevenueAgg[0]?.total ?? 0,
    totalSessionsToday,
  });
});

export const retryAuthorizationAdmin = asyncHandler(async (req: Request, res: Response) => {
  const session = await retryAuthorization(req.params.id);
  res.json({ session });
});

const EDITABLE_SESSION_FIELDS = [
  "clientMac",
  "apMac",
  "ssid",
  "siteId",
  "email",
  "status",
  "paymentProvider",
  "paymentReference",
  "failureReason",
  "expiresAt",
  "authorizedAt",
] as const;

export const updateSessionAdmin = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  for (const field of EDITABLE_SESSION_FIELDS) {
    if (field in (req.body ?? {})) updates[field] = req.body[field];
  }

  const session = await Session.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  }).populate("planId", "name priceNaira durationMinutes");
  if (!session) throw new AppError("Session not found", 404);
  res.json({ session });
});

export const deleteSessionAdmin = asyncHandler(async (req: Request, res: Response) => {
  const session = await Session.findByIdAndDelete(req.params.id);
  if (!session) throw new AppError("Session not found", 404);
  res.status(204).send();
});

export const listTransactionsAdmin = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(Number(req.query.page ?? 1), 1);
  const limit = Math.min(Number(req.query.limit ?? 25), 100);
  const { status, sessionId, search } = req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (sessionId) filter.sessionId = sessionId;
  if (search) filter.reference = new RegExp(search, "i");

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Transaction.countDocuments(filter),
  ]);

  res.json({ transactions, total, page, limit });
});

const EDITABLE_TRANSACTION_FIELDS = ["status", "amount", "currency", "reference"] as const;

export const updateTransactionAdmin = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  for (const field of EDITABLE_TRANSACTION_FIELDS) {
    if (field in (req.body ?? {})) updates[field] = req.body[field];
  }

  const transaction = await Transaction.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });
  if (!transaction) throw new AppError("Transaction not found", 404);
  res.json({ transaction });
});

export const deleteTransactionAdmin = asyncHandler(async (req: Request, res: Response) => {
  const transaction = await Transaction.findByIdAndDelete(req.params.id);
  if (!transaction) throw new AppError("Transaction not found", 404);
  res.status(204).send();
});
