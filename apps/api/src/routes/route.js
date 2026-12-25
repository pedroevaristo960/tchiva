import { Router } from "express";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import serviceRoutes from "./serviceRoutes.js";
import adminRoutes from "./adminRoutes.js";
import ratedLimit from "../middleware/ratedLimit.js";

const router = Router();

router.use("/auth", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, ratedLimit, authRoutes);
router.use("/", userRoutes);
router.use("/", serviceRoutes);
router.use("/admin", adminRoutes);

export default router;
