import mongoose from "mongoose";
const { Schema, model } = mongoose;
const Counter = model("Counter", new Schema({ _id: String, value: Number }));
export const Shop = model(
  "Shop",
  new Schema(
    {
      _id: String,
      name: String,
      address: String,
      owner: String,
      website: String,
      reviewUrl: String,
      deleting: { type: Boolean, default: false, select: false },
    },
    { timestamps: true },
  ),
);
export const Card = model(
  "Card",
  new Schema(
    {
      _id: String,
      shop: { type: String, ref: "Shop", default: null, index: true },
      enabled: { type: Boolean, default: true },
    },
    { timestamps: true },
  ),
);
export async function numbers(prefix, count) {
  const seq = await Counter.findByIdAndUpdate(
    prefix,
    { $inc: { value: count } },
    { returnDocument: "after", upsert: true },
  );
  return Array.from(
    { length: count },
    (_, i) => prefix + "-" + String(seq.value - count + i + 1).padStart(4, "0"),
  );
}
export function cardView(card) {
  const status = !card.enabled
    ? "Disabled"
    : card.shop
      ? "Active"
      : "Unassigned";
  return {
    ...card,
    status,
    url: process.env.PUBLIC_BASE_URL + "/r/" + card._id,
  };
}
