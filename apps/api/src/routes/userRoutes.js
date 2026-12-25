import { Router } from "express";
import UserController from "../controllers/UsersController.js";
import auth from "../middleware/auth.js";
import authorize from "../middleware/authorize.js";
import planRateLimit from "../middleware/planRateLimit.js";
import { successResponse } from "../utils/httpResponse.js";

const router = Router();
const controller = new UserController();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post("/auth/register", controller.register.bind(controller));
router.post("/auth/login", controller.login.bind(controller));

router.get(
  "/auth/developer/credentials",
  auth,
  planRateLimit,
  authorize(["FREE", "PRO", "PREMIUM", "ADMIN"]),
  controller.getDeveloperCredentials.bind(controller)
);

router.post(
  "/auth/developer/rotate-api-key",
  auth,
  planRateLimit,
  authorize(["FREE", "PRO", "PREMIUM", "ADMIN"]),
  controller.rotateMyApiKey.bind(controller)
);

router.post(
  "/auth/developer/rotate-client-secret",
  auth,
  planRateLimit,
  authorize(["FREE", "PRO", "PREMIUM", "ADMIN"]),
  controller.rotateMyClientSecret.bind(controller)
);

router.post(
  "/auth/upgrade/pro",
  auth,
  planRateLimit,
  authorize(["FREE", "PRO", "PREMIUM", "ADMIN"]),
  controller.upgradeToPro.bind(controller)
);

router.get(
  "/auth/whoami",
  auth,
  planRateLimit,
  authorize(["FREE", "PRO", "PREMIUM", "ADMIN"]),
  (req, res) => {
    return successResponse(res, {
      message: "Autenticado",
      data: {
        userId: req.user.userId,
        plan: req.user.plan,
      },
    });
  }
);

router.get(
  "/auth/pro-area",
  auth,
  planRateLimit,
  authorize(["PRO", "PREMIUM", "ADMIN"]),
  (req, res) => {
    return successResponse(res, {
      message: "Acesso permitido",
      data: null,
    });
  }
);

router.get("/users", auth, planRateLimit, authorize(["ADMIN"]), controller.getAllUsers.bind(controller));
router.get("/users/:id", auth, planRateLimit, authorize(["ADMIN"]), controller.getUserById.bind(controller));
router.put("/users/:id", auth, planRateLimit, authorize(["ADMIN"]), controller.updateUser.bind(controller));
router.delete("/users/:id", auth, planRateLimit, authorize(["ADMIN"]), controller.deleteUser.bind(controller));

export default router;
