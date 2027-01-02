import React, { useEffect, useRef, useState } from "react";
import { MdClose, MdArrowForward, MdCheck } from "react-icons/md";
import { useInventory } from "../../context/InventoryContext";
import { afterBooking, formatDate, money, statuses } from "../inventory/inventoryDetails";
import { freePoles } from "../../../shared/data/kioskCapacity";
import { campaignSites, suggestedPrice } from "./campaigns";

const steps = ["Choose sites", "Campaign dates", "Site details", "Confirm"];
const version = ({ _id, updatedAt }) => ({ _id, updatedAt });

function existingLines(campaign) {
  return Object.fromEntries((campaign?.members || []).map(({ _id, booking }) => [_id, {
    poles: booking.poles, startDate: booking.startDate, endDate: booking.endDate, bookedPrice: String(booking.bookedPrice),
  }]));
}

function Dates({ startDate, endDate, change, today }) {
  return <>
    <label>Start date<input className="st-field__input" type="date" required max="9999-12-30"
      value={startDate} onChange={e => change({ startDate: e.target.value })} /></label>
    <label>End date<input className="st-field__input" type="date" required max="9999-12-30"
      min={startDate > today ? startDate : today} value={endDate} onChange={e => change({ endDate: e.target.value })} /></label>
  </>;
}

export default function CampaignWizard({ close, saved, campaign, initialSite }) {
  const { sites, today, saveCampaign } = useInventory();
  const dialog = useRef(null);
  const body = useRef(null);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const booking = campaign?.members[0].booking;
  const [original] = useState(() => existingLines(campaign));
  const [chosen, setChosen] = useState(() => initialSite ? { [initialSite._id]: {} } : original);
  const [dates, setDates] = useState({ startDate: campaign?.start || today, endDate: campaign?.end || "" });
  const [client, setClient] = useState(booking?.clientName || "");
  const [name, setName] = useState(booking?.campaignName || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    body.current.scrollTop = 0;
    body.current.focus();
  }, [step]);

  const clientName = client.trim().replace(/\s+/g, " ");
  const campaignName = name.trim() || clientName + " campaign";
  const clients = [...new Set(campaignSites(sites).map(s => s.booking?.clientName).filter(Boolean))];
  const removed = campaign?.members.filter(site => !chosen[site._id]) || [];
  const priority = site => (original[site._id] || initialSite?._id === site._id) ? 2
    : site.allocations?.length || (!site.booking && (!site.availability || site.availability === "available")) ? 1 : 0;
  const matches = sites.filter(s => (!type || (type === "Kiosk") === s.isKiosk) &&
    [s.address, s.label].some(v => v?.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a, b) => priority(b) - priority(a));
  const lines = sites.filter(s => chosen[s._id]).map(site => {
    const custom = chosen[site._id];
    const { startDate, endDate } = { ...dates, ...custom };
    const limit = site.isKiosk ? freePoles(site, startDate, endDate, booking?.campaignId) : null;
    const poles = site.isKiosk ? custom.poles ?? (limit || "") : undefined;
    const bookedPrice = custom.bookedPrice ?? suggestedPrice(site, startDate, endDate, poles);
    return { site, startDate, endDate, bookedPrice, limit, poles };
  });
  const release = campaign && !lines.length && campaign.members.every(s => s.isKiosk);
  const total = lines.reduce((sum, l) => sum + Math.round(Number(l.bookedPrice) * 100), 0);
  const change = (id, fields) => setChosen(prev => ({ ...prev, [id]: { ...prev[id], ...fields } }));
  const changeDates = fields => {
    setDates(prev => ({ ...prev, ...fields }));
    setChosen(prev => Object.fromEntries(Object.entries(prev).map(([id, line]) =>
      [id, line && { ...line, ...fields }])));
  };
  const submit = async e => {
    e.preventDefault();
    if (busy || (!lines.length && !release)) return;
    if (release && step === 0) return setStep(3);
    setError("");
    if (step === 1 && !clientName) return setError("Enter a client name.");
    if (step < 3) return setStep(step + 1);
    setBusy(true);
    try {
      await saveCampaign({
        clientName, campaignName, release,
        original: campaign && {
          clientName: booking.clientName, campaignId: booking.campaignId, members: campaign.members.map(version),
        },
        lines: lines.map(({ site, startDate, endDate, bookedPrice, poles }) => ({ ...version(site), startDate, endDate, bookedPrice, poles })),
      });
      saved(campaignName + (release ? " released." : campaign ? " updated." : " booked."));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <dialog className="db-wizard" ref={dialog} aria-labelledby="campaign-title"
      onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
      <form onSubmit={submit}>
        <header>
          <h2 id="campaign-title">{campaign ? "Edit campaign" : "New campaign"}</h2>
          <button type="button" className="iv-icon" disabled={busy} aria-label="Cancel campaign" onClick={close}><MdClose size={22} /></button>
        </header>
        <ol>{steps.map((title, i) => <li key={title} aria-current={i === step ? "step" : undefined}>
          <span>{i < step ? <MdCheck /> : i + 1}</span>{title}
        </li>)}</ol>
        <div className="db-wizard-body" tabIndex={-1} ref={body} key={step}>
          {step === 0 && <>
            <div className="db-find">
              <input type="search" className="st-field__input" aria-label="Search sites" placeholder="Search sites or locations"
                value={search} onChange={e => setSearch(e.target.value)} />
              <select className="st-field__input" value={type} onChange={e => setType(e.target.value)} aria-label="Site type">
                <option value="">All types</option><option>Hoarding</option><option>Kiosk</option>
              </select>
            </div>
            <p>{campaign ? <><strong>{campaign.name}</strong> · Uncheck a site to release it, or select more sites.</>
              : "Choose free sites. Confirm availability first for sites without a status."}</p>
            {!matches.length && <p>No matching sites.</p>}
            {matches.map(s => <label className="db-pick" key={s._id}>
              <input type="checkbox" disabled={!priority(s)} checked={!!chosen[s._id]}
                onChange={e => setChosen({ ...chosen, [s._id]: e.target.checked ? original[s._id] || {} : null })} />
              <span><strong>{s.label || s.address}</strong><small>{s.isKiosk ? "Kiosk" : "Hoarding"}{s.label && s.label !== s.address && " · " + s.address}</small></span>
              <small>{original[s._id] ? "In campaign" : s.isKiosk && priority(s) ? (s.free ?? s.poles) + " free today" : statuses[s.availability] || "Status missing"}</small>
            </label>)}
          </>}
          {step === 1 && <>
            <p>Changing a date updates it for every selected site. Review individual dates and prices next.</p>
            <div className="db-fields">
              <label>Client name<input required maxLength={150} className="st-field__input" list="db-clients" value={client} onChange={e => setClient(e.target.value)} /></label>
              <datalist id="db-clients">{clients.map(c => <option key={c} value={c} />)}</datalist>
              <label>Campaign name<input className="st-field__input" maxLength={160} placeholder={clientName ? campaignName : "Optional"} value={name} onChange={e => setName(e.target.value)} /></label>
              <Dates {...dates} today={today} change={changeDates} />
            </div>
          </>}
          {step === 2 && <>
            <p>Check each total before GST. {campaign ? "Existing prices stay fixed unless you change or reset them." : "Suggestions use the monthly rate and days booked in each month."}</p>
            {lines.map(({ site, ...line }) => <fieldset key={site._id}>
              <legend>{site.label || site.address}</legend>
              <div className="db-fields">
                <Dates {...line} today={today} change={v => change(site._id, v)} />
                {site.isKiosk && <label className="db-pole-input">Poles to book
                  <input className="st-field__input" type="number" required min="1" max={line.limit}
                    step="1" inputMode="numeric" value={line.poles} aria-label="Poles to book"
                    onChange={e => change(site._id, { poles: e.target.value })} />
                  <small className={line.limit && line.poles <= line.limit ? "iv-muted" : "iv-review"}>
                    {line.limit ? `${line.limit} of ${site.poles} available for these dates` : "No poles free. Change the dates or remove this site."}
                  </small>
                </label>}
                <label className="db-pole-price">Booked price (₹)<input className="st-field__input" type="number" min="0.01" step="0.01" max="99999999.99"
                  required value={line.bookedPrice} onChange={e => change(site._id, { bookedPrice: e.target.value })} /></label>
                <button type="button" className="iv-link" onClick={() => change(site._id, { bookedPrice: undefined })}>Use suggested price</button>
              </div>
            </fieldset>)}
          </>}
          {step === 3 && <>
            <h3>{campaignName}</h3><p>{clientName} · Review before saving</p>
            {removed.length > 0 && <div className="iv-release" role="status">
              <strong>Bookings to release ({removed.length})</strong>
              {removed.map(s => <div key={s._id}>{s.label || s.address}{s.isKiosk && ` · ${s.booking.poles || s.poles} poles`}</div>)}
            </div>}
            {lines.map(({ site, startDate, endDate, bookedPrice, poles, limit }) => <div className="db-pick" key={site._id}>
              <span><strong>{site.label || site.address}</strong><small>{formatDate(startDate)} – {formatDate(endDate)}</small>
                {site.isKiosk && <small>{poles} poles · {limit - poles} left for these dates</small>}
                <small>Next available {formatDate(afterBooking(endDate))}</small></span>
              <strong>{money(Math.round(Number(bookedPrice) * 100))}</strong>
            </div>)}
          </>}
        </div>
        {error && <div className="iv-error" role="alert">{error}</div>}
        <footer>
          <strong>{lines.length} {lines.length === 1 ? "site" : "sites"}{step >= 2 && " · " + money(total)}</strong>
          {step > 0 && <button className="st-btn" type="button" disabled={busy} onClick={() => { setError(""); setStep(release ? 0 : step - 1); }}>Back</button>}
          <button className="st-btn st-btn--gold" disabled={busy || (!lines.length && !release)} type="submit">
            {busy ? "Saving…" : step < 3 ? "Continue" : release ? "Release poles" : campaign ? "Save changes" : "Book campaign"} <MdArrowForward />
          </button>
        </footer>
      </form>
    </dialog>
  );
}
