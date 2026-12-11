import express from "express";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { adminApi } from "./api/auth.js";
import { shops } from "./api/shops.js";
import { cards } from "./api/cards.js";
import { Card, Shop } from "./api/models.js";

const production = process.env.NODE_ENV === "production";
const {
  MONGODB_URI,
  SESSION_SECRET,
  ADMIN_PASSWORD_HASH,
  PUBLIC_BASE_URL = process.env.RENDER_EXTERNAL_URL,
  PORT = 3000,
} = process.env;
if (
  !MONGODB_URI ||
  !SESSION_SECRET ||
  SESSION_SECRET.length < 32 ||
  !/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(ADMIN_PASSWORD_HASH || "")
)
  throw new Error(
    "Configure MONGODB_URI, ADMIN_PASSWORD_HASH and SESSION_SECRET in the server environment.",
  );
const base = new URL(PUBLIC_BASE_URL);
if (
  base.origin !== PUBLIC_BASE_URL ||
  !(
    base.protocol === "https:" ||
    (!production && base.protocol === "http:" && base.hostname === "localhost")
  )
)
  throw new Error(
    "PUBLIC_BASE_URL must be an HTTPS origin, or http://localhost:PORT for development.",
  );

const app = express();
process.env.PUBLIC_BASE_URL = PUBLIC_BASE_URL;
app.disable("x-powered-by");
if (production) app.set("trust proxy", 1);
app.get("/health", (req, res) => res.json({ status: "ok" }));
app.get("/r/:id", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const id = req.params.id;
  const card =
    /^AC-\d{4,}$/.test(id) &&
    (await Card.findById(id).populate("shop", "reviewUrl").lean());
  if (!card) return res.status(404).send("Card not found.");
  if (!card.enabled) return res.send("This card is currently inactive.");
  if (card.shop) return res.redirect(302, card.shop.reviewUrl);
  res.send(
    '<meta name="viewport" content="width=device-width,initial-scale=1"><main style="font:1rem system-ui;margin:12vh auto;max-width:24rem;padding:1rem"><h1>This card is awaiting activation</h1><a href="/admin/cards/' +
      id +
      '">Admin setup</a></main>',
  );
});
await mongoose.connect(MONGODB_URI);
await Promise.all([Card.init(), Shop.init()]);
const api = adminApi(production);
api.use("/cards", cards);
api.use("/shops", shops);
app.use("/api", express.json({ limit: "16kb" }), api);
const dist = fileURLToPath(new URL("../frontend/dist/", import.meta.url));
app.use(express.static(dist, { index: false }));
app.get("/", (req, res) => res.redirect("/admin"));
app.get(["/admin", "/admin/{*path}"], (req, res) =>
  res.sendFile("index.html", { root: dist }),
);
app.use((req, res) => res.status(404).send("Not found."));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status =
    err.publicStatus ||
    (err.status >= 400 && err.status < 500 ? err.status : 500);
  res
    .status(status)
    .json({
      error: err.publicStatus
        ? err.message
        : status === 500
          ? "Server error. Please retry."
          : "Invalid request.",
    });
});
export const server = app.listen(Number(PORT), () =>
  console.log(
    "Adverse Card Manager listening on port " + server.address().port,
  ),
);
