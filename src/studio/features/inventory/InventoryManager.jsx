import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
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
import {
  filterByStatus, formatDate, money, monthlyPaise, siteStatus, statuses, statusFilters, updatedTime,
} from "./inventoryDetails";

const filters = {
  "All sites": () => true,
  Hoardings: (site) => !site.isKiosk,
  Kiosks: (site) => site.isKiosk,
  Backlit: (site) => site.backlit,
};

function SiteTable({ sites, onAction }) {
  const { today } = useInventory();
  return (
    <table className="iv-table" aria-label="Site inventory">
      <thead>
        <tr>
          <th>Site address</th>
          <th>Site details</th>
          <th>Monthly price</th>
          <th>Availability</th>
          <th>Next available</th>
          <th>Updated by</th>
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
              {site.booking && (
                <div className="iv-client">
                  <strong>{site.booking.clientName}</strong> · {money(site.booking.bookedPrice * 100)} total
                  <div className="iv-label">{formatDate(site.booking.startDate)} – {formatDate(site.booking.endDate)}</div>
                </div>
              )}
            </td>
            <td data-label="Site details">
              <span className="iv-lit">
                <span className={`iv-tag${site.isKiosk ? " iv-tag--kiosk" : ""}`}>
                  {site.isKiosk ? "Kiosk" : "Hoarding"}
                </span>
                {site.backlit && <><MdWbSunny size={15} /> Backlit</>}
              </span>
              <div className="iv-label iv-size">
                {site.isKiosk
                  ? `${site.poles} poles · ${site.displays} displays`
                  : `${site.widthFt} × ${site.heightFt} ft`}
              </div>
            </td>
            <td data-label="Monthly price">
              {site.price == null ? <span className="iv-muted">Not set</span> : (
                <strong>{money(monthlyPaise(site))}</strong>
              )}
              {site.price != null && site.isKiosk && site.priceUnit && site.priceUnit !== "site" && (
                <div className="iv-label">{money(site.price * 100)} / {site.priceUnit}</div>
              )}
            </td>
            <td data-label="Availability">
              <span className={`iv-status iv-status--${siteStatus(site, today)}`}>
                {statuses[site.availability] || "Not set"}
              </span>
              {siteStatus(site, today) === "review" && <div className="iv-review">Review now</div>}
              {site.booking?.startDate > today && <div className="iv-label">Scheduled</div>}
              {site.availability === "booked" && !site.booking && <div className="iv-review">Add details</div>}
            </td>
            <td data-label="Next available">
              {site.availability === "available" ? "Now" : site.nextAvailable ? formatDate(site.nextAvailable) : "—"}
            </td>
            <td data-label="Updated by">
              {site.updatedBy || <span className="iv-muted">Not recorded</span>}
              <div className="iv-label">{updatedTime(site.updatedAt)}</div>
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
  const { sites, today, loading, error, refresh } = useInventory();
  const [params, setParams] = useSearchParams();
  const status = Object.hasOwn(statusFilters, params.get("status")) ? params.get("status") : "";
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
    setParams({}, { replace: true });
  }, [setParams]);

  const onSaved = (message) => {
    if (dialog.mode === "add" || dialog.mode === "import") clearFilters();
    setNotice(message);
    setDialog(null);
  };

  const matching = useMemo(() => filterByStatus(sites, status, today), [sites, status, today]);
  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return matching.filter((site) => {
      if (!filters[filter](site)) return false;
      const text = `${site.address} ${site.label || ""} ${site.booking?.clientName || ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [matching, filter, query]);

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
                  {name} <span>{matching.filter(matches).length}</span>
                </button>
              ))}
            </div>
            <div className="iv-tools">
              <select
                className="st-field__select iv-status-filter" aria-label="Filter by availability or price"
                value={status} onChange={(event) => setParams(event.target.value ? { status: event.target.value } : {})}
              >
                <option value="">All statuses</option>
                {Object.entries(statusFilters).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              <label className="iv-search">
                <MdSearch size={20} />
                <input
                  className="st-field__input"
                  type="search"
                  aria-label="Search by address, site or client"
                  placeholder="Search site or client"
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
