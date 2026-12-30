import { ObjectId } from "mongodb";

export class InventoryInputError extends Error {}

function flag(value, name) {
  if ([undefined, null, "", false, 0].includes(value)) return false;
  if ([true, 1].includes(value)) return true;
  if (typeof value === "string") {
    const text = value.trim().toLowerCase();
    if (["yes", "y", "true", "1"].includes(text)) return true;
    if (["no", "n", "false", "0"].includes(text)) return false;
  }
  throw new InventoryInputError(`Use Yes or No for ${name}.`);
}

function measurement(value, name, whole = false) {
  const text = ["number", "string"].includes(typeof value) ? String(value).trim() : "";
  const pattern = whole ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(text) || Number(text) <= 0 || Number(text) > 99999) {
    throw new InventoryInputError(
      `Enter ${name} as a positive ${whole ? "whole number" : "number in feet"} up to 99,999.`,
    );
  }
  return String(Number(text));
}

function rupees(value, name) {
  const text = ["string", "number"].includes(typeof value) ? String(value).trim() : "";
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text) || Number(text) <= 0) {
    throw new InventoryInputError(`Enter a ${name} from ₹0.01 to ₹9,99,99,999.99.`);
  }
  return Number(text);
}

function monthlyPrice(row, isKiosk, importing) {
  const value = row.price;
  const priceUnit = typeof row.priceUnit === "string" ? row.priceUnit.trim().toLowerCase() || "site"
    : row.priceUnit == null ? "site" : "";
  if (importing && (value == null || value === "")) {
    if (row.priceUnit) throw new InventoryInputError("Include a price with the price unit.");
    return {};
  }
  if (priceUnit !== "site" && !(isKiosk && ["pole", "display"].includes(priceUnit))) {
    throw new InventoryInputError("Use Site for hoardings or Site, Pole or Display for kiosks.");
  }
  return { price: rupees(value, "monthly price"), priceUnit };
}

function calendarDate(value, name) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
    throw new InventoryInputError(`Use a valid date in YYYY-MM-DD format for ${name}.`);
  }
  return value;
}

function parseBooking(booking) {
  const clientName = typeof booking?.clientName === "string" ? booking.clientName.trim() : "";
  if (!clientName || clientName.length > 150) {
    throw new InventoryInputError("Enter a client name of up to 150 characters for this booking.");
  }
  const startDate = calendarDate(booking.startDate, "Booking start");
  const endDate = calendarDate(booking.endDate, "Booking end");
  if (endDate < startDate || endDate === "9999-12-31") {
    throw new InventoryInputError("Choose an end date on or after the booking start and before 31 December 9999.");
  }
  const details = { clientName, startDate, endDate, bookedPrice: rupees(booking.bookedPrice, "booked price") };
  if (booking.campaignId || booking.campaignName) {
    const { campaignId, campaignName } = booking;
    if (typeof campaignId !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(campaignId) ||
        typeof campaignName !== "string" || !campaignName.trim() || campaignName.trim().length > 160) {
      throw new InventoryInputError("Include a valid campaign ID and a campaign name of up to 160 characters.");
    }
    return { ...details, campaignId, campaignName: campaignName.trim() };
  }
  return details;
}

export function availabilityDetails(row, importing) {
  if (row.availability != null && typeof row.availability !== "string") {
    throw new InventoryInputError("Choose a valid availability status.");
  }
  const choice = row.availability?.trim().toLowerCase() || "";
  const availability = choice === "on hold" ? "hold" : choice;
  if (importing && !choice && !row.nextAvailable && !row.booking) return {};
  if (!["available", "booked", "hold", "unavailable"].includes(availability)) {
    throw new InventoryInputError("Choose Available, Booked, On hold or Unavailable.");
  }
  const booking = availability === "booked" ? parseBooking(row.booking) : null;
  let nextAvailable = null;
  if (booking) {
    const nextDay = new Date(booking.endDate);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    nextAvailable = nextDay.toISOString().slice(0, 10);
  } else {
    if (importing && row.booking) {
      throw new InventoryInputError("Choose Booked or clear the booking details.");
    }
    if (availability === "available" && row.nextAvailable) {
      throw new InventoryInputError("Leave Next available blank for available sites.");
    }
    if (availability === "hold" || (row.nextAvailable != null && row.nextAvailable !== "")) {
      nextAvailable = calendarDate(row.nextAvailable, "Next available");
    }
  }
  if (!importing && nextAvailable && new Date(nextAvailable + "T00:00:00+05:30") <= new Date()) {
    if (booking) throw new InventoryInputError("Extend the booking end date or mark this site as available.");
    throw new InventoryInputError("Choose a future date or mark the site as Available.");
  }
  return { availability, nextAvailable, booking };
}

export function parseSite(row, user, { importing = false } = {}) {
  const address = typeof row?.address === "string" ? row.address.trim().replace(/\s+/g, " ") : "";
  if (!address || address.length > 250) {
    throw new InventoryInputError("Enter a site address of up to 250 characters.");
  }
  const label = row.label ?? "";
  if (typeof label !== "string" || label.trim().length > 300) {
    throw new InventoryInputError("Use a site name of up to 300 characters.");
  }
  const isKiosk = flag(row.isKiosk ?? Boolean(row.poles || row.displays), "Kiosk");
  const size = isKiosk
    ? { poles: measurement(row.poles, "poles", true), displays: measurement(row.displays, "displays", true) }
    : { widthFt: measurement(row.widthFt, "width"), heightFt: measurement(row.heightFt, "height") };
  return {
    address,
    addressKey: address.toUpperCase(),
    label: label.trim() || address,
    backlit: flag(row.backlit, "Backlit"),
    isKiosk,
    ...size,
    ...monthlyPrice(row, isKiosk, importing),
    ...availabilityDetails(row, importing),
    updatedBy: user.name?.trim() || user.sub,
    updatedAt: new Date().toISOString(),
  };
}

export function withDraftPrices(sites) {
  const config = process.env.INVENTORY_DRAFT_PRICES;
  if (!config) return sites;
  let prices;
  try {
    prices = JSON.parse(config);
  } catch {
    return sites;
  }
  return sites.map((site) => {
    const draft = prices?.[site.address];
    return site.price == null && Number.isFinite(draft) && draft > 0
      ? { ...site, draftPrice: draft }
      : site;
  });
}

export function siteUpdate(site) {
  return {
    $set: site,
    $unset: site.isKiosk ? { widthFt: "", heightFt: "" } : { poles: "", displays: "" },
  };
}

export function siteVersion(body) {
  if (typeof body?._id !== "string" || !ObjectId.isValid(body._id) ||
      typeof body.updatedAt !== "string" || !body.updatedAt) {
    throw new InventoryInputError("Refresh the inventory and choose a site again.");
  }
  return { _id: new ObjectId(body._id), updatedAt: body.updatedAt };
}

export function inventoryError(res, err) {
  if (err instanceof InventoryInputError) {
    return res.status(400).json({ error: err.message });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: "This address is already in use. Edit the existing site or use a different address." });
  }
  console.error("Inventory request failed", err?.name, err?.code);
  if (err?.code === "MISSING_MONGODB_URI") {
    return res.status(503).json({
      error: "Inventory hasn’t been connected yet. Ask your administrator to finish setup.",
    });
  }
  return res.status(503).json({ error: "We couldn’t reach the inventory. Please try again." });
}
