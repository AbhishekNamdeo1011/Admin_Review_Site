import { connectDatabase } from "./config/db.js";
import { createApp } from "./app.js";
import { initializeCards } from "./models/Card.js";
import { Shop } from "./models/Shop.js";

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

process.env.PUBLIC_BASE_URL = PUBLIC_BASE_URL;
await connectDatabase(MONGODB_URI);
await Promise.all([initializeCards(), Shop.init()]);
const app = createApp(production);
const server = app.listen(Number(PORT), (error) => {
  if (error) {
    console.error(error.code === "EADDRINUSE"
      ? `Port ${PORT} is already in use. Stop the other backend before starting this one.`
      : error.message);
    process.exit(1);
  }
  console.log("Adverse Card Manager listening on port " + server.address().port);
});
