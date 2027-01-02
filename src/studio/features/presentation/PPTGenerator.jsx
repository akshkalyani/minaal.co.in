import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import {
  MdPhone, MdEmail, MdLanguage, MdAdd, MdAddPhotoAlternate, MdClose, MdOutlineSave,
  MdChevronLeft, MdChevronRight, MdRemove, MdOutlineSlideshow, MdOutlinePictureAsPdf,
  MdOutlineFileDownload, MdOutlineFolderOpen, MdOutlineImage, MdOutlineTune,
  MdOutlineAddPhotoAlternate, MdOutlineGridOn, MdOutlineEdit, MdMoreVert,
  MdOutlineWbSunny, MdOutlineDelete, MdOutlineSwapHoriz, MdOutlineBusiness, MdOutlineViewWeek, MdOutlineDvr, MdOutlineLayers,
} from "react-icons/md";
import PhotoHighlights, { HighlightStyle, initialHighlight, yellow } from "./PhotoHighlight";
import { slideTextShapes } from "./slideText";
import { importSlidePhoto, photoLayers, themeColors } from "./slidePhoto";
import { useNavActions } from "../../context/NavActionsContext";
import { useInventory } from "../../context/InventoryContext";

// ── PPTX constants (LAYOUT_WIDE 13.33" × 7.5") ─────────────────
const W = 13.333333,
  H = 7.5;
const X = (p) => (p * W) / 100;
const Y = (p) => (p * H) / 100;
const BX = X(4),
  BY = Y(18),
  BW = X(64.4),
  BH = Y(73.5);

// ── Slide factories ─────────────────────────────────────────────

function newCoverSlide() {
  return {
    id: Date.now() + Math.random(),
    type: "cover",
    name: "Cover",
    title: "",
    clientName: "",
  };
}
function newRegularSlide() {
  return {
    id: Date.now() + Math.random(),
    type: "regular",
    title: "Accelerate Your Brand!",
    address: "",
    backlit: true,
    isKiosk: false,
    widthFt: "20",
    heightFt: "10",
    poles: "",
    displays: "",
    size: "",
    rate: "",
    specialRate: "",
    photo: "",
    highlights: [],
    photoX: 50,
    photoY: 50,
    photoScale: 1,
    fit: "cover",
  };
}
function newThankyouSlide() {
  return {
    id: Date.now() + Math.random(),
    type: "thankyou",
    name: "Thank You",
  };
}
function newTnCSlide() {
  return {
    id: Date.now() + Math.random(),
    type: "tnc",
    name: "Terms & Conditions",
    terms: TNC_ITEMS.join("\n"),
  };
}

// ── Ensure cover / T&C / Thank-You are always present ───────────
// Enforces: cover first, T&C second-to-last, Thank-You last.
// Existing slides of these types are reused (preserving custom content).
// Missing ones are created fresh.
function ensureMandatorySlides(arr) {
  const result = [...arr];

  // Cover → index 0
  const ci = result.findIndex((s) => s.type === "cover");
  if (ci === -1) result.unshift(newCoverSlide());
  else if (ci !== 0) result.unshift(...result.splice(ci, 1));

  // Thank-You → last
  const tyi = result.findIndex((s) => s.type === "thankyou");
  if (tyi === -1) result.push(newThankyouSlide());
  else if (tyi !== result.length - 1) result.push(...result.splice(tyi, 1));

  // T&C → just before Thank-You
  const tnci = result.findIndex((s) => s.type === "tnc");
  const beforeLast = result.length - 1;
  if (tnci === -1) result.splice(beforeLast, 0, newTnCSlide());
  else if (tnci !== beforeLast - 1) {
    result.splice(
      result.findIndex((s) => s.type === "thankyou"),
      0,
      ...result.splice(tnci, 1),
    );
  }

  return result;
}

const TNC_ITEMS = [
  "All sites are subject to availability and renewal at the time of confirmation.",
  "Email confirmation or a Purchase Order is mandatory to commence the campaign.",
  "Flex printing charges (FF / BB / BL) will be additional.",
  "Mounting charges of ₹5 per sq. ft. for hoardings and ₹250 per frame for kiosks will be additional.",
  "Payment: 100% advance.",
  "GST at 18% will be charged as per applicable government rules and regulations.",
  "All disputes shall be subject to Rajkot jurisdiction only.",
  "Minaal Publicity shall not be responsible for any damage to or loss of flex after mounting at the site.",
  "No cancellations will be accepted during the contract period.",
  "Minaal Publicity shall not be responsible for any damage arising from electrical issues attributable to PGVCL or natural calamities.",
];

// ── Hoarding text parser ─────────────────────────────────────────
// Uses a consume-and-remove strategy: labeled patterns are stripped
// out of the working copy of each shape, and only what's left over
// falls through to the address field.  This handles both separate
// text boxes AND fully-concatenated single strings like:
//   "WPHD01 : 150ft Ring Road Size : 10x20 illumination : LED Back Light Rate: 25,000"

function parseHoardingShapes(texts) {
  // ── Patterns ────────────────────────────────────────────────────

  const SIZE_INLINE = /\b(\d{1,3})\s*[xX×]\s*(\d{1,3})\b/i;

  const BACKLIT_ON =
    /\b(?:backlit|back[\s-]?li(?:t|ght(?:ing)?)|backlight|illuminat(?:ed|ion)?|led(?:[\s-]back[\s-]?light)?|led\s*board?|neon|flood[\s-]?lit|glow|night(?:[\s-](?:shoot|view|vis(?:ibility)?))?)\b/i;
  const BACKLIT_OFF =
    /\b(?:front[\s-]?lit|frontlit|non[\s-]?(?:lit|light|backlit|back[\s-]?light|illuminat(?:ed)?)|without[\s-]?(?:back[\s-]?)?light|no[\s-]?(?:back[\s-]?)?light|no[\s-]?illumination|non[\s-]?illuminat(?:ed|ion)?)\b/i;

  // Rate number only — comma-grouped or 4+ digits; K-notation handled separately
  const RATE_N =
    /(?:₹|Rs\.?\s*|INR\s*)?(\d{1,3}(?:,\d{3})+|\d{4,})(?:\s*\/?\s*-?)?(?:\s*(?:per\s*)?(?:month|mo|p\.?m\.?))?\b/i;
  const RATE_K =
    /(?:₹|Rs\.?\s*)?(\d+(?:\.\d+)?)\s*[Kk]\b(?:\s*\/?\s*(?:month|mo|pm))?/;

  const KIOSK_KW = /\b(?:kiosk|bus[\s-]?shelter|bus[\s-]?stop|unipole)\b/i;
  const POLES_ONLY = /^(\d+)\s*(?:poles?|unipoles?)$/i;
  const DISPLAYS_ONLY = /^(\d+)\s*(?:displays?|faces?|sides?)$/i;

  const DESC_HEADER =
    /^(?:night[\s/]+(?:shoot|view)|(?:led[\s-])?back[\s-]?light[\s-]view|backlit[\s-]view|non[\s-]?light[\s-]view|day[\s/&]+night(?:[\s/]+view)?|day[\s/]+view|night[\s/]+view)(?:\s*[/|].*)?\s*$/i;

  // ── State ────────────────────────────────────────────────────────
  let widthFt = null,
    heightFt = null;
  let isKiosk = false,
    poles = null,
    displays = null;
  let rate = null;
  let backlitState = null;
  const addressParts = [];

  for (const raw of texts) {
    const orig = (raw || "").trim();
    if (!orig) continue;

    // Kiosk / poles / displays (whole-shape checks first)
    if (KIOSK_KW.test(orig)) isKiosk = true;
    if (!poles) {
      const pm = orig.match(POLES_ONLY);
      if (pm) {
        poles = pm[1];
        isKiosk = true;
        continue;
      }
    }
    if (!displays) {
      const dm = orig.match(DISPLAYS_ONLY);
      if (dm) {
        displays = dm[1];
        isKiosk = true;
        continue;
      }
    }

    // Descriptor header with no location value → skip entirely
    if (DESC_HEADER.test(orig)) {
      // Still detect backlit from it before skipping
      if (BACKLIT_OFF.test(orig)) backlitState = false;
      else if (BACKLIT_ON.test(orig) && backlitState !== false)
        backlitState = true;
      continue;
    }

    // ── Detect backlit from the ORIGINAL text (before any stripping) ──
    if (BACKLIT_OFF.test(orig)) backlitState = false;
    else if (BACKLIT_ON.test(orig) && backlitState !== false)
      backlitState = true;

    // ── Consume labeled patterns, leaving address text behind ──────
    let work = orig;

    // Strip bracket illumination tags so they don't leak into the address
    work = work.replace(
      /\[\s*(?:back[\s-]?lit|backlit|backlight|illuminat(?:ed)?|led\s+(?:back[\s-]?)?light|front[\s-]?lit|frontlit|non[\s-]?(?:lit|light|backlit)|no[\s-]?(?:back[\s-]?)?light|without\s+(?:back[\s-]?)?light)\s*\]/gi,
      " ",
    );

    // Inline poles/displays embedded in address text — strip and record
    if (!poles || !displays) {
      const pd = work.match(/(\d+)\s*poles?\s*[\/,·&]\s*(\d+)\s*displays?/i);
      const dp = work.match(/(\d+)\s*displays?\s*[\/,·&]\s*(\d+)\s*poles?/i);
      if (pd) {
        if (!poles) poles = pd[1];
        if (!displays) displays = pd[2];
        isKiosk = true;
        work = work.replace(pd[0], " ");
      } else if (dp) {
        if (!poles) poles = dp[2];
        if (!displays) displays = dp[1];
        isKiosk = true;
        work = work.replace(dp[0], " ");
      } else {
        if (!poles) {
          const pm = work.match(/(\d+)\s*(?:poles?|unipoles?)\b/i);
          if (pm) { poles = pm[1]; isKiosk = true; work = work.replace(pm[0], " "); }
        }
        if (!displays) {
          const dm = work.match(/(\d+)\s*displays?\b/i);
          if (dm) { displays = dm[1]; isKiosk = true; work = work.replace(dm[0], " "); }
        }
      }
    }

    // "Rate: 25,000" / "Rate : 25000" → extract value, remove label+value
    work = work.replace(
      /(?:rate|tariff)\s*[:=]\s*((?:₹|Rs\.?\s*)?[\d,]+(?:\s*\/?\s*-?)?)/gi,
      (_, val) => {
        if (!rate) {
          const n = parseInt(val.replace(/[^\d]/g, ""));
          if (n >= 1000) rate = val.replace(/\/-?$/, "").trim();
        }
        return " ";
      },
    );

    // "Size : 10x20 [ft]" → extract dimensions, remove label+value
    work = work.replace(
      /size\s*[:=]\s*(\d{1,3})\s*[xX×]\s*(\d{1,3})(?:\s*(?:sq\.?\s*)?(?:ft|feet|'))?/gi,
      (_, w, h) => {
        if (!widthFt) {
          widthFt = w;
          heightFt = h;
        }
        return " ";
      },
    );

    // "illumination : <value>" → remove; stop before 4-digit numbers or comma-thousands
    // so "illumination : LED Back Light 25000" keeps "25000" for rate detection
    work = work.replace(
      /illumination\s*[:=]\s*(?:(?!\d{4,}|(?:\d{1,3},\d{3}))[\s\S])+/gi,
      " ",
    );

    // ── Inline fallbacks on what's left ────────────────────────────

    // Size not yet found — scan remaining work and strip it
    if (!widthFt) {
      const sm = work.match(SIZE_INLINE);
      if (sm) {
        widthFt = sm[1];
        heightFt = sm[2];
        work = work.replace(sm[0], " ");
        if (sm.index === 0)
          work = work.replace(/^\s*(?:ft\b|feet\b|')?\s*[:–-]?\s*/i, "");
      }
    }

    // Rate not yet found — extract JUST the matched number, remove it from work
    if (!rate) {
      const rk = work.match(RATE_K);
      if (rk) {
        const n = Math.round(parseFloat(rk[1]) * 1000);
        if (n >= 1000) {
          rate = `₹${n.toLocaleString("en-IN")}`;
          work = work.replace(rk[0], " ");
        }
      } else {
        const rm = work.match(RATE_N);
        if (rm) {
          const n = parseInt(rm[1].replace(/,/g, ""));
          if (n >= 1000) {
            rate = rm[0].replace(/\/-?$/, "").trim();
            work = work.replace(rm[0], " ");
          }
        }
      }
    }

    // ── Whatever remains goes to address ───────────────────────────
    const remaining = work.replace(/\s+/g, " ").trim();
    if (remaining) addressParts.push(remaining);
  }

  return {
    widthFt,
    heightFt,
    isKiosk,
    poles,
    displays,
    rate,
    backlit: backlitState !== null ? backlitState : true,
    address: addressParts.join("\n").trim(),
  };
}

// ── Minaal-format slide parser ───────────────────────────────────
// Recognises slides produced by this very tool by looking for the
// exact label strings we emit ("LOCATION / LANDMARK", "HOARDING SIZE",
// "KIOSK SIZE", "RATE", "SPECIAL RATE").  Shapes carry {x, y, text}
// where x/y are integer % of slide dimensions.
// Returns the same shape as parseHoardingShapes, plus {title, specialRate}.
// Returns null when none of the Minaal labels are present.

function parseMinaalSlide(shapes) {
  const LABELS = new Set([
    "LOCATION / LANDMARK",
    "HOARDING SIZE",
    "KIOSK SIZE",
    "RATE",
    "SPECIAL RATE",
  ]);

  if (!shapes.some((s) => LABELS.has(s.text.trim().toUpperCase()))) return null;

  const sorted = [...shapes].sort((a, b) => a.y - b.y || a.x - b.x);

  // For a given label shape, return the first non-label value shape that
  // sits at a similar X and within 20% of slide height below it.
  const nextValue = (labelShape) => {
    for (const s of sorted) {
      if (
        s.y > labelShape.y &&
        s.y < labelShape.y + 20 &&
        Math.abs(s.x - labelShape.x) < 15 &&
        !LABELS.has(s.text.trim().toUpperCase()) &&
        s.text.trim() !== "—"
      )
        return s.text.trim();
    }
    return "";
  };

  const result = {
    title: "",
    address: "",
    widthFt: "",
    heightFt: "",
    isKiosk: false,
    poles: "",
    displays: "",
    backlit: true,
    rate: "",
    specialRate: "",
  };

  for (const shape of sorted) {
    const upper = shape.text.trim().toUpperCase();
    const val = () => nextValue(shape);

    if (upper === "LOCATION / LANDMARK") {
      result.address = val();
    } else if (upper === "HOARDING SIZE") {
      const v = val();
      const m = v.match(/(\d+)\s*ft\s*[×xX]\s*(\d+)\s*ft/i);
      if (m) {
        result.widthFt = m[1];
        result.heightFt = m[2];
      }
      result.backlit = /backlit/i.test(v);
    } else if (upper === "KIOSK SIZE") {
      const v = val();
      result.isKiosk = true;
      const pm = v.match(/(\d+)\s*poles?/i);
      const dm = v.match(/(\d+)\s*displays?/i);
      if (pm) result.poles = pm[1];
      if (dm) result.displays = dm[1];
    } else if (upper === "RATE") {
      result.rate = val();
    } else if (upper === "SPECIAL RATE") {
      result.specialRate = val();
    } else if (shape.x < 50 && shape.y < 20 && !result.title) {
      // Title sits in the top-left of the slide
      result.title = shape.text.trim();
    }
  }

  return result;
}

// ── Utilities ───────────────────────────────────────────────────

function fmtRate(raw) {
  if (!raw) return raw;
  const digits = raw.toString().replace(/[^\d]/g, "");
  if (!digits) return raw;
  const n = Number(digits);
  if (!Number.isFinite(n) || n < 100) return raw;
  return "₹" + n.toLocaleString("en-IN");
}

// Returns true only when a rate string contains a number ≥ 100
const hasRate = (v) => {
  const n = parseInt(String(v || "").replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) && n >= 100;
};

function sizeStr(s) {
  let base;
  if (s.isKiosk) {
    const p = s.poles ? `${s.poles} Poles` : "";
    const d = s.displays ? `${s.displays} Displays` : "";
    base = [p, d].filter(Boolean).join(" × ") || "";
  } else if (s.widthFt && s.heightFt) {
    base = `${s.widthFt} ft × ${s.heightFt} ft`;
  } else {
    base = s.size || "";
  }
  if (s.backlit !== false && base) return `${base} [BACKLIT]`;
  return base;
}

// When a user types or pastes an address that embeds poles/displays numbers
// or size dimensions, extract those values into their proper fields and return
// a slide patch (with a cleaned address). Returns null if nothing was found.
function extractFromAddress(text) {
  if (!text) return null;
  let work = text;
  const fields = {};

  // Combined "N poles / M displays" (or reversed, or with other separators)
  const pd = work.match(/(\d+)\s*poles?\s*[\/,·&]\s*(\d+)\s*displays?/i);
  const dp = work.match(/(\d+)\s*displays?\s*[\/,·&]\s*(\d+)\s*poles?/i);
  if (pd) {
    fields.isKiosk = true;
    fields.poles = pd[1];
    fields.displays = pd[2];
    fields.widthFt = "";
    fields.heightFt = "";
    work = work.replace(pd[0], "");
  } else if (dp) {
    fields.isKiosk = true;
    fields.poles = dp[2];
    fields.displays = dp[1];
    fields.widthFt = "";
    fields.heightFt = "";
    work = work.replace(dp[0], "");
  } else {
    // Individual poles
    const pm = work.match(/(\d+)\s*(?:poles?|unipoles?)\b/i);
    if (pm) {
      fields.isKiosk = true;
      fields.poles = pm[1];
      work = work.replace(pm[0], "");
    }
    // Individual displays
    const dm = work.match(/(\d+)\s*(?:displays?|faces?|sides?)\b/i);
    if (dm) {
      fields.isKiosk = true;
      fields.displays = dm[1];
      work = work.replace(dm[0], "");
    }
    if (fields.isKiosk) {
      fields.widthFt = "";
      fields.heightFt = "";
    }
  }

  // Size dimensions — only when no kiosk pattern was found
  if (!fields.isKiosk) {
    const sm = work.match(/(\d{1,3}(?:\.\d+)?)\s*[xX×]\s*(\d{1,3}(?:\.\d+)?)(?:\s*(?:sq\.?\s*)?(?:ft|feet|'))?/i);
    if (sm) {
      fields.widthFt = sm[1];
      fields.heightFt = sm[2];
      work = work.replace(sm[0], "");
    }
  }

  // [FRONTLIT], [NON-LIT] → backlit off; [BACKLIT] → backlit on
  const backlitOff = /\[\s*(?:front[\s-]?lit|frontlit|non[\s-]?(?:lit|light|backlit|back[\s-]?lit)|no[\s-]?(?:back[\s-]?)?light|without\s+(?:back[\s-]?)?light)\s*\]/i;
  const backlitOn = /\[\s*(?:back[\s-]?lit|backlit|backlight|illuminat(?:ed)?|led\s+(?:back[\s-]?)?light)\s*\]/i;
  if (backlitOff.test(work)) {
    fields.backlit = false;
    work = work.replace(backlitOff, "");
  } else if (backlitOn.test(work)) {
    fields.backlit = true;
    work = work.replace(backlitOn, "");
  }

  if (!Object.keys(fields).length) return null;

  const cleaned = work
    .replace(/,\s*,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,\/·]+|[\s,\/·]+$/g, "")
    .trim();

  return { address: cleaned, ...fields };
}

async function readPhoto(file) {
  if (!file || !file.type.startsWith("image/"))
    throw new Error("Choose a valid image.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Could not decode."));
      i.src = url;
    });
    const scale = Math.min(
      1,
      2000 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return {
      photo: c.toDataURL("image/jpeg", 0.9),
      photoX: 50,
      photoY: 50,
      photoScale: 1,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function fetchAsDataUrl(url) {
  const r = await fetch(url);
  const b = await r.blob();
  return new Promise((res) => {
    const fr = new FileReader();
    fr.onloadend = () => res(fr.result);
    fr.readAsDataURL(b);
  });
}

function dlBlob(blob, name) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}

function safeName(s) {
  return (
    (s || "Minaal Proposal").replace(/[^a-zA-Z0-9 _-]/g, "").trim() ||
    "Minaal Proposal"
  );
}

async function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

async function renderPhotoToCanvas(slide, outW, outH, drawHighlight = false) {
  const { photo, photoX, photoY, photoScale } = slide;
  const img = await loadImage(photo);
  const zoom = photoScale ?? 1,
    px = (photoX ?? 50) / 100,
    py = (photoY ?? 50) / 100;
  const fit = slide.fit === "contain" ? Math.min : Math.max;
  const baseScale = fit(outW / img.naturalWidth, outH / img.naturalHeight);
  const finalScale = baseScale * zoom;
  const scaledW = img.naturalWidth * finalScale,
    scaledH = img.naturalHeight * finalScale;
  const srcX = (scaledW - outW) * px,
    srcY = (scaledH - outH) * py;
  const c = document.createElement("canvas");
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f0f0f0";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, -srcX, -srcY, scaledW, scaledH);
  for (const { x, y, w, h, stroke, color } of drawHighlight ? slide.highlights || [] : []) {
    const line = stroke * outW;
    ctx.strokeStyle = "#" + (color || yellow);
    ctx.lineWidth = line;
    ctx.strokeRect(x * outW + line / 2, y * outH + line / 2, w * outW - line, h * outH - line);
  }
  return c.toDataURL("image/jpeg", 0.93);
}

// ── Slide preview ───────────────────────────────────────────────

const InfoBox = ({ cls, label, value }) => (
  <div className={`ppt-preview__info ${cls}`}>
    <div className="ppt-preview__label">{label}</div>
    <div className="ppt-preview__value">{value || "—"}</div>
  </div>
);

function PhotoTarget({ choose, applyPhoto }) {
  const [over, setOver] = useState(false);
  return (
    <button className="ppt-photo-target" data-over={over} onClick={choose}
      onDragOver={event => { event.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={event => {
        event.preventDefault();
        setOver(false);
        applyPhoto(event.dataTransfer.files[0]);
      }}>
      <svg viewBox="0 0 210 116" fill="none" aria-hidden="true">
        <circle cx="150" cy="45" r="36" fill="var(--st-brand)" />
        <path d="M9 104Q46 55 97 88T201 94V106H9Z" fill="#c5dbcb" />
        <path d="M68 106Q135 50 203 104Z" fill="#8ab49c" />
        <path d="M77 69V105M125 69V105" stroke="currentColor" strokeWidth="7" />
        <rect x="41" y="15" width="120" height="65" rx="5" fill="white" stroke="currentColor" strokeWidth="5" />
        <path d="M48 72L80 40L103 61L121 45L154 72Z" fill="#8ab49c" />
        <circle cx="107" cy="35" r="8" fill="var(--st-brand)" />
        <path d="M6 106H204M35 84H167" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <strong><MdAddPhotoAlternate /> Add site photo</strong>
      <span>Choose an image or drop it here</span>
    </button>
  );
}

function SlideNavigation({ index, count, select }) {
  return (
    <div className="ppt-toolbar__slidenav">
      <button aria-label="Previous slide" disabled={index === 0} onClick={() => select(index - 1)}>
        <MdChevronLeft size={21} />
      </button>
      <span aria-live="polite">Slide {index + 1} of {count}</span>
      <button aria-label="Next slide" disabled={index === count - 1} onClick={() => select(index + 1)}>
        <MdChevronRight size={21} />
      </button>
    </div>
  );
}

function Presentation({ slides, proposal, start, close }) {
  const dialog = useRef(null);
  const [index, select] = useState(start);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} className="ppt-presentation" aria-label="Proposal preview"
      onCancel={close} onKeyDown={e => {
        if (e.key === "ArrowRight") select(i => Math.min(slides.length - 1, i + 1));
        if (e.key === "ArrowLeft") select(i => Math.max(0, i - 1));
      }}>
      <SlidePreview slide={slides[index]} proposal={proposal} />
      <footer>
        <SlideNavigation index={index} count={slides.length} select={select} />
        <button className="st-btn" onClick={close}><MdClose /> Close preview</button>
      </footer>
    </dialog>
  );
}

const SlidePreview = ({ slide, proposal, choose, applyPhoto, highlightEditor }) => {
  const photoStyle = slide.photo
    ? {
        objectFit: slide.fit || "cover",
        objectPosition: `${slide.photoX ?? 50}% ${slide.photoY ?? 50}%`,
        transform:
          (slide.photoScale ?? 1) > 1 ? `scale(${slide.photoScale})` : "none",
        transformOrigin: `${slide.photoX ?? 50}% ${slide.photoY ?? 50}%`,
        width: "100%",
        height: "100%",
      }
    : {};

  if (slide.type === "cover")
    return (
      <div className="ppt-preview">
        <img
          className="ppt-preview__bg"
          src="/studio/slide-template-alt.png"
          alt=""
          draggable={false}
        />
        <div className="ppt-cover-eyebrow">Media Proposal</div>
        <div className="ppt-cover-title">{slide.title || proposal}</div>
        <div className="ppt-cover-divider" />
        <div className="ppt-cover-prepfor">Prepared for</div>
        <div className="ppt-cover-client">
          {slide.clientName || (
            <span style={{ opacity: 0.35 }}>Client name</span>
          )}
        </div>
        <a
          href="https://www.minaal.co.in"
          target="_blank"
          rel="noopener noreferrer"
          className="ppt-cover-website"
        >
          www.minaal.co.in
        </a>
      </div>
    );

  if (slide.type === "tnc")
    return (
      <div className="ppt-preview">
        <img
          className="ppt-preview__bg"
          src="/studio/slide-template-alt.png"
          alt=""
          draggable={false}
        />
        <div className="ppt-tnc-title">Terms &amp; Conditions</div>
        <ol className="ppt-tnc-list">
          {(slide.terms || "")
            .split("\n")
            .filter((t) => t.trim())
            .map((item, i) => (
              <li key={i}>{item.trim()}</li>
            ))}
        </ol>
      </div>
    );

  if (slide.type === "thankyou")
    return (
      <div className="ppt-preview">
        <img
          className="ppt-preview__bg"
          src="/studio/slide-template-alt.png"
          alt=""
          draggable={false}
        />
        <div className="ppt-ty-title">Thank You</div>
        <div className="ppt-ty-tagline">Let's accelerate your brand.</div>
        <div className="ppt-ty-divider" />
        <div className="ppt-ty-contacts">
          <div className="ppt-ty-row">
            <span className="ppt-ty-icon">
              <MdPhone />
            </span>
            <span className="ppt-ty-text">98250 76797</span>
          </div>
          <div className="ppt-ty-row">
            <span className="ppt-ty-icon">
              <MdEmail />
            </span>
            <a
              href="mailto:info.minaal@gmail.com"
              className="ppt-ty-text ppt-ty-link"
            >
              info.minaal@gmail.com
            </a>
          </div>
          <div className="ppt-ty-row">
            <span className="ppt-ty-icon">
              <MdLanguage />
            </span>
            <a
              href="https://www.minaal.co.in"
              target="_blank"
              rel="noopener noreferrer"
              className="ppt-ty-text ppt-ty-link"
            >
              www.minaal.co.in
            </a>
          </div>
        </div>
      </div>
    );

  const sz = sizeStr(slide);
  return (
    <div className="ppt-preview">
      <img
        className="ppt-preview__bg"
        src="/studio/slide-template.png"
        alt=""
        draggable={false}
      />
      <div className="ppt-preview__title">{slide.title}</div>
      <div className="ppt-preview__photo">
        {slide.photo ? (
          <>
            <img src={slide.photo} alt="" draggable={false} style={photoStyle} />
            <PhotoHighlights boxes={slide.highlights} editor={highlightEditor} />
          </>
        ) : choose ? <PhotoTarget choose={choose} applyPhoto={applyPhoto} /> : null}
      </div>
      <InfoBox
        cls="ppt-preview__info--addr"
        label="Location / Landmark"
        value={slide.address || ""}
      />
      <InfoBox
        cls="ppt-preview__info--size"
        label={slide.isKiosk ? "Kiosk Size" : "Hoarding Size"}
        value={sz}
      />
      {hasRate(slide.rate) && (
        <InfoBox
          cls="ppt-preview__info--rate"
          label="Rate"
          value={slide.rate}
        />
      )}
      {hasRate(slide.specialRate) ? (
        <div className="ppt-preview__rate-box">
          <div className="ppt-preview__label">Special Rate</div>
          <div className="ppt-preview__value">{slide.specialRate}</div>
        </div>
      ) : null}
    </div>
  );
};

// ── Photo arranger ──────────────────────────────────────────────

const PhotoArranger = ({ slide, slideIdx, onUpdate, highlightEditor }) => {
  const boxes = slide.highlights || [];
  const { active, select, save, remove, onDeleteKey } = highlightEditor;
  const add = () => {
    const offset = boxes.length * .618034 % 1;
    const box = boxes.length ? {
      ...initialHighlight, x: .04 + offset * .62, y: .04 + (offset * 3 % 1) * .42,
    } : initialHighlight;
    save([...boxes, box]);
    select(boxes.length);
  };
  const boxRef = useRef(null);
  const dragState = useRef(null);
  const startDrag = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { x: e.clientX, y: e.clientY };
  };
  const movePhoto = e => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !dragState.current) return;
    const { width, height } = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - dragState.current.x) / width;
    const dy = (e.clientY - dragState.current.y) / height;
    dragState.current = { x: e.clientX, y: e.clientY };
    onUpdate(prev => prev.map((item, i) => {
      if (i !== slideIdx) return item;
      const adjust = (value, delta) => Math.max(0, Math.min(100, (value ?? 50) - delta * 100 / (item.photoScale ?? 1)));
      return { ...item, photoX: adjust(item.photoX, dx), photoY: adjust(item.photoY, dy) };
    }));
  };

  const zoom = slide.photoScale ?? 1,
    px = slide.photoX ?? 50,
    py = slide.photoY ?? 50;
  return (
    <div className="ppt-arranger">
      <button className="st-btn ppt-highlight-toggle" onClick={add} onKeyDown={onDeleteKey}>Add highlight</button>
      {boxes.length > 0 && <>
        <div className="ppt-highlight-tools" onKeyDown={onDeleteKey}>
          <select aria-label="Selected highlight" value={active} onChange={e => select(Number(e.target.value))}>
            {boxes.map((_, i) => <option key={i} value={i}>Highlight {i + 1} of {boxes.length}</option>)}
          </select>
          <button className="ppt-remove-btn" onClick={remove} aria-label="Delete highlight" aria-keyshortcuts="Delete Backspace">
            <MdOutlineDelete size={17} /> Delete
          </button>
        </div>
        <HighlightStyle box={boxes[active]} widthPt={BW * 72} heightPt={BH * 72}
          onChange={box => highlightEditor.replace(active, box)} />
        <p className="ppt-fit-hint">Drag a box to move it. Drag its corners to resize. Press Delete or Backspace to remove it.</p>
      </>}
      <div className="ppt-arranger__label">
        <span>Photo position</span>
        <button
          className="ppt-arranger__reset"
          onClick={() =>
            onUpdate((prev) =>
              prev.map((s, i) =>
                i === slideIdx
                  ? { ...s, photoX: 50, photoY: 50, photoScale: 1 }
                  : s,
              ),
            )
          }
        >
          Reset
        </button>
      </div>
      <div ref={boxRef} className="ppt-arranger__box" onPointerDown={startDrag} onPointerMove={movePhoto}>
        <img
          src={slide.photo}
          alt=""
          style={{
            objectFit: slide.fit || "cover",
            objectPosition: `${px}% ${py}%`,
            transform: zoom > 1 ? `scale(${zoom})` : "none",
            transformOrigin: `${px}% ${py}%`,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            userSelect: "none",
          }}
        />
        {boxes.length ? <PhotoHighlights boxes={slide.highlights} editor={highlightEditor} /> : <div
          className="ppt-arranger__crosshair"
          style={{ left: `${px}%`, top: `${py}%` }}
        />}
      </div>
      <div className="ppt-arranger__zoom">
        <span>Zoom</span>
        <input
          type="range"
          min="1"
          max="3"
          step="0.05"
          value={zoom}
          onChange={(e) =>
            onUpdate((prev) =>
              prev.map((s, i) =>
                i === slideIdx
                  ? { ...s, photoScale: parseFloat(e.target.value) }
                  : s,
              ),
            )
          }
        />
        <span className="ppt-arranger__zoom-val">{zoom.toFixed(1)}×</span>
      </div>
    </div>
  );
};

// ── Content tab (module-level to prevent remount on parent re-render) ──

const ContentTab = ({
  slide,
  slideIdx,
  updateSlide,
  setSlides,
  proposal,
  photoRef,
  dropZoneDragging,
  setDropZoneDragging,
  applyPhoto,
  photoMode,
  highlightEditor,
}) => {
  const upd = (patch) => updateSlide(slideIdx, patch);
  const { sites, error } = useInventory();
  const [searching, setSearching] = useState(false);
  const addrSuggestions = useMemo(() => {
    if (!searching) return [];
    const words = (slide.address || "")
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return sites.filter((site) => {
      const text = `${site.address} ${site.label}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }).slice(0, 6);
  }, [sites, searching, slide.address]);

  const selectSite = (site) => {
    const patch = { address: site.address, backlit: site.backlit };
    if (site.isKiosk) {
      patch.isKiosk = true;
      patch.poles = site.poles || "";
      patch.displays = site.displays || "";
      patch.widthFt = "";
      patch.heightFt = "";
    } else {
      patch.isKiosk = false;
      patch.widthFt = site.widthFt || "";
      patch.heightFt = site.heightFt || "";
      patch.poles = "";
      patch.displays = "";
    }
    upd(patch);
    setSearching(false);
  };

  if (slide.type === "thankyou")
    return (
      <div className="ppt-tab-content">
        <p className="ppt-no-photo-note">
          Fixed thank-you slide — contact details are set automatically.
        </p>
      </div>
    );

  if (slide.type === "tnc")
    return (
      <div className="ppt-tab-content">
        <div className="st-field">
          <label className="st-field__label" htmlFor="ppt-terms-one-per-line">Terms — one per line</label>
          <textarea id="ppt-terms-one-per-line"
            className="st-field__textarea"
            style={{ minHeight: 300, fontSize: "0.8125rem", lineHeight: 1.6 }}
            value={slide.terms || ""}
            onChange={(e) => upd({ terms: e.target.value })}
          />
        </div>
      </div>
    );

  if (slide.type === "cover")
    return (
      <div className="ppt-tab-content">
        <div className="st-field">
          <label className="st-field__label" htmlFor="ppt-slide-title">Slide title</label>
          <input id="ppt-slide-title"
            className="st-field__input"
            placeholder={proposal}
            value={slide.title || ""}
            onChange={(e) => upd({ title: e.target.value })}
          />
        </div>
        <div className="st-field">
          <label className="st-field__label" htmlFor="ppt-client-name">Client name</label>
          <input id="ppt-client-name"
            className="st-field__input"
            placeholder="Your Client"
            value={slide.clientName || ""}
            onChange={(e) => upd({ clientName: e.target.value })}
          />
        </div>
        <p className="ppt-editor__tip">
          Photos stay on your device. Save a draft to continue later.
        </p>
      </div>
    );

  return (
    <div className="ppt-tab-content">
      {!photoMode ? <>
        <div className="st-field">
          <label className="st-field__label" htmlFor="ppt-slide-title">Slide title</label>
          <input id="ppt-slide-title"
            className="st-field__input"
            placeholder="Accelerate Your Brand!"
            value={slide.title || ""}
            onChange={(e) => upd({ title: e.target.value })}
          />
        </div>
        <div className="st-field ppt-addr-wrap" onBlur={e => {
          if (!e.currentTarget.contains(e.relatedTarget)) setSearching(false);
        }}>
          <label className="st-field__label" htmlFor="ppt-location-address">Location address</label>
          <textarea id="ppt-location-address"
            className="st-field__textarea"
            placeholder="Search inventory or enter a location"
            value={slide.address || ""}
            onChange={(e) => {
              upd({ address: e.target.value });
              setSearching(true);
            }}
            onFocus={() => setSearching(true)}
            onKeyDown={e => { if (e.key === "Escape") setSearching(false); }}
            onBlur={() => {
              const patch = extractFromAddress(slide.address || "");
              if (patch) upd(patch);
            }}
            style={{ minHeight: 70 }}
          />
          {error && <small>Site suggestions are unavailable. You can still enter an address.</small>}
          {addrSuggestions.length > 0 && (
            <div className="ppt-addr-suggestions">
              {addrSuggestions.map((site, i) => (
                <button
                  key={i}
                  className="ppt-addr-suggestion"
                  onMouseDown={e => e.preventDefault()}
                  onClick={() => selectSite(site)}
                >
                  <span>{site.label && site.label !== site.address ? `${site.label} · ${site.address}` : site.address}</span>
                  {site.isKiosk && (
                    <span className="ppt-addr-suggestion__tag">{site.free != null ? `${site.free} poles free` : "Kiosk"}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="st-field">
          <span className="st-field__label">Site type</span>
          <div className="ppt-pills">
            <button aria-pressed={!slide.isKiosk} onClick={() => upd({ isKiosk: false })}><MdOutlineDvr /> Hoarding</button>
            <button aria-pressed={!!slide.isKiosk} onClick={() => upd({ isKiosk: true })}><MdOutlineViewWeek /> Kiosk</button>
          </div>
        </div>
        <div className="ppt-toggle-row">
          <span><MdOutlineWbSunny /> Backlit</span>
          <label className="ppt-toggle">
            <input type="checkbox" aria-label="Backlit" checked={slide.backlit !== false}
              onChange={e => upd({ backlit: e.target.checked })} />
            <span className="ppt-toggle__track" />
          </label>
        </div>
        {slide.isKiosk ? (
          <div className="st-field-row">
            <div className="st-field">
              <label className="st-field__label" htmlFor="ppt-poles">Poles</label>
              <input id="ppt-poles"
                className="st-field__input"
                type="number"
                placeholder="3"
                value={slide.poles || ""}
                onChange={(e) => upd({ poles: e.target.value })}
              />
            </div>
            <div className="st-field">
              <label className="st-field__label" htmlFor="ppt-displays">Displays</label>
              <input id="ppt-displays"
                className="st-field__input"
                type="number"
                placeholder="4"
                value={slide.displays || ""}
                onChange={(e) => upd({ displays: e.target.value })}
              />
            </div>
          </div>
        ) : (
          <div className="st-field-row">
            <div className="st-field">
              <label className="st-field__label" htmlFor="ppt-width-ft">Width (ft)</label>
              <input id="ppt-width-ft"
                className="st-field__input"
                type="number"
                placeholder="20"
                value={slide.widthFt || ""}
                onChange={(e) => upd({ widthFt: e.target.value })}
              />
            </div>
            <div className="st-field">
              <label className="st-field__label" htmlFor="ppt-height-ft">Height (ft)</label>
              <input id="ppt-height-ft"
                className="st-field__input"
                type="number"
                placeholder="10"
                value={slide.heightFt || ""}
                onChange={(e) => upd({ heightFt: e.target.value })}
              />
            </div>
          </div>
        )}
        <div className="st-field-row">
          <div className="st-field">
            <label className="st-field__label" htmlFor="ppt-monthly-rate">Monthly rate</label>
            <input id="ppt-monthly-rate"
              className="st-field__input"
              placeholder="₹25,000"
              value={slide.rate || ""}
              onChange={(e) => upd({ rate: e.target.value })}
              onBlur={(e) => {
                const f = fmtRate(e.target.value);
                if (f !== e.target.value) upd({ rate: f });
              }}
            />
          </div>
          <div className="st-field">
            <label className="st-field__label" htmlFor="ppt-special-rate">Special rate</label>
            <input id="ppt-special-rate"
              className="st-field__input"
              placeholder="₹20,000"
              value={slide.specialRate || ""}
              onChange={(e) => upd({ specialRate: e.target.value })}
              onBlur={(e) => {
                const f = fmtRate(e.target.value);
                if (f !== e.target.value) upd({ specialRate: f });
              }}
            />
          </div>
        </div>
      </> : <>
        <div className="st-field">
          <label className="st-field__label">Photo</label>
          {slide.photo ? (
            <div className="ppt-photo-section">
              <div className="ppt-photo-row">
                <div className="ppt-photo-preview">
                  <img src={slide.photo} alt="" />
                </div>
                <div className="ppt-photo-btns">
                  <button
                    className="ppt-replace-btn"
                    onClick={() => photoRef.current?.click()}
                  >
                    <MdOutlineSwapHoriz size={17} /> Replace
                  </button>
                  <button
                    className="ppt-remove-btn"
                    onClick={() => upd({ photo: "", highlights: [] })}
                  >
                    <MdOutlineDelete size={17} /> Remove
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className={`ppt-drop${dropZoneDragging ? " ppt-drop--over" : ""}`}
              role="button"
              tabIndex={0}
              onClick={() => photoRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  photoRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDropZoneDragging(true);
              }}
              onDragLeave={() => setDropZoneDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDropZoneDragging(false);
                applyPhoto(e.dataTransfer.files[0]);
              }}
            >
              <MdOutlineAddPhotoAlternate className="ppt-drop__icon" size={26} />
              <strong>Choose photo or drop here</strong>
              <small>JPG, PNG or WebP</small>
            </div>
          )}
        </div>

        <div className="st-field">
          <label className="st-field__label">Image fit</label>
          <div className="ppt-seg">
            <button
              className={`ppt-seg__btn${(slide.fit || "cover") === "contain" ? " ppt-seg__btn--active" : ""}`}
              onClick={() => upd({ fit: "contain" })}
            >
              Fit
            </button>
            <button
              className={`ppt-seg__btn${(slide.fit || "cover") === "cover" ? " ppt-seg__btn--active" : ""}`}
              onClick={() => upd({ fit: "cover" })}
            >
              Fill
            </button>
          </div>
          <p className="ppt-fit-hint">
            {(slide.fit || "cover") === "contain"
              ? "Fit shows the entire photo without cropping."
              : "Fill crops the photo to fill the frame."}
          </p>
        </div>

        {slide.photo && (
          <PhotoArranger slide={slide} slideIdx={slideIdx} onUpdate={setSlides} highlightEditor={highlightEditor} />
        )}

        <p className="ppt-editor__tip">
          Photos stay on your device. Save a draft to continue later.
        </p>
      </>}
    </div>
  );
};

// ── Shared PPTX file parser ──────────────────────────────────────
// Returns { slides: SlideObject[], title: string }
// Used by both single-import and multi-file merge.

async function parsePPTXFile(file) {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);

  const pNS = "http://schemas.openxmlformats.org/presentationml/2006/main";
  const pkgNS = "http://schemas.openxmlformats.org/package/2006/relationships";
  const parser = new DOMParser();

  const themeXml = await zip.file("ppt/theme/theme1.xml")?.async("string");
  const theme = themeXml ? themeColors(parser.parseFromString(themeXml, "application/xml")) : {};
  const presentation = await zip.file("ppt/presentation.xml")?.async("string");
  const size = parser.parseFromString(presentation || "", "application/xml").getElementsByTagNameNS(pNS, "sldSz")[0];
  const W_EMU = Number(size?.getAttribute("cx")) || 12192000;
  const H_EMU = Number(size?.getAttribute("cy")) || 6858000;

  const resolveRel = (slideFile, target) => {
    if (target.startsWith("/")) return target.slice(1);
    const parts = slideFile.split("/");
    parts.pop();
    for (const seg of target.split("/")) {
      if (seg === "..") parts.pop();
      else if (seg !== ".") parts.push(seg);
    }
    return parts.join("/");
  };

  const getRels = async (slideFile) => {
    const relsPath =
      slideFile.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
    const map = {};
    if (!zip.files[relsPath]) return map;
    const relsXml = await zip.files[relsPath].async("string");
    const rDoc = parser.parseFromString(relsXml, "application/xml");
    for (const rel of rDoc.getElementsByTagNameNS(pkgNS, "Relationship")) {
      map[rel.getAttribute("Id")] = rel.getAttribute("Target");
    }
    return map;
  };

  const loadSlideImage = async (slideFile, rId, rels) => {
    const target = rels[rId];
    if (!target) return null;
    const imgPath = resolveRel(slideFile, target);
    if (!zip.files[imgPath]) return null;
    const b64 = await zip.files[imgPath].async("base64");
    const ext = imgPath.split(".").pop().toLowerCase();
    const mime =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";
    return `data:${mime};base64,${b64}`;
  };

  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => {
      const nA = parseInt(a.match(/(\d+)\.xml$/)[1]);
      const nB = parseInt(b.match(/(\d+)\.xml$/)[1]);
      return nA - nB;
    });

  const slides = [];
  let title = "";

  for (const slideFile of slideFiles) {
    const xmlStr = await zip.files[slideFile].async("string");
    const doc = parser.parseFromString(xmlStr, "application/xml");
    const shapes = slideTextShapes(doc, W_EMU, H_EMU);
    const rels = await getRels(slideFile);

    if (shapes.some((s) => s.text === "MEDIA PROPOSAL")) {
      const sl = newCoverSlide();
      const titleShape = shapes.find(
        (s) => s.y >= 34 && s.y <= 44 && s.text !== "MEDIA PROPOSAL",
      );
      if (titleShape) {
        sl.title = titleShape.text;
        title = titleShape.text;
      }
      const clientShape = shapes.find(
        (s) => s.y >= 68 && s.y <= 86 && !s.text.includes("www."),
      );
      if (clientShape) sl.clientName = clientShape.text;
      slides.push(sl);
    } else if (shapes.some((s) => s.text.includes("Terms") && s.y < 40)) {
      const sl = newTnCSlide();
      const termsShape = shapes.find((s) => s.x >= 3 && s.x <= 10 && s.y >= 38);
      if (termsShape) {
        sl.terms = termsShape.text
          .split("\n")
          .map((l) => l.replace(/^\d+\.\s+/, "").trim())
          .filter(Boolean)
          .join("\n");
      }
      slides.push(sl);
    } else if (shapes.some((s) => s.text === "Thank You")) {
      slides.push(newThankyouSlide());
    } else {
      const minaal = parseMinaalSlide(shapes.filter(s => s.x !== undefined && s.y !== undefined));
      const parsed = minaal ?? parseHoardingShapes(shapes.map((s) => s.text));
      const sl = newRegularSlide();
      sl.address = parsed.address;
      sl.backlit = parsed.backlit;
      if (parsed.widthFt) {
        sl.widthFt = parsed.widthFt;
        sl.heightFt = parsed.heightFt;
      }
      if (parsed.isKiosk) {
        sl.isKiosk = true;
        sl.poles = parsed.poles || "";
        sl.displays = parsed.displays || "";
      }
      if (parsed.rate) sl.rate = fmtRate(parsed.rate);
      if (minaal?.specialRate) sl.specialRate = fmtRate(minaal.specialRate);
      if (minaal?.title) sl.title = minaal.title;
      Object.assign(sl, await importSlidePhoto(
        photoLayers(doc, W_EMU, H_EMU, theme),
        id => loadSlideImage(slideFile, id, rels),
        loadImage,
        BW / BH,
      ));
      slides.push(sl);
    }
  }

  return { slides, title };
}

// ── Main component ───────────────────────────────────────────────

const PPTGenerator = () => {
  const setNavSlot = useNavActions();
  const { sites, loading, error } = useInventory();

  const [slides, setSlides] = useState(() => [
    newCoverSlide(),
    newRegularSlide(),
    newTnCSlide(),
    newThankyouSlide(),
  ]);
  const [selectedIdx, setSelectedIdx] = useState(1);
  const [proposal, setProposal] = useState("Outdoor Advertising Proposal");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [dropZoneDragging, setDropZoneDragging] = useState(false);
  const [dragOverIdx, setDragOverIdx] = useState(-1);
  const [openMenuIdx, setOpenMenuIdx] = useState(-1);
  const importMenu = useRef(null);
  const [panel, setPanel] = useState("Slide");
  const [presenting, setPresenting] = useState(false);
  const [selectedBox, setSelectedBox] = useState(0);
  const [photoMode, setPhotoMode] = useState(false);
  const titleRef = useRef(null);
  const [zoom, setZoom] = useState(100);
  const dragSrcIdx = useRef(-1);

  const photoRef = useRef(null);
  const bulkRef = useRef(null);
  const draftRef = useRef(null);
  const excelRef = useRef(null);
  const exportRef = useRef(null);
  const pdfRef = useRef(null);
  const saveRef = useRef(null);
  const importRef = useRef(null);
  const mergePptRef = useRef(null);

  const slide = slides[selectedIdx] ?? slides[0];
  const coverIdx = slides.findIndex(s => s.type === "cover");
  useEffect(() => {
    setSelectedBox(0);
    if (slide.type !== "regular") setPhotoMode(false);
    document.querySelector(".ppt-slide-row--active")?.scrollIntoView({ block: "nearest" });
  }, [slide.id, slide.type]);

  const duplicateIndices = useMemo(() => {
    const seen = new Map();
    const dupes = new Set();
    slides.forEach((s, i) => {
      if (s.type !== "regular" || !s.address) return;
      const key = s.address.trim().toLowerCase();
      if (seen.has(key)) {
        dupes.add(seen.get(key));
        dupes.add(i);
      } else {
        seen.set(key, i);
      }
    });
    return dupes;
  }, [slides]);

  // Keep refs current each render
  exportRef.current = () => exportPPTX();
  pdfRef.current = () => exportPDF();
  saveRef.current = () => saveDraft();

  // Lock parent scroll
  useEffect(() => {
    const main = document.querySelector(".st-main");
    if (!main) return;
    const prev = main.style.overflow;
    main.style.overflow = "hidden";
    return () => {
      main.style.overflow = prev;
    };
  }, []);

  // Inject action buttons into topnav
  useEffect(() => {
    if (!setNavSlot) return;
    setNavSlot(
      <div className="ppt-files">
        <button className="st-btn" aria-label="Save draft" disabled={busy} onClick={() => saveRef.current?.()} title="Save an editable draft on this device">
          <MdOutlineSave /><span>Save draft</span>
        </button>
        <button className="st-btn" disabled={busy} onClick={() => pdfRef.current?.()} aria-label="Save PDF">
          <MdOutlinePictureAsPdf /><span>PDF</span>
        </button>
        <button className="st-btn st-btn--gold" disabled={busy} onClick={() => exportRef.current?.()}>
          <MdOutlineFileDownload /><span>{busy ? "Preparing…" : "Download PPT"}</span><span className="st-short-label">PPT</span>
        </button>
      </div>,
    );
    return () => setNavSlot(null);
  }, [busy, setNavSlot]);

  useEffect(() => {
    const dismiss = e => {
      if (importMenu.current && !importMenu.current.contains(e.target)) importMenu.current.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, []);

  // Close three-dot menu on outside click
  useEffect(() => {
    if (openMenuIdx === -1) return;
    const handler = () => setOpenMenuIdx(-1);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [openMenuIdx]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }, []);

  const updateSlide = useCallback(
    (idx, patch) =>
      setSlides((prev) =>
        prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
      ),
    [],
  );

  const boxes = slide.highlights || [];
  const activeBox = Math.min(selectedBox, Math.max(0, boxes.length - 1));
  const removeHighlight = () => {
    updateSlide(selectedIdx, { highlights: boxes.filter((_, i) => i !== activeBox) });
    setSelectedBox(Math.max(0, activeBox - 1));
  };
  const highlightEditor = {
    active: activeBox,
    remove: removeHighlight,
    onDeleteKey(e) {
      if (!boxes.length || (e.key !== "Delete" && e.key !== "Backspace")) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.nativeEvent.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) removeHighlight();
    },
    select: setSelectedBox,
    save: highlights => updateSlide(selectedIdx, { highlights }),
    replace: (index, box) => updateSlide(selectedIdx, {
      highlights: boxes.map((item, i) => i === index ? box : item),
    }),
  };

  // ── Slide management ────────────────────────────────────────

  const addSlide = () => {
    setPanel("Slide");
    const s = newRegularSlide();
    setSlides((prev) => {
      const tyIdx = prev.findIndex(
        (x) => x.type === "tnc" || x.type === "thankyou",
      );
      const next = [...prev];
      const at = tyIdx === -1 ? prev.length : tyIdx;
      next.splice(at, 0, s);
      setSelectedIdx(at);
      return next;
    });
  };

  const deleteSlide = (idx) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx((prev) => Math.min(prev, slides.length - 2));
  };

  const duplicateSlide = (idx) => {
    const src = slides[idx];
    const copy = {
      ...src,
      id: Date.now() + Math.random(),
      ...(src.name && { name: src.name + " (copy)" }),
    };
    setSlides((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setSelectedIdx(idx + 1);
  };

  const handleDragStart = (idx) => {
    dragSrcIdx.current = idx;
  };
  const handleDragOver = (idx) => {
    if (dragSrcIdx.current !== idx) setDragOverIdx(idx);
  };
  const handleDragLeave = () => setDragOverIdx(-1);
  const handleDrop = (target) => {
    setDragOverIdx(-1);
    const src = dragSrcIdx.current;
    dragSrcIdx.current = -1;
    if (src < 0 || src === target) return;
    setSlides((prev) => {
      const next = [...prev];
      const [m] = next.splice(src, 1);
      next.splice(target, 0, m);
      return next;
    });
    setSelectedIdx(target);
  };

  // ── Photo ───────────────────────────────────────────────────

  const applyPhoto = async (file) => {
    if (!file) return;
    try {
      const photo = await readPhoto(file);
      setSlides(prev => prev.map(item => item.id === slide.id ? { ...item, ...photo, highlights: [] } : item));
      showToast("Photo added.");
    } catch (e) {
      showToast(e.message);
    }
  };

  const bulkUpload = async (files) => {
    const results = [];
    for (const f of [...files]) {
      try {
        results.push({ ...newRegularSlide(), ...(await readPhoto(f)) });
      } catch {}
    }
    if (!results.length) return;
    setSlides((prev) => {
      const tyIdx = prev.findIndex(
        (s) => s.type === "tnc" || s.type === "thankyou",
      );
      const next = [...prev];
      const at = tyIdx === -1 ? prev.length : tyIdx;
      next.splice(at, 0, ...results);
      setSelectedIdx(at);
      return next;
    });
    showToast(`${results.length} photo(s) imported.`);
  };

  // ── Draft ───────────────────────────────────────────────────

  const saveDraft = () => {
    dlBlob(
      new Blob([JSON.stringify({ version: 2, proposal, slides })], {
        type: "application/json",
      }),
      safeName(proposal) + ".json",
    );
    showToast("Draft saved.");
  };

  const openDraft = async (file) => {
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!Array.isArray(d.slides) || !d.slides.length)
        throw new Error("Invalid draft.");
      setSlides(ensureMandatorySlides(d.slides.map(({ highlight, ...item }) =>
        highlight && !item.highlights ? { ...item, highlights: [highlight] } : item
      )));
      setProposal(d.proposal || "Outdoor Advertising Proposal");
      setSelectedIdx(0);
      showToast("Draft opened.");
    } catch (e) {
      showToast("Could not open draft: " + e.message);
    }
  };

  // ── Excel import ────────────────────────────────────────────

  const importExcel = async (file) => {
    if (!file) return;
    try {
      const { read, utils } = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = utils.sheet_to_json(ws, { header: 1, defval: "" });
      if (!rows.length) {
        showToast("No data in Excel file.");
        return;
      }

      // Normalize: lowercase + strip non-alphanumeric for fuzzy column matching
      const norm = (s) =>
        String(s)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
      const firstNorm = rows[0].map(norm);
      const hasHeader = firstNorm.some((c) =>
        ["address", "location", "size", "rate", "landmark"].some(
          (k) => c === k || c.includes(k),
        ),
      );
      const dataRows = hasHeader ? rows.slice(1) : rows;

      // Column lookup using normalized partial match
      const col = (row, ...keys) => {
        for (const k of keys) {
          const kn = norm(k);
          const i = firstNorm.findIndex((h) => h === kn || h.includes(kn));
          if (i >= 0 && row[i]) return String(row[i]);
        }
        return "";
      };

      // Parse "20x10" → widthFt/heightFt; "25 Poles / 50 Displays" → kiosk fields
      const parseSize = (raw) => {
        const dim = raw.match(/(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)/);
        if (dim) return { widthFt: dim[1], heightFt: dim[2], isKiosk: false };
        const poles = (raw.match(/(\d+)\s*poles?/i) || [])[1] || "";
        const displays = (raw.match(/(\d+)\s*displays?/i) || [])[1] || "";
        if (poles || displays)
          return { isKiosk: true, poles, displays, widthFt: "", heightFt: "" };
        return {};
      };

      const imported = dataRows
        .map((row) => {
          const address =
            col(row, "address", "location", "landmark") || String(row[0] || "");
          const sizeRaw = col(row, "size", "dimension") || String(row[1] || "");
          return {
            ...newRegularSlide(),
            ...parseSize(sizeRaw),
            address,
            size: sizeRaw,
            rate: fmtRate(col(row, "rate", "price") || String(row[2] || "")),
            specialRate: fmtRate(
              col(row, "special rate", "special", "offer") ||
                String(row[3] || ""),
            ),
          };
        })
        .filter((s) => s.address || s.size || s.rate);
      if (!imported.length) {
        showToast("No slide data found.");
        return;
      }
      setSlides((prev) => {
        const nonRegular = prev.filter((s) => s.type !== "regular");
        return ensureMandatorySlides([...nonRegular, ...imported]);
      });
      setSelectedIdx(1);
      showToast(`${imported.length} slides imported from Excel.`);
    } catch (e) {
      showToast("Excel import failed: " + e.message);
    }
  };

  // ── Sample Excel download ────────────────────────────────────

  const downloadSampleExcel = async () => {
    try {
      const { utils, writeFile } = await import("xlsx");
      const rows = [
        ["Address / Location", "Size (W×H ft)", "Rate", "Special Rate"],
        ...sites.map((site) => [
          site.address,
          site.isKiosk
            ? `${site.poles} Poles / ${site.displays} Displays`
            : `${site.widthFt}x${site.heightFt}`,
          "",
          "",
        ]),
      ];
      const ws = utils.aoa_to_sheet(rows);
      ws["!cols"] = [{ wch: 48 }, { wch: 22 }, { wch: 14 }, { wch: 14 }];
      const wb = utils.book_new();
      utils.book_append_sheet(wb, ws, "Sites");
      writeFile(wb, "minaal-sample-import.xlsx");
    } catch (e) {
      showToast("Could not generate sample: " + e.message);
    }
  };

  // ── PPTX import ─────────────────────────────────────────────

  const importPPTX = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const { slides: newSlides, title } = await parsePPTXFile(file);
      if (!newSlides.length) {
        showToast("No slides found in this PPTX.");
        return;
      }
      setSlides(ensureMandatorySlides(newSlides));
      if (title) setProposal(title);
      setSelectedIdx(0);
      showToast(`Imported ${newSlides.length} slide${newSlides.length === 1 ? "" : "s"}.`);
    } catch (e) {
      console.error(e);
      showToast("Import failed: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  // ── Merge PPTs ───────────────────────────────────────────────

  const mergePPTX = async (files) => {
    if (!files || files.length < 2) {
      showToast("Select at least 2 PPT files to merge.");
      return;
    }
    setBusy(true);
    try {
      const regularSlides = [];
      let title = "";
      for (const file of files) {
        const { slides: parsed, title: t } = await parsePPTXFile(file);
        if (!title && t) title = t;
        regularSlides.push(...parsed.filter((s) => s.type === "regular"));
      }
      if (!regularSlides.length) {
        showToast("No hoarding slides found to merge.");
        return;
      }
      setSlides(ensureMandatorySlides(regularSlides));
      if (title) setProposal(title);
      setSelectedIdx(0);
      showToast(
        `Merged ${files.length} PPTs — ${regularSlides.length} slides.`,
      );
    } catch (e) {
      console.error(e);
      showToast("Merge failed: " + e.message);
    } finally {
      setBusy(false);
    }
  };

  // ── PPTX export ─────────────────────────────────────────────

  const validateBeforeExport = () => {
    const cover = slides.find((s) => s.type === "cover");
    if (!cover?.clientName?.trim()) {
      if (coverIdx !== -1) setSelectedIdx(coverIdx);
      setPanel("Slide");
      showToast("Please enter a client name before downloading.");
      return false;
    }
    return true;
  };

  const exportPPTX = async () => {
    if (busy) return;
    if (!validateBeforeExport()) return;
    setBusy(true);
    try {
      const { default: pptxgen } = await import("pptxgenjs");
      const pptx = new pptxgen();
      pptx.layout = "LAYOUT_WIDE";
      pptx.author = "Minaal Publicity";
      pptx.company = "Minaal Publicity";
      pptx.title = proposal;
      const tpl = await fetchAsDataUrl("/studio/slide-template.png");

      const addInfo = (sl, label, value, top, boxH, valFs) => {
        sl.addText(label.toUpperCase(), {
          x: X(70),
          y: Y(top + 2),
          w: X(27),
          h: Y(3.5),
          fontFace: "Arial",
          fontSize: 9,
          bold: true,
          color: "888888",
          margin: 0,
          charSpacing: 1,
        });
        sl.addText(value || "—", {
          x: X(70),
          y: Y(top + 7),
          w: X(27),
          h: Y(boxH - 8),
          fontFace: "Arial",
          fontSize: valFs,
          bold: true,
          color: "1a1a1a",
          margin: 0,
          valign: "top",
          fit: "shrink",
        });
      };

      // Special rate gold box — right column of regular template
      const addSpecialRateBox = (sl, value) => {
        sl.addShape(pptx.ShapeType.roundRect, {
          x: X(70),
          y: Y(78),
          w: X(27),
          h: Y(15),
          fill: { color: "E4A20F" },
          line: { color: "E4A20F", width: 0 },
          rectRadius: 0.12,
        });
        sl.addText("SPECIAL RATE", {
          x: X(70),
          y: Y(79.5),
          w: X(27),
          h: Y(3.5),
          fontFace: "Arial",
          fontSize: 8,
          bold: true,
          color: "FFFFFF",
          align: "center",
          margin: 0,
          charSpacing: 1,
        });
        sl.addText(value || "—", {
          x: X(70),
          y: Y(83.5),
          w: X(27),
          h: Y(8.5),
          fontFace: "Arial",
          fontSize: 22,
          bold: true,
          color: "FFFFFF",
          align: "center",
          valign: "mid",
          fit: "shrink",
        });
      };

      // SVG icon helper — returns a data URI usable with addImage
      const makeSvgIcon = (path, color = "D4900C") => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#${color}" d="${path}"/></svg>`;
        return "data:image/svg+xml;base64," + btoa(svg);
      };
      const ICON_PHONE =
        "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z";
      const ICON_EMAIL =
        "M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z";
      const ICON_WEB =
        "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.91-4.33-3.56zm2.95-8H5.08c.96-1.65 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z";

      const altTpl = await fetchAsDataUrl("/studio/slide-template-alt.png");
      const addAltBg = (sl) =>
        sl.addImage({ data: altTpl, x: 0, y: 0, w: W, h: H });

      for (const s of slides) {
        const sl = pptx.addSlide();

        if (s.type === "cover") {
          addAltBg(sl);
          // Content starts at 30% — "MEDIA PROPOSAL" eyebrow
          sl.addText("MEDIA PROPOSAL", {
            x: X(5),
            y: Y(30),
            w: X(55),
            h: Y(6),
            fontFace: "Arial",
            fontSize: 11,
            bold: true,
            color: "D4900C",
            charSpacing: 3,
          });
          // Main proposal title — large bold gold
          sl.addText(s.title || proposal, {
            x: X(5),
            y: Y(36),
            w: X(60),
            h: Y(24),
            fontFace: "Arial",
            fontSize: 42,
            bold: true,
            color: "D4900C",
            valign: "top",
            fit: "shrink",
          });
          // Gold divider line
          sl.addShape(pptx.ShapeType.rect, {
            x: X(5),
            y: Y(63),
            w: X(11),
            h: Y(0.6),
            fill: { color: "D4900C" },
            line: { type: "none" },
          });
          // "PREPARED FOR" label
          sl.addText("PREPARED FOR", {
            x: X(5),
            y: Y(66),
            w: X(55),
            h: Y(5),
            fontFace: "Arial",
            fontSize: 10,
            bold: true,
            color: "D4900C",
            charSpacing: 3,
          });
          // Client name
          if (s.clientName) {
            sl.addText(s.clientName, {
              x: X(5),
              y: Y(72),
              w: X(55),
              h: Y(12),
              fontFace: "Arial",
              fontSize: 20,
              color: "D4900C",
              fit: "shrink",
            });
          }
          // Website link (clickable)
          sl.addText(
            [
              {
                text: "www.minaal.co.in",
                options: {
                  hyperlink: {
                    url: "https://www.minaal.co.in",
                    tooltip: "Visit Minaal Publicity",
                  },
                },
              },
            ],
            {
              x: X(5),
              y: Y(87),
              w: X(40),
              h: Y(7),
              fontFace: "Arial",
              fontSize: 12,
              color: "D4900C",
            },
          );
        } else if (s.type === "tnc") {
          addAltBg(sl);
          // Title starts at 30% — gold like cover/thank you
          sl.addText("Terms & Conditions", {
            x: X(5),
            y: Y(30),
            w: X(55),
            h: Y(8),
            fontFace: "Arial",
            fontSize: 22,
            bold: true,
            color: "D4900C",
            margin: 0,
            valign: "mid",
          });
          const terms = (s.terms || TNC_ITEMS.join("\n"))
            .split("\n")
            .filter((t) => t.trim());
          sl.addText(
            terms.map((item, i) => ({
              text: `${i + 1}.  ${item.trim()}\n`,
              options: { paraSpaceAfter: 4 },
            })),
            {
              x: X(5),
              y: Y(40),
              w: X(55),
              h: Y(52),
              fontFace: "Arial",
              fontSize: 12,
              color: "D4900C",
              valign: "top",
              lineSpacingMultiple: 1.15,
            },
          );
        } else if (s.type === "thankyou") {
          addAltBg(sl);
          // Content starts at 30% — "Thank You" large bold gold
          sl.addText("Thank You", {
            x: X(5),
            y: Y(30),
            w: X(55),
            h: Y(18),
            fontFace: "Arial",
            fontSize: 64,
            bold: true,
            color: "D4900C",
            valign: "middle",
            fit: "shrink",
          });
          // Tagline
          sl.addText("Let's accelerate your brand.", {
            x: X(5),
            y: Y(50),
            w: X(55),
            h: Y(8),
            fontFace: "Arial",
            fontSize: 18,
            color: "D4900C",
          });
          // Gold divider line
          sl.addShape(pptx.ShapeType.rect, {
            x: X(5),
            y: Y(59),
            w: X(10),
            h: Y(0.6),
            fill: { color: "D4900C" },
            line: { type: "none" },
          });
          // Contact icons — inline SVG images placed left of each row
          const iSz = 0.26;
          const iGap = 0.12;
          const iX = X(5);
          const tX = iX + iSz + iGap;
          const tW = X(50) - iSz - iGap;
          const rowH = Y(7);
          const iOff = (rowH - iSz) / 2;
          // Phone
          sl.addImage({
            data: makeSvgIcon(ICON_PHONE),
            x: iX,
            y: Y(63) + iOff,
            w: iSz,
            h: iSz,
          });
          sl.addText("98250 76797", {
            x: tX,
            y: Y(63),
            w: tW,
            h: rowH,
            fontFace: "Arial",
            fontSize: 18,
            bold: true,
            color: "D4900C",
            valign: "mid",
          });
          // Email (clickable)
          sl.addImage({
            data: makeSvgIcon(ICON_EMAIL),
            x: iX,
            y: Y(70) + iOff,
            w: iSz,
            h: iSz,
          });
          sl.addText(
            [
              {
                text: "info.minaal@gmail.com",
                options: {
                  hyperlink: {
                    url: "mailto:info.minaal@gmail.com",
                    tooltip: "Email Minaal Publicity",
                  },
                },
              },
            ],
            {
              x: tX,
              y: Y(70),
              w: tW,
              h: rowH,
              fontFace: "Arial",
              fontSize: 18,
              bold: true,
              color: "D4900C",
              valign: "mid",
            },
          );
          // Website (clickable)
          sl.addImage({
            data: makeSvgIcon(ICON_WEB),
            x: iX,
            y: Y(77) + iOff,
            w: iSz,
            h: iSz,
          });
          sl.addText(
            [
              {
                text: "www.minaal.co.in",
                options: {
                  hyperlink: {
                    url: "https://www.minaal.co.in",
                    tooltip: "Visit Minaal Publicity",
                  },
                },
              },
            ],
            {
              x: tX,
              y: Y(77),
              w: tW,
              h: rowH,
              fontFace: "Arial",
              fontSize: 18,
              bold: true,
              color: "D4900C",
              valign: "mid",
            },
          );
        } else {
          sl.addImage({ data: tpl, x: 0, y: 0, w: W, h: H });
          sl.addText(s.title || "", {
            x: X(4.5),
            y: Y(5),
            w: X(60),
            h: Y(10),
            fontFace: "Arial",
            fontSize: 24,
            bold: true,
            color: "1a1a1a",
            margin: 0,
            valign: "mid",
            fit: "shrink",
            breakLine: false,
          });
          if (s.photo) {
            const imgData = await renderPhotoToCanvas(
              s,
              Math.round(BW * 150),
              Math.round(BH * 150),
            );
            sl.addImage({ data: imgData, x: BX, y: BY, w: BW, h: BH });
            for (const { x, y, w, h, stroke, color = yellow } of s.highlights || []) {
              const line = stroke * BW;
              sl.addShape(pptx.ShapeType.rect, {
                x: BX + x * BW + line / 2, y: BY + y * BH + line / 2,
                w: w * BW - line, h: h * BH - line,
                fill: { color, transparency: 100 },
                line: { color, width: line * 72 },
              });
            }
          }
          const sz = sizeStr(s);
          const rateOk = hasRate(s.rate);
          const srOk = hasRate(s.specialRate);
          const addrTop = rateOk ? 22 : 35;
          const sizeTop = rateOk ? 40 : 53;
          addInfo(sl, "Location / Landmark", s.address || "", addrTop, 20, 16);
          addInfo(
            sl,
            s.isKiosk ? "Kiosk Size" : "Hoarding Size",
            sz,
            sizeTop,
            22,
            19,
          );
          if (rateOk) addInfo(sl, "Rate", s.rate, 56, 13, 18);
          if (srOk) addSpecialRateBox(sl, s.specialRate);
        }
      }
      await pptx.writeFile({ fileName: safeName(proposal) + ".pptx" });
      showToast("PowerPoint downloaded.");
    } catch (err) {
      console.error(err);
      showToast("Export failed: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  // ── PDF export ──────────────────────────────────────────────

  const exportPDF = async () => {
    if (busy) return;
    if (!validateBeforeExport()) return;
    setBusy(true);
    try {
      const { jsPDF } = await import("jspdf");

      const CW = 1920,
        CH = 1080;
      const cpx = (p) => (p / 100) * CW;
      const cpy = (p) => (p / 100) * CH;
      const pt2px = 2;
      const PDF_W = 338.67,
        PDF_H = 190.5;

      const pdf = new jsPDF({
        orientation: "l",
        unit: "mm",
        format: [PDF_W, PDF_H],
      });

      const tplImg = await loadImage("/studio/slide-template.png");
      const altTplImg = await loadImage("/studio/slide-template-alt.png");

      const GOLD = "#D4900C",
        DARK = "#1a1a1a",
        GREY = "#888888",
        WHITE = "#ffffff";

      const setFont = (ctx, size, weight = "normal") => {
        ctx.font = `${weight} ${size}px Arial, sans-serif`;
      };

      const wrapText = (ctx, text, maxWidth) => {
        const words = (text || "").split(/\s+/);
        const lines = [];
        let cur = "";
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > maxWidth && cur) {
            lines.push(cur);
            cur = w;
          } else cur = test;
        }
        if (cur) lines.push(cur);
        return lines;
      };

      // Mirror addInfo from PPTX export (same top%, same font sizes)
      const drawInfo = (ctx, label, value, topPct, valFsPt) => {
        const x = cpx(70),
          maxW = cpx(27);
        setFont(ctx, 9 * pt2px, "bold");
        ctx.fillStyle = GREY;
        ctx.fillText(label.toUpperCase(), x, cpy(topPct + 3.5));
        setFont(ctx, valFsPt * pt2px, "bold");
        ctx.fillStyle = DARK;
        const lh = valFsPt * pt2px * 1.3;
        wrapText(ctx, value || "—", maxW)
          .slice(0, 4)
          .forEach((l, i) => ctx.fillText(l, x, cpy(topPct + 8) + i * lh));
      };

      for (let idx = 0; idx < slides.length; idx++) {
        const s = slides[idx];
        if (idx > 0) pdf.addPage([PDF_W, PDF_H], "l");

        const c = document.createElement("canvas");
        c.width = CW;
        c.height = CH;
        const ctx = c.getContext("2d");

        if (s.type === "regular") {
          ctx.drawImage(tplImg, 0, 0, CW, CH);
          if (s.photo) {
            const bw = Math.round(cpx(64.4)),
              bh = Math.round(cpy(73.5));
            const pData = await renderPhotoToCanvas(
              s,
              bw,
              bh,
              true,
            );
            ctx.drawImage(await loadImage(pData), cpx(4), cpy(18), bw, bh);
          }
          setFont(ctx, 24 * pt2px, "bold");
          ctx.fillStyle = DARK;
          ctx.fillText(s.title || "", cpx(4.5), cpy(11));

          const sz = sizeStr(s);
          const rateOk = hasRate(s.rate),
            srOk = hasRate(s.specialRate);
          const addrTop = rateOk ? 22 : 35,
            sizeTop = rateOk ? 40 : 53;
          drawInfo(ctx, "Location / Landmark", s.address || "", addrTop, 14);
          drawInfo(
            ctx,
            s.isKiosk ? "Kiosk Size" : "Hoarding Size",
            sz,
            sizeTop,
            16,
          );
          if (rateOk) drawInfo(ctx, "Rate", s.rate, 56, 16);
          if (srOk) {
            ctx.fillStyle = "#E4A20F";
            ctx.fillRect(cpx(70), cpy(78), cpx(27), cpy(15));
            setFont(ctx, 8 * pt2px, "bold");
            ctx.fillStyle = WHITE;
            ctx.textAlign = "center";
            ctx.fillText("SPECIAL RATE", cpx(70) + cpx(27) / 2, cpy(81.5));
            setFont(ctx, 20 * pt2px, "bold");
            ctx.fillText(s.specialRate, cpx(70) + cpx(27) / 2, cpy(90));
            ctx.textAlign = "left";
          }
        } else if (s.type === "cover") {
          ctx.drawImage(altTplImg, 0, 0, CW, CH);
          setFont(ctx, 11 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText("MEDIA PROPOSAL", cpx(5), cpy(34));
          setFont(ctx, 42 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText(s.title || proposal, cpx(5), cpy(53));
          ctx.fillStyle = GOLD;
          ctx.fillRect(cpx(5), cpy(63), cpx(11), cpy(0.6));
          setFont(ctx, 10 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText("PREPARED FOR", cpx(5), cpy(70));
          if (s.clientName) {
            setFont(ctx, 20 * pt2px, "normal");
            ctx.fillStyle = GOLD;
            ctx.fillText(s.clientName, cpx(5), cpy(78));
          }
          setFont(ctx, 12 * pt2px, "normal");
          ctx.fillStyle = GOLD;
          ctx.fillText("www.minaal.co.in", cpx(5), cpy(90));
        } else if (s.type === "tnc") {
          ctx.drawImage(altTplImg, 0, 0, CW, CH);
          setFont(ctx, 22 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText("Terms & Conditions", cpx(5), cpy(36));
          const terms = (s.terms || TNC_ITEMS.join("\n"))
            .split("\n")
            .filter((t) => t.trim());
          setFont(ctx, 12 * pt2px, "normal");
          ctx.fillStyle = GOLD;
          terms
            .slice(0, 10)
            .forEach((item, i) =>
              ctx.fillText(
                `${i + 1}.  ${item.trim()}`,
                cpx(5),
                cpy(43 + i * 5.5),
              ),
            );
        } else if (s.type === "thankyou") {
          ctx.drawImage(altTplImg, 0, 0, CW, CH);
          setFont(ctx, 64 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText("Thank You", cpx(5), cpy(46));
          setFont(ctx, 18 * pt2px, "normal");
          ctx.fillStyle = GOLD;
          ctx.fillText("Let's accelerate your brand.", cpx(5), cpy(53));
          ctx.fillStyle = GOLD;
          ctx.fillRect(cpx(5), cpy(59), cpx(10), cpy(0.6));
          setFont(ctx, 18 * pt2px, "bold");
          ctx.fillStyle = GOLD;
          ctx.fillText("98250 76797", cpx(8), cpy(68));
          ctx.fillText("info.minaal@gmail.com", cpx(8), cpy(75));
          ctx.fillText("www.minaal.co.in", cpx(8), cpy(82));
        }

        pdf.addImage(
          c.toDataURL("image/jpeg", 0.92),
          "JPEG",
          0,
          0,
          PDF_W,
          PDF_H,
        );
      }

      pdf.save(safeName(proposal) + ".pdf");
      showToast("PDF saved.");
    } catch (err) {
      console.error(err);
      showToast("PDF export failed: " + err.message);
    } finally {
      setBusy(false);
    }
  };

  // ContentTab is rendered below via module-level component (see top of file)

  // ── Render ───────────────────────────────────────────────────

  return (
    <div className="ppt-shell" data-panel={panel}>
      <div className="st-phone-tabs">
        {["Slides", "Slide", "Edit"].map((name, index) => (
          <button key={name} aria-pressed={panel === name} onClick={() => setPanel(name)}>
            {[<MdOutlineLayers />, <MdOutlineSlideshow />, <MdOutlineTune />][index]}{name === "Slide" ? "Canvas" : name}
          </button>
        ))}
      </div>
      {/* Hidden file inputs */}
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          applyPhoto(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={bulkRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          bulkUpload(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={draftRef}
        type="file"
        accept=".json,application/json"
        style={{ display: "none" }}
        onChange={(e) => {
          openDraft(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={excelRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        style={{ display: "none" }}
        onChange={(e) => {
          importExcel(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={importRef}
        type="file"
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        style={{ display: "none" }}
        onChange={(e) => {
          importPPTX(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={mergePptRef}
        type="file"
        accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          mergePPTX(Array.from(e.target.files));
          e.target.value = "";
        }}
      />

      {/* ── Left: slide list ── */}
      <aside className="ppt-panel">
        <div className="ppt-panel__head">
          <span className="ppt-panel__title"><MdOutlineLayers /> Slides</span>
          <span className="ppt-panel__count">{slides.length}</span>
        </div>

        <button className="st-btn ppt-create" onClick={addSlide}><MdAdd size={20} /> New slide</button>
        <div
          className="ppt-slide-list"
          onDragEnd={() => {
            setDragOverIdx(-1);
            dragSrcIdx.current = -1;
          }}
        >
          {slides.map((s, i) => (
            <div
              key={s.id}
              className={[
                "ppt-slide-row",
                i === selectedIdx ? "ppt-slide-row--active" : "",
                dragOverIdx === i ? "ppt-slide-row--dragover" : "",
                duplicateIndices.has(i) ? "ppt-slide-row--duplicate" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => {
                setSelectedIdx(i);
                setPanel("Slide");
                setOpenMenuIdx(-1);
              }}
              draggable
              onDragStart={() => handleDragStart(i)}
              onDragOver={(e) => {
                e.preventDefault();
                handleDragOver(i);
              }}
              onDragLeave={handleDragLeave}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(i);
              }}
            >
              <div className="ppt-slide-row__drag" title="Drag to reorder">{i + 1}</div>
              <div className="ppt-slide-row__thumb">
                <img src="/studio/slide-template.png" alt="" />
                {s.photo && (
                  <img
                    src={s.photo}
                    className="ppt-thumb__overlay"
                    alt=""
                    style={{
                      objectFit: "cover",
                      objectPosition: `${s.photoX ?? 50}% ${s.photoY ?? 50}%`,
                    }}
                  />
                )}
                {s.type === "cover" && (
                  <span className="ppt-thumb__badge">Cover</span>
                )}
                {s.type === "tnc" && (
                  <span className="ppt-thumb__badge ppt-thumb__badge--tnc">
                    T&C
                  </span>
                )}
                {s.type === "thankyou" && (
                  <span className="ppt-thumb__badge">TY</span>
                )}
              </div>
              <button className="ppt-slide-row__info" aria-current={selectedIdx === i ? "step" : undefined}>
                <strong>
                  {s.type === "regular"
                    ? s.address
                      ? s.address.split("\n")[0]
                      : `Slide ${i + 1}`
                    : s.name}
                </strong>
                <span>{s.type === "regular" ? (s.isKiosk ? "Kiosk" : "Hoarding")
                  : s.type === "cover" ? s.clientName || "Client" : s.type === "tnc" ? "Terms" : "Contact"}</span>
              </button>
              <div className="ppt-slide-row__menu-wrap">
                <button
                  className="ppt-slide-row__menu"
                  aria-label={`Slide ${i + 1} options`} aria-expanded={openMenuIdx === i}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuIdx(openMenuIdx === i ? -1 : i);
                  }}
                >
                  <MdMoreVert size={18} />
                </button>
                {openMenuIdx === i && (
                  <div className="ppt-slide-dropdown">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicateSlide(i);
                        setOpenMenuIdx(-1);
                      }}
                    >
                      Duplicate
                    </button>
                    {s.type === "regular" && (
                      <button
                        className="ppt-dd-delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSlide(i);
                          setOpenMenuIdx(-1);
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {duplicateIndices.size > 0 && (
          <div className="ppt-panel__dup-warn">
            <span className="ppt-panel__dup-icon">⚠</span>
            <span>
              {duplicateIndices.size} slide
              {duplicateIndices.size !== 1 ? "s" : ""} share the same location.
            </span>
          </div>
        )}

        <div className="ppt-panel__btns">
          <button className="st-btn" onClick={() => bulkRef.current?.click()}>
            <MdOutlineAddPhotoAlternate /> Add photos
          </button>
          <details ref={importMenu} className="ppt-import" onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}
            onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false; }}>
            <summary className="st-btn"><MdOutlineFolderOpen /> Open or import</summary>
            <div onClick={e => { e.currentTarget.parentElement.open = false; }}>
              <button disabled={busy} onClick={() => draftRef.current?.click()}><MdOutlineFolderOpen /> Open saved draft</button>
              <button disabled={busy} onClick={() => importRef.current?.click()}><MdOutlineSlideshow /> Open PPT</button>
              <button disabled={busy} onClick={() => mergePptRef.current?.click()}><MdOutlineLayers /> Merge PPTs</button>
              <button disabled={busy} onClick={() => excelRef.current?.click()}><MdOutlineGridOn /> Add from Excel</button>
              <button disabled={loading || !!error} onClick={downloadSampleExcel}><MdOutlineFileDownload /> Excel template</button>
            </div>
          </details>
        </div>
      </aside>

      <main className="ppt-stage">
        <div className="ppt-toolbar">
          <div className="ppt-toolbar__title-wrap">
            <input className="ppt-toolbar__title" ref={titleRef} aria-label="Proposal title"
              value={proposal} onChange={e => setProposal(e.target.value)} placeholder="Proposal title" />
            <button className="ppt-toolbar__pencil" title="Edit title" onClick={() => titleRef.current?.select()}>
              <MdOutlineEdit size={17} />
            </button>
          </div>
          <button className="st-btn ppt-present" onClick={() => setPresenting(true)}>
            <MdOutlineSlideshow size={18} /> Preview
          </button>
          {coverIdx >= 0 && <label className="ppt-client">
            <MdOutlineBusiness size={18} /> Prepared for
            <input value={slides[coverIdx].clientName || ""} placeholder="Enter client name"
              onChange={e => updateSlide(coverIdx, { clientName: e.target.value })} />
          </label>}
        </div>
        <div className="ppt-preview-wrapper">
          <div className="ppt-preview-scaler" style={{ "--ppt-zoom": zoom / 100 }}>
            <SlidePreview slide={slide} proposal={proposal} choose={() => photoRef.current?.click()} applyPhoto={applyPhoto}
              highlightEditor={photoMode ? highlightEditor : undefined} />
          </div>
        </div>
        <div className="ppt-stage__foot">
          <SlideNavigation index={selectedIdx} count={slides.length} select={setSelectedIdx} />
          <div className="ppt-toolbar__zoom">
            <button disabled={zoom <= 50} aria-label="Zoom out" onClick={() => setZoom(z => z - 25)}><MdRemove /></button>
            <button className="ppt-reset-zoom" aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
            <button disabled={zoom >= 150} aria-label="Zoom in" onClick={() => setZoom(z => z + 25)}><MdAdd /></button>
          </div>
        </div>
      </main>

      {presenting && <Presentation slides={slides} proposal={proposal} start={selectedIdx} close={() => setPresenting(false)} />}
      <aside className="ppt-editor">
        <div className="ppt-editor__header">
          <h2 className="ppt-editor__title">{slide.type === "regular" ? "Edit slide" : slide.name}</h2>
          {slide.type === "regular" && (
            <div className="ppt-pills">
              <button aria-pressed={!photoMode} onClick={() => setPhotoMode(false)}><MdOutlineTune /> Details</button>
              <button aria-pressed={photoMode} onClick={() => setPhotoMode(true)}><MdOutlineImage /> Photo</button>
            </div>
          )}
        </div>
        <ContentTab
          key={slide.id}
          photoMode={photoMode}
          highlightEditor={highlightEditor}
          slide={slide}
          slideIdx={selectedIdx}
          updateSlide={updateSlide}
          setSlides={setSlides}
          proposal={proposal}
          photoRef={photoRef}
          dropZoneDragging={dropZoneDragging}
          setDropZoneDragging={setDropZoneDragging}
          applyPhoto={applyPhoto}
        />
      </aside>

      {toast && (
        <div className="ppt-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
};

export default PPTGenerator;
