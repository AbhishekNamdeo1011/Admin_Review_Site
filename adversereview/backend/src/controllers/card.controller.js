import * as cards from "../services/card.service.js";

export async function list(req, res) {
  res.json(await cards.listCards());
}

export async function get(req, res) {
  res.json(await cards.readCard(req.params.id));
}

export async function create(req, res) {
  const { count, shop } = req.body || {};
  res.status(201).json(await cards.createCards(count ?? 1, shop ?? null));
}

export async function update(req, res) {
  const { shop, enabled } = req.body || {};
  res.json(await cards.updateCard(req.params.id, { shop, enabled }));
}

export async function remove(req, res) {
  await cards.deleteCard(req.params.id);
  res.sendStatus(204);
}

export async function downloadQr(req, res) {
  const { filename, svg } = await cards.getCardQr(req.params.id);
  res.attachment(filename).type("image/svg+xml").send(svg);
}

export async function exportZip(req, res) {
  const zip = await cards.exportCards(req.body?.ids);
  res.attachment("review-cards.zip").send(zip);
}
