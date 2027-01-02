import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "react-router-dom";
import {
  MdAdd, MdExpandLess, MdExpandMore, MdOutlineCampaign, MdOutlineDvr, MdViewWeek, MdMoreHoriz,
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
import CampaignWizard from "../dashboard/CampaignWizard";
import { campaignsFor } from "../dashboard/campaigns";
import InventoryDialog from "./InventoryDialog";
import { downloadInventorySheet } from "./inventorySheet";
import {
  filterByStatus, formatDate, money, monthlyPaise, siteStatus, statusFilters, updatedTime,
} from "./inventoryDetails";

const filters = {
  "All sites": () => true,
  Hoardings: (site) => !site.isKiosk,
  Kiosks: (site) => site.isKiosk,
  Backlit: (site) => site.backlit,
};

function SiteRow({ site, onAction }) {
  const { today } = useInventory();
  const [open, setOpen] = useState(false);
  const { booking, address, isKiosk, allocations = [] } = site;
  const status = siteStatus(site, today);
  const free = allocations.length > 0 || !booking && (!site.availability || site.availability === "available");
  const title = booking?.campaignName || booking?.clientName;
  const size = isKiosk ? `${site.poles} poles · ${site.displays} displays` : `${site.widthFt} × ${site.heightFt} ft`;
  const Icon = isKiosk ? MdViewWeek : MdOutlineDvr;
  const badge = status === "review" ? "Review now" : booking?.startDate > today ? "Scheduled"
    : statusFilters[status] || "Not set";
  const expand = () => setOpen(value => !value);
  const edit = () => onAction({ mode: "edit", site });
  return (
    <>
      <tr className="iv-site" data-expanded={open}>
        <td>
          <button type="button" className="iv-identity" onClick={expand} aria-expanded={open}>
            <span className={isKiosk ? "iv-symbol iv-kiosk" : "iv-symbol"}><Icon size={23} /></span>
            <span>
              <strong>{address}</strong>
              <span className="iv-label">
                {isKiosk ? "Kiosk" : "Hoarding"} · {size}
                {site.backlit && <span className="iv-light"> <MdWbSunny /> Backlit</span>}
              </span>
            </span>
          </button>
        </td>
        <td>
          <span className={`iv-status iv-status--${status}`}>{badge}</span>
          {allocations.length > 0 && <div className="iv-capacity">
            <strong>{site.free} of {site.poles} free</strong>
            <meter min="0" max={site.poles} value={site.poles - site.free} aria-label="Booked poles" />
            {site.nextAvailable && <small>+{site.released} on {formatDate(site.nextAvailable)}</small>}
          </div>}
          {!allocations.length && site.nextAvailable && <div className="iv-label">{status === "review" ? "Due" : "Free"} {formatDate(site.nextAvailable)}</div>}
        </td>
        <td className="iv-cost">
          {site.price == null ? <span className="iv-muted">Not set</span> : <strong>{money(monthlyPaise(site))}</strong>}
          {site.price != null && isKiosk && site.priceUnit && site.priceUnit !== "site" && (
            <div className="iv-label">{money(site.price * 100)} / {site.priceUnit}</div>
          )}
        </td>
        <td className="iv-campaign">
          {booking || free ? (
            <button type="button" className="iv-book" onClick={() => onAction({ mode: "campaign", site })}
              aria-label={booking ? `Edit campaign ${title} for ${address}` : `Book ${address}`}>
              {booking ? <MdOutlineCampaign size={19} /> : <MdAdd size={17} />}
              <span>{title || (isKiosk ? (site.free === 0 ? "Check dates" : "Book poles") : "Book site")}</span>
            </button>
          ) : site.availability === "booked" ? <button className="iv-link" onClick={edit}>Add details</button> : "—"}
        </td>
        <td className="iv-actions">
          <button className="iv-icon iv-edit" type="button" aria-label={`Edit site ${address}`} title="Edit site" onClick={edit}>
            <MdOutlineEdit size={19} />
          </button>
          <button className="iv-icon" type="button" aria-label={`Details for ${address}`} title="Site details"
            aria-expanded={open} onClick={expand}>
            {open ? <MdExpandLess size={23} /> : <MdExpandMore size={23} />}
          </button>
        </td>
      </tr>
      {open && <tr className="iv-details">
        <td colSpan={5}>
          {allocations.length > 0 && <div className="iv-allocations">
            <strong>{site.poles - site.free} poles booked today · {site.free} free</strong>
            {allocations.map(b => (
              <button key={b.campaignId} type="button"
                onClick={() => onAction({ mode: "campaign", site, allocation: b })}>
                <span><strong>{b.clientName} · {b.poles} poles</strong>
                  <small>{b.campaignName} · {formatDate(b.startDate)} – {formatDate(b.endDate)}</small>
                </span>
                <strong>{money(Math.round(b.bookedPrice * 100))}</strong><MdOutlineEdit />
              </button>
            ))}
          </div>}
          <div className="iv-more">
            {site.label && site.label !== address && <div><small>Site name</small>{site.label}</div>}
            {booking && <>
              <div><small>Client</small>{booking.clientName}</div>
              <div><small>Booking period</small>{formatDate(booking.startDate)} – {formatDate(booking.endDate)}</div>
              <div><small>Booked total</small>{money(Math.round(booking.bookedPrice * 100))}</div>
            </>}
            <div><small>Updated by</small>{site.updatedBy || "Not recorded"}
              {site.updatedAt && <small>{updatedTime(site.updatedAt)}</small>}
            </div>
            {!allocations.length && <button className="iv-link iv-del" type="button" onClick={() => onAction({ mode: "remove", site })}>
              <MdOutlineDelete size={18} /> Remove site
            </button>}
          </div>
        </td>
      </tr>}
    </>
  );
}

function SiteTable({ sites, onAction }) {
  return (
    <table className="iv-table" aria-label="Site inventory">
      <thead>
        <tr>
          <th>Site</th><th>Availability</th><th>Monthly price</th><th>Campaign</th><th className="iv-actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        {sites.map(site => <SiteRow key={site._id} site={site} onAction={onAction} />)}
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
  const tools = useRef(null);
  useEffect(() => {
    const closeMenu = event => {
      if (tools.current && !tools.current.contains(event.target)) tools.current.open = false;
    };
    document.addEventListener("pointerdown", closeMenu);
    return () => document.removeEventListener("pointerdown", closeMenu);
  }, []);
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

  const selectedBooking = dialog?.allocation || dialog?.site?.booking;
  const current = dialog?.mode === "campaign" && selectedBooking
    ? campaignsFor(sites).find(group => group.members.some(member => member.booking === selectedBooking)) : null;
  const partial = filterByStatus(sites, "partial", today).length;
  const matching = useMemo(() => filterByStatus(sites, status, today), [sites, status, today]);
  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return matching.filter((site) => {
      if (!filters[filter](site)) return false;
      const bookings = site.allocations?.length ? site.allocations : [site.booking];
      const text = [site.address, site.label, ...bookings.flatMap(b => [b?.clientName, b?.campaignName])].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [matching, filter, query]);

  return (
    <div className="st-page iv-page">
      <div className="iv-heading">
        <div>
          <h1 className="st-page__title">Site inventory</h1>
          <p className="st-page__sub">
            {loading ? "Loading…" : <>
              {sites.length} {sites.length === 1 ? "site" : "sites"} · {filterByStatus(sites, "empty", today).length} fully free
              {partial > 0 && ` · ${partial} partly booked`} · {filterByStatus(sites, "full", today).length} fully booked
            </>}
          </p>
        </div>
        <div className="iv-tools">
          <button type="button" className="st-btn st-btn--gold" disabled={unavailable || !sites.length}
            onClick={() => setDialog({ mode: "campaign" })}>
            <MdOutlineCampaign size={20} /> New campaign
          </button>
          <details className="iv-options" ref={tools}
            onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}
            onKeyDown={e => { if (e.key === "Escape") tools.current.open = false; }}>
            <summary className="st-btn" aria-label="Inventory tools"><MdMoreHoriz size={20} /></summary>
            <div onClick={() => { tools.current.open = false; }}>
              <button className="iv-link" type="button" disabled={unavailable}
                onClick={() => setDialog({ mode: "import" })}>
                <MdOutlineFileUpload size={18} /> Import Excel
              </button>
              <button className="iv-link" type="button" disabled={unavailable || !sites.length}
                onClick={() => downloadInventorySheet(sites).catch(() => setNotice("Couldn’t export the list. Please try again."))}>
                <MdDownload size={18} /> Export all
              </button>
              <button className="iv-link" type="button" disabled={loading} onClick={refresh}>
                <MdRefresh size={18} /> Refresh sites
              </button>
            </div>
          </details>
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
                  aria-label="Search by site, client or campaign"
                  placeholder="Search sites"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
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
      {dialog?.mode === "campaign" ? (
        <CampaignWizard campaign={current} initialSite={current ? null : dialog.site}
          close={() => setDialog(null)} saved={onSaved} />
      ) : dialog && (
        <InventoryDialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
