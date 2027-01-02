import React, { useEffect, useRef, useState } from "react";
import { MdClose, MdDownload, MdOutlineFileUpload, MdCheck } from "react-icons/md";
import { useInventory } from "../../context/InventoryContext";
import { addressKey, downloadInventorySheet, readInventorySheet } from "./inventorySheet";
import { addDays, afterBooking, formatDate, money, monthlyPaise, statuses, updatedTime } from "./inventoryDetails";

function SiteFields({ site }) {
  const { today } = useInventory();
  const shared = !!site?.allocations?.length;
  const [kiosk, setKiosk] = useState(site?.isKiosk || false);
  const [availability, setAvailability] = useState(site?.availability || "");
  const [startDate, setStartDate] = useState(site?.booking?.startDate || "");
  const [endDate, setEndDate] = useState(() => site?.booking?.endDate ||
    (site?.availability === "booked" && site.nextAvailable ? addDays(site.nextAvailable, -1) : ""));
  const calculatedDate = afterBooking(endDate);
  const [priceUnit, setPriceUnit] = useState(site?.priceUnit || "site");
  const [price, setPrice] = useState(site?.price ?? "");
  const [counts, setCounts] = useState({ poles: site?.poles, displays: site?.displays });
  const total = monthlyPaise({ ...counts, isKiosk: kiosk, priceUnit, price });
  const dimensions = kiosk
    ? [["poles", "Number of poles"], ["displays", "Number of displays"]]
    : [["widthFt", "Width (ft)"], ["heightFt", "Height (ft)"]];

  return (
    <>
      <div className="iv-site-fields">
        <fieldset className="iv-type">
          <legend>Site type</legend>
          <div className="st-field-row">
            {["Hoarding", "Kiosk"].map((name) => (
              <label key={name}>
                <input
                  type="radio" name="type" value={name} disabled={shared && name !== "Kiosk"}
                  checked={kiosk === (name === "Kiosk")}
                  onChange={() => {
                    setKiosk(name === "Kiosk");
                    setPriceUnit("site");
                    if (priceUnit !== "site") setPrice("");
                  }}
                />
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="st-field">
          Site address
          <input
            className="st-field__input" name="address" required maxLength={250}
            defaultValue={site?.address} placeholder="e.g. Yagnik Road, near Malaviya Chowk"
          />
        </label>
        <label className="st-field">
          <span>Site name <span className="iv-muted">(optional)</span></span>
          <input
            className="st-field__input" name="label" maxLength={300}
            defaultValue={site?.label === site?.address ? "" : site?.label}
            placeholder="A short name your team will recognise"
          />
        </label>
        <div className="st-field-row">
          {dimensions.map(([field, label]) => (
            <label className="st-field" key={field}>
              {label}
              <input
                className="st-field__input" name={field} type="number" required
                min={kiosk ? 1 : 0.01} max={99999} step={kiosk ? 1 : 0.01}
                defaultValue={kiosk ? counts[field] : site?.[field]}
                onChange={kiosk ? (event) => {
                  const value = event.target.value;
                  setCounts((prev) => ({ ...prev, [field]: value }));
                } : undefined}
              />
            </label>
          ))}
        </div>
        <label className="iv-check">
          <input type="checkbox" name="backlit" defaultChecked={site?.backlit} />
          Backlit
        </label>
      </div>
      <div className="iv-sale-fields">
        <div className="st-field-row iv-commercial">
          <label className="st-field">
            Monthly list price (₹)
            <input
              className="st-field__input" name="price" type="number" inputMode="decimal"
              required min="0.01" max="99999999.99" step="0.01" placeholder="Enter price"
              value={price} onChange={(event) => setPrice(event.target.value)}
            />
          </label>
          {kiosk ? (
            <label className="st-field">
              Price applies to
              <select className="st-field__select" name="priceUnit" value={priceUnit}
                onChange={(event) => setPriceUnit(event.target.value)}>
                <option value="site">Whole site</option>
                <option value="pole">Per pole</option>
                <option value="display">Per display</option>
              </select>
            </label>
          ) : (
            <span className="iv-rate-note">Per hoarding</span>
          )}
        </div>
        {site?.draftPrice && !price && (
          <button className="iv-link iv-draft" type="button" onClick={() => setPrice(site.draftPrice)}>
            Use draft price of {money(site.draftPrice * 100)}
          </button>
        )}
        {kiosk && priceUnit !== "site" && total > 0 && (
          <p className="iv-total">Monthly total for this site <strong>{money(total)}</strong></p>
        )}
        {shared ? <div className="iv-audit">
          <strong>{site.free} of {site.poles} poles free today</strong>
          <p>Open a campaign to change its pole count, price or dates.</p>
          {site.allocations.map(b => <p key={b.campaignId}>{b.clientName} · {b.poles} poles · {formatDate(b.startDate)} – {formatDate(b.endDate)}</p>)}
        </div> : <>
        <div className="st-field-row">
          <label className="st-field">
            Availability
            <select className="st-field__select" required name="availability" value={availability}
              onChange={(event) => setAvailability(event.target.value)}>
              <option value="" disabled>Choose status</option>
              {Object.entries(statuses).map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </label>
          <label className="st-field">
            Next available{availability === "unavailable" && " (optional)"}
            {availability === "booked" ? (
              <input key="auto" className="st-field__input iv-calculated" readOnly
                value={calculatedDate ? formatDate(calculatedDate) : ""} placeholder="From booking end" />
            ) : availability && availability !== "available" ? (
              <input key="date" type="date" className="st-field__input" name="nextAvailable"
                required={availability !== "unavailable"} min={addDays(today, 1)}
                defaultValue={site?.availability === "booked" ? "" : site?.nextAvailable || ""} />
            ) : (
              <input key="none" className="st-field__input" disabled value={availability ? "Now" : "—"} />
            )}
          </label>
        </div>
        {availability === "booked" && (
          <fieldset className="iv-booking">
            <legend>{site?.booking?.campaignName || "Booking details"}</legend>
            {kiosk && <label className="st-field">Poles to book
              <input className="st-field__input" name="bookedPoles" type="number" required
                min="1" step="1" max={counts.poles} defaultValue={counts.poles} inputMode="numeric" />
            </label>}
            <div className="st-field-row">
              <label className="st-field">
                Client name
                <input className="st-field__input" name="clientName" required maxLength={150} readOnly={!!site?.booking?.campaignId}
                  defaultValue={site?.booking?.clientName || ""} placeholder="Client or company" />
              </label>
              <label className="st-field">
                Actual booked price (₹)
                <input className="st-field__input" name="bookedPrice" type="number" inputMode="decimal"
                  required min="0.01" max="99999999.99" step="0.01" placeholder="Full booking total"
                  defaultValue={site?.booking?.bookedPrice ?? ""} />
              </label>
            </div>
            <div className="st-field-row">
              <label className="st-field">
                Booking start
                <input className="st-field__input" name="startDate" type="date" required
                  min="1000-01-01" max="9999-12-30" value={startDate}
                  onChange={(event) => setStartDate(event.target.value)} />
              </label>
              <label className="st-field">
                Booking end
                <input className="st-field__input" name="endDate" type="date" required
                  min={startDate > today ? startDate : today} max="9999-12-30" value={endDate}
                  onChange={(event) => setEndDate(event.target.value)} />
              </label>
            </div>
            <p className="iv-audit" aria-live="polite">
              {site?.booking?.campaignId ? "To change the client for all sites, edit the campaign. " :
                "Enter the agreed total for this booking period. "}
              {calculatedDate ? `Next available on ${formatDate(calculatedDate)}.` : "The site opens up the day after the end date."}
            </p>
          </fieldset>
        )}
        {site?.booking && availability !== "booked" && (
          <p className="iv-review">Saving this status will clear the current booking for {site.booking.clientName}.</p>
        )}
        </>}
      </div>
      {site?.updatedAt && (
        <p className="iv-audit">Last updated {site.updatedBy && <>by {site.updatedBy} · </>}{updatedTime(site.updatedAt)}</p>
      )}
    </>
  );
}

function ImportPreview({ rows, sites }) {
  const existing = new Set(sites.map((site) => addressKey(site.address)));
  const matches = (site) => existing.has(addressKey(site.address));
  const updates = rows.filter(matches).length;

  return (
    <>
      <p>
        <strong>{rows.length - updates} new · {updates} to update</strong><br />
        Matching addresses update existing sites. Blank price and availability fields keep saved values.
      </p>
      <ul className="iv-preview" aria-label="Sites to import">
        {rows.map((row) => (
          <li key={row.address}>
            <span>{row.address}</span>
            <strong>{matches(row) ? "Update" : "Add"}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

const titles = {
  add: "Add site",
  edit: "Edit site",
  remove: "Remove site?",
  import: "Import sites",
};

export default function InventoryDialog({ dialog, onClose, onSaved }) {
  const { sites, saveSite, removeSite, importSites } = useInventory();
  const { mode, site } = dialog;
  const [rows, setRows] = useState(dialog.rows);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const modal = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => {
    const element = modal.current;
    element.showModal();
    element.querySelector('input[name="address"]')?.focus();
    return () => element.close();
  }, []);

  const readFile = async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setRows(null);
    setBusy(true);
    setError("");
    try {
      setRows(await readInventorySheet(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "remove") {
        await removeSite(site);
        onSaved("Site removed.");
      } else if (mode === "import") {
        const { inserted, updated } = await importSites(rows);
        onSaved(`Import complete. ${inserted} added, ${updated} updated.`);
      } else {
        const form = new FormData(event.currentTarget);
        const address = form.get("address").trim();
        if (!address) throw new Error("Enter a site address.");
        await saveSite({
          _id: site?._id,
          updatedAt: site?.updatedAt,
          address,
          label: form.get("label").trim(),
          backlit: form.has("backlit"),
          isKiosk: form.get("type") === "Kiosk",
          widthFt: form.get("widthFt"),
          heightFt: form.get("heightFt"),
          poles: form.get("poles"),
          displays: form.get("displays"),
          price: form.get("price"),
          priceUnit: form.get("priceUnit") || "site",
          preserveAllocations: !!site?.allocations?.length,
          availability: form.get("availability"),
          booking: form.get("availability") === "booked" ? {
            campaignId: site?.booking?.campaignId,
            campaignName: site?.booking?.campaignName,
            clientName: form.get("clientName").trim(),
            startDate: form.get("startDate"),
            endDate: form.get("endDate"),
            bookedPrice: form.get("bookedPrice"),
            poles: form.get("bookedPoles"),
          } : null,
          nextAvailable: form.get("nextAvailable") || null,
        });
        onSaved(site ? "Changes saved." : "Site added.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      className="iv-dialog" ref={modal} aria-labelledby="iv-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    >
      <form onSubmit={submit}>
        <header>
          <h2 id="iv-title">{titles[mode]}</h2>
          <button type="button" className="iv-icon" aria-label="Close" disabled={busy} onClick={onClose}>
            <MdClose size={21} />
          </button>
        </header>
        <div className="iv-scroll">
          <fieldset className="iv-body" disabled={busy}>
            {mode === "remove" ? (
              <p>
                <strong>{site.address}</strong> will be removed from the shared inventory
                for everyone. This can’t be undone.
              </p>
            ) : mode === "import" ? (
              <>
                {rows ? (
                  <ImportPreview rows={rows} sites={sites} />
                ) : (
                  <p>
                    Fill in the first sheet of the Excel template. Use one row per site.
                    You can review the list before saving.
                  </p>
                )}
                {!dialog.rows && (
                  <>
                    <input type="file" hidden ref={fileInput} accept=".xlsx,.xls" onChange={readFile} />
                    <div className="iv-tools">
                      <button type="button" className="st-btn" onClick={() => fileInput.current.click()}>
                        <MdOutlineFileUpload size={18} />
                        {busy && !rows ? "Reading file…" : rows ? "Choose another file" : "Choose Excel file"}
                      </button>
                      <button
                        type="button" className="iv-link"
                        onClick={() => downloadInventorySheet().catch(() => setError("Couldn’t download the template. Please try again."))}
                      >
                        <MdDownload size={17} /> Download template
                      </button>
                    </div>
                  </>
                )}
              </>
            ) : (
              <SiteFields site={site} />
            )}
          </fieldset>
        </div>
        {error && <p className="iv-error" role="alert">{error}</p>}
        <footer>
          <button type="button" className="st-btn" disabled={busy} onClick={onClose}>Cancel</button>
          {(mode !== "import" || rows) && (
            <button
              type="submit" disabled={busy}
              className={mode === "remove" ? "st-btn iv-danger" : "st-btn st-btn--gold iv-primary"}
            >
              {busy ? <span className="st-spinner" /> : mode !== "remove" && <MdCheck size={17} />}
              {mode === "remove" ? "Remove site" : mode === "edit" ? "Save changes" : titles[mode]}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}
