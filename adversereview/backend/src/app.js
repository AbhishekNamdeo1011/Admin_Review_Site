import express from "express";
import { fileURLToPath } from "node:url";
import { adminMiddleware, requireAdmin } from "./middleware/admin.js";
import { handleError } from "./middleware/errors.js";
import { authRoutes } from "./routes/auth.routes.js";
import { cardRoutes } from "./routes/card.routes.js";
import { shopRoutes } from "./routes/shop.routes.js";
import { publicRoutes } from "./routes/public.routes.js";

export function createApp(production) {
  const app = express();
  app.disable("x-powered-by");
  if (production) app.set("trust proxy", 1);
  app.use(publicRoutes);
  app.use("/api", express.json({ limit: "16kb" }), adminMiddleware(production), authRoutes, requireAdmin);
  app.use("/api/cards", cardRoutes);
  app.use("/api/shops", shopRoutes);
  const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
  app.use(express.static(dist, { index: false }));
  app.get("/", (req, res) => res.redirect("/admin"));
  app.get(["/admin", "/admin/{*path}"], (req, res) =>
    res.sendFile("index.html", { root: dist }),
  );
  app.use((req, res) => res.status(404).send("Not found."));
  app.use(handleError);
  return app;
}
