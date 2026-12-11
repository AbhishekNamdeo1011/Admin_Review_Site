import React, { useState } from "react";
export default function ShopForm({
  shop = {},
  onSave,
  label = "Save shop",
  busy,
}) {
  const [error, setError] = useState("");
  return (
    <form
      onInvalidCapture={(event) => {
        const input = event.target;
        if (input === event.currentTarget.querySelector(":invalid")) {
          setError(input.labels[0].textContent.trim() + " — " + input.validationMessage);
        }
      }}
      onInput={() => setError("")}
      onSubmit={(event) => {
        event.preventDefault();
        setError("");
        onSave(Object.fromEntries(new FormData(event.currentTarget)), setError);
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
      {error && <p className="notice" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? "Saving…" : label}</button>
    </form>
  );
}
