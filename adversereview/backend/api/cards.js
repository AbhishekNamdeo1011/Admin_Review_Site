import { Router } from "express";
import { Card, Shop, numbers, cardView } from "./models.js";
import { fail } from "./validation.js";
import QRCode from "qrcode";
import JSZip from "jszip";
export const cards = Router();
const qr = (url) =>
  QRCode.toString(url, { type: "svg", margin: 4, errorCorrectionLevel: "M" });
async function readCard(id) {
  const card = await Card.findById(id).populate("shop").lean();
  if (!card) fail(404, "Card not found.");
  return cardView(card);
}
cards.get("/", async (req, res) =>
  res.json(
    (
      await Card.find().sort({ createdAt: -1, _id: 1 }).populate("shop").lean()
    ).map(cardView),
  ),
);
cards.post("/", async (req, res) => {
  const count = req.body?.count ?? 1;
  if (!Number.isInteger(count) || count < 1 || count > 100)
    fail(400, "Choose between 1 and 100 cards.");
  const ids = await numbers("AC", count);
  await Card.insertMany(ids.map((_id) => ({ _id })));
  res.status(201).json(ids);
});
cards.post("/export", async (req, res) => {
  const ids = req.body?.ids;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 100 ||
    ids.some((id) => typeof id !== "string")
  )
    fail(400, "Select 1–100 cards.");
  const zip = new JSZip();
  const rows = ["card_number,svg_filename,nfc_url"];
  for (const id of new Set(ids)) {
    const card = await readCard(id);
    zip.file(id + ".svg", await qr(card.url));
    rows.push([id, id + ".svg", card.url].join(","));
  }
  zip.file("manifest.csv", rows.join("\r\n") + "\r\n");
  res
    .attachment("review-cards.zip")
    .send(await zip.generateAsync({ type: "nodebuffer" }));
});
cards.get("/:id/qr", async (req, res) => {
  const card = await readCard(req.params.id);
  res
    .attachment(card._id + ".svg")
    .type("image/svg+xml")
    .send(await qr(card.url));
});
cards.get("/:id", async (req, res) => res.json(await readCard(req.params.id)));
cards.patch("/:id", async (req, res) => {
  const changes = {};
  const { shop, enabled } = req.body || {};
  if (shop !== undefined) {
    if (
      shop !== null &&
      (typeof shop !== "string" ||
        !(await Shop.exists({ _id: shop, deleting: false })))
    )
      fail(400, "Select an available shop.");
    changes.shop = shop;
  }
  if (enabled !== undefined) {
    if (typeof enabled !== "boolean") fail(400, "Invalid enabled flag.");
    changes.enabled = enabled;
  }
  if (!Object.keys(changes).length) fail(400, "No changes supplied.");
  if (!(await Card.findByIdAndUpdate(req.params.id, changes)))
    fail(404, "Card not found.");
  if (shop && !(await Shop.exists({ _id: shop, deleting: false }))) {
    await Card.updateOne({ _id: req.params.id, shop }, { shop: null });
    fail(409, "Shop became unavailable. Select another shop.");
  }
  res.json(await readCard(req.params.id));
});
cards.delete("/:id", async (req, res) => {
  if (!(await Card.findByIdAndDelete(req.params.id)))
    fail(404, "Card not found.");
  res.sendStatus(204);
});
