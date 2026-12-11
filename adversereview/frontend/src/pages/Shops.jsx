import React, { useEffect, useState } from "react";
import { request } from "../api/client";
import ShopForm from "../components/ShopForm";
export default function Shops({ id, run, busy, notify }) {
  const [shops, setShops] = useState([]),
    [shop, setShop] = useState(null),
    [query, search] = useState("");
  const path = id ? "/shops/" + encodeURIComponent(id) : "/shops";
  useEffect(() => {
    if (id !== "new")
      run(async () => {
        const data = await request(path);
        id ? setShop(data) : setShops(data);
      });
  }, [id]);
  if (id)
    return (
      <>
        <a className="back" href="/admin/shops">
          ← Shops
        </a>
        <div className="eyebrow">{shop?._id || "Shop directory"}</div>
        <h1>{id === "new" ? "Add shop" : shop?.name}</h1>
        {(id === "new" || shop) && (
          <section>
            <ShopForm
              key={shop ? shop._id + shop.updatedAt : "new"}
              shop={shop || {}}
              label={id === "new" ? "Save shop" : "Update shop details"}
              busy={busy}
              onSave={(fields, showError) =>
                run(async () => {
                  if (id === "new") {
                    const saved = await request("/shops", "POST", fields);
                    location.assign("/admin/shops/" + saved._id + "?created=1");
                  } else {
                    setShop(await request(path, "PUT", fields));
                    notify(
                      "Shop saved. Assigned cards use the updated review link.",
                    );
                  }
                }, showError)
              }
            />
          </section>
        )}
        {shop && (
          <section>
            {new URLSearchParams(location.search).has("created") && (
              <p role="status">Shop created.</p>
            )}
            <h2>Assigned cards</h2>
            {shop.cards.length > 0 && (
              <p>Updating the review link changes the destination for every card listed here.</p>
            )}
            {shop.cards.map((c) => (
              <a className="row" key={c._id} href={"/admin/cards/" + c._id}>
                {c.number} · {c.enabled ? "Active" : "Disabled"}
              </a>
            ))}
            <p>
              {shop.cards.length
                ? "Unassign or reassign these cards before deleting the shop."
                : "No cards assigned."}
            </p>
            <button
              className="danger"
              disabled={busy || !!shop.cards.length}
              onClick={() => {
                if (confirm("Delete this shop?"))
                  run(async () => {
                    await request(path, "DELETE");
                    location.assign("/admin/shops");
                  });
              }}
            >
              Delete shop
            </button>
          </section>
        )}
      </>
    );
  const visible = shops.filter((s) =>
    [s._id, s.name, s.address, s.owner]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="sectionhead">
        <h1>Shops</h1>
        <a className="button" href="/admin/shops/new">
          Add shop
        </a>
      </div>
      <label>
        Search shops
        <input
          type="search"
          placeholder="Shop number, name or address"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <h2>
        Directory <small>{shops.length}</small>
      </h2>
      {visible.map((s) => (
        <a className="row" href={"/admin/shops/" + s._id} key={s._id}>
          <div>
            <strong>{s.name}</strong>
            <span>
              {s._id} · {s.address}
            </span>
          </div>
        </a>
      ))}
      {!visible.length && !busy && (
        <p>
          {query
            ? "No matching shops."
            : "Add your first shop to the directory."}
        </p>
      )}
    </>
  );
}
