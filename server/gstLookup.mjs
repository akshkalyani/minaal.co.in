// Server only: never import into the React/Vite bundle.
const RAPID_HOST = "gstin-verification-india-gst1.p.rapidapi.com";
const GST_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const BASE36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const clean = (value) => (typeof value === "string" ? value.trim() : "");

export function validGSTIN(raw) {
  const gstin = clean(raw).toUpperCase();
  if (!GST_PATTERN.test(gstin)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const n = BASE36.indexOf(gstin[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(n / 36) + (n % 36);
  }
  return BASE36[(36 - (sum % 36)) % 36] === gstin[14];
}
function distinct(rows, prop) {
  const values = [
    ...new Set(rows.map((row) => clean(row[prop])).filter(Boolean)),
  ];
  return values.length === 1 ? values[0] : "";
}
function normalized(value) {
  return clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function containsPart(address, part) {
  return (" " + normalized(address) + " ").includes(
    " " + normalized(part) + " ",
  );
}
function appendPart(address, part) {
  return part && !containsPart(address, part)
    ? [address, part].filter(Boolean).join(", ")
    : address;
}
export async function lookupPostal(pin, fetcher = fetch) {
  if (!/^\d{6}$/.test(pin)) return null;
  try {
    const r = await fetcher("https://api.postalpincode.in/pincode/" + pin, {
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return null;
    const body = await r.json();
    const offices = body?.[0]?.PostOffice;
    if (
      body?.[0]?.Status !== "Success" ||
      !Array.isArray(offices) ||
      !offices.length
    )
      return null;
    // A PIN can cover multiple post offices; never guess the street or locality.
    return {
      district: distinct(offices, "District"),
      state: distinct(offices, "State"),
      country: distinct(offices, "Country"),
    };
  } catch {
    return null;
  }
}

export function toClient(data, postal) {
  const gstin = clean(data.gstin).toUpperCase();
  const registeredAddress = clean(data.address);
  const pinFromAddress = registeredAddress.match(/\b\d{6}\b/g)?.at(-1) || "";
  const pin = /^\d{6}$/.test(clean(data.pincode))
    ? clean(data.pincode)
    : pinFromAddress;
  const gstState = clean(data.state);
  const postalConflict = Boolean(
    postal?.state &&
    gstState &&
    normalized(postal.state) !== normalized(gstState),
  );
  const safePostal = postalConflict ? null : postal;
  const district = clean(data.district) || safePostal?.district || "";
  const state = gstState || safePostal?.state || "";
  let address = registeredAddress;
  // Do not manufacture a full billing address when no registered address exists.
  if (address) {
    address = appendPart(address, district);
    address = appendPart(address, state);
    address = appendPart(address, pin);
    // Country is supplemental metadata only; no need to append it to every GST invoice.
  }
  return {
    gstin,
    legalName: clean(data.legal_name),
    tradeName: clean(data.trade_name),
    registrationStatus: clean(data.status),
    registeredAddress,
    address,
    state,
    stateCode: gstin.slice(0, 2),
    district,
    pincode: pin,
    country: safePostal?.country || "",
    lastUpdated: clean(data.last_updated),
    postalStatus: postalConflict
      ? "conflict"
      : postal
        ? "matched"
        : pin
          ? "unavailable"
          : "no-pin",
  };
}

export class LookupError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createLookupService({
  apiKey,
  fetcher = fetch,
  ttlMs = 15 * 60 * 1000,
} = {}) {
  const cache = new Map();
  const inFlight = new Map();
  async function request(gstin) {
    if (!apiKey) throw new LookupError(503, "GST lookup is not configured.");
    let r;
    try {
      r = await fetcher(
        "https://" + RAPID_HOST + "/verify/" + encodeURIComponent(gstin),
        {
          headers: { "x-rapidapi-host": RAPID_HOST, "x-rapidapi-key": apiKey },
          signal: AbortSignal.timeout(12000),
        },
      );
    } catch {
      throw new LookupError(
        502,
        "GST service is temporarily unavailable. Try again.",
      );
    }
    if (r.status === 429)
      throw new LookupError(429, "GST API limit reached. Try again later.");
    if (r.status === 404) throw new LookupError(404, "GSTIN not found.");
    if (!r.ok) {
      console.error("RapidAPI request failed:", {
        status: r.status,
        statusText: r.statusText,
      });

      if (r.status === 401 || r.status === 403) {
        throw new LookupError(
          502,
          `RapidAPI access denied (${r.status}). Check API key and subscription.`,
        );
      }

      throw new LookupError(502, `GST provider returned HTTP ${r.status}.`);
    }
    let body;
    try {
      body = await r.json();
    } catch {
      throw new LookupError(502, "Invalid GST service response.");
    }
    if (body?.success !== true || !body.data) {
      throw new LookupError(
        422,
        "GST details could not be verified. Check the number and try again.",
      );
    }
    if (body.sandbox === true)
      throw new LookupError(
        502,
        "GST provider returned sandbox data, not a live registration.",
      );
    const data = body.data;
    if (clean(data.gstin).toUpperCase() !== gstin || !clean(data.legal_name)) {
      throw new LookupError(
        502,
        "GST provider returned incomplete or mismatched details.",
      );
    }
    const pin = /^\d{6}$/.test(clean(data.pincode))
      ? clean(data.pincode)
      : clean(data.address)
          .match(/\b\d{6}\b/g)
          ?.at(-1) || "";
    const postal = await lookupPostal(pin, fetcher);
    return {
      client: toClient(data, postal),
      providerCached: body.cached === true,
    };
  }
  return {
    async verify(raw) {
      const gstin = clean(raw).toUpperCase();
      if (!validGSTIN(gstin))
        throw new LookupError(400, "Enter a valid 15-character GSTIN.");
      const cached = cache.get(gstin);
      if (cached && cached.until > Date.now())
        return { ...cached.result, appCached: true };
      if (inFlight.has(gstin)) return inFlight.get(gstin);
      const pending = request(gstin)
        .then((result) => {
          if (cache.size >= 250) cache.delete(cache.keys().next().value);
          cache.set(gstin, { result, until: Date.now() + ttlMs });
          return { ...result, appCached: false };
        })
        .finally(() => inFlight.delete(gstin));
      inFlight.set(gstin, pending);
      return pending;
    },
  };
}
