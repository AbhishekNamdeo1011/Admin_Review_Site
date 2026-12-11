import { Router } from "express";
import * as controller from "../controllers/card.controller.js";

export const cardRoutes = Router();
cardRoutes.get("/", controller.list);
cardRoutes.post("/", controller.create);
cardRoutes.post("/export", controller.exportZip);
cardRoutes.get("/:id/qr", controller.downloadQr);
cardRoutes.get("/:id", controller.get);
cardRoutes.patch("/:id", controller.update);
cardRoutes.delete("/:id", controller.remove);
