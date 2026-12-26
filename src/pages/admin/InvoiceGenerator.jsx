import React, { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getSession } from "../../admin/auth";
import { useNavActions } from "../../admin/NavActionsContext";
import { generateInvoicePdf, downloadInvoicePdf } from "./invoicePdf";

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

let gstAccessPassword = "";

async function lookupGSTClient(gstin, _token, signal) {
  const makeRequest = () =>
    fetch(`/api/gst/verify?gstin=${encodeURIComponent(gstin)}`, {
      headers: gstAccessPassword ? { "x-gst-access": gstAccessPassword } : {},
      credentials: "same-origin",
      signal,
    });

  let response = await makeRequest();

  if (response.status === 401) {
    gstAccessPassword = "";

    const password = window.prompt("Enter your GST lookup access password");

    if (!password) {
      throw new Error("GST lookup authorization required.");
    }

    gstAccessPassword = password;
    response = await makeRequest();

    if (response.status === 401) {
      gstAccessPassword = "";
    }
  }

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
  sac: "998366",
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
  sac: "",
  qty: "1",
  unit: "job",
  rate: "",
  gst: "18",
});

const parseAmt = (s) => {
  if (!s) return 0;
  return parseFloat(String(s).replace(/[^0-9.]/g, "")) || 0;
};

const fmtINR = (n) => {
  if (isNaN(n) || n === null) return "0";
  return Math.round(n).toLocaleString("en-IN");
};

const fmtRs = (n) => `Rs. ${fmtINR(n)}`;
const fmtRsDec = (n) => `Rs. ${fmtINR(n)}.00`;
const fmtMoney = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const fmtDate = (s) => {
  if (!s) return "—";
  return new Date(s + "T12:00:00").toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function numToWords(n) {
  n = Math.floor(n);
  if (n === 0) return "Zero";
  if (n < 20) return ONES[n];
  if (n < 100)
    return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  if (n < 1000)
    return (
      ONES[Math.floor(n / 100)] +
      " Hundred" +
      (n % 100 ? " " + numToWords(n % 100) : "")
    );
  if (n < 100000)
    return (
      numToWords(Math.floor(n / 1000)) +
      " Thousand" +
      (n % 1000 ? " " + numToWords(n % 1000) : "")
    );
  if (n < 10000000)
    return (
      numToWords(Math.floor(n / 100000)) +
      " Lakh" +
      (n % 100000 ? " " + numToWords(n % 100000) : "")
    );
  return (
    numToWords(Math.floor(n / 10000000)) +
    " Crore" +
    (n % 10000000 ? " " + numToWords(n % 10000000) : "")
  );
}

const amountInWords = (n) => {
  const r = Math.floor(n),
    p = Math.round((n - r) * 100);
  return (
    "Indian Rupees " +
    numToWords(r) +
    (p > 0 ? " and " + numToWords(p) + " Paise" : "") +
    " Only."
  );
};

const DEFAULT_TERMS =
  "Creative, printing and mounting charges are separate if agreed in the work order.\nCampaign and cancellation terms are governed by the accepted booking / work order.\nSubject to Rajkot jurisdiction.";

const DEFAULT_PAYMENT_TERMS =
  "Net 30 days from invoice date.\nMention invoice number in payment reference.";

const genInvoiceNo = () => {
  const d = new Date();
  const fy = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `MIN/${String(fy).slice(-2)}-${String(fy + 1).slice(-2)}/${String(Math.floor(Math.random() * 900) + 100)}`;
};

// ── InvoicePaper ─────────────────────────────────────────────────

const InvoicePaper = ({
  isMini,
  invoiceNo,
  invoiceDate,
  paymentDueDate,
  poNumber,
  clientName,
  clientAddress,
  clientGST,
  clientState,
  minaalGST,
  campaignFrom,
  campaignTo,
  campaignRef,
  gstMode,
  mediaItems,
  productionItems,
  mediaSubtotal,
  productionSubtotal,
  gross,
  discount,
  taxable,
  cgst,
  sgst,
  igst,
  grandTotal,
  paymentTerms,
  bankBeneficiary,
  bankName,
  bankAccount,
  bankIFSC,
  terms,
}) => {
  const s = isMini
    ? { fs: "8px", hfs: "12px", lfs: "7px", p: "10px", th: "#fff4d0" }
    : { fs: "11px", hfs: "20px", lfs: "9px", p: "23px", th: "#fff4d0" };

  const moneyRow = (label, value, bold) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 10,
        padding: isMini ? "2px 0" : "4px 0",
        maxWidth: "74%",
        marginLeft: "auto",
      }}
    >
      <span
        style={{
          color: bold ? "#202329" : "#777e88",
          fontWeight: bold ? 650 : 400,
        }}
      >
        {label}
      </span>
      <b
        style={{
          fontVariantNumeric: "tabular-nums",
          color: bold ? "#202329" : "#777e88",
          fontWeight: bold ? 700 : 600,
          whiteSpace: "nowrap",
        }}
      >
        {value}
      </b>
    </div>
  );

  const tableSection = (items, label, isMedia) => {
    if (!items.length) return null;
    return (
      <>
        <div
          style={{
            fontWeight: 750,
            fontSize: isMini ? "7.5px" : "11px",
            margin: isMini ? "6px 0 3px" : "12px 0 5px",
          }}
        >
          {label}
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: isMini ? "7.2px" : "10px",
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: s.th }}>
              <th
                style={{
                  textAlign: "left",
                  padding: isMini ? "5px 3px" : "7px 4px",
                  fontSize: isMini ? "6.7px" : "9px",
                  width: "38%",
                }}
              >
                Description
              </th>
              {!isMini && (
                <th
                  style={{ padding: "7px 4px", fontSize: "9px", width: "12%" }}
                >
                  SAC
                </th>
              )}
              {!isMini && (
                <th
                  style={{ padding: "7px 4px", fontSize: "9px", width: "16%" }}
                >
                  Rate
                </th>
              )}
              <th
                style={{
                  padding: isMini ? "5px 3px" : "7px 4px",
                  fontSize: isMini ? "6.7px" : "9px",
                  width: isMini ? "30%" : "18%",
                }}
              >
                Qty / unit
              </th>
              <th
                style={{
                  textAlign: "right",
                  padding: isMini ? "5px 3px" : "7px 4px",
                  fontSize: isMini ? "6.7px" : "9px",
                }}
              >
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((r, i) => {
              const sub = isMedia
                ? parseAmt(r.rate) *
                  parseAmt(r.qty) *
                  (r.unit === "fixed" ? 1 : parseAmt(r.duration))
                : parseAmt(r.rate) * parseAmt(r.qty);
              return (
                <tr key={r.id} style={{ borderBottom: "1px solid #eceef1" }}>
                  <td
                    style={{
                      padding: isMini ? "5px 3px" : "7px 4px",
                      verticalAlign: "top",
                    }}
                  >
                    <b>{r.name || "—"}</b>
                    {!isMini && r.detail && (
                      <div style={{ color: "#777e88", fontSize: "9px" }}>
                        {r.detail}
                      </div>
                    )}
                  </td>
                  {!isMini && (
                    <td style={{ padding: "7px 4px", verticalAlign: "top" }}>
                      {r.sac || "—"}
                    </td>
                  )}
                  {!isMini && (
                    <td style={{ padding: "7px 4px", verticalAlign: "top" }}>
                      {r.rate ? fmtMoney(parseAmt(r.rate)) : "—"}
                    </td>
                  )}
                  <td
                    style={{
                      padding: isMini ? "5px 3px" : "7px 4px",
                      verticalAlign: "top",
                    }}
                  >
                    {r.qty}
                    {isMedia && r.unit !== "fixed"
                      ? ` × ${r.duration} ${r.unit}`
                      : ` ${r.unit}`}
                  </td>
                  <td
                    style={{
                      textAlign: "right",
                      padding: isMini ? "5px 3px" : "7px 4px",
                      fontVariantNumeric: "tabular-nums",
                      verticalAlign: "top",
                    }}
                  >
                    {fmtMoney(sub)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </>
    );
  };

  return (
    <div className="inv-paper" style={{ fontSize: s.fs, padding: s.p }}>
      {/* Header */}
      <div className="inv-paper-head">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <div>
            <b style={{ display: "block", fontSize: isMini ? "8px" : "14px" }}>
              MINAAL PUBLICITY
            </b>
            <small
              style={{ color: "#8a6808", fontSize: isMini ? "6.5px" : "10px" }}
            >
              Accelerate Your Brand
            </small>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: s.hfs, fontWeight: 800, lineHeight: 1.2 }}>
            TAX INVOICE
          </div>
          <div style={{ color: "#6c7079", fontSize: isMini ? "7px" : "9px" }}>
            Outdoor Advertising &amp; Media
          </div>
        </div>
      </div>

      {/* Address strip (full only) */}
      {!isMini && (
        <div className="inv-paper-strip" style={{ fontSize: "9px" }}>
          316–317 City Shop, Yagnik Road, Rajkot, Gujarat
          <br />
          info.minaal@gmail.com | +91 98250 76797
          {minaalGST && <> | GSTIN: {minaalGST}</>}
        </div>
      )}

      {/* Bill To + Invoice Details */}
      <div
        className="inv-paper-two"
        style={{ margin: isMini ? "8px 0" : "13px 0" }}
      >
        <div>
          <div className="inv-paper-label">BILL TO</div>
          <b style={{ fontSize: isMini ? "8.5px" : "13px" }}>
            {clientName || "Client name"}
          </b>
          {clientAddress && (
            <div
              style={{
                color: "#6c7079",
                fontSize: isMini ? "7px" : "9px",
                marginTop: 2,
              }}
            >
              {clientAddress.split("\n").map((l, i) => (
                <span key={i}>
                  {l}
                  <br />
                </span>
              ))}
            </div>
          )}
          {clientGST && (
            <div style={{ color: "#6c7079", fontSize: isMini ? "7px" : "9px" }}>
              GSTIN: {clientGST}
            </div>
          )}
          {clientState && (
            <div style={{ color: "#6c7079", fontSize: isMini ? "7px" : "9px" }}>
              State: {clientState}
            </div>
          )}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="inv-paper-label">INVOICE DETAILS</div>
          <div style={{ fontSize: isMini ? "7px" : "9px" }}>
            <div>
              <b>{invoiceNo || "—"}</b>
            </div>
            <div style={{ color: "#6c7079" }}>Date: {fmtDate(invoiceDate)}</div>
            {paymentDueDate && (
              <div style={{ color: "#6c7079" }}>
                Due: {fmtDate(paymentDueDate)}
              </div>
            )}
            {poNumber && <div style={{ color: "#6c7079" }}>PO: {poNumber}</div>}
          </div>
        </div>
      </div>

      {/* Campaign strip */}
      {(campaignFrom || campaignTo || campaignRef) && (
        <div className="inv-paper-strip">
          <div className="inv-paper-label">CAMPAIGN / BILLING PERIOD</div>
          <b style={{ fontSize: isMini ? "8px" : "11px" }}>
            {campaignFrom && campaignTo
              ? `${fmtDate(campaignFrom)} – ${fmtDate(campaignTo)}`
              : "—"}
          </b>
          {campaignRef && (
            <div style={{ color: "#6c7079", fontSize: isMini ? "7px" : "9px" }}>
              {campaignRef}
            </div>
          )}
        </div>
      )}

      {/* Item tables */}
      {tableSection(mediaItems, "Media Rental Charges", true)}
      {tableSection(productionItems, "Printing & Mounting Charges", false)}

      {/* Totals */}
      {moneyRow("Media rental subtotal", fmtMoney(mediaSubtotal))}
      {productionSubtotal > 0 &&
        moneyRow("Printing & mounting subtotal", fmtMoney(productionSubtotal))}
      {discount > 0 && moneyRow("Discount", `– ${fmtMoney(discount)}`)}
      {moneyRow("Taxable value", fmtMoney(taxable), true)}
      {gstMode === "intra" && (
        <>
          {moneyRow("CGST", fmtMoney(cgst))}
          {moneyRow("SGST", fmtMoney(sgst))}
        </>
      )}
      {gstMode === "inter" && moneyRow("IGST", fmtMoney(igst))}
      {gstMode === "none" && moneyRow("GST", fmtMoney(0))}

      {/* Grand total */}
      <div className="inv-paper-grand">
        <span>Total payable</span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>
          {fmtMoney(grandTotal)}
        </span>
      </div>

      {/* Amount in words + bank details (full only) */}
      {!isMini && (
        <>
          <div className="inv-paper-strip" style={{ marginTop: 8 }}>
            <div className="inv-paper-label">AMOUNT IN WORDS</div>
            <span style={{ fontSize: "9px" }}>{amountInWords(grandTotal)}</span>
          </div>
          <div className="inv-paper-two" style={{ margin: "10px 0" }}>
            <div>
              <div className="inv-paper-label">BANK DETAILS</div>
              <div
                style={{ fontSize: "9px", color: "#6c7079", lineHeight: 1.6 }}
              >
                <div>
                  Beneficiary:{" "}
                  <b style={{ color: "#202329" }}>
                    {bankBeneficiary || "Minaal Publicity"}
                  </b>
                </div>
                {bankName && <div>Bank / Branch: {bankName}</div>}
                {bankAccount && <div>Account no.: {bankAccount}</div>}
                {bankIFSC && <div>IFSC: {bankIFSC}</div>}
              </div>
            </div>
            <div>
              <b style={{ fontSize: "9px" }}>For Minaal Publicity</b>
              <div
                style={{
                  marginTop: 40,
                  borderTop: "1px solid #202329",
                  paddingTop: 4,
                  fontSize: "9px",
                }}
              >
                Authorised Signatory
              </div>
            </div>
          </div>
          {terms && (
            <div>
              <div className="inv-paper-label" style={{ marginTop: 8 }}>
                BILLING TERMS
              </div>
              {terms
                .split("\n")
                .filter((t) => t.trim())
                .map((t, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: "9px",
                      color: "#6c7079",
                      lineHeight: 1.5,
                    }}
                  >
                    {i + 1}. {t.trim()}
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {/* Footer */}
      <div className="inv-paper-foot">
        <span>www.minaal.co.in</span>
        {isMini && <span style={{ color: "#aeb5bf" }}>Preview only</span>}
      </div>
    </div>
  );
};

// ── InvoiceGenerator ─────────────────────────────────────────────

// ── Line item rows (module-level = stable component identity = no focus loss) ──

const MediaLine = React.memo(({ r, idx, onUpdate, onRemove }) => {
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
          <input
            className="st-field__input"
            style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
            placeholder="Hoarding • Location name"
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
            placeholder="998366"
            value={r.sac}
            onChange={(e) => onUpdate(r.id, { sac: e.target.value })}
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

const ProdLine = React.memo(({ r, idx, onUpdate, onRemove }) => {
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
          <label className="inv-label">HSN / SAC code</label>
          <input
            className="st-field__input"
            style={{ fontSize: 11, minHeight: 31, padding: "6px 8px" }}
            placeholder="Enter code"
            value={r.sac}
            onChange={(e) => onUpdate(r.id, { sac: e.target.value })}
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
  const navigate = useNavigate();
  const session = getSession();
  const setNavSlot = useNavActions();

  // CEO guard
  useEffect(() => {
    if (session?.role !== "ceo") navigate("/studio/ppt", { replace: true });
  }, [session, navigate]);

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

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }, []);

  // Invoice fields
  const [invoiceNo, setInvoiceNo] = useState(genInvoiceNo);
  const [invoiceDate, setInvoiceDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [paymentDueDate, setPaymentDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [poNumber, setPoNumber] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientGST, setClientGST] = useState("");
  const [clientState, setClientState] = useState("Gujarat (24)");
  const [placeOfSupply, setPlaceOfSupply] = useState("Gujarat (24)");
  const [reverseCharge, setReverseCharge] = useState("No");

  // GST registration lookup: a complete checksum-valid number triggers search.
  // We only apply the returned values when the user explicitly clicks Prefill.
  const gstin = clientGST.trim().toUpperCase();
  const gstFormat = parseGSTIN(gstin);
  const gstToken = session?.accessToken || session?.token || "";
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
        const result = await lookupGSTClient(
          gstin,
          gstToken,
          controller.signal,
        );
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
  }, [gstin, gstRetry, gstToken, isCEO]);

  const retryGST = () => {
    gstCache.current.delete(gstin);
    setGstRetry((value) => value + 1);
  };

  const prefillGST = () => {
    if (!gstReady) return;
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

  // Campaign
  const [campaignFrom, setCampaignFrom] = useState("");
  const [campaignTo, setCampaignTo] = useState("");
  const [campaignRef, setCampaignRef] = useState("");

  // Items
  const [mediaItems, setMediaItems] = useState([newMediaItem()]);
  const [productionItems, setProductionItems] = useState([]);

  // Summary
  const [gstMode, setGstMode] = useState("intra");
  const [globalDiscount, setGlobalDiscount] = useState("0");

  // Terms / bank
  const [paymentTerms, setPaymentTerms] = useState(DEFAULT_PAYMENT_TERMS);
  const [terms, setTerms] = useState(DEFAULT_TERMS);
  const [minaalGST, setMinaalGST] = useState("");
  const [bankBeneficiary, setBankBeneficiary] = useState("Minaal Publicity");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [bankIFSC, setBankIFSC] = useState("");
  const [supplierOpen, setSupplierOpen] = useState(false);

  // ── Calculations ────────────────────────────────────────────────

  const mediaSubtotal = mediaItems.reduce((s, r) => {
    const qty = parseAmt(r.qty),
      dur = r.unit === "fixed" ? 1 : parseAmt(r.duration);
    return s + parseAmt(r.rate) * qty * dur;
  }, 0);
  const productionSubtotal = productionItems.reduce(
    (s, r) => s + parseAmt(r.rate) * parseAmt(r.qty),
    0,
  );
  const gross = mediaSubtotal + productionSubtotal;
  const discount = parseAmt(globalDiscount);
  const taxable = Math.max(0, gross - discount);

  const taxMultiplier = gross > 0 ? taxable / gross : 0;
  const allItems = [
    ...mediaItems.map((r) => ({
      ...r,
      _sub:
        parseAmt(r.rate) *
        parseAmt(r.qty) *
        (r.unit === "fixed" ? 1 : parseAmt(r.duration)),
    })),
    ...productionItems.map((r) => ({
      ...r,
      _sub: parseAmt(r.rate) * parseAmt(r.qty),
    })),
  ];
  const totalGST = allItems.reduce(
    (s, r) =>
      s + (r._sub * taxMultiplier * Math.min(parseAmt(r.gst), 100)) / 100,
    0,
  );
  const cgst = gstMode === "intra" ? Math.round((totalGST / 2) * 100) / 100 : 0;
  const sgst = gstMode === "intra" ? Math.round((totalGST / 2) * 100) / 100 : 0;
  const igst = gstMode === "inter" ? Math.round(totalGST * 100) / 100 : 0;
  const gstTotal = gstMode === "none" ? 0 : cgst + sgst + igst;
  const grandTotal = taxable + gstTotal;

  // ── Live PDF preview ─────────────────────────────────────────────

  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewSpinner, setPreviewSpinner] = useState(false);
  const lhCacheRef = useRef(null);
  const previewTimer = useRef(null);

  const getLh = useCallback(async () => {
    if (lhCacheRef.current) return lhCacheRef.current;
    const r = await fetch("/studio/LetterHead.pdf");
    if (!r.ok) throw new Error("Letterhead not found");
    lhCacheRef.current = await r.arrayBuffer();
    return lhCacheRef.current;
  }, []);

  useEffect(() => {
    clearTimeout(previewTimer.current);
    setPreviewSpinner(true);
    previewTimer.current = setTimeout(async () => {
      try {
        const validMedia = mediaItems.filter(
          (it) => it.name.trim() && it.sac.trim() && parseAmt(it.rate) > 0,
        );
        const validProd = productionItems.filter(
          (it) => it.name.trim() && it.sac.trim() && parseAmt(it.rate) > 0,
        );
        if (!validMedia.length && !validProd.length) {
          setPreviewSpinner(false);
          return;
        }
        const lhBytes = await getLh();
        const pData = {
          invoiceNo: invoiceNo || "DRAFT",
          invoiceDate: invoiceDate || new Date().toISOString().slice(0, 10),
          dueDate: paymentDueDate || undefined,
          supplier: {
            name: "Minaal Publicity",
            gstin: minaalGST || "24XXXXX0000X1ZX",
          },
          client: {
            name: clientName || "Client Name",
            address: clientAddress || "",
            gstin: clientGST || undefined,
            state: clientState || undefined,
          },
          placeOfSupply: placeOfSupply || "Gujarat (24)",
          reverseCharge: reverseCharge === "Yes",
          poReference: poNumber || undefined,
          campaign: campaignRef || undefined,
          billingFrom: campaignFrom || undefined,
          billingTo: campaignTo || undefined,
          mediaItems: validMedia.map((it) => ({
            description: it.name,
            details: it.detail || undefined,
            sac: it.sac,
            quantity: Number.parseFloat(it.qty) || 1,
            duration: Number.parseFloat(it.duration) || 1,
            billingBasis: it.unit === "fixed" ? "fixed" : it.unit || "month",
            rate: parseAmt(it.rate),
            gstRate: parseAmt(it.gst),
          })),
          productionItems: validProd.map((it) => ({
            description: it.name,
            details: it.detail || undefined,
            hsnSac: it.sac,
            quantity: Number.parseFloat(it.qty) || 1,
            unit: it.unit || "job",
            rate: parseAmt(it.rate),
            gstRate: parseAmt(it.gst),
          })),
          discountAmount: parseAmt(globalDiscount),
          taxMode: gstMode,
          bank:
            bankBeneficiary || bankName || bankAccount || bankIFSC
              ? {
                  beneficiary: bankBeneficiary || "Minaal Publicity",
                  bankName: bankName || "",
                  accountNo: bankAccount || "",
                  ifsc: bankIFSC || "",
                }
              : undefined,
          terms: paymentTerms.split("\n").filter((t) => t.trim()),
        };
        const bytes = await generateInvoicePdf(lhBytes, pData);
        const url = URL.createObjectURL(
          new Blob([bytes], { type: "application/pdf" }),
        );
        setPreviewUrl((prev) => {
          if (prev) setTimeout(() => URL.revokeObjectURL(prev), 2000);
          return url;
        });
      } catch {
        /* silent — incomplete data may throw */
      } finally {
        setPreviewSpinner(false);
      }
    }, 700);
    return () => clearTimeout(previewTimer.current);
  }, [
    invoiceNo,
    invoiceDate,
    paymentDueDate,
    poNumber,
    reverseCharge,
    placeOfSupply,
    clientName,
    clientAddress,
    clientGST,
    clientState,
    minaalGST,
    campaignFrom,
    campaignTo,
    campaignRef,
    mediaItems,
    productionItems,
    globalDiscount,
    gstMode,
    paymentTerms,
    bankBeneficiary,
    bankName,
    bankAccount,
    bankIFSC,
    getLh,
  ]);

  // Cleanup blob URL on unmount
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [],
  ); // eslint-disable-line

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
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <button
          className="st-btn st-btn--gold"
          style={{ padding: "0.4rem 0.875rem", fontSize: "0.8125rem" }}
          disabled={busy}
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
  }, [busy, setNavSlot]);

  // ── PDF generation ───────────────────────────────────────────────

  async function generatePDF() {
    if (!clientName.trim()) {
      showToast("Please enter a client name before generating.");
      return;
    }
    if (!minaalGST.trim()) {
      showToast("Please enter your Supplier GSTIN before generating.");
      return;
    }
    setBusy(true);
    try {
      const lhBytes = await fetch("/studio/LetterHead.pdf").then((r) => {
        if (!r.ok)
          throw new Error("Letterhead not found at /studio/LetterHead.pdf");
        return r.arrayBuffer();
      });

      const invoiceData = {
        invoiceNo,
        invoiceDate,
        dueDate: paymentDueDate || undefined,
        supplier: { name: "Minaal Publicity", gstin: minaalGST },
        client: {
          name: clientName,
          address: clientAddress || "",
          gstin: clientGST || undefined,
          state: clientState || undefined,
        },
        placeOfSupply,
        reverseCharge: reverseCharge === "Yes",
        poReference: poNumber || undefined,
        campaign: campaignRef || undefined,
        billingFrom: campaignFrom || undefined,
        billingTo: campaignTo || undefined,
        mediaItems: mediaItems.map((it) => ({
          description: it.name,
          details: it.detail || undefined,
          sac: it.sac || "998366",
          quantity: Number.parseFloat(it.qty) || 1,
          duration: Number.parseFloat(it.duration) || 1,
          billingBasis: it.unit === "fixed" ? "fixed" : it.unit || "month",
          rate: parseAmt(it.rate),
          gstRate: parseAmt(it.gst),
        })),
        productionItems: productionItems.map((it) => ({
          description: it.name,
          details: it.detail || undefined,
          hsnSac: it.sac || "",
          quantity: Number.parseFloat(it.qty) || 1,
          unit: it.unit || "job",
          rate: parseAmt(it.rate),
          gstRate: parseAmt(it.gst),
        })),
        discountAmount: parseAmt(globalDiscount),
        taxMode: gstMode,
        bank:
          bankBeneficiary || bankName || bankAccount || bankIFSC
            ? {
                beneficiary: bankBeneficiary || "Minaal Publicity",
                bankName: bankName || "",
                accountNo: bankAccount || "",
                ifsc: bankIFSC || "",
              }
            : undefined,
        terms: paymentTerms.split("\n").filter((t) => t.trim()),
      };

      const bytes = await generateInvoicePdf(lhBytes, invoiceData);
      downloadInvoicePdf(bytes, invoiceNo);
      showToast("Invoice downloaded.");
    } catch (err) {
      console.error(err);
      showToast("PDF generation failed: " + err.message);
    } finally {
      setBusy(false);
    }
  }

  if (session?.role !== "ceo") return null;

  // ── Line item rows ───────────────────────────────────────────────

  return (
    <div className="inv-page">
      {/* ── Left: scrollable form ── */}
      <div className="inv-editor-col">
        <div className="inv-editor">
          {/* Client & Invoice Details */}
          <div className="inv-card">
            <div className="inv-section-head">
              <div className="inv-hicon">▥</div>
              <div>
                <h2 className="inv-h2">Client &amp; invoice details</h2>
                <p className="inv-sub">
                  Billing recipient and invoice information
                </p>
              </div>
            </div>
            <div className="inv-card-body">
              <div className="inv-2col">
                <div className="inv-field inv-span">
                  <label className="inv-label" htmlFor="client-gstin">
                    Client GSTIN
                  </label>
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
                      placeholder="Enter 15-character GSTIN"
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
                        background: "#fffcf6",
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
                    <span style={{ color: "#b77d00" }}>*</span>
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
                    Invoice number <span style={{ color: "#b77d00" }}>*</span>
                  </label>
                  <input
                    className="st-field__input"
                    style={{ fontSize: 12, minHeight: 34, padding: "7px 8px" }}
                    maxLength={16}
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                  />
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
                    Invoice date <span style={{ color: "#b77d00" }}>*</span>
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
          </div>

          {/* Campaign Details */}
          <div className="inv-card">
            <div className="inv-section-head">
              <div className="inv-hicon">▦</div>
              <div>
                <h2 className="inv-h2">Campaign details</h2>
                <p className="inv-sub">
                  Set the campaign name and billing period
                </p>
              </div>
            </div>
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
          </div>

          {/* Media Rental Charges */}
          <div className="inv-card">
            <div className="inv-section-head">
              <div className="inv-hicon">▤</div>
              <div style={{ minWidth: 0 }}>
                <h2 className="inv-h2">Media rental charges</h2>
                <p className="inv-sub">
                  Hoardings, kiosks and media placements
                </p>
              </div>
              <button
                className="inv-add-site-btn"
                onClick={() => setMediaItems((p) => [...p, newMediaItem()])}
              >
                + Add site
              </button>
            </div>
            <div className="inv-line-list">
              {mediaItems.map((r, i) => (
                <MediaLine
                  key={r.id}
                  r={r}
                  idx={i}
                  onUpdate={updMedia}
                  onRemove={remMedia}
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
          </div>

          {/* Printing & Mounting */}
          <div className="inv-card">
            <div className="inv-section-head">
              <div className="inv-hicon">▧</div>
              <div style={{ minWidth: 0 }}>
                <h2 className="inv-h2">Printing &amp; mounting charges</h2>
                <p className="inv-sub">
                  Production, installation and associated services
                </p>
              </div>
              <button
                className="inv-add-site-btn"
                onClick={() => setProductionItems((p) => [...p, newProdItem()])}
              >
                + Add charge
              </button>
            </div>
            <div className="inv-line-list">
              {productionItems.map((r, i) => (
                <ProdLine
                  key={r.id}
                  r={r}
                  idx={i}
                  onUpdate={updProd}
                  onRemove={remProd}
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
          </div>

          {/* Payment & billing terms */}
          <div className="inv-card">
            <div className="inv-section-head">
              <div className="inv-hicon">✎</div>
              <div>
                <h2 className="inv-h2">Payment &amp; billing terms</h2>
                <p className="inv-sub">Appears at the bottom of your invoice</p>
              </div>
            </div>
            <div className="inv-card-body">
              <div className="inv-field" style={{ marginBottom: 12 }}>
                <label className="inv-label">Terms and conditions</label>
                <textarea
                  className="st-field__textarea"
                  style={{ fontSize: 12, padding: "7px 8px", minHeight: 70 }}
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                />
              </div>
              {/* Collapsible supplier/bank details */}
              <div className="inv-supplier-section">
                <button
                  className="inv-supplier-toggle"
                  onClick={() => setSupplierOpen((o) => !o)}
                >
                  <span>▥ Supplier &amp; bank details</span>
                  <span
                    style={{
                      marginLeft: "auto",
                      fontSize: 10,
                      color: "var(--st-muted)",
                    }}
                  >
                    Business profile
                  </span>
                  <span style={{ fontSize: 10 }}>
                    {supplierOpen ? "▲" : "▼"}
                  </span>
                </button>
                {supplierOpen && (
                  <div className="inv-2col" style={{ paddingTop: 11 }}>
                    <div className="inv-field inv-span">
                      <label className="inv-label">
                        Supplier GSTIN (Minaal)
                      </label>
                      <input
                        className="st-field__input"
                        style={{
                          fontSize: 12,
                          minHeight: 34,
                          padding: "7px 8px",
                        }}
                        maxLength={15}
                        placeholder="Enter Minaal GSTIN"
                        value={minaalGST}
                        onChange={(e) =>
                          setMinaalGST(e.target.value.toUpperCase())
                        }
                      />
                    </div>
                    <div className="inv-field">
                      <label className="inv-label">Beneficiary</label>
                      <input
                        className="st-field__input"
                        style={{
                          fontSize: 12,
                          minHeight: 34,
                          padding: "7px 8px",
                        }}
                        value={bankBeneficiary}
                        onChange={(e) => setBankBeneficiary(e.target.value)}
                      />
                    </div>
                    <div className="inv-field">
                      <label className="inv-label">Bank / branch</label>
                      <input
                        className="st-field__input"
                        style={{
                          fontSize: 12,
                          minHeight: 34,
                          padding: "7px 8px",
                        }}
                        placeholder="Bank and branch"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                      />
                    </div>
                    <div className="inv-field">
                      <label className="inv-label">Account number</label>
                      <input
                        className="st-field__input"
                        style={{
                          fontSize: 12,
                          minHeight: 34,
                          padding: "7px 8px",
                        }}
                        placeholder="Account number"
                        value={bankAccount}
                        onChange={(e) => setBankAccount(e.target.value)}
                      />
                    </div>
                    <div className="inv-field">
                      <label className="inv-label">IFSC</label>
                      <input
                        className="st-field__input"
                        style={{
                          fontSize: 12,
                          minHeight: 34,
                          padding: "7px 8px",
                        }}
                        placeholder="IFSC code"
                        value={bankIFSC}
                        onChange={(e) => setBankIFSC(e.target.value)}
                      />
                    </div>
                    <div className="inv-field">
                      <label className="inv-label">Payment terms</label>
                      <textarea
                        className="st-field__textarea"
                        style={{
                          fontSize: 12,
                          padding: "7px 8px",
                          minHeight: 56,
                        }}
                        rows={2}
                        value={paymentTerms}
                        onChange={(e) => setPaymentTerms(e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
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
            <div className="inv-preview-controls">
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
            <div className="inv-pchip">
              <span>Media</span>
              <b>{fmtMoney(mediaSubtotal)}</b>
            </div>
            {productionSubtotal > 0 && (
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
            disabled={busy}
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

        {/* Live PDF preview */}
        <div className="inv-preview-scroll">
          {previewUrl ? (
            <iframe
              key={previewUrl}
              src={previewUrl}
              className="inv-preview-iframe"
              title="Invoice PDF Preview"
            />
          ) : (
            <div className="inv-preview-empty">
              {previewSpinner
                ? "Rendering preview…"
                : "Add at least one line item (with SAC code and rate) to see a live PDF preview."}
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
