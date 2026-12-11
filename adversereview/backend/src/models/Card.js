import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
const { Schema, model } = mongoose;
export const Card = model(
  "Card",
  new Schema(
    {
      _id: { type: String, default: randomUUID },
      number: { type: String, required: true, immutable: true, unique: true },
      shop: { type: String, ref: "Shop", default: null, index: true },
      enabled: { type: Boolean, default: true },
    },
    { timestamps: true, autoIndex: false },
  ),
);
// Legacy cards keep their original _id. Only new cards use opaque record IDs.
export async function initializeCards() {
  await Card.init();
  const conflicts = await Card.collection.aggregate([
    { $group: { _id: { $ifNull: ["$number", "$_id"] }, ids: { $push: "$_id" }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();
  if (conflicts.length) 
    throw new Error("Conflicting printed card numbers: " + JSON.stringify(conflicts));
  await Card.collection.updateMany({ number: null }, [{ $set: { number: "$_id" } }]);
  await Card.createIndexes();
}
