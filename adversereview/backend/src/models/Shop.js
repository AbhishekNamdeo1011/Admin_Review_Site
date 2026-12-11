import mongoose from "mongoose";
const { Schema, model } = mongoose;
export const Counter = model("Counter", new Schema({ _id: String, value: Number }));
export const Shop = model(
  "Shop",
  new Schema(
    {
      _id: String,
      name: String,
      address: String,
      owner: String,
      website: String,
      reviewUrl: { type: String, required: true, trim: true },
      deleting: { type: Boolean, default: false, select: false },
    },
    { timestamps: true },
  ),
);
