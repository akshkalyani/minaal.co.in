import React, { useEffect, useRef, useState } from "react";
import { MdClose, MdDownload, MdOutlineFileUpload, MdCheck } from "react-icons/md";
import { useInventory } from "../../context/InventoryContext";
import { addressKey, downloadInventorySheet, readInventorySheet } from "./inventorySheet";

function SiteFields({ site }) {
  const [kiosk, setKiosk] = useState(site?.isKiosk || false);
  const dimensions = kiosk
    ? [["poles", "Number of poles"], ["displays", "Number of displays"]]
    : [["widthFt", "Width (ft)"], ["heightFt", "Height (ft)"]];

  return (
    <>
      <fieldset className="iv-type">
        <legend>Site type</legend>
        <div className="st-field-row">
          {["Hoarding", "Kiosk"].map((name) => (
            <label key={name}>
              <input
                type="radio" name="type" value={name}
                checked={kiosk === (name === "Kiosk")}
                onChange={() => setKiosk(name === "Kiosk")}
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
              defaultValue={site?.[field]}
            />
          </label>
        ))}
      </div>
      <label className="iv-check">
        <input type="checkbox" name="backlit" defaultChecked={site?.backlit} />
        Backlit
      </label>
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
        Matching addresses will replace the saved details. Other sites stay the same.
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
          {error && <p className="iv-error" role="alert">{error}</p>}
        </fieldset>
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
