import { findPrintedCard } from "../services/card.service.js";

export async function redirectCard(req, res) {
  res.set("Cache-Control", "no-store");
  const card = await findPrintedCard(req.params.cardNumber);
  if (!card) return res.status(404).send("Card not found.");
  if (!card.enabled) return res.send("This card is currently inactive.");
  if (card.shop) return res.redirect(302, card.shop.reviewUrl);
  res.send(
    '<meta name="viewport" content="width=device-width,initial-scale=1"><main style="font:1rem system-ui;margin:12vh auto;max-width:24rem;padding:1rem"><h1>This card is awaiting activation</h1><a href="/admin/cards/' +
      encodeURIComponent(card._id) +
      '">Admin setup</a></main>',
  );
}
