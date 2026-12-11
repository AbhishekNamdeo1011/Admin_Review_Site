import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { request } from "./api/client";
import Cards from "./pages/Cards";
import CardSetup from "./pages/CardSetup";
import Shops from "./pages/Shops";
import Login from "./pages/Login";
import "./style.css";

function App() {
  const running = useRef(false);
  const [auth, setAuth] = useState(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const parts = location.pathname.split("/");
  const shopScreen = parts[2] === "shops",
    id = parts[3];
  useEffect(() => {
    const out = () => setAuth(false);
    window.addEventListener("signedout", out);
    const refreshRestoredPage = (event) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("pageshow", refreshRestoredPage);
    request("/session")
      .then(() => setAuth(true))
      .catch((error) => {
        setAuth(false);
        if (error.message !== "Sign in to continue.") setMessage(error.message);
      });
    return () => {
      window.removeEventListener("signedout", out);
      window.removeEventListener("pageshow", refreshRestoredPage);
    };
  }, []);
  async function run(action, onError = setMessage) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      onError(error.message);
    } finally {
      running.current = false;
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
          <Login run={run} busy={busy} onLogin={() => setAuth(true)} />
        ) : shopScreen ? (
          <Shops key={id || "directory"} {...props} />
        ) : id ? (
          <CardSetup key={id} {...props} />
        ) : (
          <Cards {...props} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
