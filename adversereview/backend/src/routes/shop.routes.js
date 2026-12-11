import { Router } from "express";
import * as controller from "../controllers/shop.controller.js";

export const shopRoutes = Router();
shopRoutes.get("/", controller.list);
shopRoutes.post("/", controller.create);
shopRoutes.get("/:id", controller.get);
shopRoutes.put("/:id", controller.update);
shopRoutes.delete("/:id", controller.remove);
