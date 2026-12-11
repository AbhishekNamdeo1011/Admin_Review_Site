import { Counter, Shop } from "../models/Shop.js";
import { Card } from "../models/Card.js";
import { fail } from "../middleware/errors.js";

export function shopFields(input = {}) {
  const fields = {};
  for (const key of ["name", "address", "owner", "reviewUrl", "website"]) {
    const value = input[key] ?? "";
    if (typeof value !== "string" || value.length > 2048)
      fail(400, "Invalid " + key);
    fields[key] = value.trim();
  }
  if (!fields.name || !fields.address)
    fail(400, "Enter a shop name and address.");
  let review;
  try {
    review = new URL(fields.reviewUrl);
  } catch {
    fail(400, "Enter a direct Google review URL.");
  }
  const short =
    review.hostname === "g.page" &&
    /^\/(?:r\/)?[\w-]+\/review\/?$/.test(review.pathname);
  const place =
    ["search.google.com", "www.google.com", "google.com"].includes(review.hostname) &&
    review.pathname === "/local/writereview" &&
    review.searchParams.get("placeid")?.trim();
  if (
    review.protocol !== "https:" ||
    review.username ||
    review.password ||
    review.port ||
    !(short || place)
  )
    fail(
      400,
      "Use a direct HTTPS g.page review link or Google writereview link with a placeid.",
    );
  if (fields.website) {
    let site;
    try {
      site = new URL(fields.website);
    } catch {
      fail(400, "Enter a valid website URL.");
    }
    if (
      !["https:", "http:"].includes(site.protocol) ||
      site.username ||
      site.password
    )
      fail(400, "Use an HTTP or HTTPS website URL.");
  }
  return fields;
}

async function withCards(shop) {
  return {
    ...shop,
    cards: await Card.find({ shop: shop._id }).sort({ _id: 1 }).lean(),
  };
}

export async function listShops() {
  return Shop.find().sort({ createdAt: -1 }).lean();
}

export async function createShop(fields) {
  const counter = await Counter.findByIdAndUpdate("SH", { $inc: { value: 1 } }, {
    upsert: true, returnDocument: "after",
  });
  const id = "SH-" + String(counter.value).padStart(4, "0");
  return Shop.create({ _id: id, ...fields });
}

export async function getShop(id) {
  const shop = await Shop.findById(id).lean();
  if (!shop) fail(404, "Shop not found.");
  return withCards(shop);
}

export async function updateShop(id, fields) {
  const shop = await Shop.findOneAndUpdate({ _id: id, deleting: false }, fields, {
    returnDocument: "after", runValidators: true,
  }).lean();
  if (!shop) fail(404, "Shop unavailable.");
  return withCards(shop);
}

export async function deleteShop(id) {
  // Gate new assignments before checking existing cards. Retrying completes an interrupted delete.
  if (!(await Shop.findByIdAndUpdate(id, { deleting: true })))
    fail(404, "Shop not found.");
  if (await Card.exists({ shop: id })) {
    await Shop.updateOne({ _id: id }, { deleting: false });
    fail(409, "Unassign or reassign this shop’s cards before deleting it.");
  }
  await Shop.deleteOne({ _id: id, deleting: true });
}
