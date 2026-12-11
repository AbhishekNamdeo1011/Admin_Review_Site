import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import JSZip from "jszip";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { startTestReplica } from "./test-replica.js";
import { verifyBrowser } from "./verify-browser.js";

// Always use a disposable local database, regardless of production credentials in .env.
const database = "adverse_verify_" + randomUUID().replaceAll("-", "");
const password = randomUUID();
const replica = await startTestReplica();
const socket = createServer();
socket.listen(0, "127.0.0.1");
await once(socket, "listening");
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const base = "http://localhost:" + port;
Object.assign(process.env, {
  MONGODB_URI: "mongodb://" + replica.host + "/" + database + "?replicaSet=test",
  NODE_ENV: "test",
  PORT: String(port),
  PUBLIC_BASE_URL: base,
  ADMIN_FRONTEND_ORIGIN: "https://admin.example.test",
  ADMIN_PASSWORD_HASH: await bcrypt.hash(password, 10),
  SESSION_SECRET: randomUUID(),
});
let server;
async function start() {
  server = spawn(process.execPath, ["src/server.js"], { stdio: ["ignore", "pipe", "inherit"] });
  for await (const data of server.stdout) {
    if (String(data).includes("listening on port")) return;
  }
  throw new Error("Test server failed to start");
}
async function stop() {
  if (!server || server.exitCode !== null || server.signalCode) return;
  const done = once(server, "exit");
  server.kill();
  await done;
}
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
  await mongoose.connect(process.env.MONGODB_URI);
  const db = mongoose.connection.db;
  const cards = db.collection("cards");
  const shops = db.collection("shops");
  await cards.insertOne({ _id: "AC-0100", enabled: true, createdAt: new Date(), updatedAt: new Date() });
  const { initializeCards } = await import("../src/models/Card.js");
  await cards.insertOne({ _id: "conflict-fixture", number: "AC-0100" });
  await assert.rejects(initializeCards, /(?=.*AC-0100)(?=.*conflict-fixture)/);
  assert.equal(await cards.countDocuments(), 2);
  await cards.deleteOne({ _id: "conflict-fixture" });
  await start();
  assert.deepEqual(await json("/health", "GET", undefined, 200), {
    status: "ok",
  });
  log("public health");
  const login = await call("/api/login", "POST", { password }, { Origin: process.env.ADMIN_FRONTEND_ORIGIN });
  assert.equal(login.status, 204);
  cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await cards.findOne({ _id: "AC-0100" })).number, "AC-0100");
  assert.ok((await cards.indexes()).some(index => index.key.number === 1 && index.unique));
  await expect("/r/AC-0100", "GET", undefined, 200);
  await expect("/api/cards/AC-0100", "DELETE", undefined, 204);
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
  const create = (count, extra = {}) => json("/api/cards", "POST", { count, ...extra }, 201);
  const remove = card => expect("/api/cards/" + card._id, "DELETE", undefined, 204);
  const [first] = await create(1, { shop: shop._id });
  const [second] = await create(1);
  const one = first.number, two = second.number;
  const path = "/api/cards/" + first._id,
    publicPath = "/r/" + one,
    shopPath = "/api/shops/" + shop._id;
  const card = await json(path, "GET", undefined, 200);
  const stored = await cards.findOne({ _id: first._id });
  assert.equal(stored.shop, shop._id);
  assert.equal(stored.number, "AC-0001");
  assert.ok(stored.createdAt instanceof Date && stored.updatedAt instanceof Date);
  assert.equal(card.shop.address, fields.address);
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
      await expect("/api/cards/export", "POST", { ids: [first._id, second._id] }, 200)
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
  fields.name = "New shop name";
  fields.address = "New shop address";
  await expect(shopPath, "PUT", fields, 200);
  await stop();
  await start();
  const edited = await json(path, "GET", undefined, 200);
  const savedShop = await shops.findOne({ _id: shop._id });
  for (const key of ["name", "address", "reviewUrl"]) {
    assert.equal(savedShop[key], fields[key]);
    assert.equal(edited.shop[key], fields[key]);
  }
  assert.ok(savedShop.updatedAt > savedShop.createdAt);
  assert.equal(
    (await expect(publicPath, "GET", undefined, 302)).headers.get("Location"),
    fields.reviewUrl,
  );
  assert.match(
    await (await expect("/r/" + two, "GET", undefined, 200)).text(),
    new RegExp("/admin/cards/" + second._id),
  );
  await expect(path, "PATCH", { enabled: false }, 200);
  assert.match(
    await (await expect(publicPath, "GET", undefined, 200)).text(),
    /currently inactive/,
  );
  log(
    "assignment, updated redirect, protected shop deletion, unassigned and disabled states",
  );
  const more = await create(3);
  assert.deepEqual(more.map(c => c.number), ["AC-0003","AC-0004","AC-0005"]);
  await Promise.all([second,...more].map(remove));
  const filled = await create(3);
  assert.deepEqual(filled.map(c => c.number), ["AC-0002","AC-0003","AC-0004"]);
  const [fifth] = await create(1);
  const [sixth] = await create(1);
  assert.equal(fifth.number, "AC-0005");
  assert.equal(sixth.number, "AC-0006");
  await expect("/api/cards/" + second._id, "DELETE", undefined, 404);
  await Promise.all([filled[0], filled[2], fifth].map(remove));
  const gaps = await create(4);
  assert.deepEqual(gaps.map(c => c.number), ["AC-0002","AC-0004","AC-0005","AC-0007"]);
  await expect("/api/cards/" + sixth._id, "PATCH", { shop: shop._id }, 200);
  await expect(path, "DELETE", undefined, 204);
  await expect(publicPath, "GET", undefined, 404);
  assert.equal(await cards.findOne({ _id: first._id }), null);
  assert.ok(await shops.findOne({ _id: shop._id }));
  assert.equal((await cards.findOne({ _id: sixth._id })).shop, shop._id);
  const before = await cards.countDocuments();
  await db.command({ collMod: "cards", validator: { number: { $ne: "AC-0008" } } });
  await expect("/api/cards", "POST", { count: 2 }, 500);
  assert.equal(await cards.countDocuments(), before);
  assert.equal(await cards.countDocuments({ number: one }), 0);
  await db.command({ collMod: "cards", validator: {} });
  const batches = await Promise.all(
    Array.from({ length: 4 }, () =>
      json("/api/cards", "POST", { count: 2 }, 201),
    ),
  );
  assert.ok(batches.every(batch => batch.length === 2));
  assert.equal(new Set(batches.flat().map(c => c.number)).size, 8);
  assert.equal(await cards.countDocuments(), before + 8);
  await expect(path, "DELETE", undefined, 404);
  log("restart persistence, smallest gaps, disabled reservations, stale deletion and atomic rollback");
  await expect("/api/cards/" + gaps[0]._id, "PATCH", { shop: shop._id }, 200);
  await verifyBrowser(base, password, sixth, shop, cards, shops);
  await stop();
  await start();
  await expect("/r/" + sixth.number, "GET", undefined, 404);
  await expect("/api/cards/" + sixth._id, "GET", undefined, 404);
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
  await stop();
  if (mongoose.connection.name === database)
    await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await replica.stop();
}
