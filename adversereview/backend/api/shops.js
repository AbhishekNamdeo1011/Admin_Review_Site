import { Router } from "express";
import { Shop, Card, numbers } from "./models.js";
import { fail, shopFields } from "./validation.js";
export const shops = Router();
shops.get("/", async (req, res) =>
  res.json(await Shop.find().sort({ createdAt: -1 }).lean()),
);
shops.post("/", async (req, res) => {
  const fields = shopFields(req.body);
  const [id] = await numbers("SH", 1);
  await Shop.create({ _id: id, ...fields });
  res.status(201).json(await Shop.findById(id));
});
shops.get("/:id", async (req, res) => {
  const shop = await Shop.findById(req.params.id).lean();
  if (!shop) fail(404, "Shop not found.");
  res.json({
    ...shop,
    cards: await Card.find({ shop: shop._id }).sort({ _id: 1 }).lean(),
  });
});
shops.put("/:id", async (req, res) => {
  const shop = await Shop.findOneAndUpdate(
    { _id: req.params.id, deleting: false },
    shopFields(req.body),
    { returnDocument: "after" },
  );
  if (!shop) fail(404, "Shop unavailable.");
  res.json(shop);
});
shops.delete("/:id", async (req, res) => {
  const id = req.params.id;
  // Gate new assignments before checking existing cards. Retrying completes an interrupted delete.
  if (!(await Shop.findByIdAndUpdate(id, { deleting: true })))
    fail(404, "Shop not found.");
  if (await Card.exists({ shop: id })) {
    await Shop.updateOne({ _id: id }, { deleting: false });
    fail(409, "Unassign or reassign this shop’s cards before deleting it.");
  }
  await Shop.deleteOne({ _id: id, deleting: true });
  res.sendStatus(204);
});
