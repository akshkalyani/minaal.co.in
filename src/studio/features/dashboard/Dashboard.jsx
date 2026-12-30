import React, { useEffect, useState } from "react";
import { Link, Navigate, useOutletContext } from "react-router-dom";
import {
  MdAdd, MdArrowForward, MdChevronLeft, MdChevronRight, MdOutlineCalendarToday, MdOutlineCheckCircle,
  MdOutlineEdit, MdOutlineInventory2, MdOutlinePayments, MdRefresh, MdSearch, MdTrendingUp,
  MdOutlineVisibility, MdOutlineVisibilityOff, MdOutlineReceiptLong, MdArrowOutward,
} from "react-icons/md";
import { useInventory } from "../../context/InventoryContext";
import { useIsMobile } from "../../../shared/hooks/useMediaQuery";
import { useNavActions } from "../../context/NavActionsContext";
import { studioPath } from "../../studioPaths";
import CampaignWizard from "./CampaignWizard";
import { campaignsFor } from "./campaigns";
import InventoryDialog from "../inventory/InventoryDialog";
import {
  bookedValue, filterByStatus, formatDate, money, monthlyValue, statuses, statusFilters, updatedTime,
} from "../inventory/inventoryDetails";

const inventory = (filter) => studioPath("inventory") + (filter ? `?status=${filter}` : "");
const groups = ["booked", "available", "hold", "unavailable", "review", "unknown"];

function Metric({ icon: Icon, title, value, detail, filter, visible, onToggle }) {
  const masked = visible === false;
  return (
    <div className={`iv-panel db-metric${onToggle ? " db-money" : ""}`}>
      <Link to={inventory(filter)}>
        <span><Icon size={19} />{title}</span>
        <strong aria-live="polite" className={masked ? "db-mask" : ""}>{masked ? "••••••" : value}</strong>
        <small>{detail}</small>
        {!onToggle && <MdArrowOutward className="db-arrow" size={18} />}
      </Link>
      {onToggle && (
        <button type="button" className="db-eye" onClick={onToggle}
          aria-label={`${masked ? "Show" : "Hide"} ${title.toLowerCase()}`} aria-pressed={!masked}>
          {masked ? <MdOutlineVisibility size={21} /> : <MdOutlineVisibilityOff size={21} />}
        </button>
      )}
    </div>
  );
}

function RateMetric({ sites, title, filter, icon, visible, onToggle }) {
  const booked = filter === "booked";
  const { count, value } = booked ? bookedValue(sites) : monthlyValue(sites);
  const coverage = count === sites.length ? `${count} priced` : `${count}/${sites.length} priced`;
  return (
    <Metric icon={icon} title={title} filter={filter} value={money(value)} visible={visible} onToggle={onToggle}
      detail={sites.length ? `${booked ? "Total" : "Per month"} · ${coverage}` : "No sites in this group"} />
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

function SiteList({ sites, recent, onEdit, showPrices }) {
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
          {!recent && showPrices && site.booking && <strong className="db-rate">{money(site.booking.bookedPrice * 100)}</strong>}
          <MdOutlineEdit size={17} />
        </button>
      ))}
    </div>
  );
}

function Campaigns({ sites, today, onEdit, editCampaign, showPrices, togglePrices }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const pageSize = useIsMobile() ? 2 : 4;
  const campaigns = campaignsFor(sites);
  const matches = campaigns.filter(({ members }) => members.some(site =>
    [site.booking?.campaignName, site.booking?.clientName, site.address, site.label].some(value =>
      value?.toLowerCase().includes(query.trim().toLowerCase()))));
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const first = current * pageSize;
  const rows = matches.slice(first, first + pageSize);
  return (
    <section className="iv-panel db-bookings" aria-label="Campaigns">
      <div className="db-panel-head">
        <h2>Campaigns <span>{campaigns.length}</span></h2>
        {campaigns.length > 0 && (
          <label className="iv-search">
            <MdSearch size={19} />
            <input type="search" className="st-field__input" placeholder="Search campaigns"
              aria-label="Search campaigns by name, client or site" value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
          </label>
        )}
      </div>
      {matches.length ? (
        <div>
          <table aria-label="Campaign details">
            <thead>
              <tr>
                <th>Campaign</th><th>Sites</th><th>Start</th><th>End</th>
                <th>
                  <button type="button" className="db-price-toggle" onClick={togglePrices}
                    aria-label={showPrices ? "Hide booking prices" : "Show booking prices"}>
                    Total {showPrices ? <MdOutlineVisibilityOff size={16} /> : <MdOutlineVisibility size={16} />}
                  </button>
                </th><th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map(campaign => {
                const { key, name, members, start, end } = campaign;
                const [site] = members;
                const due = end < today;
                const active = members.some(s => s.booking?.startDate <= today && s.booking.endDate >= today);
                return (
                  <tr key={key}>
                    <td data-label="Campaign">
                      <strong>{name}</strong>
                      {site.booking?.campaignName && <div>{site.booking.clientName}</div>}
                      <div className={`db-status ${due ? "db-due" : active ? "" : "db-scheduled"}`}>
                        {due ? "Due for review" : active ? "In progress" : start ? "Scheduled" : "Booked"}
                      </div>
                    </td>
                    <td data-label="Sites">
                      <details className="db-members">
                        <summary>{members.length === 1 ? site.label || site.address : members.length + " sites"}</summary>
                        {members.map(s => (
                          <button key={s._id} type="button" onClick={() => onEdit(s)}>
                            <strong>{s.address} <MdOutlineEdit /></strong>
                            {s.booking && <span>{formatDate(s.booking.startDate)} – {formatDate(s.booking.endDate)}</span>}
                            {s.nextAvailable && <span>Next available {formatDate(s.nextAvailable)}</span>}
                            {showPrices && s.booking && money(Math.round(s.booking.bookedPrice * 100))}
                          </button>
                        ))}
                      </details>
                    </td>
                    <td data-label="Start">{start ? formatDate(start) : "—"}</td>
                    <td data-label="End">{end ? formatDate(end) : "—"}</td>
                    <td data-label="Total"><strong>{site.booking ? (showPrices ? money(bookedValue(members).value) : "••••••") : "—"}</strong></td>
                    <td className="db-booking-actions">
                      {site.booking && (
                        <Link className="iv-link db-invoice st-desktop-only" to={studioPath("invoice")}
                          state={{ invoiceBooking: { id: site._id, updatedAt: site.updatedAt } }}
                          aria-label={`Generate invoice for ${name}`}>
                          <MdOutlineReceiptLong size={16} /> Generate invoice
                        </Link>
                      )}
                      <button className="iv-link" type="button" onClick={() => site.booking ? editCampaign(campaign) : onEdit(site)}
                        aria-label={site.booking ? "Edit campaign " + name : "Complete booking for " + site.address}>
                        <MdOutlineEdit size={16} /> {site.booking ? "Edit campaign" : "Add details"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {lastPage > 0 && (
            <div className="db-booking-pages">
              <span aria-live="polite">{first + 1}–{first + rows.length} of {matches.length} campaigns</span>
              <button type="button" className="iv-icon" aria-label="Previous campaigns" disabled={!current}
                onClick={() => setPage(current - 1)}><MdChevronLeft size={21} /></button>
              <button type="button" className="iv-icon" aria-label="Next campaigns" disabled={current === lastPage}
                onClick={() => setPage(current + 1)}><MdChevronRight size={21} /></button>
            </div>
          )}
        </div>
      ) : (
        <p className="db-caption">{campaigns.length ? "No campaigns match this search." : "Select New campaign to book sites for a client."}</p>
      )}
    </section>
  );
}

function Overview({ sites, today, onEdit, editCampaign }) {
  const [showBooked, setShowBooked] = useState(false);
  const [showAvailable, setShowAvailable] = useState(false);
  const toggleBooked = () => setShowBooked((shown) => !shown);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        setShowBooked(false);
        setShowAvailable(false);
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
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
        <RateMetric icon={MdOutlinePayments} title="Booked value" sites={booked} filter="booked"
          visible={showBooked} onToggle={toggleBooked} />
        <RateMetric icon={MdTrendingUp} title="Available value" sites={available} filter="available"
          visible={showAvailable} onToggle={() => setShowAvailable((shown) => !shown)} />
      </div>
      <div className="db-grid">
        <Campaigns editCampaign={editCampaign} sites={sites} today={today} onEdit={onEdit} showPrices={showBooked} togglePrices={toggleBooked} />
        <Availability byStatus={byStatus} sites={sites} />
        <section className="iv-panel db-panel">
          <div className="db-panel-head">
            <h2>Next available</h2>
            <Link to={inventory("upcoming")}>Next 30 days ({upcoming.length}) <MdArrowForward /></Link>
          </div>
          {upcoming.length ? (
            <SiteList sites={upcoming} onEdit={onEdit} showPrices={showBooked} />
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
  const [wizard, setWizard] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setNavSlot(
      <button type="button" className="st-btn st-btn--gold iv-primary" disabled={!sites.length || loading}
        onClick={() => setWizard({})}>
        <MdAdd size={19} /> New campaign
      </button>,
    );
    return () => setNavSlot(null);
  }, [setNavSlot, sites.length, loading]);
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
            <MdOutlineCalendarToday size={15} />
            {formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <button className="st-btn" type="button" disabled={loading} onClick={refresh} aria-label="Refresh">
          <MdRefresh size={18} /> <span>Refresh</span>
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
        <Overview editCampaign={campaign => setWizard({ campaign })} sites={sites} today={today} onEdit={setSite} />
      )}
      {wizard && <CampaignWizard campaign={wizard.campaign} close={() => setWizard(null)}
        saved={message => { setWizard(null); setNotice(message); }} />}
      {site && (
        <InventoryDialog dialog={{ mode: "edit", site }} onClose={() => setSite(null)}
          onSaved={(message) => { setSite(null); setNotice(message); }} />
      )}
      {notice && <div className="iv-notice" role="status">{notice}</div>}
    </div>
  );
}
