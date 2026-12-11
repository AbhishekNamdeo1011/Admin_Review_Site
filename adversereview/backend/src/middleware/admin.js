import session from "express-session";
import MongoStore from "connect-mongo";
import mongoose from "mongoose";
import { fail } from "./errors.js";

export function adminMiddleware(production) {
  const origins = new Set([process.env.PUBLIC_BASE_URL]);
  if (process.env.ADMIN_FRONTEND_ORIGIN) origins.add(process.env.ADMIN_FRONTEND_ORIGIN);
  if (!production) origins.add("http://localhost:5173");
  function checkOrigin(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !origins.has(req.get("Origin"))
    )
      fail(403, "Open the admin panel on its configured domain.");
    next();
  }
  return [
    checkOrigin,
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
  ];
}

export function requireAdmin(req, res, next) {
  if (req.session.admin) return next();
  res.status(401).json({ error: "Sign in to continue." });
}
