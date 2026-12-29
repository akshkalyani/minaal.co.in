import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  MdAdd,
  MdClose,
  MdDownload,
  MdOutlineDelete,
  MdOutlineEdit,
  MdOutlineFileUpload,
  MdOutlineInventory2,
  MdRefresh,
  MdSearch,
  MdWbSunny,
} from "react-icons/md";
import { useNavActions } from "../../context/NavActionsContext";
import { useInventory } from "../../context/InventoryContext";
import { SITE_LIST } from "../../../shared/data/siteList";
import InventoryDialog from "./InventoryDialog";
import { downloadInventorySheet } from "./inventorySheet";

const filters = {
  "All sites": () => true,
  Hoardings: (site) => !site.isKiosk,
  Kiosks: (site) => site.isKiosk,
  Backlit: (site) => site.backlit,
};

function SiteTable({ sites, onAction }) {
  return (
    <table className="iv-table" aria-label="Site inventory">
      <thead>
        <tr>
          <th>Site address</th>
          <th>Type</th>
          <th>Size or quantity</th>
          <th>Backlit</th>
          <th className="iv-actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        {sites.map((site) => (
          <tr key={site._id}>
            <td>
              <div className="iv-addr">{site.address}</div>
              {site.label && site.label !== site.address && (
                <div className="iv-label">{site.label}</div>
              )}
            </td>
            <td>
              <span className={`iv-tag${site.isKiosk ? " iv-tag--kiosk" : ""}`}>
                {site.isKiosk ? "Kiosk" : "Hoarding"}
              </span>
            </td>
            <td className="iv-size">
              {site.isKiosk
                ? `${site.poles} poles · ${site.displays} displays`
                : `${site.widthFt} × ${site.heightFt} ft`}
            </td>
            <td>
              {site.backlit ? (
                <span className="iv-lit">
                  <MdWbSunny size={16} /> Yes
                </span>
              ) : (
                <span className="iv-muted">No</span>
              )}
            </td>
            <td className="iv-actions">
              <button
                className="iv-link"
                type="button"
                aria-label={`Edit ${site.address}`}
                onClick={() => onAction({ mode: "edit", site })}
              >
                <MdOutlineEdit size={16} /> Edit
              </button>
              <button
                className="iv-icon iv-del"
                type="button"
                title="Remove site"
                aria-label={`Remove ${site.address}`}
                onClick={() => onAction({ mode: "remove", site })}
              >
                <MdOutlineDelete size={19} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EmptyInventory({ onAction }) {
  const { refresh } = useInventory();
  return (
    <div className="iv-empty">
      <MdOutlineInventory2 size={34} />
      <h2>Add your first sites</h2>
      <p>
        Start with Minaal’s existing list, add one site or import an Excel file.
      </p>
      <div className="iv-tools">
        <button
          className="st-btn st-btn--gold iv-primary"
          type="button"
          onClick={() =>
            onAction({
              mode: "import",
              rows: SITE_LIST.map((site) => ({
                ...site,
                label: site.label.startsWith(site.address + " — ")
                  ? ""
                  : site.label,
              })),
            })
          }
        >
          Use {SITE_LIST.length} existing sites
        </button>
        <button
          className="st-btn"
          type="button"
          onClick={() => onAction({ mode: "add" })}
        >
          <MdAdd size={17} /> Add site
        </button>
        <button className="iv-link" type="button" onClick={refresh}>
          <MdRefresh size={17} /> Refresh
        </button>
      </div>
    </div>
  );
}

export default function InventoryManager() {
  const { sites, loading, error, refresh } = useInventory();
  const setNavSlot = useNavActions();
  const [dialog, setDialog] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All sites");
  const [notice, setNotice] = useState("");
  const addRef = useRef(null);
  addRef.current = () => setDialog({ mode: "add" });
  const unavailable = loading || !!error;

  useEffect(() => {
    setNavSlot(
      <button
        className="st-btn st-btn--gold iv-primary"
        type="button"
        disabled={unavailable}
        onClick={() => addRef.current?.()}
      >
        <MdAdd size={18} /> Add site
      </button>,
    );
    return () => setNavSlot(null);
  }, [setNavSlot, unavailable]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const clearFilters = useCallback(() => {
    setFilter("All sites");
    setQuery("");
  }, []);

  const onSaved = (message) => {
    if (dialog.mode === "add" || dialog.mode === "import") clearFilters();
    setNotice(message);
    setDialog(null);
  };

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return sites.filter((site) => {
      if (!filters[filter](site)) return false;
      const text = `${site.address} ${site.label || ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [sites, filter, query]);

  return (
    <div className="st-page iv-page">
      <div className="iv-heading">
        <div>
          <h1 className="st-page__title">Site inventory</h1>
          <p className="st-page__sub">
            Shared by your team for proposals and invoices.
          </p>
        </div>
        <div className="iv-tools">
          {sites.length > 0 && (
            <button
              className="st-btn"
              type="button"
              disabled={unavailable}
              onClick={() =>
                downloadInventorySheet(sites).catch(() =>
                  setNotice("Couldn’t export the list. Please try again."),
                )
              }
            >
              <MdDownload size={18} /> Export all
            </button>
          )}
          <button
            className="st-btn"
            type="button"
            disabled={unavailable}
            onClick={() => setDialog({ mode: "import" })}
          >
            <MdOutlineFileUpload size={18} /> Import Excel
          </button>
        </div>
      </div>
      <section
        className="iv-panel"
        aria-label="Inventory list"
        aria-busy={loading}
      >
        {!unavailable && sites.length > 0 && (
          <div className="iv-toolbar">
            <div className="iv-filters" role="group" aria-label="Filter sites">
              {Object.entries(filters).map(([name, matches]) => (
                <button
                  type="button"
                  key={name}
                  onClick={() => setFilter(name)}
                  aria-pressed={filter === name}
                >
                  {name} <span>{sites.filter(matches).length}</span>
                </button>
              ))}
            </div>
            <div className="iv-tools">
              <label className="iv-search">
                <MdSearch size={20} />
                <input
                  className="st-field__input"
                  type="search"
                  aria-label="Search by address or name"
                  placeholder="Search address or name"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <button
                className="iv-icon"
                type="button"
                onClick={refresh}
                aria-label="Refresh sites"
                title="Refresh sites"
              >
                <MdRefresh size={21} />
              </button>
            </div>
          </div>
        )}
        {loading ? (
          <div className="iv-empty" role="status">
            <span className="st-spinner" /> Loading sites…
          </div>
        ) : error ? (
          <div className="iv-empty">
            <p role="alert">{error}</p>
            <button className="st-btn" type="button" onClick={refresh}>
              Try again
            </button>
          </div>
        ) : !sites.length ? (
          <EmptyInventory onAction={setDialog} />
        ) : !filtered.length ? (
          <div className="iv-empty">
            No sites match your search or filter.
            <button className="st-btn" type="button" onClick={clearFilters}>
              Show all sites
            </button>
          </div>
        ) : (
          <SiteTable sites={filtered} onAction={setDialog} />
        )}
      </section>
      {notice && !dialog && (
        <div className="iv-notice" role="status">
          {notice}
          <button
            className="iv-icon"
            type="button"
            aria-label="Dismiss"
            onClick={() => setNotice("")}
          >
            <MdClose size={16} />
          </button>
        </div>
      )}
      {dialog && (
        <InventoryDialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
