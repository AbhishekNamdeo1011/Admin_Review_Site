import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { request } from "./api";
import Cards from "./Cards";
import CardSetup from "./CardSetup";
import Shops from "./Shops";
import "./style.css";

function App() {
  const [auth, setAuth] = useState(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const parts = location.pathname.split("/");
  const shopScreen = parts[2] === "shops",
    id = parts[3];
  useEffect(() => {
    const out = () => setAuth(false);
    window.addEventListener("signedout", out);
    request("/session")
      .then(() => setAuth(true))
      .catch((error) => {
        setAuth(false);
        if (error.message !== "Sign in to continue.") setMessage(error.message);
      });
    return () => window.removeEventListener("signedout", out);
  }, []);
  async function run(action) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  const props = { run, busy, notify: setMessage, id };
  return (
    <>
      <header>
        <div className="brand">
          <b className="mark" aria-hidden="true">
            A
          </b>
          <span>Adverse Creation</span>
        </div>
        {auth && (
          <button
            className="quiet"
            onClick={() =>
              run(async () => {
                await request("/logout", "POST");
                setAuth(false);
              })
            }
          >
            Sign out
          </button>
        )}
      </header>
      {auth && (
        <nav>
          <a className={!shopScreen ? "current" : ""} href="/admin">
            Cards
          </a>
          <a className={shopScreen ? "current" : ""} href="/admin/shops">
            Shops
          </a>
        </nav>
      )}
      <main>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {auth === null ? (
          <p>Loading…</p>
        ) : !auth ? (
          <section className="login">
            <div className="eyebrow">Agency workspace</div>
            <h1>Adverse Card Manager</h1>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const password = new FormData(e.currentTarget).get("password");
                run(async () => {
                  await request("/login", "POST", { password });
                  setAuth(true);
                });
              }}
            >
              <label>
                Admin password
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                />
              </label>
              <button disabled={busy}>Sign in</button>
            </form>
          </section>
        ) : shopScreen ? (
          <Shops {...props} />
        ) : id ? (
          <CardSetup {...props} />
        ) : (
          <Cards {...props} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
