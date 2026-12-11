import { Router } from "express";
import { redirectCard } from "../controllers/public.controller.js";

export const publicRoutes = Router();
publicRoutes.get("/health", (req, res) => res.json({ status: "ok" }));
publicRoutes.get("/r/:cardNumber", redirectCard);
