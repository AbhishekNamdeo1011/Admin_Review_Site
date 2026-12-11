import * as shops from "../services/shop.service.js";

export async function list(req, res) {
  res.json(await shops.listShops());
}

export async function get(req, res) {
  res.json(await shops.getShop(req.params.id));
}

export async function create(req, res) {
  const fields = shops.shopFields(req.body);
  res.status(201).json(await shops.createShop(fields));
}

export async function update(req, res) {
  const fields = shops.shopFields(req.body);
  res.json(await shops.updateShop(req.params.id, fields));
}

export async function remove(req, res) {
  await shops.deleteShop(req.params.id);
  res.sendStatus(204);
}
