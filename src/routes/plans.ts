import { Router } from "express";
import { listPlans } from "../controllers/planController";

const router = Router();

router.get("/", listPlans);

export default router;
