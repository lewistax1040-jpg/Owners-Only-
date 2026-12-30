"use client";

import { useState } from "react";

export default function PortalButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function openPortal() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/billing/portal", { method: "POST" });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Billing portal could not be opened.");
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Billing portal could not be opened.");
      setBusy(false);
    }
  }
  return <div>
    <button className="button" type="button" onClick={openPortal} disabled={busy}>
      {busy ? "Opening billing…" : "Manage subscription"}
    </button>
    {error && <p className="notice" role="alert">{error}</p>}
  </div>;
}
