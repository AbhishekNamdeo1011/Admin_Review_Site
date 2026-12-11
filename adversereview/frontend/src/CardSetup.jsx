import React, { useEffect, useState } from "react";
import { request } from "./api";
import ShopForm from "./ShopForm";
export default function CardSetup({ id, run, busy, notify }) {
  const path = "/cards/" + encodeURIComponent(id);
  const [card, setCard] = useState(),
    [shops, setShops] = useState([]),
    [choice, choose] = useState(""),
    [adding, add] = useState(false);
  useEffect(() => {
    run(async () => {
      const [item, list] = await Promise.all([
        request(path),
        request("/shops"),
      ]);
      setCard(item);
      choose(item.shop?._id || "");
      setShops(list);
    });
  }, [id]);
  if (!card) return <a href="/admin">Back to cards</a>;
  const confirmChange = () =>
    card.status !== "Active" ||
    confirm("Change the destination of this active printed card?");
  async function update(changes) {
    const saved = await request(path, "PATCH", changes);
    setCard(saved);
    choose(saved.shop?._id || "");
    notify("Card updated.");
  }
  return (
    <>
      <a className="back" href="/admin">
        ← Cards
      </a>
      <div className="eyebrow">Card setup</div>
      <div className="sectionhead">
        <h1>{id}</h1>
        <em data-status={card.status}>{card.status}</em>
      </div>
      {card.createdAt && (
        <p>Card created <time dateTime={card.createdAt}>{new Date(card.createdAt).toLocaleString()}</time></p>
      )}
      <section>
        <h2>Shop assignment</h2>
        {card.shop && (
          <p>
            {card.shop._id} · {card.shop.name}
            <br />
            {card.shop.address}
            <br />
            Google review link: <a href={card.shop.reviewUrl}>{card.shop.reviewUrl}</a>
            <br />
            <a href={"/admin/shops/" + card.shop._id}>Edit shop details and review link</a>
          </p>
        )}
        <div className="actions">
          <button
            className={!adding ? "" : "secondary"}
            onClick={() => add(false)}
          >
            Select existing shop
          </button>
          <button
            className={adding ? "" : "secondary"}
            onClick={() => add(true)}
          >
            Add new shop
          </button>
        </div>
        {adding ? (
          <ShopForm
            busy={busy}
            label="Save shop and assign"
            onSave={(fields) =>
              run(async () => {
                if (!confirmChange()) return;
                const shop = await request("/shops", "POST", fields);
                setShops((prev) => [shop, ...prev]);
                choose(shop._id);
                add(false);
                try {
                  await update({ shop: shop._id });
                } catch (error) {
                  throw new Error(
                    "Shop saved as " +
                      shop._id +
                      ". Retry with Save assignment. " +
                      error.message,
                  );
                }
              })
            }
          />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (choice !== (card.shop?._id || "") && confirmChange())
                run(() => update({ shop: choice || null }));
            }}
          >
            <label>
              Shop
              <select value={choice} onChange={(e) => choose(e.target.value)}>
                <option value="">Unassigned</option>
                {shops.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s._id} · {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={busy || choice === (card.shop?._id || "")}>
              Save assignment
            </button>
          </form>
        )}
      </section>
      <section>
        <h2>QR &amp; NFC</h2>
        <p className="url">{card.url}</p>
        <div className="actions">
          <a className="button" href={"/api" + path + "/qr"} download>
            Download QR
          </a>
          <button
            className="secondary"
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(card.url);
                notify("NFC URL copied.");
              })
            }
          >
            Copy NFC URL
          </button>
          <a
            className="button secondary"
            href={card.url}
            target="_blank"
            rel="noreferrer"
          >
            Test card ↗
          </a>
        </div>
        <p>Write this URL as a URL record in your phone’s NFC-writing app.</p>
      </section>
      <section>
        <h2>Card controls</h2>
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => run(() => update({ enabled: !card.enabled }))}
          >
            {card.enabled ? "Disable" : "Enable"} card
          </button>
          <button
            className="danger"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Delete " +
                    id +
                    "? This permanently stops its printed URL from working.",
                )
              )
                run(async () => {
                  await request(path, "DELETE");
                  location.assign("/admin");
                });
            }}
          >
            Delete card
          </button>
        </div>
      </section>
    </>
  );
}
