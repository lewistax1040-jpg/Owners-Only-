"use client";

import { useState } from "react";

export default function CheckoutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function startCheckout() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Checkout could not be started.");
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout could not be started.");
      setBusy(false);
    }
  }
  return <div>
    <button className="button" type="button" onClick={startCheckout} disabled={busy}>
      {busy ? "Opening secure checkout…" : "Subscribe — $29/month"}
    </button>
    {error && <p className="notice" role="alert">{error}</p>}
  </div>;
}
