import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

const InventoryContext = createContext(null);
export const useInventory = () => useContext(InventoryContext);

async function request(path, method, body, signal) {
  const response = await fetch(`/api/inventory/${path}`, {
    method,
    signal,
    cache: "no-store",
    ...(body && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => null);
  if (response?.status === 401) {
    throw new Error("Your session has ended. Please sign in again.");
  }
  const data = await response?.json().catch(() => null);
  if (!response?.ok || !data?.ok) {
    throw new Error(data?.error || "We couldn’t reach the inventory. Please try again.");
  }
  return data;
}

export function InventoryProvider({ children }) {
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pending = useRef(null);

  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError("");
    try {
      const data = await request("list", "GET", null, controller.signal);
      if (!controller.signal.aborted) setSites(data.hoardings);
    } catch (err) {
      if (!controller.signal.aborted) {
        setSites([]);
        setError(err.message);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    return () => pending.current?.abort();
  }, [refresh]);

  const saveSite = useCallback(async (site) => {
    const data = await request("one", site._id ? "PUT" : "POST", site);
    setSites((prev) => [...prev.filter((s) => s._id !== data.site._id), data.site]
      .sort((a, b) => a.address.localeCompare(b.address)));
  }, []);

  const removeSite = useCallback(async ({ _id, updatedAt }) => {
    await request("one", "DELETE", { _id, updatedAt });
    setSites((prev) => prev.filter((s) => s._id !== _id));
  }, []);

  const importSites = useCallback(async (hoardings) => {
    const result = await request("upload", "POST", { hoardings });
    await refresh();
    return result;
  }, [refresh]);

  return (
    <InventoryContext.Provider value={{ sites, loading, error, refresh, saveSite, removeSite, importSites }}>
      {children}
    </InventoryContext.Provider>
  );
}
