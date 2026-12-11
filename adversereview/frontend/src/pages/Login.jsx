import React from "react";
import { request } from "../api/client";

export default function Login({ run, busy, onLogin }) {
  return (
    <section className="login">
      <div className="eyebrow">Agency workspace</div>
      <h1>Adverse Card Manager</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const password = new FormData(e.currentTarget).get("password");
          run(async () => {
            await request("/login", "POST", { password });
            onLogin();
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
  );
}
