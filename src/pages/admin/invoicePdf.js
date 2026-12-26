/**
 * Minaal Publicity — PDF letterhead invoice generator
 * Converted from invoicePdf.ts (types removed, logic unchanged).
 * Uses pdf-lib to overlay invoice content on an existing letterhead PDF.
 */
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const positive = (value, label) => {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(label + " must be a non-negative number.");
  return value;
};
const integerPaise = (rupees) => {
  const p = Math.round(positive(rupees, "Amount") * 100);
  if (!Number.isSafeInteger(p)) throw new Error("Amount is too large.");
  return p;
};

function buildLines(data) {
  if (!data.mediaItems.length && !data.productionItems.length)
    throw new Error("Add at least one invoice item.");
  const media = data.mediaItems.map((item, index) => {
    const q = positive(item.quantity, "Quantity");
    const d =
      item.billingBasis === "fixed" ? 1 : positive(item.duration, "Duration");
    const rate = positive(item.rate, "Rate");
    return {
      description: item.description,
      details: item.details || "",
      code: item.sac,
      quantity: q,
      periodUnit:
        item.billingBasis === "fixed" ? "Fixed" : d + " " + item.billingBasis,
      rate,
      gstRate: positive(item.gstRate, "GST rate"),
      grossPaise: integerPaise(q * d * rate),
      group: "media",
      index: index + 1,
    };
  });
  const production = data.productionItems.map((item, index) => {
    const q = positive(item.quantity, "Quantity"),
      rate = positive(item.rate, "Rate");
    return {
      description: item.description,
      details: item.details || "",
      code: item.hsnSac,
      quantity: q,
      periodUnit: item.unit,
      rate,
      gstRate: positive(item.gstRate, "GST rate"),
      grossPaise: integerPaise(q * rate),
      group: "production",
      index: media.length + index + 1,
    };
  });
  const lines = [...media, ...production];
  for (const row of lines) {
    if (!row.description.trim())
      throw new Error("Each item requires a description.");
    if (!row.code.trim())
      throw new Error("Enter the HSN/SAC code for " + row.description);
    if (row.gstRate > 100) throw new Error("GST rate cannot exceed 100%.");
  }
  return lines;
}

/** Uses integer paise; allocates invoice discount proportionately; groups GST by rate. */
export function calculateInvoice(data) {
  const items = buildLines(data);
  const sum = (rows) => rows.reduce((s, row) => s + row.grossPaise, 0);
  const mediaPaise = sum(items.filter((x) => x.group === "media"));
  const productionPaise = sum(items.filter((x) => x.group === "production"));
  const grossPaise = mediaPaise + productionPaise;
  if (!Number.isSafeInteger(grossPaise))
    throw new Error("Invoice total is too large.");
  const discountPaise = integerPaise(data.discountAmount ?? 0);
  if (discountPaise > grossPaise)
    throw new Error("Discount cannot exceed gross value.");
  const taxablePaise = grossPaise - discountPaise;
  if (!["intra", "inter", "none"].includes(data.taxMode))
    throw new Error("Invalid tax mode.");
  const taxableByRate = new Map();
  let cumulative = 0,
    assignedDiscount = 0;
  for (const item of items) {
    cumulative += item.grossPaise;
    const assigned = grossPaise
      ? Math.round(discountPaise * (cumulative / grossPaise))
      : 0;
    const taxable = item.grossPaise - (assigned - assignedDiscount);
    assignedDiscount = assigned;
    taxableByRate.set(
      item.gstRate,
      (taxableByRate.get(item.gstRate) || 0) + taxable,
    );
  }
  const taxes = [];
  if (data.taxMode !== "none") {
    for (const [rate, base] of [...taxableByRate.entries()].sort(
      (a, b) => a[0] - b[0],
    )) {
      if (rate === 0) continue;
      if (data.taxMode === "intra") {
        const half = Math.round((base * rate) / 200);
        taxes.push({ label: "CGST @ " + rate / 2 + "%", paise: half });
        taxes.push({ label: "SGST @ " + rate / 2 + "%", paise: half });
      } else {
        taxes.push({
          label: "IGST @ " + rate + "%",
          paise: Math.round((base * rate) / 100),
        });
      }
    }
  }
  const totalTaxPaise = taxes.reduce((s, tax) => s + tax.paise, 0);
  const totalPaise = taxablePaise + totalTaxPaise;
  if (!Number.isSafeInteger(totalPaise))
    throw new Error("Invoice total is too large.");
  return {
    mediaPaise,
    productionPaise,
    grossPaise,
    discountPaise,
    taxablePaise,
    taxes,
    totalTaxPaise,
    totalPaise,
  };
}

export function amountInIndianWords(paise) {
  const ones = [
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
  const tens = [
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
  function words(n) {
    if (n < 20) return ones[n];
    if (n < 100)
      return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
    for (const [unit, name] of [
      [10000000, "Crore"],
      [100000, "Lakh"],
      [1000, "Thousand"],
      [100, "Hundred"],
    ]) {
      if (n >= unit)
        return (
          words(Math.floor(n / unit)) +
          " " +
          name +
          (n % unit ? " " + words(n % unit) : "")
        );
    }
    return "";
  }
  if (!Number.isSafeInteger(paise) || paise < 0)
    throw new Error("Invalid amount in paise.");
  const rs = Math.floor(paise / 100),
    remainder = paise % 100;
  return (
    "Rupees " +
    (words(rs) || "Zero") +
    (remainder ? " and " + words(remainder) + " Paise" : "") +
    " Only"
  );
}

const money = (paise) =>
  (paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const fmtQty = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 4 });
const displayDate = (s) => {
  if (!s) return "-";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s + "T12:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s)
    throw new Error("Invalid date: " + s);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const ink = rgb(0.13, 0.14, 0.16);
const muted = rgb(0.37, 0.39, 0.42);
const divider = rgb(0.83, 0.84, 0.85);
const soft = rgb(0.965, 0.97, 0.975);
const paleYellow = rgb(1, 0.965, 0.85);
const yellow = rgb(0.973, 0.757, 0.137);

/**
 * Input: original PDF letterhead bytes + invoice data.
 * Output: Uint8Array of new PDF bytes.
 */
export async function generateInvoicePdf(letterheadPdf, data, options = {}) {
  if (
    !data.invoiceNo.trim() ||
    !data.invoiceDate.trim() ||
    !data.client.name.trim() ||
    !data.supplier.name.trim()
  )
    throw new Error(
      "Invoice number/date, supplier and client name are required.",
    );
  if (!data.supplier.gstin.trim() || !data.placeOfSupply.trim())
    throw new Error("Supplier GSTIN and place of supply are required.");

  const items = buildLines(data);
  const totals = calculateInvoice(data);

  const source = await PDFDocument.load(letterheadPdf);
  const templateIndex = options.letterheadPageIndex ?? 0;
  if (
    !Number.isInteger(templateIndex) ||
    templateIndex < 0 ||
    templateIndex >= source.getPageCount()
  )
    throw new Error("Invalid letterhead page index.");
  const template = source.getPage(templateIndex);
  if (((template.getRotation().angle % 360) + 360) % 360 !== 0)
    throw new Error("Use an unrotated portrait letterhead PDF.");

  const box = template.getCropBox(),
    W = box.width,
    H = box.height;
  const left = options.marginLeft ?? W * 0.055;
  const right = options.marginRight ?? W * 0.055;
  const top = options.marginTop ?? H * 0.145;
  const bottom = options.marginBottom ?? H * 0.08;
  if ([left, right, top, bottom].some((v) => !Number.isFinite(v) || v < 0))
    throw new Error("Margins must be non-negative.");
  const R = W - right,
    CW = R - left;
  const limit = H - bottom;
  if (CW < 420 || limit - top < 350)
    throw new Error(
      "Letterhead content area is too small. Adjust the margins.",
    );

  const pdf = await PDFDocument.create();
  pdf.setTitle("Invoice " + data.invoiceNo);
  pdf.setAuthor(data.supplier.name);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const currency = "Rs. ";

  let page,
    y = top;
  const pages = [];

  const clean = (value) =>
    String(value ?? "")
      .replace(/ /g, " ")
      .replace(/[–—]/g, "-")
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      .replace(/₹/g, "Rs.")
      .replace(/×/g, "x")
      .replace(/•/g, "-");

  const charWidth = (s, font, size) => {
    try {
      return font.widthOfTextAtSize(clean(s), size);
    } catch {
      throw new Error(
        "Unsupported character in invoice text: " + s.slice(0, 80),
      );
    }
  };

  const text = (
    value,
    x,
    t,
    size = 9,
    font = regular,
    color = ink,
    align = "left",
  ) => {
    const s = clean(value);
    const start = align === "right" ? x - charWidth(s, font, size) : x;
    page.drawText(s, {
      x: box.x + start,
      y: box.y + H - t - size,
      size,
      font,
      color,
    });
  };

  const rect = (x, t, w, h, color = soft) =>
    page.drawRectangle({
      x: box.x + x,
      y: box.y + H - t - h,
      width: w,
      height: h,
      color,
    });

  const rule = (t, x = left, end = R, color = divider, thickness = 0.55) =>
    page.drawLine({
      start: { x: box.x + x, y: box.y + H - t },
      end: { x: box.x + end, y: box.y + H - t },
      thickness,
      color,
    });

  function wrap(value, maxWidth, font = regular, size = 9) {
    const result = [];
    for (const para of clean(value || "").split(/\r?\n/)) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const test = line ? line + " " + word : word;
        if (charWidth(test, font, size) <= maxWidth) {
          line = test;
          continue;
        }
        if (line) {
          result.push(line);
          line = "";
        }
        let part = "";
        for (const ch of word) {
          if (part && charWidth(part + ch, font, size) > maxWidth) {
            result.push(part);
            part = ch;
          } else part += ch;
        }
        line = part;
      }
      if (line) result.push(line);
      else if (!para.trim()) result.push("");
    }
    return result.length ? result : [""];
  }

  function fitted(
    value,
    x,
    t,
    available,
    size = 8.3,
    font = regular,
    color = ink,
    align = "left",
  ) {
    const fittedSize = Math.min(
      size,
      (size * available) / Math.max(1, charWidth(value, font, size)),
    );
    if (fittedSize < 6.5)
      throw new Error("A table value is too long to fit: " + value);
    text(value, x, t, fittedSize, font, color, align);
  }

  async function newPage(continuation = true) {
    const [copy] = await pdf.copyPages(source, [templateIndex]);
    page = pdf.addPage(copy);
    pages.push(page);
    y = top;
    if (continuation) {
      text("TAX INVOICE - CONTINUED", left, y, 12, bold);
      fitted(data.invoiceNo, R, y + 2, CW * 0.33, 9, bold, ink, "right");
      const clientLines = wrap(data.client.name, CW, regular, 8);
      clientLines.forEach((s, i) =>
        text(s, left, y + 16 + i * 10, 8, regular, muted),
      );
      y += 18 + clientLines.length * 10;
      rule(y);
      y += 7;
    }
  }

  async function ensure(h) {
    if (y + h <= limit) return;
    await newPage();
    if (y + h > limit)
      throw new Error("An invoice block is too tall for the letterhead body.");
  }

  await newPage(false);

  // Invoice title + header
  text("TAX INVOICE", R, y, 17, bold, ink, "right");
  const gstinLines = wrap(
    "Supplier GSTIN: " + data.supplier.gstin,
    CW * 0.48,
    bold,
    8.6,
  );
  gstinLines.forEach((s, i) => text(s, left, y + 4 + i * 10, 8.6, bold));
  y += Math.max(23, 4 + gstinLines.length * 10);
  rule(y, left, R, yellow, 1.2);
  y += 9;

  // Bill To + Invoice Details
  const mid = left + CW * 0.52,
    halfL = mid - left - 10,
    halfR = R - mid;
  const leftParts = [
    { s: "BILL TO", f: bold, size: 7.4, c: muted },
    { s: data.client.name, f: bold, size: 11, c: ink },
    ...data.client.address
      .split(/\r?\n/)
      .map((s) => ({ s, f: regular, size: 8.5, c: ink })),
    {
      s: "GSTIN: " + (data.client.gstin || "Unregistered / not provided"),
      f: regular,
      size: 8.5,
      c: ink,
    },
    ...(data.client.state
      ? [{ s: "State: " + data.client.state, f: regular, size: 8.3, c: muted }]
      : []),
  ];
  const rightParts = [
    ["INVOICE DETAILS", ""],
    ["Invoice no.", data.invoiceNo],
    ["Invoice date", displayDate(data.invoiceDate)],
    ...(data.dueDate ? [["Payment due", displayDate(data.dueDate)]] : []),
    ["Place of supply", data.placeOfSupply],
    ["Reverse charge", data.reverseCharge ? "Yes" : "No"],
    ...(data.poReference ? [["PO / work order", data.poReference]] : []),
  ];
  let ly = y,
    ry = y;
  for (const p of leftParts) {
    for (const s of wrap(p.s, halfL, p.f, p.size)) {
      text(s, left, ly, p.size, p.f, p.c);
      ly += p.size + 2;
    }
    ly += 1;
  }
  for (const [k, v] of rightParts) {
    if (!v) {
      text(k, mid, ry, 7.4, bold, muted);
      ry += 12;
      continue;
    }
    const kw = halfR * 0.44,
      vw = halfR - kw - 4;
    const a = wrap(k, kw, regular, 8.1),
      b = wrap(v, vw, bold, 8.1);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) text(a[i], mid, ry + i * 10, 8.1, regular, muted);
      if (b[i]) text(b[i], R, ry + i * 10, 8.1, bold, ink, "right");
    }
    ry += Math.max(a.length, b.length) * 10 + 1;
  }
  y = Math.max(ly, ry) + 8;
  if (y > limit)
    throw new Error(
      "Invoice recipient details are too long for the first page.",
    );

  // Campaign is optional: do not render a blank strip or reserve its space.
  const campText = [
    data.campaign?.trim(),
    data.billingFrom || data.billingTo
      ? data.billingFrom && data.billingTo
        ? displayDate(data.billingFrom) + " to " + displayDate(data.billingTo)
        : data.billingFrom
          ? "From " + displayDate(data.billingFrom)
          : "To " + displayDate(data.billingTo)
      : "",
  ]
    .filter(Boolean)
    .join(" | ");
  if (campText) {
    const campLines = wrap(campText, CW - 14, bold, 8.7);
    const campH = 24 + campLines.length * 10;
    await ensure(campH + 10);
    rect(left, y, CW, campH, soft);
    text("CAMPAIGN / BILLING PERIOD", left + 7, y + 5, 7.1, bold, muted);
    campLines.forEach((s, i) => text(s, left + 7, y + 16 + i * 10, 8.7, bold));
    y += campH + 9;
  }

  // Items tables
  const proportions = [22, 151, 50, 32, 55, 65, 36, 89];
  const totalProportionWidth = proportions.reduce((a, b) => a + b, 0);
  const colWidths = proportions.map((n) => (CW * n) / totalProportionWidth);
  const xs = [left];
  colWidths.forEach((w) => xs.push(xs[xs.length - 1] + w));
  const pad = 4,
    rowFont = 8.25,
    lineH = 10;

  const tableHeader = (group, continued = false) => {
    text(
      (group === "media"
        ? "MEDIA RENTAL CHARGES"
        : "PRINTING & MOUNTING CHARGES") + (continued ? " (CONT.)" : ""),
      left,
      y,
      9.6,
      bold,
    );
    y += 15;
    rect(left, y, CW, 19, paleYellow);
    rule(y, left, R, yellow, 1);
    const headings = [
      "#",
      "DESCRIPTION",
      "HSN/SAC",
      "QTY",
      group === "media" ? "PERIOD" : "UNIT",
      "RATE (Rs.)",
      "GST %",
      "AMOUNT (Rs.)",
    ];
    headings.forEach((h, i) =>
      fitted(
        h,
        i >= 5 ? xs[i + 1] - pad : xs[i] + pad,
        y + 5,
        colWidths[i] - 2 * pad,
        7.0,
        bold,
        ink,
        i >= 5 ? "right" : "left",
      ),
    );
    y += 19;
  };

  function rowLayout(row) {
    const a = wrap(row.description, colWidths[1] - 2 * pad, bold, rowFont);
    const b = row.details
      ? wrap(row.details, colWidths[1] - 2 * pad, regular, 7.8)
      : [];
    const code = wrap(row.code, colWidths[2] - 2 * pad, regular, 7.9);
    const period = wrap(row.periodUnit, colWidths[4] - 2 * pad, regular, 8.0);
    return {
      a,
      b,
      code,
      period,
      height: Math.max(
        28,
        Math.max(a.length + b.length, code.length, period.length) * lineH + 10,
      ),
    };
  }

  async function renderTable(group) {
    const rows = items.filter((r) => r.group === group);
    if (!rows.length) return;
    await ensure(34 + rowLayout(rows[0]).height + 17);
    tableHeader(group);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i],
        layout = rowLayout(row),
        reserve = i === rows.length - 1 ? 17 : 0;
      if (y + layout.height + reserve > limit) {
        await newPage();
        tableHeader(group, true);
        if (y + layout.height + reserve > limit)
          throw new Error(
            "Item description is too long for one page: " + row.description,
          );
      }
      if (i % 2 === 1) rect(left, y, CW, layout.height, soft);
      const ty = y + 5;
      fitted(
        String(row.index),
        xs[0] + pad,
        ty,
        colWidths[0] - 2 * pad,
        8,
        regular,
        muted,
      );
      layout.a.forEach((s, j) =>
        text(s, xs[1] + pad, ty + j * lineH, rowFont, bold),
      );
      layout.b.forEach((s, j) =>
        text(
          s,
          xs[1] + pad,
          ty + (j + layout.a.length) * lineH,
          7.8,
          regular,
          muted,
        ),
      );
      layout.code.forEach((s, j) => text(s, xs[2] + pad, ty + j * lineH, 7.9));
      fitted(
        fmtQty(row.quantity),
        xs[3] + pad,
        ty,
        colWidths[3] - 2 * pad,
        8.1,
      );
      layout.period.forEach((s, j) =>
        text(s, xs[4] + pad, ty + j * lineH, 8.0),
      );
      fitted(
        money(integerPaise(row.rate)),
        xs[6] - pad,
        ty,
        colWidths[5] - 2 * pad,
        8.2,
        regular,
        ink,
        "right",
      );
      fitted(
        data.taxMode === "none" ? "-" : fmtQty(row.gstRate) + "%",
        xs[7] - pad,
        ty,
        colWidths[6] - 2 * pad,
        8.0,
        regular,
        ink,
        "right",
      );
      fitted(
        money(row.grossPaise),
        R - pad,
        ty,
        colWidths[7] - 2 * pad,
        8.6,
        bold,
        ink,
        "right",
      );
      y += layout.height;
      rule(y);
    }
    rect(left, y, CW, 17, soft);
    text(
      group === "media"
        ? "MEDIA RENTAL SUBTOTAL"
        : "PRINTING & MOUNTING SUBTOTAL",
      left + 5,
      y + 4,
      7.5,
      bold,
      muted,
    );
    fitted(
      currency +
        money(group === "media" ? totals.mediaPaise : totals.productionPaise),
      R - 5,
      y + 3,
      CW * 0.38,
      8.5,
      bold,
      ink,
      "right",
    );
    y += 25;
  }

  await renderTable("media");
  await renderTable("production");

  // Summary section
  const sumStart = left + CW * 0.5,
    leftWidth = sumStart - left - 12,
    sumWidth = R - sumStart;
  const wordLines = wrap(
    amountInIndianWords(totals.totalPaise),
    leftWidth,
    bold,
    8.8,
  );
  const summary = [
    ...(data.mediaItems.length
      ? [{ label: "Media rental", paise: totals.mediaPaise }]
      : []),
    ...(data.productionItems.length
      ? [{ label: "Printing & mounting", paise: totals.productionPaise }]
      : []),
    ...(totals.discountPaise
      ? [{ label: "Discount", paise: totals.discountPaise }]
      : []),
    { label: "Taxable value", paise: totals.taxablePaise, strong: true },
    ...totals.taxes,
  ];
  if (!totals.taxes.length) summary.push({ label: "GST", paise: 0 });
  const summaryHeight = summary.length * 12 + 34;
  const wordHeight = 14 + wordLines.length * 11;
  await ensure(Math.max(summaryHeight, wordHeight) + 7);
  text("AMOUNT IN WORDS", left, y, 7.5, bold, muted);
  wordLines.forEach((s, i) => text(s, left, y + 13 + i * 11, 8.8, bold));
  let sy = y;
  for (const row of summary) {
    if (row.strong) rule(sy - 2, sumStart, R);
    fitted(
      row.label,
      sumStart,
      sy,
      sumWidth * 0.58,
      8.5,
      row.strong ? bold : regular,
      row.strong ? ink : muted,
    );
    fitted(
      currency + money(row.paise),
      R,
      sy,
      sumWidth * 0.45,
      8.5,
      row.strong ? bold : regular,
      ink,
      "right",
    );
    sy += 12;
  }
  rect(sumStart, sy + 3, sumWidth, 25, yellow);
  fitted(
    "TOTAL PAYABLE",
    sumStart + 6,
    sy + 11,
    sumWidth * 0.4,
    7.6,
    bold,
    ink,
  );
  fitted(
    currency + money(totals.totalPaise),
    R - 6,
    sy + 8,
    sumWidth * 0.58,
    11.5,
    bold,
    ink,
    "right",
  );
  y += Math.max(summaryHeight, wordHeight) + 7;

  // Bank details + signature — anchored near the bottom of the last page
  const bankLines = data.bank
    ? [
        ["Beneficiary", data.bank.beneficiary],
        ["Bank", data.bank.bankName],
        ["Account no.", data.bank.accountNo],
        ["IFSC", data.bank.ifsc],
      ]
        .filter(([, value]) => String(value || "").trim())
        .flatMap(([label, value]) =>
          wrap(label + ": " + value, CW * 0.53, regular, 8),
        )
    : [];
  const signLines = wrap(
    "FOR " + data.supplier.name.toUpperCase(),
    CW * 0.4,
    bold,
    7.6,
  );
  const termsLineCount = (data.terms || []).reduce(
    (count, term, i) =>
      count + wrap(i + 1 + ". " + term, CW, regular, 7.8).length,
    0,
  );
  const STAMP_GAP = 52; // space for stamp / seal between "FOR..." and the signature line
  const bankHeight =
    5 +
    Math.max(
      14 + bankLines.length * 10,
      signLines.length * 10 + STAMP_GAP + 14,
    ) +
    7;
  const termsHeight = data.terms?.length ? 11 + termsLineCount * 10 + 6 : 0;
  const bottomBlockH = bankHeight + termsHeight;
  // Skip to bottom anchor if content ended well above it
  const bottomAnchor = limit - bottomBlockH;
  if (y < bottomAnchor) y = bottomAnchor;
  await ensure(bankHeight);
  const bankTop = y;
  rule(y);
  y += 5;
  if (bankLines.length) {
    text("BANK DETAILS", left, y, 7.3, bold, muted);
    bankLines.forEach((s, i) => text(s, left, y + 11 + i * 10, 8));
  }
  signLines.forEach((s, i) => text(s, R, y + i * 10, 7.6, bold, ink, "right"));
  const signY = y + 10 * signLines.length + STAMP_GAP;
  rule(signY, R - CW * 0.25, R);
  text("Authorised Signatory", R, signY + 3, 7.5, regular, muted, "right");
  y = bankTop + bankHeight;

  // Billing terms
  if (data.terms?.length) {
    await ensure(21);
    text("TERMS & CONDITIONS", left, y, 7.4, bold, muted);
    y += 11;
    for (let i = 0; i < data.terms.length; i++) {
      const lines = wrap(i + 1 + ". " + data.terms[i], CW, regular, 7.8);
      for (const row of lines) {
        if (y + 10 > limit) {
          await newPage();
          text("TERMS & CONDITIONS (CONT.)", left, y, 7.4, bold, muted);
          y += 12;
        }
        text(row, left, y, 7.8, regular, muted);
        y += 10;
      }
    }
  }

  return pdf.save();
}

/** Browser download helper. */
export function downloadInvoicePdf(bytes, invoiceNo) {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = invoiceNo.replace(/[^a-zA-Z0-9_-]/g, "-") + ".pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
