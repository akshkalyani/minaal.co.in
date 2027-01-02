import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { indiaDate, withPoleCapacity } from "../features/inventory/inventoryDetails";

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

export function InventoryProvider({ children, dashboard }) {
  const [records, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [today, setToday] = useState(indiaDate);
  const sites = useMemo(() => records.map(site => withPoleCapacity(site, today)), [records, today]);
  const pending = useRef(null);

  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setError("");
    try {
      const data = await request(dashboard ? "list?view=dashboard" : "list", "GET", null, controller.signal);
      if (!controller.signal.aborted) setSites(data.hoardings);
    } catch (err) {
      if (!controller.signal.aborted) {
        setSites([]);
        setError(err.message);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [dashboard]);

  useEffect(() => {
    refresh();
    return () => pending.current?.abort();
  }, [refresh]);

  useEffect(() => {
    const checkDate = () => setToday(indiaDate());
    const timer = setInterval(checkDate, 60000);
    window.addEventListener("focus", checkDate);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", checkDate);
    };
  }, []);

  const saveSite = useCallback(async (site) => {
    const data = await request("one", site._id ? "PUT" : "POST", site);
    setSites((prev) => [...prev.filter((s) => s._id !== data.site._id), data.site]
      .sort((a, b) => a.address.localeCompare(b.address)));
  }, []);

  const removeSite = useCallback(async ({ _id, updatedAt }) => {
    await request("one", "DELETE", { _id, updatedAt });
    setSites((prev) => prev.filter((s) => s._id !== _id));
  }, []);

  const saveCampaign = useCallback(async (campaign) => {
    await request("campaign", campaign.original ? "PUT" : "POST", campaign);
    await refresh();
  }, [refresh]);

  const importSites = useCallback(async (hoardings) => {
    const result = await request("upload", "POST", { hoardings });
    await refresh();
    return result;
  }, [refresh]);

  return (
    <InventoryContext.Provider value={{ sites, today, loading, error, refresh, saveCampaign, saveSite, removeSite, importSites }}>
      {children}
    </InventoryContext.Provider>
  );
}
