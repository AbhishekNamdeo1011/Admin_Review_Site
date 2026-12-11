import React, { useEffect, useState } from "react";
import { request, download } from "../api/client";
export default function Cards({ run, busy, notify }) {
  const [cards, setCards] = useState([]),
    [selected, select] = useState([]),
    [query, search] = useState("");
  const refresh = async () => setCards(await request("/cards"));
  useEffect(() => {
    run(refresh);
  }, []);
  function toggle(id) {
    select((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }
  const visible = cards.filter((card) =>
    card.number.includes(query.trim().toUpperCase()),
  );
  return (
    <>
      <h1>Cards</h1>
      <section className="tools">
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault();
            const count = Number(new FormData(e.currentTarget).get("count"));
            run(async () => {
              const created = await request("/cards", "POST", { count });
              select(created.map(card => card._id));
              await refresh();
              notify(created.length + " blank card(s) created and selected.");
            });
          }}
        >
          <label>
            Batch size
            <input
              name="count"
              type="number"
              min="1"
              max="100"
              defaultValue="1"
              required
            />
          </label>
          <button disabled={busy}>Create batch</button>
        </form>
        <label>
          Search by card number
          <input
            type="search"
            placeholder="AC-0001"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </section>
      <div className="sectionhead">
        <h2>
          Inventory <small>{cards.length}</small>
        </h2>
        <button
          className="secondary"
          disabled={busy || !selected.length}
          onClick={() =>
            run(async () => {
              download(
                await request("/cards/export", "POST", { ids: selected }),
                "review-cards.zip",
              );
              notify("ZIP ready for printing.");
            })
          }
        >
          Export ZIP ({selected.length})
        </button>
      </div>
      {visible.map((card) => (
        <article className="row" key={card._id}>
          <input
            className="check"
            type="checkbox"
            aria-label={"Select " + card.number}
            checked={selected.includes(card._id)}
            onChange={() => toggle(card._id)}
          />
          <a href={"/admin/cards/" + card._id}>
            <strong>{card.number}</strong>
            <span>
              {card.shop
                ? card.shop._id +
                  " · " +
                  card.shop.name +
                  " · " +
                  card.shop.address
                : "No shop assigned"}
            </span>
          </a>
          <em data-status={card.status}>{card.status}</em>
        </article>
      ))}
      {!visible.length && !busy && (
        <p>{query ? "No matching cards." : "Create your first batch above."}</p>
      )}
    </>
  );
}
