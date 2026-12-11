import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { login, logout } from "../controllers/auth.controller.js";
import { requireAdmin } from "../middleware/admin.js";

export const authRoutes = Router();
const attempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many attempts. Try again in 15 minutes." },
});
authRoutes.post("/login", attempts, login);
authRoutes.get("/session", requireAdmin, (req, res) => res.json({ authenticated: true }));
authRoutes.post("/logout", requireAdmin, logout);
