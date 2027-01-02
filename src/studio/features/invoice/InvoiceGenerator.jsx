import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
} from "react";
import { Link, Navigate, useLocation, useOutletContext } from "react-router-dom";
import { bookingInvoice, runningCampaigns } from "./bookingInvoice";
import { SavedGST, saveGST } from "./ClientGST";
import { formatDate } from "../inventory/inventoryDetails";
import { useIsMobile } from "../../../shared/hooks/useMediaQuery";
import { MdOutlineEdit, MdOutlinePictureAsPdf, MdOutlineCampaign, MdDownload } from "react-icons/md";
import { useNavActions } from "../../context/NavActionsContext";
import {
  generateInvoicePdf,
  downloadInvoicePdf,
  calculateInvoice,
} from "./invoicePdf";
import { useInventory } from "../../context/InventoryContext";
import { studioPath } from "../../studioPaths";

// ── GST state-code map ───────────────────────────────────────────
const GST_STATES = {
  "01": "Jammu & Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  10: "Bihar",
  11: "Sikkim",
  12: "Arunachal Pradesh",
  13: "Nagaland",
  14: "Manipur",
  15: "Mizoram",
  16: "Tripura",
  17: "Meghalaya",
  18: "Assam",
  19: "West Bengal",
  20: "Jharkhand",
  21: "Odisha",
  22: "Chhattisgarh",
  23: "Madhya Pradesh",
  24: "Gujarat",
  25: "Daman & Diu",
  26: "Dadra & Nagar Haveli",
  27: "Maharashtra",
  28: "Andhra Pradesh",
  29: "Karnataka",
  30: "Goa",
  31: "Lakshadweep",
  32: "Kerala",
  33: "Tamil Nadu",
  34: "Puducherry",
  35: "Andaman & Nicobar",
  36: "Telangana",
  37: "Andhra Pradesh (New)",
  38: "Ladakh",
  97: "Other Territory",
  99: "Centre Jurisdiction",
};

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GST_LOOKUP_TTL = 15 * 60 * 1000;

function parseGSTIN(raw) {
  const g = (raw || "").trim().toUpperCase();
  if (!GSTIN_RE.test(g)) return { valid: false };
  let total = 0;
  for (let i = 0; i < 14; i++) {
    const n = GSTIN_CHARS.indexOf(g[i]) * (i % 2 ? 2 : 1);
    total += Math.floor(n / 36) + (n % 36);
  }
  if (GSTIN_CHARS[(36 - (total % 36)) % 36] !== g[14]) return { valid: false };
  const stateCode = g.slice(0, 2);
  return {
    valid: true,
    stateCode,
    stateName: GST_STATES[stateCode] || "",
  };
}

async function lookupGSTClient(gstin, signal) {
  const response = await fetch(
    `/api/gst/verify?gstin=${encodeURIComponent(gstin)}`,
    {
      method: "GET",
      signal,
    },
  );

  const body = await response.json().catch(() => null);

  if (!response.ok || body?.success !== true) {
    throw new Error(body?.error || "GST lookup failed.");
  }

  if (body?.client?.gstin !== gstin || !body.client.legalName) {
    throw new Error("Invalid GST response.");
  }

  return body;
}

// ── Helpers ──────────────────────────────────────────────────────

let _mid = 1,
  _pid = 1;
const newMediaItem = () => ({
  id: _mid++,
  name: "",
  detail: "",
  qty: "1",
  duration: "1",
  unit: "month",
  rate: "",
  gst: "18",
});
const newProdItem = () => ({
  id: _pid++,
  name: "",
  detail: "",
  qty: "1",
  unit: "job",
  rate: "",
  gst: "18",
});

const parseAmt = (s) => {
  if (!s) return 0;
  return parseFloat(String(s).replace(/[^0-9.]/g, "")) || 0;
};

const fmtMoney = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const DEFAULT_SAC = "998366";
const DEFAULT_TERMS = [
  "Payment is due by the invoice due date. Quote the invoice number in your payment reference.",
  "Creative, printing and mounting charges are separate if agreed in the work order.",
  "Campaign and cancellation terms are governed by the accepted booking / work order.",
  "Subject to Rajkot jurisdiction.",
];
const DEFAULT_BANK = {
  beneficiary: "Minaal Publicity",
  bankName: "[Bank / branch]",
  accountNo: "[Account number]",
  ifsc: "[IFSC code]",
};
const BANK_STORAGE_KEY = "minaal.invoice.bank-defaults.v1";
const isBankPlaceholder = (value) =>
  !String(value || "").trim() || /^\[.*\]$/.test(String(value).trim());
const bankComplete = (bank) =>
  Object.values(bank).every((value) => !isBankPlaceholder(value));
function loadBankDefaults() {
  try {
    const saved = JSON.parse(localStorage.getItem(BANK_STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") {
      return Object.fromEntries(
        Object.keys(DEFAULT_BANK).map((key) => [
          key,
          typeof saved[key] === "string" && saved[key].trim()
            ? saved[key]
            : DEFAULT_BANK[key],
        ]),
      );
    }
  } catch {
    /* localStorage may be unavailable */
  }
  return { ...DEFAULT_BANK };
}

const numberValue = (value) =>
  String(value ?? "").trim() === "" ? NaN : Number(value);
const validItem = (item, media) =>
  item.name.trim() !== "" &&
  Number.isFinite(numberValue(item.rate)) &&
  numberValue(item.rate) >= 0 &&
  Number.isFinite(numberValue(item.qty)) &&
  numberValue(item.qty) > 0 &&
  Number.isFinite(numberValue(item.gst)) &&
  numberValue(item.gst) >= 0 &&
  numberValue(item.gst) <= 100 &&
  (!media ||
    item.unit === "fixed" ||
    (Number.isFinite(numberValue(item.duration)) &&
      numberValue(item.duration) > 0));
const isBlankItem = (item) =>
  !item.name.trim() && !item.detail.trim() && String(item.rate).trim() === "";

// ── Automatic invoice numbering (browser-local, by financial year) ──
// On first use of each FY in this browser, start at the configured next UNUSED
// serial. Example: change 1 to 167 if serials 1–166 have already been issued.
// This configuration never overrides an existing saved counter.
const INITIAL_INVOICE_SEQUENCE_BY_FY = {
  "2026-27": 1,
};
const INVOICE_SEQUENCE_PREFIX = "minaal.invoice.sequence.v1.";
const MAX_INVOICE_SEQUENCE = 9999;

function indiaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function invoiceFinancialYear(invoiceDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate)) return "";
  const [year, month, day] = invoiceDate.split("-").map(Number);
  const parsed = new Date(invoiceDate + "T00:00:00Z");
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  )
    return "";
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

function invoiceSequenceKey(invoiceDate) {
  const fy = invoiceFinancialYear(invoiceDate);
  if (!fy) throw new Error("Select a valid invoice date.");
  return INVOICE_SEQUENCE_PREFIX + fy;
}

function readNextInvoiceSequence(invoiceDate) {
  const fy = invoiceFinancialYear(invoiceDate);
  const key = invoiceSequenceKey(invoiceDate);
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    throw new Error(
      "Browser storage is unavailable. Enable it before issuing invoices.",
    );
  }
  const initial = INITIAL_INVOICE_SEQUENCE_BY_FY[fy] ?? 1;
  // 10000 is the deliberate exhaustion marker; never wrap to 0001.
  if (raw !== null && !/^\d+$/.test(raw)) {
    throw new Error(
      "Saved invoice sequence is invalid. Check your invoice register before repairing it.",
    );
  }
  const next = raw === null ? initial : Number(raw);
  if (
    !Number.isSafeInteger(next) ||
    next < 1 ||
    next > MAX_INVOICE_SEQUENCE + 1
  ) {
    throw new Error(
      "Saved invoice sequence is invalid. Check your invoice register before repairing it.",
    );
  }
  if (next > MAX_INVOICE_SEQUENCE) {
    throw new Error("Invoice sequence exhausted for this financial year.");
  }
  return next;
}

// YYMMDD / two client initials + GST state code / four-digit FY serial.
// e.g. 261226/UC22/0166 for UltraTech Cement, GST state 22, serial 166.
function genInvoiceNo(invoiceDate, clientName, clientGST, sequence) {
  if (
    !invoiceFinancialYear(invoiceDate) ||
    !clientName.trim() ||
    !Number.isInteger(sequence) ||
    sequence < 1 ||
    sequence > MAX_INVOICE_SEQUENCE
  ) {
    return "";
  }
  const words = clientName.toUpperCase().match(/[A-Z0-9]+/g) || [];
  const clientCode = (
    words.length >= 2 ? words[0][0] + words[1][0] : (words[0] || "").slice(0, 2)
  ).padEnd(2, "X");
  const gst = String(clientGST || "")
    .trim()
    .toUpperCase();
  const gstCode = /^\d{2}/.test(gst) ? gst.slice(0, 2) : "00";
  const dateCode = invoiceDate.replace(/-/g, "").slice(2);
  return `${dateCode}/${clientCode}${gstCode}/${String(sequence).padStart(4, "0")}`;
}

// Web Locks coordinate all tabs of this site in one browser profile.
// Create the PDF first. Reserve its number durably BEFORE handing it to the
// browser's download function; if storage fails, do not issue the invoice.
const VALID_INVOICE_NUMBER = /^[A-Z0-9/-]{1,16}$/i;
const AUTO_INVOICE_NUMBER = /^\d{6}\/[A-Z0-9]{2}\d{2}\/(\d{4})$/i;

async function issueNumberedInvoice(
  invoiceDate,
  clientName,
  clientGST,
  renderPdf,
  manualNumber = null,
) {
  const key = invoiceSequenceKey(invoiceDate);
  if (!navigator.locks?.request) {
    throw new Error(
      "Use an up-to-date browser on HTTPS or localhost to generate invoices safely.",
    );
  }
  return navigator.locks.request(key, async () => {
    const next = readNextInvoiceSequence(invoiceDate);
    const number =
      manualNumber === null
        ? genInvoiceNo(invoiceDate, clientName, clientGST, next)
        : manualNumber.trim();
    if (!number)
      throw new Error(
        "Enter the invoice number, client name and invoice date.",
      );
    if (!VALID_INVOICE_NUMBER.test(number)) {
      throw new Error(
        "Invoice number must be 1–16 letters, digits, slashes or hyphens.",
      );
    }
    // If the user edits the serial in our generated format, track that serial
    // too. Do not re-use a serial already passed in this browser's FY series.
    const autoFormatMatch = number.match(AUTO_INVOICE_NUMBER);
    const sequence = autoFormatMatch ? Number(autoFormatMatch[1]) : next;
    if (sequence < next || sequence > MAX_INVOICE_SEQUENCE) {
      throw new Error(
        "That serial has already been passed in this financial year. Use serial " +
          String(next).padStart(4, "0") +
          " or higher.",
      );
    }
    const bytes = await renderPdf(number);
    try {
      localStorage.setItem(key, String(sequence + 1));
    } catch {
      throw new Error(
        "Could not save the invoice sequence. No invoice was issued.",
      );
    }
    return { number, sequence, bytes };
  });
}

// ── Collapsible invoice sections ────────────────────────────────
// Keep open/closed independent of invoice inclusion. Checking an optional
// section opens it; unchecking removes it from the document, not from draft state.
const InvoiceSection = ({
  title,
  icon,
  description,
  defaultOpen = false,
  included,
  onIncludedChange,
  action,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const optional = typeof included === "boolean";
  return (
    <section
      className={
        "inv-card inv-collapsible" +
        (optional && !included ? " inv-disabled-section" : "")
      }
    >
      <div className="inv-section-head inv-collapse-head">
        {optional ? (
          <label
            className={
              "inv-hicon inv-include-box" +
              (included ? " inv-include-box--checked" : "")
            }
            title={(included ? "Remove " : "Include ") + title + " in invoice"}
          >
            <input
              type="checkbox"
              checked={included}
              aria-label={"Include " + title + " in invoice"}
              onChange={(e) => {
                const next = e.target.checked;
                onIncludedChange(next);
                setOpen(next);
              }}
            />
            <span aria-hidden="true">{included ? "✓" : ""}</span>
          </label>
        ) : (
          <span className="inv-hicon" aria-hidden="true">
            {icon}
          </span>
        )}
        <button
          type="button"
          className="inv-collapse-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={(open ? "Collapse " : "Expand ") + title}
        >
          <span className="inv-collapse-title">
            <span className="inv-h2">{title}</span>
            {description && <span className="inv-sub">{description}</span>}
          </span>
          <span className="inv-chevron" aria-hidden="true">
            {open ? "−" : "+"}
          </span>
        </button>
        {action && (!optional || included) && (
          <button
            type="button"
            className="inv-add-site-btn"
            onClick={() => {
              setOpen(true);
              action.onClick();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
      {open && <div className="inv-collapse-content">{children}</div>}
    </section>
  );
};

const INVOICE_LAYOUT_CSS = `
.inv-page.inv-page--wide-preview .inv-collapse-head {display:flex;align-items:center;gap:8px;padding:10px 12px;}
.inv-page--wide-preview .inv-collapse-toggle {flex:1;min-width:0;display:flex;align-items:center;gap:9px;text-align:left;border:0;background:transparent;color:inherit;padding:0;cursor:pointer;}
.inv-page--wide-preview .inv-collapse-title {display:flex;flex:1;flex-direction:column;min-width:0;gap:3px;}
.inv-page--wide-preview .inv-collapse-title .inv-h2 {margin:0;line-height:1.3;}
.inv-page--wide-preview .inv-collapse-title .inv-sub {margin:0;line-height:1.35;}
.inv-page--wide-preview .inv-chevron {font-size:17px;line-height:1;color:var(--st-muted,#777);}
.inv-page--wide-preview .inv-include-box {
  position:relative;display:grid;place-items:center;flex:0 0 30px;
  width:30px;height:30px;min-width:30px;border-radius:6px;
  border:1px solid var(--st-border);background:var(--st-raised);color:var(--st-text);
  font-size:18px;font-weight:750;cursor:pointer;box-sizing:border-box;
}
.inv-page--wide-preview .inv-include-box--checked {background:var(--st-accent);color:white;border-color:var(--st-accent);}
.inv-page--wide-preview .inv-include-box input {position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;}
.inv-page--wide-preview .inv-include-box:focus-within {outline:2px solid var(--st-hover);outline-offset:2px;}
.inv-page--wide-preview .inv-include-box span {pointer-events:none;line-height:1;}
.inv-page--wide-preview .inv-site-autocomplete {flex:1;min-width:0;width:100%;position:relative;}
.inv-page--wide-preview .inv-site-autocomplete > input {width:100%;box-sizing:border-box;}
.inv-page--wide-preview .inv-site-options {list-style:none;padding:3px;margin:4px 0 0;border:1px solid #e0d7bd;border-radius:6px;background:#fff;max-height:190px;overflow-y:auto;color:#242424;box-shadow:0 5px 12px #0000000c;}
.inv-page--wide-preview .inv-site-option {display:flex;flex-direction:column;gap:3px;width:100%;text-align:left;border:0;border-radius:4px;background:transparent;color:#242424;cursor:pointer;padding:8px;font:inherit;}
.inv-page--wide-preview .inv-site-option:hover,
.inv-page--wide-preview .inv-site-option[aria-selected="true"] {background:var(--st-accent-bg);}
.inv-page--wide-preview .inv-site-option-text {font-size:11.5px;font-weight:600;overflow-wrap:anywhere;}
.inv-page--wide-preview .inv-site-option-detail {font-size:10.5px;color:#6a6457;overflow-wrap:anywhere;}
.inv-page--wide-preview .inv-line-name:has(.inv-site-autocomplete) {align-items:flex-start;}
.inv-page--wide-preview .inv-line-name:has(.inv-site-autocomplete) .inv-line-no {margin-top:7px;}
.inv-page--wide-preview .inv-disabled-section .inv-collapse-title {opacity:.68;}
.inv-page--wide-preview .inv-preview-scroll {min-width:0;flex:1;}
.inv-page--wide-preview .inv-preview-iframe {width:100%;max-width:none;display:block;}
.inv-page--wide-preview .inv-term-field {display:flex;gap:7px;align-items:flex-start;}
.inv-page--wide-preview .inv-term-field > span {padding-top:8px;font-size:12px;color:var(--st-muted,#777);}
.inv-page--wide-preview .inv-term-field textarea {flex:1;min-width:0;}
@media(min-width:1050px) {
  .inv-page.inv-page--wide-preview {display:grid;grid-template-columns:minmax(0,43fr) minmax(0,57fr);min-width:0;}
  .inv-page.inv-page--wide-preview > .inv-editor-col,
  .inv-page.inv-page--wide-preview > .inv-preview-panel {width:100%;min-width:0;max-width:none;min-height:0;box-sizing:border-box;}
}
@media(max-width:640px) {
  .inv-page--wide-preview .inv-collapse-head {flex-wrap:wrap;}
  .inv-page--wide-preview .inv-collapse-head .inv-add-site-btn {max-width:100%;}
}
`;

// ── Site directory autocomplete ──────────────────────────────────
const normalizeSiteText = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/(\d)\s*[x×]\s*(\d)/g, "$1 x $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const siteAddress = (site) => String(site?.address || site?.label || "").trim();

const siteDetail = (site) => {
  const city = String(site?.city || "Rajkot").trim() || "Rajkot";
  const width = String(site?.widthFt ?? "").trim();
  const height = String(site?.heightFt ?? "").trim();
  const size = site?.isKiosk
    ? site.bookedPoles ? `${site.bookedPoles} poles` : `${site.poles} poles / ${site.displays} displays`
    : width && height ? `${width} x ${height}ft` : "";
  return [city, size, site?.backlit === true ? "Backlit" : ""]
    .filter(Boolean)
    .join(" | ");
};

// Pre-index once, including full labels so address words, size, and lighting
// can all be used to find a site. Preserve distinct sizes at the same address.
const buildSiteIndex = (sites) =>
  (Array.isArray(sites) ? sites : [])
    .filter((site) => site && siteAddress(site))
    .map((site, index) => ({
      site,
      index,
      address: normalizeSiteText(siteAddress(site)),
      label: normalizeSiteText(site.label),
      search: normalizeSiteText(
        [
          site.label,
          siteAddress(site),
          siteDetail(site),
          site.isKiosk ? "kiosk" : "",
        ]
          .filter(Boolean)
          .join(" "),
      ),
    }));

const searchSiteIndex = (index, query, limit = 8) => {
  const normalized = normalizeSiteText(query);
  if (!normalized) return [];
  const words = normalized.split(" ");
  return index
    .filter((row) => words.every((word) => row.search.includes(word)))
    .map((row) => ({
      ...row,
      score:
        (row.address === normalized || row.label === normalized ? 100 : 0) +
        (row.address.startsWith(normalized) ? 20 : 0) +
        words.filter((word) =>
          row.address.split(" ").some((part) => part.startsWith(word)),
        ).length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((row) => row.site);
};

const uniqueExactSite = (index, query) => {
  const normalized = normalizeSiteText(query);
  if (!normalized) return null;
  const matches = index.filter(
    (row) => row.address === normalized || row.label === normalized,
  );
  return matches.length === 1 ? matches[0].site : null;
};

const SiteAutocomplete = React.memo(({ id, value, onChange, onSelect, siteIndex }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = "inv-site-suggestions-" + id;
  const matches = useMemo(() => searchSiteIndex(siteIndex, value), [siteIndex, value]);
  const show = open && matches.length > 0;
  const choose = (site) => {
    onSelect(site);
    setOpen(false);
    setActive(-1);
  };
  const handleChange = (event) => {
    const next = event.target.value;
    const exact = uniqueExactSite(siteIndex, next);
    if (exact) {
      choose(exact);
      return;
    }
    onChange(next);
    setActive(-1);
    setOpen(true);
  };
  const handleKey = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setOpen(true);
      setActive((previous) => Math.min(previous + 1, matches.length - 1));
      return;
    }
    if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setActive((previous) => Math.max(-1, previous - 1));
      return;
    }
    if (event.key === "Enter" && show) {
      event.preventDefault();
      const selected =
        active >= 0
          ? matches[active]
          : matches.length === 1
            ? matches[0]
            : null;
      if (selected) choose(selected);
    }
  };
  useEffect(() => {
    if (show && active >= 0) {
      document
        .getElementById(listId + "-" + active)
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [show, active, listId]);
  return (
    <div className="inv-site-autocomplete">
      <input
        className="st-field__input"
        style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
        placeholder="Search hoarding / site address"
        aria-label="Site address"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={show ? listId : undefined}
        aria-activedescendant={
          show && active >= 0 ? listId + "-" + active : undefined
        }
        autoComplete="off"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKey}
        onFocus={() => {
          setActive(-1);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
      />
      {show && (
        <ul
          className="inv-site-options"
          id={listId}
          role="listbox"
          aria-label="Matching sites"
        >
          {matches.map((site, index) => (
            <li key={index} role="presentation">
              <button
                id={listId + "-" + index}
                role="option"
                aria-selected={active === index}
                tabIndex={-1}
                className="inv-site-option"
                type="button"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(site)}
              >
                <span className="inv-site-option-text">
                  {siteAddress(site)}
                </span>
                <span className="inv-site-option-detail">
                  {siteDetail(site)}
                  {site.isKiosk ? " | Kiosk" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

// ── Line item rows (module-level = stable component identity = no focus loss) ──

const MediaLine = React.memo(({ r, idx, onUpdate, onRemove, sharedSac, siteIndex }) => {
  const sub =
    parseAmt(r.rate) *
    parseAmt(r.qty) *
    (r.unit === "fixed" ? 1 : parseAmt(r.duration));
  return (
    <div className="inv-line">
      <div className="inv-line-top">
        <div className="inv-line-name">
          <span className="inv-line-no">
            {String(idx + 1).padStart(2, "0")}
          </span>
          <SiteAutocomplete
            id={r.id}
            siteIndex={siteIndex}
            value={r.name}
            onChange={(value) => onUpdate(r.id, { name: value })}
            onSelect={(site) =>
              onUpdate(r.id, {
                name: siteAddress(site),
                detail: siteDetail(site),
              })
            }
          />
        </div>
        <div className="inv-line-total">
          <b>{fmtMoney(sub)}</b>
          <button
            className="inv-icon-btn"
            onClick={() => onRemove(r.id)}
            title="Remove"
          >
            ×
          </button>
        </div>
      </div>
      <div className="inv-line-mid">
        <div className="inv-field">
          <label className="inv-label">Location / size / site ID</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11, minHeight: 31, padding: "6px 8px" }}
            placeholder="e.g. Rajkot | 20 × 10 ft | Site ID: W001"
            value={r.detail}
            onChange={(e) => onUpdate(r.id, { detail: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label">SAC code</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11, minHeight: 31, padding: "6px 8px" }}
            value={sharedSac}
            readOnly
            title="Change the shared SAC code in Supplier details"
          />
        </div>
      </div>
      <div className="inv-quant-grid">
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Qty</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            step="0.01"
            value={r.qty}
            onChange={(e) => onUpdate(r.id, { qty: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Duration</label>
          <div className="inv-period-combo">
            <input
              className="st-field__input"
              style={{ fontSize: 11.5, minHeight: 32, padding: "6px 5px" }}
              type="number"
              min="0"
              step="0.01"
              value={r.duration}
              onChange={(e) => onUpdate(r.id, { duration: e.target.value })}
            />
            <select
              className="st-field__input"
              style={{ fontSize: 11.5, minHeight: 32, padding: "6px 4px" }}
              value={r.unit}
              onChange={(e) => onUpdate(r.id, { unit: e.target.value })}
            >
              <option value="month">Month</option>
              <option value="day">Day</option>
              <option value="fixed">Fixed</option>
            </select>
          </div>
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Unit rate (₹)</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            step="0.01"
            value={r.rate}
            onChange={(e) => onUpdate(r.id, { rate: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">GST (%)</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={r.gst}
            onChange={(e) => onUpdate(r.id, { gst: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
});

const ProdLine = React.memo(({ r, idx, onUpdate, onRemove, sharedSac }) => {
  const sub = parseAmt(r.rate) * parseAmt(r.qty);
  return (
    <div className="inv-line">
      <div className="inv-line-top">
        <div className="inv-line-name">
          <span className="inv-line-no">
            {String(idx + 1).padStart(2, "0")}
          </span>
          <input
            className="st-field__input"
            style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
            placeholder="Flex printing / Mounting"
            value={r.name}
            onChange={(e) => onUpdate(r.id, { name: e.target.value })}
          />
        </div>
        <div className="inv-line-total">
          <b>{fmtMoney(sub)}</b>
          <button
            className="inv-icon-btn"
            onClick={() => onRemove(r.id)}
            title="Remove"
          >
            ×
          </button>
        </div>
      </div>
      <div className="inv-line-mid">
        <div className="inv-field">
          <label className="inv-label">Location / detail</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11, minHeight: 31, padding: "6px 8px" }}
            placeholder="Site details"
            value={r.detail}
            onChange={(e) => onUpdate(r.id, { detail: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label">SAC code</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11, minHeight: 31, padding: "6px 8px" }}
            value={sharedSac}
            readOnly
            title="Change the shared SAC code in Supplier details"
          />
        </div>
      </div>
      <div className="inv-quant-grid">
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Quantity</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            step="0.01"
            value={r.qty}
            onChange={(e) => onUpdate(r.id, { qty: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Unit</label>
          <select
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            value={r.unit}
            onChange={(e) => onUpdate(r.id, { unit: e.target.value })}
          >
            <option value="sq ft">Sq ft</option>
            <option value="site">Site</option>
            <option value="pole">Pole</option>
            <option value="piece">Piece</option>
            <option value="job">Job</option>
          </select>
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">Unit rate (₹)</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            step="0.01"
            value={r.rate}
            onChange={(e) => onUpdate(r.id, { rate: e.target.value })}
          />
        </div>
        <div className="inv-field">
          <label className="inv-label inv-label--dim">GST (%)</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11.5, minHeight: 32, padding: "6px 7px" }}
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={r.gst}
            onChange={(e) => onUpdate(r.id, { gst: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
});

const InvoiceGenerator = () => {
  const session = useOutletContext();
  const location = useLocation();
  const { sites, loading, error, refresh } = useInventory();
  const selection = location.state?.invoiceBooking;
  if (session?.role !== "ceo") return <Navigate to={studioPath("inventory")} replace />;
  if (selection && loading) return <div className="iv-empty" role="status">Loading bookings…</div>;
  const booking = selection && bookingInvoice(sites, selection);
  if (selection && !booking) {
    return (
      <div className="iv-empty">
        <p role="alert">{error || "The booking changed or is incomplete. Review it before creating an invoice."}</p>
        {error && <button className="st-btn" onClick={refresh}>Try again</button>}
        <Link to={studioPath("dashboard")}>Return to dashboard</Link>
      </div>
    );
  }
  return <InvoiceDraft key={location.key} session={session} selection={selection} />;
};

function InvoiceDraft({ session, selection }) {
  const { sites, today, loading, error } = useInventory();
  const [source, setSource] = useState(selection);
  const [lastIssued, setLastIssued] = useState(null);
  const [pendingGST, setPendingGST] = useState([]);
  const dirty = useRef(false);
  const mobile = useIsMobile();
  const active = useMemo(() => runningCampaigns(sites, today), [sites, today]);
  const booking = source && bookingInvoice(sites, source);
  const sourceKey = source?.campaignId || source?.id || "";
  const optionKey = site => site.booking.campaignId || site._id;
  const changeCampaign = id => {
    if (dirty.current && !window.confirm("Replace this draft? Unsaved invoice details will be cleared.")) return;
    const site = active.find(c => optionKey(c.members[0]) === id)?.members[0];
    dirty.current = false;
    setSource(site ? { id: site._id, campaignId: site.booking.campaignId, updatedAt: site.updatedAt } : null);
  };
  const picker = (
    <label className="inv-campaign-picker">
      <span><MdOutlineCampaign size={19} /> Running campaigns</span>
      <select className="st-field__select" disabled={loading} value={sourceKey}
        onChange={e => changeCampaign(e.target.value)}>
        <option value="">{loading ? "Loading campaigns…" : error ? "Campaigns unavailable · Manual invoice"
          : active.length ? "Manual invoice" : "Manual invoice · No running campaigns"}</option>
        {source && !active.some(c => optionKey(c.members[0]) === sourceKey) &&
          <option value={sourceKey}>{booking?.campaignName || booking?.clientName} · From dashboard</option>}
        {active.map(({ key, members, name, start, end }) => (
          <option key={key} value={optionKey(members[0])}>
            {name}{members[0].booking.campaignName ? " · " + members[0].booking.clientName : ""}
            {!mobile && " · " + formatDate(start) + " – " + formatDate(end)}
          </option>
        ))}
      </select>
    </label>
  );
  return <InvoiceEditor key={sourceKey || "manual"} session={session} booking={booking}
    picker={picker} dirty={dirty} lastIssued={lastIssued} setLastIssued={setLastIssued}
    pendingGST={pendingGST} setPendingGST={setPendingGST} />;
};

const InvoiceEditor = ({ session, booking, picker, dirty, lastIssued, setLastIssued, pendingGST, setPendingGST }) => {
  const mobile = useIsMobile();
  const [preview, setPreview] = useState(false);
  const setNavSlot = useNavActions();
  const { sites, error: inventoryError } = useInventory();
  const siteIndex = useMemo(() => buildSiteIndex(sites), [sites]);

  useEffect(() => {
    const main = document.querySelector(".st-main");
    if (!main) return;
    const prev = main.style.overflow;
    main.style.overflow = "hidden";
    return () => {
      main.style.overflow = prev;
    };
  }, []);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const generateRef = useRef(null);
  const issuingRef = useRef(false);
  const [savingGST, setSavingGST] = useState(false);
  const [pendingRecord, setPendingRecord] = useState(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const saveRecord = useCallback(async (record) => {
    setSavingRecord(true);
    try {
      const r = await fetch("/api/invoice/record", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!r.ok && r.status !== 409) throw new Error("Save failed");
      setPendingRecord(null);
    } catch {
      setPendingRecord(record);
    } finally {
      setSavingRecord(false);
    }
  }, []);
  const persistGST = async record => {
    setSavingGST(true);
    try {
      await saveGST(record);
      setPendingGST(prev => prev.filter(item => item.gstin !== record.gstin));
    } catch {
      setPendingGST(prev => [...prev.filter(item => item.gstin !== record.gstin), record]);
    } finally {
      setSavingGST(false);
    }
  };

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }, []);

  // Invoice fields
  const [invoiceDate, setInvoiceDate] = useState(() => indiaDate());
  // A revision update refreshes the displayed counter after generation or
  // changes in another tab. Read the current value each render; no ESLint
  // suppression or extra hooks configuration is needed.
  const [, setSequenceRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setSequenceRevision((value) => value + 1);
    const onStorage = (event) => {
      if (event.key === null || event.key.startsWith(INVOICE_SEQUENCE_PREFIX))
        refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const sequenceState = (() => {
    try {
      return { next: readNextInvoiceSequence(invoiceDate), error: "" };
    } catch (error) {
      return { next: null, error: error.message };
    }
  })();
  const [paymentDueDate, setPaymentDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [poNumber, setPoNumber] = useState("");
  const [clientName, setClientName] = useState(booking?.clientName || "");
  const [clientAddress, setClientAddress] = useState("");
  const [clientGST, setClientGST] = useState("");
  const [manualInvoiceNo, setManualInvoiceNo] = useState(null);
  const autoInvoiceNo = genInvoiceNo(
    invoiceDate,
    clientName,
    clientGST,
    sequenceState.next,
  );
  const invoiceNo = manualInvoiceNo ?? autoInvoiceNo;
  const [clientState, setClientState] = useState("Gujarat (24)");
  const [placeOfSupply, setPlaceOfSupply] = useState("Gujarat (24)");
  const [reverseCharge, setReverseCharge] = useState("No");

  // GST registration lookup: a complete checksum-valid number triggers search.
  // We only apply the returned values when the user explicitly clicks Prefill.
  const gstin = clientGST.trim().toUpperCase();
  const gstFormat = parseGSTIN(gstin);
  const isCEO = session?.role === "ceo";
  const [gstLookup, setGstLookup] = useState({ gstin: "", status: "idle" });
  const [gstRetry, setGstRetry] = useState(0);
  const [lastPrefilledGST, setLastPrefilledGST] = useState("");
  const gstCache = useRef(new Map());
  const activeLookup =
    gstLookup.gstin === gstin ? gstLookup : { status: "idle" };
  const gstClient =
    activeLookup.status === "ready" ? activeLookup.result.client : null;
  const gstReady = Boolean(
    gstClient && gstFormat.valid && gstClient.gstin === gstin,
  );

  useEffect(() => {
    if (!isCEO || !parseGSTIN(gstin).valid) return;
    const cached = gstCache.current.get(gstin);
    if (cached && Date.now() - cached.at < GST_LOOKUP_TTL) {
      setGstLookup({ gstin, status: "ready", result: cached.result });
      return;
    }
    let current = true;
    const controller = new AbortController();
    setGstLookup({ gstin, status: "loading" });
    const timer = setTimeout(async () => {
      try {
        const result = await lookupGSTClient(gstin, controller.signal);
        if (!current) return;
        gstCache.current.set(gstin, { at: Date.now(), result });
        setGstLookup({ gstin, status: "ready", result });
      } catch (err) {
        if (!current || err.name === "AbortError") return;
        setGstLookup({ gstin, status: "error", message: err.message });
      }
    }, 650);
    return () => {
      current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [gstin, gstRetry, isCEO]);

  const retryGST = () => {
    gstCache.current.delete(gstin);
    setGstRetry((value) => value + 1);
  };

  const prefillGST = () => {
    if (!gstReady) return;
    dirty.current = true;
    setClientName(gstClient.legalName);
    // If the provider omitted the registered address, preserve manual input.
    if (gstClient.address) setClientAddress(gstClient.address);
    const stateName = gstClient.state || gstFormat.stateName;
    if (stateName) setClientState(stateName + " (" + gstFormat.stateCode + ")");
    setLastPrefilledGST(gstin);
    // Place of supply and GST mode are separate billing decisions.
    showToast(
      gstClient.address
        ? "Client details prefilled. Review address and place of supply."
        : "Client details prefilled. Enter the missing billing address.",
    );
  };

  // Optional sections: values remain available when a section is unchecked.
  const [includeCampaign, setIncludeCampaign] = useState(Boolean(booking));
  const [includeMedia, setIncludeMedia] = useState(true);
  const [includeProduction, setIncludeProduction] = useState(false);
  const [includeBank, setIncludeBank] = useState(true);
  const [includeTerms, setIncludeTerms] = useState(true);
  const [campaignFrom, setCampaignFrom] = useState(booking?.from || "");
  const [campaignTo, setCampaignTo] = useState(booking?.to || "");
  const [campaignRef, setCampaignRef] = useState(booking?.campaignName || "");
  const [mediaItems, setMediaItems] = useState(() => booking
    ? booking.items.map(({ site, period, ...charges }) => ({
        ...newMediaItem(), ...charges, name: siteAddress(site),
        detail: [siteDetail(site), period].filter(Boolean).join(" | "),
      }))
    : [newMediaItem()]);
  const [productionItems, setProductionItems] = useState([]);
  const [sharedSac, setSharedSac] = useState(DEFAULT_SAC);
  const [gstMode, setGstMode] = useState("intra");
  const [globalDiscount, setGlobalDiscount] = useState("0");
  const [terms, setTerms] = useState(() => [...DEFAULT_TERMS]);
  const [minaalGST, setMinaalGST] = useState("24ADGPK1209E1Z6");
  const [bank, setBank] = useState(loadBankDefaults);
  const updateBank = (key, value) =>
    setBank((previous) => ({ ...previous, [key]: value }));
  const saveBankDefaults = () => {
    if (!bankComplete(bank)) {
      showToast("Replace the bank placeholders before saving defaults.");
      return;
    }
    try {
      localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(bank));
      showToast("Bank defaults saved for future invoices on this browser.");
    } catch {
      showToast("Bank defaults could not be saved on this browser.");
    }
  };

  // A single invoice payload drives the live PDF, totals, and download.
  // Unchecked charges are excluded from the amounts and from the PDF itself.
  const draft = useMemo(() => {
    const activeMedia = includeMedia ? mediaItems : [];
    const activeProduction = includeProduction ? productionItems : [];
    const partialMedia = activeMedia.filter(
      (item) => !isBlankItem(item) && !validItem(item, true),
    );
    const partialProduction = activeProduction.filter(
      (item) => !isBlankItem(item) && !validItem(item, false),
    );
    const validMedia = activeMedia.filter((item) => validItem(item, true));
    const validProduction = activeProduction.filter((item) =>
      validItem(item, false),
    );
    const sac = sharedSac.trim();
    const discount = Number(globalDiscount === "" ? 0 : globalDiscount);
    const data = {
      invoiceNo: invoiceNo.trim() || "DRAFT",
      invoiceDate: invoiceDate || indiaDate(),
      dueDate: paymentDueDate || undefined,
      supplier: {
        name: "Minaal Publicity",
        gstin: minaalGST.trim() || "24XXXXX0000X1ZX",
      },
      client: {
        name: clientName.trim() || "Client Name",
        address: clientAddress || "",
        gstin: clientGST.trim() || undefined,
        state: clientState || undefined,
      },
      placeOfSupply: placeOfSupply.trim() || "Gujarat (24)",
      reverseCharge: reverseCharge === "Yes",
      poReference: poNumber.trim() || undefined,
      campaign: includeCampaign ? campaignRef.trim() || undefined : undefined,
      billingFrom: includeCampaign ? campaignFrom || undefined : undefined,
      billingTo: includeCampaign ? campaignTo || undefined : undefined,
      mediaItems: validMedia.map((it) => ({
        description: it.name.trim(),
        details: it.detail || undefined,
        sac,
        quantity: numberValue(it.qty),
        duration: it.unit === "fixed" ? 1 : numberValue(it.duration),
        billingBasis: it.unit || "month",
        rate: numberValue(it.rate),
        gstRate: numberValue(it.gst),
      })),
      productionItems: validProduction.map((it) => ({
        description: it.name.trim(),
        details: it.detail || undefined,
        hsnSac: sac,
        quantity: numberValue(it.qty),
        unit: it.unit || "job",
        rate: numberValue(it.rate),
        gstRate: numberValue(it.gst),
      })),
      discountAmount: discount,
      taxMode: gstMode,
      bank: includeBank ? { ...bank } : undefined,
      terms: includeTerms
        ? terms.map((term) => term.trim()).filter(Boolean)
        : [],
    };
    let previewError = "";
    let totals = null;
    if (!data.mediaItems.length && !data.productionItems.length) {
      previewError =
        "Select a charge section and complete at least one line item.";
    } else if (!/^\d{6}$/.test(sac)) {
      previewError =
        "Enter a valid six-digit shared SAC code in Supplier details.";
    } else {
      try {
        totals = calculateInvoice(data);
      } catch (error) {
        previewError = error.message;
      }
    }
    return {
      data,
      totals,
      previewError,
      partialCount: partialMedia.length + partialProduction.length,
    };
  }, [
    includeCampaign,
    includeMedia,
    includeProduction,
    includeBank,
    includeTerms,
    invoiceNo,
    invoiceDate,
    paymentDueDate,
    minaalGST,
    clientName,
    clientAddress,
    clientGST,
    clientState,
    placeOfSupply,
    reverseCharge,
    poNumber,
    campaignRef,
    campaignFrom,
    campaignTo,
    sharedSac,
    mediaItems,
    productionItems,
    globalDiscount,
    gstMode,
    bank,
    terms,
  ]);

  const totals = draft.totals;
  const mediaSubtotal = (totals?.mediaPaise || 0) / 100;
  const productionSubtotal = (totals?.productionPaise || 0) / 100;
  const discount = (totals?.discountPaise || 0) / 100;
  const taxAmount = (prefix) =>
    (totals?.taxes || [])
      .filter((tax) => tax.label.startsWith(prefix))
      .reduce((sum, tax) => sum + tax.paise, 0) / 100;
  const cgst = taxAmount("CGST");
  const sgst = taxAmount("SGST");
  const igst = taxAmount("IGST");
  const grandTotal = (totals?.totalPaise || 0) / 100;

  // ── Live PDF preview ─────────────────────────────────────────────
  const [previewResult, setPreviewResult] = useState(null);
  const previewUrl = previewResult?.draft === draft ? previewResult.url : null;
  const [previewSpinner, setPreviewSpinner] = useState(false);
  const [previewIssue, setPreviewIssue] = useState("");
  const lhCacheRef = useRef(null);
  const urlRef = useRef(null);
  const getLh = useCallback(async () => {
    if (lhCacheRef.current) return lhCacheRef.current;
    const response = await fetch("/studio/LetterHead.pdf");
    if (!response.ok) throw new Error("Letterhead not found");
    lhCacheRef.current = await response.arrayBuffer();
    return lhCacheRef.current;
  }, []);

  // Clear obsolete previews immediately (never leave a hidden section visible).
  // Ignore any async result from a superseded invoice draft.
  useEffect(() => {
    let current = true;
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setPreviewResult(null);
    setPreviewIssue(draft.previewError);
    if (draft.previewError) {
      setPreviewSpinner(false);
      return () => {
        current = false;
      };
    }
    setPreviewSpinner(true);
    const timer = setTimeout(async () => {
      try {
        const bytes = await generateInvoicePdf(await getLh(), draft.data);
        if (!current) return;
        const url = URL.createObjectURL(
          new Blob([bytes], { type: "application/pdf" }),
        );
        urlRef.current = url;
        setPreviewResult({ draft, url });
        setPreviewIssue("");
      } catch (error) {
        if (current)
          setPreviewIssue(error.message || "Unable to render preview.");
      } finally {
        if (current) setPreviewSpinner(false);
      }
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [draft, getLh]);
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  // ── Item management ──────────────────────────────────────────────

  const updMedia = useCallback(
    (id, p) =>
      setMediaItems((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...p } : r)),
      ),
    [],
  );
  const updProd = useCallback(
    (id, p) =>
      setProductionItems((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...p } : r)),
      ),
    [],
  );
  const remMedia = useCallback(
    (id) => setMediaItems((prev) => prev.filter((r) => r.id !== id)),
    [],
  );
  const remProd = useCallback(
    (id) => setProductionItems((prev) => prev.filter((r) => r.id !== id)),
    [],
  );

  // ── navSlot ──────────────────────────────────────────────────────

  generateRef.current = () => generatePDF();

  useEffect(() => {
    if (!setNavSlot) return;
    setNavSlot(
      <div className="inv-issue-actions">
        {lastIssued && (
          <button
            type="button"
            className="st-btn"
            style={{ padding: "0.4rem 0.875rem", fontSize: "0.8125rem" }}
            disabled={busy}
            aria-label="Re-download last"
            title={
              "Download " +
              lastIssued.number +
              " again without consuming another number"
            }
            onClick={() => {
              try {
                downloadInvoicePdf(lastIssued.bytes, lastIssued.number);
                showToast("Re-downloaded " + lastIssued.number + ".");
              } catch (error) {
                showToast("Download failed: " + error.message);
              }
            }}
          >
            <MdDownload size={17} /><span>Re-download last</span>
          </button>
        )}
        <button
          className="st-btn st-btn--gold"
          style={{ padding: "0.4rem 0.875rem", fontSize: "0.8125rem" }}
          disabled={busy || savingGST}
          onClick={() => generateRef.current?.()}
        >
          {busy ? (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
            >
              <span className="st-spinner" style={{ width: 13, height: 13 }} />
              Generating…
            </span>
          ) : (
            "Generate Invoice"
          )}
        </button>
      </div>,
    );
    return () => setNavSlot(null);
  }, [busy, savingGST, lastIssued, setNavSlot, showToast]);

  // ── PDF generation ───────────────────────────────────────────────

  async function generatePDF() {
    if (issuingRef.current || savingGST) return;
    if (sequenceState.error) {
      showToast(sequenceState.error);
      return;
    }
    if (!clientName.trim() || !invoiceNo.trim() || !invoiceDate) {
      showToast("Enter the client name, invoice number and invoice date.");
      return;
    }
    if (!VALID_INVOICE_NUMBER.test(invoiceNo.trim())) {
      showToast(
        "Invoice number must be 1–16 letters, digits, slashes or hyphens.",
      );
      return;
    }
    if (gstin && clientName.trim().length > 300) {
      showToast("Use a client name of up to 300 characters.");
      return;
    }
    if (gstin && !gstFormat.valid) {
      showToast("Check the client GSTIN or leave it blank.");
      return;
    }
    if (!minaalGST.trim() || !placeOfSupply.trim()) {
      showToast("Enter the supplier GSTIN and place of supply.");
      return;
    }
    if (draft.previewError) {
      showToast(draft.previewError);
      return;
    }
    if (draft.partialCount) {
      showToast(
        "Complete or remove incomplete line items in included sections.",
      );
      return;
    }
    if (
      includeCampaign &&
      !campaignRef.trim() &&
      !campaignFrom &&
      !campaignTo
    ) {
      showToast("Enter campaign details or uncheck the Campaign section.");
      return;
    }
    if (
      includeCampaign &&
      campaignFrom &&
      campaignTo &&
      campaignTo < campaignFrom
    ) {
      showToast("Campaign end date cannot be before the start date.");
      return;
    }
    if (includeBank && !bankComplete(bank)) {
      showToast(
        "Replace bank placeholders, or uncheck Bank details to omit them.",
      );
      return;
    }
    if (includeTerms && terms.some((term) => !term.trim())) {
      showToast("Complete all four terms, or uncheck Terms and conditions.");
      return;
    }
    issuingRef.current = true;
    setBusy(true);
    let issued = null;
    try {
      issued = await issueNumberedInvoice(
        invoiceDate,
        clientName,
        clientGST,
        async (number) =>
          generateInvoicePdf(await getLh(), {
            ...draft.data,
            invoiceNo: number,
          }),
        manualInvoiceNo,
      );
      setLastIssued(issued);
      if (gstin) {
        persistGST({
          clientName: clientName.trim(), gstin,
          bookingName: booking && (clientName === booking.clientName || lastPrefilledGST === gstin)
            ? booking.clientName : undefined,
        });
      }
      // A manual number is a one-invoice override. Return to automatic
      // numbering for the next new invoice.
      setManualInvoiceNo(null);
      // Update the preview to display the next available invoice number.
      setSequenceRevision((value) => value + 1);
      downloadInvoicePdf(issued.bytes, issued.number);
      saveRecord({
        invoiceNo: issued.number,
        invoiceDate,
        dueDate: paymentDueDate || undefined,
        clientName: clientName.trim(),
        clientGST: gstin || undefined,
        campaignName: (booking?.campaignName || campaignRef.trim()) || undefined,
        totalPaise: draft.totals?.totalPaise ?? 0,
      });
      showToast(
        "Invoice " +
          issued.number +
          " generated. Next serial: " +
          (issued.sequence < MAX_INVOICE_SEQUENCE
            ? String(issued.sequence + 1).padStart(4, "0")
            : "exhausted") +
          ".",
      );
    } catch (err) {
      console.error(err);
      if (issued) {
        showToast(
          "Invoice " + issued.number + " was issued. Use Re-download last.",
        );
      } else {
        showToast("PDF generation failed: " + err.message);
      }
    } finally {
      issuingRef.current = false;
      setBusy(false);
    }
  }

  if (session?.role !== "ceo") return null;

  // ── Line item rows ───────────────────────────────────────────────

  return (
    <div className="inv-page inv-page--wide-preview" data-preview={preview}>
      <style>{INVOICE_LAYOUT_CSS}</style>
      <div className="st-phone-tabs">
        <button aria-pressed={!preview} onClick={() => setPreview(false)}><MdOutlineEdit /> Invoice</button>
        <button aria-pressed={preview} onClick={() => setPreview(true)}><MdOutlinePictureAsPdf /> Preview &amp; tax</button>
      </div>
      {pendingGST.length > 0 && <div role="alert" className="inv-save-warning">
        Invoice issued. GSTIN for {pendingGST[0].clientName} wasn’t saved.
        <button className="st-btn" disabled={savingGST || busy} onClick={() => persistGST(pendingGST[0])}>Retry save</button>
      </div>}
      {pendingRecord && <div role="alert" className="inv-save-warning">
        Invoice issued. Payment record wasn’t saved.
        <button className="st-btn" disabled={savingRecord || busy} onClick={() => saveRecord(pendingRecord)}>Retry save</button>
      </div>}
      {/* ── Left: scrollable form ── */}
      <div className="inv-editor-col">
        <div className="inv-editor">
          <fieldset className="inv-source" disabled={busy || savingGST}>{picker}</fieldset>
          <div className="inv-fields" onChangeCapture={() => { dirty.current = true; }}
            onClickCapture={e => { if (e.target.closest(".inv-add-site-btn, .inv-icon-btn, .inv-site-option")) dirty.current = true; }}>
          {booking && (
            <div className="inv-booking-note">
              <strong>{booking.clientName} · {booking.items.length} {booking.items.length === 1 ? "site" : "sites"}</strong>
              {formatDate(booking.from)} – {formatDate(booking.to)}
              {!mobile && <span>Review the sites, billing dates and GST before generating. Changes here only affect this invoice.</span>}
            </div>
          )}
          {/* Client & Invoice Details */}
          <InvoiceSection
            title="Client & invoice details"
            icon="▥"
            defaultOpen
            description="Billing recipient and invoice information"
          >
            <div className="inv-card-body">
              <div className="inv-2col">
                <div className="inv-field inv-span">
                  <label className="inv-label" htmlFor="client-gstin">
                    Client GSTIN
                  </label>
                  {!gstin && <SavedGST clientName={clientName} onSelect={value => {
                    dirty.current = true;
                    setClientGST(value);
                  }} />}
                  <div
                    style={{ display: "flex", alignItems: "stretch", gap: 8 }}
                  >
                    <input
                      id="client-gstin"
                      className="st-field__input"
                      style={{
                        fontSize: 12,
                        minHeight: 34,
                        padding: "7px 8px",
                        flex: 1,
                        minWidth: 0,
                      }}
                      placeholder={mobile ? "Client GSTIN" : "Enter 15-character GSTIN"}
                      maxLength={15}
                      autoComplete="off"
                      spellCheck={false}
                      value={clientGST}
                      onChange={(e) =>
                        setClientGST(
                          e.target.value.replace(/\s/g, "").toUpperCase(),
                        )
                      }
                      aria-invalid={gstin.length === 15 && !gstFormat.valid}
                    />
                    <button
                      type="button"
                      className="st-btn st-btn--gold"
                      style={{
                        padding: "6px 12px",
                        fontSize: 12,
                        whiteSpace: "nowrap",
                      }}
                      disabled={!gstReady}
                      onClick={prefillGST}
                    >
                      {gstFormat.valid &&
                      (activeLookup.status === "loading" ||
                        activeLookup.status === "idle")
                        ? "Looking up…"
                        : "Prefill details"}
                    </button>
                  </div>
                  <div
                    aria-live="polite"
                    style={{ fontSize: 11, lineHeight: 1.5, marginTop: 5 }}
                  >
                    {!gstin && (
                      <span style={{ color: "#777" }}>
                        Enter a GSTIN to retrieve registered business details,
                        or fill in the client manually.
                      </span>
                    )}
                    {gstin.length > 0 && gstin.length < 15 && (
                      <span style={{ color: "#777" }}>
                        GSTIN: {gstin.length}/15 characters
                      </span>
                    )}
                    {gstin.length === 15 && !gstFormat.valid && (
                      <span style={{ color: "#b42318" }}>
                        Invalid GSTIN format or checksum. Please check the
                        number.
                      </span>
                    )}
                    {gstFormat.valid &&
                      (activeLookup.status === "loading" ||
                        activeLookup.status === "idle") && (
                        <span style={{ color: "#777" }}>
                          Checking registration and postal details…
                        </span>
                      )}
                    {activeLookup.status === "error" && gstFormat.valid && (
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ color: "#b42318" }}>
                          {activeLookup.message}
                        </span>
                        <button
                          type="button"
                          onClick={retryGST}
                          style={{
                            border: 0,
                            background: "transparent",
                            color: "#a66b00",
                            cursor: "pointer",
                            textDecoration: "underline",
                            fontSize: 11,
                          }}
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>
                  {gstReady && (
                    <div
                      style={{
                        border: "1px solid #eadfc6",
                        background: "var(--st-raised)",
                        borderRadius: 6,
                        padding: 10,
                        marginTop: 5,
                        fontSize: 12,
                        lineHeight: 1.55,
                        color: "#333",
                        overflowWrap: "anywhere",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: 8,
                        }}
                      >
                        <strong>{gstClient.legalName}</strong>
                        <strong
                          style={{
                            color:
                              gstClient.registrationStatus.toLowerCase() ===
                              "active"
                                ? "#147445"
                                : "#b42318",
                            fontSize: 11,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {gstClient.registrationStatus || "Status unknown"}
                        </strong>
                      </div>
                      {gstClient.tradeName &&
                        gstClient.tradeName !== gstClient.legalName && (
                          <div>Trade name: {gstClient.tradeName}</div>
                        )}
                      {gstClient.address && <div>{gstClient.address}</div>}
                      <div style={{ color: "#666", fontSize: 11 }}>
                        {[
                          gstClient.district,
                          gstClient.state
                            ? gstClient.state + " (" + gstClient.stateCode + ")"
                            : gstClient.stateCode,
                          gstClient.pincode,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      <div
                        style={{ color: "#777", fontSize: 11, marginTop: 4 }}
                      >
                        {gstClient.postalStatus === "matched"
                          ? "PIN details found"
                          : gstClient.postalStatus === "conflict"
                            ? "Postal state differs from GST registration. Review address."
                            : gstClient.postalStatus === "unavailable"
                              ? "Postal lookup unavailable; GST address retained."
                              : "No PIN returned; review the billing address."}
                        {gstClient.lastUpdated
                          ? " · GST data updated " + gstClient.lastUpdated
                          : ""}
                        {activeLookup.result.providerCached ||
                        activeLookup.result.appCached
                          ? " · Cached result"
                          : ""}
                      </div>
                      {gstClient.registrationStatus.toLowerCase() !==
                        "active" && (
                        <div style={{ color: "#b42318" }}>
                          Review registration status before issuing this
                          invoice.
                        </div>
                      )}
                      {!gstClient.address && (
                        <div style={{ color: "#b42318" }}>
                          No registered street address returned. Enter the
                          correct billing address manually.
                        </div>
                      )}
                    </div>
                  )}
                  {lastPrefilledGST && lastPrefilledGST !== gstin && (
                    <div
                      style={{ color: "#a66b00", fontSize: 11, marginTop: 5 }}
                    >
                      GSTIN changed after prefill. Review the existing name,
                      address and state before issuing the invoice.
                    </div>
                  )}
                </div>
                <div className="inv-field inv-span">
                  <label className="inv-label">
                    Client / company name{" "}
                    <span style={{ color: "var(--st-accent)" }}>*</span>
                  </label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    placeholder="Enter client name"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                  />
                </div>
                <div className="inv-field inv-span">
                  <label className="inv-label">Billing address</label>
                  <textarea
                    className="st-field__textarea"
                    style={{ fontSize: 12, padding: "7px 8px", minHeight: 56 }}
                    rows={2}
                    placeholder="Address"
                    value={clientAddress}
                    onChange={(e) => setClientAddress(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">State</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    placeholder="Gujarat (24)"
                    value={clientState}
                    onChange={(e) => setClientState(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">Place of supply</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    placeholder="State and code"
                    value={placeOfSupply}
                    onChange={(e) => setPlaceOfSupply(e.target.value)}
                  />
                  {gstReady && (
                    <span style={{ fontSize: 11, color: "#777" }}>
                      Confirm place of supply and GST mode separately from the
                      registered client state.
                    </span>
                  )}
                </div>
                <div className="inv-field">
                  <label className="inv-label">
                    Invoice number <span style={{ color: "var(--st-accent)" }}>*</span>
                  </label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    value={invoiceNo}
                    placeholder="Auto-generated from client and date"
                    maxLength={16}
                    disabled={busy}
                    onChange={(e) => setManualInvoiceNo(e.target.value)}
                    aria-label="Invoice number"
                    aria-invalid={Boolean(
                      invoiceNo && !VALID_INVOICE_NUMBER.test(invoiceNo.trim()),
                    )}
                  />
                  {manualInvoiceNo !== null && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 6,
                      }}
                    >
                      <span style={{ fontSize: 11, color: "#777" }}>
                        Manual override
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setManualInvoiceNo(null)}
                        style={{
                          background: "none",
                          border: 0,
                          padding: 0,
                          color: "#9b6c00",
                          fontSize: 11,
                          textDecoration: "underline",
                          cursor: "pointer",
                        }}
                      >
                        Use auto number
                      </button>
                    </div>
                  )}
                  {sequenceState.error ? (
                    <span style={{ fontSize: 11, color: "#b42318" }}>
                      {sequenceState.error}
                    </span>
                  ) : (
                    <span style={{ fontSize: 11, color: "#777" }}>
                      FY {invoiceFinancialYear(invoiceDate)} · Next serial{" "}
                      {String(sequenceState.next).padStart(4, "0")} · Saved in
                      this browser
                    </span>
                  )}
                </div>
                <div className="inv-field">
                  <label className="inv-label">PO / work order reference</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    placeholder="Enter reference no."
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">
                    Invoice date <span style={{ color: "var(--st-accent)" }}>*</span>
                  </label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">Payment due date</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    type="date"
                    value={paymentDueDate}
                    onChange={(e) => setPaymentDueDate(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">Reverse charge</label>
                  <select
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    value={reverseCharge}
                    onChange={(e) => setReverseCharge(e.target.value)}
                  >
                    <option>No</option>
                    <option>Yes</option>
                  </select>
                </div>
              </div>
            </div>
          </InvoiceSection>

          {/* Campaign Details */}
          <InvoiceSection
            title="Campaign details"
            icon="▦"
            defaultOpen={!mobile && Boolean(booking)}
            included={includeCampaign}
            onIncludedChange={setIncludeCampaign}
          >
            <div className="inv-card-body">
              <div className="inv-field" style={{ marginBottom: 11 }}>
                <label className="inv-label">Campaign name / reference</label>
                <input
                  className="st-field__input"
                  style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                  placeholder="Enter campaign name"
                  value={campaignRef}
                  onChange={(e) => setCampaignRef(e.target.value)}
                />
              </div>
              <div className="inv-2col">
                <div className="inv-field">
                  <label className="inv-label">Billing from</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    type="date"
                    value={campaignFrom}
                    onChange={(e) => setCampaignFrom(e.target.value)}
                  />
                </div>
                <div className="inv-field">
                  <label className="inv-label">Billing to</label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    type="date"
                    value={campaignTo}
                    onChange={(e) => setCampaignTo(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </InvoiceSection>

          {/* Media Rental Charges */}
          <InvoiceSection
            title="Media rental charges"
            icon="▤"
            defaultOpen={!mobile || !booking}
            included={includeMedia}
            onIncludedChange={setIncludeMedia}
            action={{
              label: "+ Add site",
              onClick: () => setMediaItems((p) => [...p, newMediaItem()]),
            }}
          >
            <div className="inv-line-list">
              {inventoryError && <small>Site suggestions are unavailable. You can still enter an address.</small>}
              {mediaItems.map((r, i) => (
                <MediaLine
                  key={r.id}
                  siteIndex={siteIndex}
                  r={r}
                  idx={i}
                  onUpdate={updMedia}
                  onRemove={remMedia}
                  sharedSac={sharedSac}
                />
              ))}
              {!mediaItems.length && (
                <p
                  style={{
                    padding: "12px 2px",
                    color: "var(--st-muted)",
                    fontSize: 12,
                  }}
                >
                  No sites added.
                </p>
              )}
            </div>
            <div className="inv-subtotal-row">
              <span>Media rental subtotal</span>
              <strong>{fmtMoney(mediaSubtotal)}</strong>
            </div>
          </InvoiceSection>

          {/* Printing & Mounting */}
          <InvoiceSection
            title="Printing & mounting charges"
            icon="▧"
            included={includeProduction}
            onIncludedChange={setIncludeProduction}
            action={{
              label: "+ Add charge",
              onClick: () => setProductionItems((p) => [...p, newProdItem()]),
            }}
          >
            <div className="inv-line-list">
              {productionItems.map((r, i) => (
                <ProdLine
                  key={r.id}
                  r={r}
                  idx={i}
                  onUpdate={updProd}
                  onRemove={remProd}
                  sharedSac={sharedSac}
                />
              ))}
              {!productionItems.length && (
                <p
                  style={{
                    padding: "12px 2px",
                    color: "var(--st-muted)",
                    fontSize: 12,
                  }}
                >
                  No charges added.
                </p>
              )}
            </div>
            <div className="inv-subtotal-row">
              <span>Production subtotal</span>
              <strong>{fmtMoney(productionSubtotal)}</strong>
            </div>
          </InvoiceSection>

          <InvoiceSection
            title="Supplier details"
            icon="▥"
            description={
              minaalGST
                ? "GSTIN and common SAC code"
                : "Enter supplier GSTIN and common SAC code"
            }
          >
            <div className="inv-card-body inv-2col">
              <div className="inv-field inv-span">
                <label className="inv-label">Supplier GSTIN (Minaal) *</label>
                <input
                  className="st-field__input"
                  style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                  maxLength={15}
                  placeholder="Enter Minaal GSTIN"
                  value={minaalGST}
                  onChange={(e) => setMinaalGST(e.target.value.toUpperCase())}
                />
              </div>
              <div className="inv-field inv-span">
                <label className="inv-label">Common SAC code *</label>
                <input
                  className="st-field__input"
                  style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                  inputMode="numeric"
                  maxLength={6}
                  value={sharedSac}
                  onChange={(e) =>
                    setSharedSac(e.target.value.replace(/\D/g, ""))
                  }
                />
                <span style={{ fontSize: 11, color: "var(--st-muted,#777)" }}>
                  Used for both hoarding rental and printing / mounting. Verify
                  the applicable classification.
                </span>
              </div>
            </div>
          </InvoiceSection>

          <InvoiceSection
            title="Bank details"
            icon="▥"
            description={
              bankComplete(bank)
                ? undefined
                : "Replace placeholders before issuing"
            }
            included={includeBank}
            onIncludedChange={setIncludeBank}
          >
            <div className="inv-card-body">
              <div className="inv-2col">
                {[
                  ["beneficiary", "Beneficiary"],
                  ["bankName", "Bank / branch"],
                  ["accountNo", "Account number"],
                  ["ifsc", "IFSC"],
                ].map(([key, label]) => (
                  <div className="inv-field" key={key}>
                    <label className="inv-label">{label}</label>
                    <input
                      className="st-field__input"
                      style={{
                        fontSize: 12,
                        minHeight: 34,
                        padding: "7px 8px",
                      }}
                      value={bank[key]}
                      onFocus={(e) => {
                        if (isBankPlaceholder(bank[key])) e.target.select();
                      }}
                      onChange={(e) => updateBank(key, e.target.value)}
                    />
                  </div>
                ))}
              </div>
              {includeBank && !bankComplete(bank) && (
                <p style={{ fontSize: 11, color: "#a66b00", margin: "8px 0" }}>
                  Placeholder bank details are shown for preview only. Replace
                  them before issuing an invoice, or uncheck this section.
                </p>
              )}
              <button
                type="button"
                className="inv-add-site-btn"
                style={{ marginTop: 8 }}
                onClick={saveBankDefaults}
              >
                Save bank details as default
              </button>
              <span
                style={{
                  display: "block",
                  fontSize: 11,
                  color: "var(--st-muted,#777)",
                  marginTop: 5,
                }}
              >
                Saved defaults apply to future invoices on this browser. Edits
                remain possible.
              </span>
            </div>
          </InvoiceSection>

          <InvoiceSection
            title="Terms and conditions"
            icon="✎"
            included={includeTerms}
            onIncludedChange={setIncludeTerms}
          >
            <div className="inv-card-body">
              {terms.map((term, index) => (
                <div
                  className="inv-term-field inv-field"
                  key={index}
                  style={{ marginBottom: 9 }}
                >
                  <span>{index + 1}.</span>
                  <textarea
                    aria-label={"Term " + (index + 1)}
                    className="st-field__textarea"
                    style={{ fontSize: 12, padding: "7px 8px", minHeight: 45 }}
                    rows={2}
                    value={term}
                    maxLength={300}
                    onChange={(e) =>
                      setTerms((previous) =>
                        previous.map((value, i) =>
                          i === index ? e.target.value : value,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </InvoiceSection>
          </div>
        </div>
        {/* /inv-editor */}
      </div>
      {/* /inv-editor-col */}

      {/* ── Right: fixed live preview panel ── */}
      <div className="inv-preview-panel">
        {/* Top bar: compact controls + totals */}
        <div className="inv-preview-bar">
          <div className="inv-preview-bar-top">
            <span className="inv-preview-bar-title">Live Preview</span>
            <div className="inv-preview-controls" onChangeCapture={() => { dirty.current = true; }}>
              <div className="inv-preview-ctrl-field">
                <label className="inv-preview-ctrl-label">Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="st-field__input"
                  style={{
                    width: 88,
                    textAlign: "right",
                    minHeight: 28,
                    fontSize: 11,
                    padding: "4px 7px",
                  }}
                  value={globalDiscount}
                  onChange={(e) => setGlobalDiscount(e.target.value)}
                />
              </div>
              <div className="inv-preview-ctrl-field">
                <label className="inv-preview-ctrl-label">GST type</label>
                <select
                  className="st-field__input"
                  style={{ minHeight: 28, fontSize: 11, padding: "4px 6px" }}
                  value={gstMode}
                  onChange={(e) => setGstMode(e.target.value)}
                >
                  <option value="intra">CGST + SGST</option>
                  <option value="inter">IGST</option>
                  <option value="none">No GST</option>
                </select>
              </div>
            </div>
          </div>
          <div className="inv-preview-totals-row">
            {draft.data.mediaItems.length > 0 && (
              <div className="inv-pchip">
                <span>Media</span>
                <b>{fmtMoney(mediaSubtotal)}</b>
              </div>
            )}
            {draft.data.productionItems.length > 0 && (
              <div className="inv-pchip">
                <span>Production</span>
                <b>{fmtMoney(productionSubtotal)}</b>
              </div>
            )}
            {discount > 0 && (
              <div className="inv-pchip">
                <span>Discount</span>
                <b>− {fmtMoney(discount)}</b>
              </div>
            )}
            {gstMode === "intra" && (
              <>
                <div className="inv-pchip">
                  <span>CGST</span>
                  <b>{fmtMoney(cgst)}</b>
                </div>
                <div className="inv-pchip">
                  <span>SGST</span>
                  <b>{fmtMoney(sgst)}</b>
                </div>
              </>
            )}
            {gstMode === "inter" && (
              <div className="inv-pchip">
                <span>IGST</span>
                <b>{fmtMoney(igst)}</b>
              </div>
            )}
            <div className="inv-pchip inv-pchip--grand">
              <span>Total Payable</span>
              <b>{fmtMoney(grandTotal)}</b>
            </div>
          </div>
          <button
            className="inv-generate"
            disabled={busy || savingGST}
            onClick={() => generateRef.current?.()}
          >
            {busy ? (
              <span
                style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
              >
                <span
                  className="st-spinner"
                  style={{ width: 13, height: 13 }}
                />
                Generating…
              </span>
            ) : (
              "Generate Invoice"
            )}
          </button>
        </div>

        {draft.partialCount > 0 && (
          <div
            role="status"
            style={{ padding: "5px 12px", fontSize: 11, color: "#a66b00" }}
          >
            Complete or remove {draft.partialCount} incomplete line item(s)
            before downloading.
          </div>
        )}
        {/* Live PDF preview */}
        <div className="inv-preview-scroll">
          {mobile && previewUrl ? (
            <div className="inv-phone-pdf">
              <MdOutlinePictureAsPdf size={36} />
              <strong>{clientName || "Invoice draft"}</strong>
              <span>{invoiceNo || "Draft"} · {formatDate(invoiceDate || indiaDate())}</span>
              {!previewSpinner && <a className="st-btn" href={previewUrl} target="_blank" rel="noreferrer">
                Open PDF preview
              </a>}
              <small>Check the PDF before generating. Previewing won’t issue an invoice.</small>
            </div>
          ) : previewUrl ? (
            <iframe
              key={previewUrl}
              src={previewUrl + "#view=FitH&navpanes=0"}
              className="inv-preview-iframe"
              title="Invoice PDF Preview"
            />
          ) : (
            <div className="inv-preview-empty">
              {previewSpinner
                ? "Rendering preview…"
                : previewIssue ||
                  "Add at least one complete line item to see the live PDF preview."}
            </div>
          )}
          {previewSpinner && previewUrl && (
            <div className="inv-preview-updating">Updating…</div>
          )}
        </div>
      </div>

      {toast && (
        <div className="ppt-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
};

export default InvoiceGenerator;
