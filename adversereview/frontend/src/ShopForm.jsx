import React from "react";
export default function ShopForm({
  shop = {},
  onSave,
  label = "Save shop",
  busy,
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(Object.fromEntries(new FormData(event.currentTarget)));
      }}
    >
      {[
        ["name", "Shop name"],
        ["address", "Address"],
        ["owner", "Client / owner (optional)"],
        ["reviewUrl", "Google review URL"],
        ["website", "Client website (optional)"],
      ].map(([key, title]) => (
        <label key={key}>
          {title}
          <input
            name={key}
            required={["name", "address", "reviewUrl"].includes(key)}
            type={["reviewUrl", "website"].includes(key) ? "url" : "text"}
            maxLength={2048}
            defaultValue={shop[key] || ""}
          />
        </label>
      ))}
      <button disabled={busy}>{label}</button>
    </form>
  );
}
