import { Router } from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { fail } from "./validation.js";

export function adminApi(production) {
  const router = Router();
  const origins = new Set([process.env.PUBLIC_BASE_URL]);
  if (!production) origins.add("http://localhost:5173");
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !origins.has(req.get("Origin"))
    )
      fail(403, "Open the admin panel on its configured domain.");
    next();
  });
  router.use(
    session({
      name: "adverse.sid",
      secret: process.env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        client: mongoose.connection.getClient(),
        dbName: mongoose.connection.name,
      }),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: production,
        maxAge: 8 * 60 * 60 * 1000,
      },
    }),
  );
  const attempts = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  });
  router.post("/login", attempts, async (req, res, next) => {
    const password = req.body?.password;
    if (
      typeof password !== "string" ||
      Buffer.byteLength(password) > 72 ||
      !(await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH))
    )
      fail(401, "Incorrect password.");
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.admin = true;
      req.session.save((error) => (error ? next(error) : res.sendStatus(204)));
    });
  });
  router.use((req, res, next) =>
    req.session.admin
      ? next()
      : res.status(401).json({ error: "Sign in to continue." }),
  );
  router.get("/session", (req, res) => res.json({ authenticated: true }));
  router.post("/logout", (req, res, next) =>
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("adverse.sid", { path: "/" }).sendStatus(204);
    }),
  );
  return router;
}
