import React, { useEffect, useState } from "react";

async function request(method, body, signal) {
  const response = await fetch("/api/invoice/client", {
    method, body: JSON.stringify(body), signal, cache: "no-store", keepalive: method === "PUT",
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) throw new Error("GSTIN storage unavailable");
  return response.json();
}

export const saveGST = record => request("PUT", record);

export function SavedGST({ clientName, onSelect }) {
  const [matches, setMatches] = useState([]);
  useEffect(() => {
    setMatches([]);
    if (!clientName.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await request("POST", { clientName }, controller.signal);
        if (!controller.signal.aborted) setMatches(result.clients);
      } catch {
        // Manual entry remains available when saved numbers are offline.
      }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [clientName]);
  if (!matches.length) return null;
  return (
    <div className="inv-saved">
      {matches.map(({ gstin, clientName: name }) => (
        <button type="button" key={gstin} className="st-btn" onClick={() => onSelect(gstin)}>
          Use {gstin} · {name}
        </button>
      ))}
    </div>
  );
}
