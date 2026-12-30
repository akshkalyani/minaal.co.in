import React, { useEffect, useState } from "react";
import { Link, Navigate, useOutletContext } from "react-router-dom";
import {
  MdArrowForward, MdChevronLeft, MdChevronRight, MdOutlineCalendarToday, MdOutlineCheckCircle,
  MdOutlineEdit, MdOutlineInventory2, MdOutlinePayments, MdRefresh, MdSearch, MdTrendingUp,
} from "react-icons/md";
import { useInventory } from "../../context/InventoryContext";
import { useIsMobile } from "../../../shared/hooks/useMediaQuery";
import { useNavActions } from "../../context/NavActionsContext";
import { studioPath } from "../../studioPaths";
import InventoryDialog from "../inventory/InventoryDialog";
import {
  bookedValue, filterByStatus, formatDate, money, monthlyValue, statuses, statusFilters, updatedTime,
} from "../inventory/inventoryDetails";

const inventory = (filter) => studioPath("inventory") + (filter ? `?status=${filter}` : "");
const groups = ["booked", "available", "hold", "unavailable", "review", "unknown"];

function Metric({ icon: Icon, title, value, detail, filter }) {
  return (
    <Link to={inventory(filter)} className="iv-panel db-metric">
      <span><Icon size={18} />{title}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </Link>
  );
}

function RateMetric({ sites, title, filter, icon }) {
  const booked = filter === "booked";
  const { count, value } = booked ? bookedValue(sites) : monthlyValue(sites);
  const coverage = count === sites.length ? `${count} priced` : `${count} of ${sites.length} priced`;
  return (
    <Metric icon={icon} title={title} filter={filter} value={money(value)}
      detail={sites.length ? `${booked ? "Full bookings" : "Per month"} · ${coverage}` : "No sites in this group"} />
  );
}

function Availability({ byStatus, sites }) {
  const total = sites.length;
  const kiosks = sites.filter((site) => site.isKiosk);
  const count = (key) => kiosks.every((site) => Number(site[key]) > 0)
    ? kiosks.reduce((sum, site) => sum + Number(site[key]), 0).toLocaleString("en-IN")
    : "—";
  let offset = 0;
  const segments = groups.map((key) => {
    const start = offset;
    offset += (100 * byStatus[key].length) / total;
    return `var(--iv-${key}) ${start}% ${offset}%`;
  });
  const unknown = byStatus.unknown.length + byStatus.review.length;
  return (
    <section className="iv-panel db-panel">
      <h2>Site availability</h2>
      <div className="db-breakdown">
        <div className="db-chart" style={{ background: `conic-gradient(${segments.join(",")})` }}>
          <div>
            <strong>{unknown === total ? "—" : Math.round(100 * byStatus.booked.length / total) + "%"}</strong>
            <span>Booked</span>
          </div>
        </div>
        <div className="db-legend">
          {groups.map((key) => (
            <Link to={inventory(key)} key={key}>
              <i style={{ background: `var(--iv-${key})` }} />
              {statusFilters[key]} <strong>{byStatus[key].length}</strong>
            </Link>
          ))}
        </div>
      </div>
      <p className="db-caption">
        {sites.filter((site) => site.backlit).length} backlit sites
        {kiosks.length > 0 && ` · ${count("poles")} kiosk poles · ${count("displays")} displays`}
      </p>
    </section>
  );
}

function FollowUp({ byStatus }) {
  return (
    <section className="iv-panel db-panel">
      <h2>Needs attention</h2>
      {[
        ["review", "Check sites due today or earlier"],
        ["incomplete", "Complete booking details"],
        ["unknown", "Set availability"],
        ["unpriced", "Add missing prices"],
      ].map(([key, title]) => (
        <Link className="db-follow" to={inventory(key)} key={key}>
          {title}
          <strong className={byStatus[key].length ? "db-count" : ""}>{byStatus[key].length}</strong>
          <MdChevronRight size={18} />
        </Link>
      ))}
      <p className="db-caption">When a date arrives, confirm the site is free or extend the booking.</p>
    </section>
  );
}

function SiteList({ sites, recent, onEdit }) {
  return (
    <div className="db-list">
      {sites.slice(0, 4).map((site) => (
        <button type="button" key={site._id} onClick={() => onEdit(site)} className="db-row"
          aria-label={`Edit ${site.address}`}>
          {!recent && (
            <time dateTime={site.nextAvailable}>
              <strong>{formatDate(site.nextAvailable, { day: "numeric" })}</strong>
              {formatDate(site.nextAvailable, { month: "short" })}
            </time>
          )}
          <span className="db-address">
            <strong title={site.address}>{site.label || site.address}</strong>
            <span>{recent
              ? `${site.updatedBy || "Editor not recorded"} · ${updatedTime(site.updatedAt)}`
              : `${site.booking?.clientName || (site.isKiosk ? "Kiosk" : "Hoarding")} · ${statuses[site.availability]}`}
            </span>
          </span>
          {!recent && site.booking && <strong className="db-rate">{money(site.booking.bookedPrice * 100)}</strong>}
          <MdOutlineEdit size={17} />
        </button>
      ))}
    </div>
  );
}

function Bookings({ sites, today, onEdit }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = useIsMobile() ? 2 : 4;
  const booked = sites.filter((site) => site.availability === "booked");
  const matches = booked.filter((site) =>
    [site.booking?.clientName, site.address, site.label].some((value) =>
      value?.toLowerCase().includes(query.trim().toLowerCase())),
  ).sort((a, b) => (a.nextAvailable || "").localeCompare(b.nextAvailable || ""));
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const first = current * pageSize;
  const rows = matches.slice(first, first + pageSize);
  return (
    <section className="iv-panel db-bookings" aria-label="Site bookings">
      <div className="db-panel-head">
        <h2>Site bookings <span>{booked.length}</span></h2>
        {booked.length > 0 && (
          <label className="iv-search">
            <MdSearch size={19} />
            <input type="search" className="st-field__input" placeholder="Search client or site"
              aria-label="Search bookings by client or site" value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          </label>
        )}
      </div>
      {matches.length ? (
        <div>
          <table aria-label="Booking details">
            <thead>
              <tr>
                <th>Client</th><th>Site</th><th>Booking start</th><th>Booking end</th>
                <th>Booked price</th><th>Next available</th><th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((site) => {
                const { booking, nextAvailable } = site;
                const due = nextAvailable && nextAvailable <= today;
                return (
                  <tr key={site._id}>
                    <td data-label="Client">
                      <strong>{booking?.clientName || "Add details"}</strong>
                      <div className={due ? "iv-review" : "iv-label"}>
                        {due ? "Due for review" : booking?.startDate > today ? "Scheduled" : booking ? "In progress" : "Booked"}
                      </div>
                    </td>
                    <td data-label="Site">{site.label || site.address}
                      <div className="iv-label">{site.isKiosk ? "Kiosk" : "Hoarding"}</div>
                    </td>
                    <td data-label="Booking start">{booking ? formatDate(booking.startDate) : "—"}</td>
                    <td data-label="Booking end">{booking ? formatDate(booking.endDate) : "—"}</td>
                    <td data-label="Booked price"><strong>{booking ? money(booking.bookedPrice * 100) : "—"}</strong></td>
                    <td data-label="Next available">{nextAvailable ? formatDate(nextAvailable) : "—"}</td>
                    <td>
                      <button className="iv-link" type="button" onClick={() => onEdit(site)}
                        aria-label={`Edit booking for ${site.address}`}>
                        <MdOutlineEdit size={16} /> Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {lastPage > 0 && (
            <div className="db-booking-pages">
              <span aria-live="polite">{first + 1}–{first + rows.length} of {matches.length} bookings</span>
              <button type="button" className="iv-icon" aria-label="Previous bookings" disabled={!current}
                onClick={() => setPage(current - 1)}><MdChevronLeft size={21} /></button>
              <button type="button" className="iv-icon" aria-label="Next bookings" disabled={current === lastPage}
                onClick={() => setPage(current + 1)}><MdChevronRight size={21} /></button>
            </div>
          )}
        </div>
      ) : (
        <p className="db-caption">{booked.length ? "No bookings match this search." : "Choose Booked in Inventory to add a client and booking dates."}</p>
      )}
    </section>
  );
}

function Overview({ sites, today, onEdit }) {
  const byStatus = Object.fromEntries(
    Object.keys(statusFilters).map((key) => [key, filterByStatus(sites, key, today)]),
  );
  const { booked, available, upcoming, unknown } = byStatus;
  const needsSetup = unknown.length === sites.length;
  const kiosks = sites.filter((s) => s.isKiosk).length;
  const recent = sites.filter((s) => s.updatedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <>
      <div className="db-metrics">
        <Metric icon={MdOutlineInventory2} title="Total sites" value={sites.length}
          detail={`${sites.length - kiosks} hoardings · ${kiosks} kiosks`} />
        <Metric icon={MdOutlineCheckCircle} title="Available now" filter={needsSetup ? "unknown" : "available"}
          value={needsSetup ? "—" : available.length}
          detail={needsSetup ? "Set availability first" : `${booked.length} booked · ${byStatus.hold.length} on hold`} />
        <RateMetric icon={MdOutlinePayments} title="Booked value" sites={booked} filter="booked" />
        <RateMetric icon={MdTrendingUp} title="Available value" sites={available} filter="available" />
      </div>
      <p className="db-note">Booked value includes agreed totals for current and scheduled bookings. Available value uses monthly list prices.</p>
      <Bookings sites={sites} today={today} onEdit={onEdit} />
      <div className="db-grid">
        <Availability byStatus={byStatus} sites={sites} />
        <section className="iv-panel db-panel">
          <div className="db-panel-head">
            <h2>Next available</h2>
            <Link to={inventory("upcoming")}>Next 30 days ({upcoming.length}) <MdArrowForward /></Link>
          </div>
          {upcoming.length ? (
            <SiteList sites={upcoming} onEdit={onEdit} />
          ) : needsSetup ? (
            <div className="db-empty">
              <MdOutlineCalendarToday size={26} />
              <strong>Which sites are free to book?</strong>
              <span>Set availability and monthly prices to see dates and values here.</span>
              <Link className="st-btn" to={inventory("unknown")}>Review sites <MdArrowForward /></Link>
            </div>
          ) : (
            <div className="db-empty">
              <MdOutlineCalendarToday size={26} />
              <strong>No upcoming dates in the next 30 days</strong>
              <span>Set a date when you book a site or put it on hold.</span>
            </div>
          )}
        </section>
        <FollowUp byStatus={byStatus} />
        <section className="iv-panel db-panel">
          <h2>Recently updated</h2>
          {recent.length ? <SiteList sites={recent} recent onEdit={onEdit} /> : (
            <p className="db-caption">Saved changes will appear here.</p>
          )}
        </section>
      </div>
    </>
  );
}

export default function Dashboard() {
  const session = useOutletContext();
  if (session?.role !== "ceo") return <Navigate to={inventory()} replace />;
  return <OwnerDashboard />;
}

function OwnerDashboard() {
  const { sites, today, loading, error, refresh } = useInventory();
  const setNavSlot = useNavActions();
  const [site, setSite] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setNavSlot(
      <Link className="st-btn st-btn--gold iv-primary" to={inventory()}>
        Manage inventory <MdArrowForward size={16} />
      </Link>,
    );
    return () => setNavSlot(null);
  }, [setNavSlot]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="st-page iv-page db-page" aria-busy={loading}>
      <div className="iv-heading">
        <div>
          <h1 className="st-page__title">Business overview</h1>
          <p className="st-page__sub">
            {formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <button className="st-btn" type="button" disabled={loading} onClick={refresh}>
          <MdRefresh size={18} /> Refresh
        </button>
      </div>
      {loading || error || !sites.length ? (
        <div className="iv-panel iv-empty">
          {loading ? <span role="status">Loading dashboard…</span> : error ? (
            <>
              <p role="alert">{error}</p>
              <button type="button" className="st-btn" onClick={refresh}>Try again</button>
            </>
          ) : (
            <>
              <MdOutlineInventory2 size={32} />
              <h2>Add your first site</h2>
              <p>Add or import your sites to see booking dates and monthly values here.</p>
              <Link className="st-btn" to={inventory()}>Open inventory <MdArrowForward /></Link>
            </>
          )}
        </div>
      ) : (
        <Overview sites={sites} today={today} onEdit={setSite} />
      )}
      {site && (
        <InventoryDialog dialog={{ mode: "edit", site }} onClose={() => setSite(null)}
          onSaved={(message) => { setSite(null); setNotice(message); }} />
      )}
      {notice && <div className="iv-notice" role="status">{notice}</div>}
    </div>
  );
}
