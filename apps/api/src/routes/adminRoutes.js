import { Router } from "express";
import AdminController from "../controllers/AdminController.js";
import auth from "../middleware/auth.js";
import authorize from "../middleware/authorize.js";
import planRateLimit from "../middleware/planRateLimit.js";

const router = Router();
const controller = new AdminController();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(auth, planRateLimit, authorize(["ADMIN"]));

router.patch("/apps/:appId/block", controller.blockApp.bind(controller));
router.patch("/apps/:appId/unblock", controller.unblockApp.bind(controller));
router.post("/apps/:appId/revoke-keys", controller.revokeAppKeys.bind(controller));
router.patch("/users/:userId/plan", controller.setUserPlan.bind(controller));
router.get("/usage", controller.getUsage.bind(controller));
router.get("/quarantine", controller.getQuarantine.bind(controller));

export default router;
