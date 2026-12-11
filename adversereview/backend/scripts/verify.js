import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import JSZip from "jszip";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";
import jsQR from "jsqr";

// Always use a disposable local database, regardless of production credentials in .env.
const database = "adverse_verify_" + randomUUID().replaceAll("-", "");
const password = randomUUID();
Object.assign(process.env, {
  MONGODB_URI: "mongodb://127.0.0.1:27017/" + database,
  NODE_ENV: "test",
  PORT: "0",
  PUBLIC_BASE_URL: "http://localhost:3000",
  ADMIN_PASSWORD_HASH: await bcrypt.hash(password, 10),
  SESSION_SECRET: randomUUID(),
});
const { server } = await import("../server.js");
if (!server.listening) await once(server, "listening");
const base = "http://localhost:" + server.address().port;
let cookie = "";
function call(path, method = "GET", body, extra = {}) {
  return fetch(base + path, {
    method,
    redirect: "manual",
    headers: {
      Origin: process.env.PUBLIC_BASE_URL,
      Cookie: cookie,
      "Content-Type": "application/json",
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function expect(path, method, body, status) {
  const res = await call(path, method, body);
  assert.equal(res.status, status, method + " " + path);
  return res;
}
async function json(path, method, body, status) {
  return (await expect(path, method, body, status)).json();
}
const log = (message) => console.log("PASS " + message);
try {
  assert.deepEqual(await json("/health", "GET", undefined, 200), {
    status: "ok",
  });
  log("public health");
  const login = await expect("/api/login", "POST", { password }, 204);
  cookie = login.headers.get("set-cookie").split(";")[0];
  assert.match(login.headers.get("set-cookie"), /HttpOnly/);
  assert.equal(
    (
      await call(
        "/api/cards",
        "POST",
        { count: 1 },
        { Origin: "https://example.invalid" },
      )
    ).status,
    403,
  );
  const fields = {
    name: "Test shop",
    address: "Test street",
    reviewUrl: "https://g.page/r/example/review",
    website: "https://example.org",
  };
  const shop = await json("/api/shops", "POST", fields, 201);
  const [one, two] = await json("/api/cards", "POST", { count: 2 }, 201);
  const path = "/api/cards/" + one,
    publicPath = "/r/" + one,
    shopPath = "/api/shops/" + shop._id;
  const card = await json(path, "GET", undefined, 200);
  const svg = await (await expect(path + "/qr", "GET", undefined, 200)).text();
  const png = PNG.sync.read(
    new Resvg(svg, { fitTo: { mode: "width", value: 512 } }).render().asPng(),
  );
  assert.equal(
    jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data,
    card.url,
  );
  assert.equal(card.url, process.env.PUBLIC_BASE_URL + publicPath);
  const zip = await JSZip.loadAsync(
    await (
      await expect("/api/cards/export", "POST", { ids: [one, two] }, 200)
    ).arrayBuffer(),
  );
  assert.equal(await zip.file(one + ".svg").async("string"), svg);
  assert.ok(zip.file(two + ".svg"));
  assert.match(
    await zip.file("manifest.csv").async("string"),
    new RegExp(one + "," + one + "\\.svg," + card.url),
  );
  log(
    "create shop and blank cards, decode SVG against NFC URL, inspect ZIP and CSV",
  );
  await expect(path, "PATCH", { shop: shop._id }, 200);
  const active = await expect(publicPath, "GET", undefined, 302);
  assert.equal(active.headers.get("Location"), fields.reviewUrl);
  assert.equal(active.headers.get("Cache-Control"), "no-store");
  await expect(shopPath, "DELETE", undefined, 409);
  fields.reviewUrl =
    "https://search.google.com/local/writereview?placeid=test123";
  await expect(shopPath, "PUT", fields, 200);
  assert.equal(
    (await expect(publicPath, "GET", undefined, 302)).headers.get("Location"),
    fields.reviewUrl,
  );
  assert.match(
    await (await expect("/r/" + two, "GET", undefined, 200)).text(),
    new RegExp("/admin/cards/" + two),
  );
  await expect(path, "PATCH", { enabled: false }, 200);
  assert.match(
    await (await expect(publicPath, "GET", undefined, 200)).text(),
    /currently inactive/,
  );
  log(
    "assignment, updated redirect, protected shop deletion, unassigned and disabled states",
  );
  await expect(path, "PATCH", { enabled: true, shop: null }, 200);
  await expect(shopPath, "DELETE", undefined, 204);
  await expect(path, "DELETE", undefined, 204);
  await expect(publicPath, "GET", undefined, 404);
  const batches = await Promise.all(
    Array.from({ length: 4 }, () =>
      json("/api/cards", "POST", { count: 2 }, 201),
    ),
  );
  assert.equal(new Set([one, two, ...batches.flat()]).size, 10);
  await expect("/api/logout", "POST", {}, 204);
  for (const [p, m, b] of [
    ["/api/cards", "POST", {}],
    [path, "PATCH", { shop: null }],
    [path, "DELETE"],
    ["/api/shops", "POST", fields],
    [shopPath, "PUT", fields],
    [shopPath, "DELETE"],
    [path + "/qr", "GET"],
    ["/api/cards/export", "POST", { ids: [two] }],
  ])
    await expect(p, m, b, 401);
  log(
    "concurrent unique IDs, deleted URLs, expired login access including exports",
  );
} finally {
  await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.name === database)
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
