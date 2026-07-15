import { Router } from "express";
import {
  adminLogin,
  dashboardStats,
  deleteSessionAdmin,
  deleteTransactionAdmin,
  listSessionsAdmin,
  listTransactionsAdmin,
  retryAuthorizationAdmin,
  updateSessionAdmin,
  updateTransactionAdmin,
} from "../controllers/adminController";
import {
  createPlan,
  deletePlan,
  hardDeletePlan,
  listAllPlansAdmin,
  updatePlan,
} from "../controllers/planController";
import { requireAdminAuth } from "../middleware/adminAuth";

const router = Router();

router.post("/login", adminLogin);

router.use(requireAdminAuth);

router.get("/sessions", listSessionsAdmin);
router.put("/sessions/:id", updateSessionAdmin);
router.delete("/sessions/:id", deleteSessionAdmin);
router.post("/sessions/:id/retry-authorization", retryAuthorizationAdmin);
router.get("/dashboard", dashboardStats);

router.get("/plans", listAllPlansAdmin);
router.post("/plans", createPlan);
router.put("/plans/:id", updatePlan);
router.delete("/plans/:id", deletePlan);
router.delete("/plans/:id/hard", hardDeletePlan);

router.get("/transactions", listTransactionsAdmin);
router.put("/transactions/:id", updateTransactionAdmin);
router.delete("/transactions/:id", deleteTransactionAdmin);

export default router;
