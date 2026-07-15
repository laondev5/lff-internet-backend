import { Request, Response } from "express";
import { Plan } from "../models/Plan";
import { asyncHandler } from "../utils/asyncHandler";
import { AppError } from "../utils/AppError";

export const listPlans = asyncHandler(async (_req: Request, res: Response) => {
  const plans = await Plan.find({ active: true }).sort({ sortOrder: 1, priceNaira: 1 });
  res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  res.json({ plans });
});

export const listAllPlansAdmin = asyncHandler(async (_req: Request, res: Response) => {
  const plans = await Plan.find().sort({ sortOrder: 1, priceNaira: 1 });
  res.json({ plans });
});

export const createPlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await Plan.create(req.body);
  res.status(201).json({ plan });
});

export const updatePlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await Plan.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!plan) throw new AppError("Plan not found", 404);
  res.json({ plan });
});

export const deletePlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await Plan.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
  if (!plan) throw new AppError("Plan not found", 404);
  res.json({ plan });
});

export const hardDeletePlan = asyncHandler(async (req: Request, res: Response) => {
  const plan = await Plan.findByIdAndDelete(req.params.id);
  if (!plan) throw new AppError("Plan not found", 404);
  res.status(204).send();
});
