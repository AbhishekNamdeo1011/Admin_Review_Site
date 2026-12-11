import bcrypt from "bcryptjs";
import { fail } from "../middleware/errors.js";

export async function login(req, res, next) {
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
}

export function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("adverse.sid", { path: "/" }).sendStatus(204);
  });
}
