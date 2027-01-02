import { freePoles } from "../../../shared/data/kioskCapacity";

export const statuses = {
  available: "Available",
  booked: "Booked",
  hold: "On hold",
  unavailable: "Unavailable",
};

export const statusFilters = {
  ...statuses,
  partial: "Partly booked",
  full: "Fully booked",
  empty: "Fully free",
  review: "Due for review",
  unknown: "Status missing",
  unpriced: "Price missing",
  incomplete: "Booking details missing",
  upcoming: "Next 30 days",
};

const india = "Asia/Kolkata";
const calendar = new Intl.DateTimeFormat("en-IN", {
  timeZone: india, year: "numeric", month: "2-digit", day: "2-digit",
});

export function indiaDate(now = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function addDays(date, days) {
  const value = new Date(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function afterBooking(endDate) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(endDate) || endDate === "9999-12-31" ||
      !Number.isFinite(Date.parse(endDate)) || addDays(endDate, 0) !== endDate) return "";
  return addDays(endDate, 1);
}

export function formatDate(date, options = { day: "numeric", month: "short", year: "numeric" }) {
  return new Date(date).toLocaleDateString("en-IN", { timeZone: india, ...options });
}

export function updatedTime(date) {
  return date && new Date(date).toLocaleString("en-IN", {
    timeZone: india, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
  });
}

export function withPoleCapacity(site, today) {
  if (!site.allocations?.length) return site;
  const free = freePoles(site, today, today);
  const pending = site.allocations.filter(b => b.endDate >= today);
  const changes = new Map();
  for (const b of pending) {
    const release = afterBooking(b.endDate);
    changes.set(release, (changes.get(release) || 0) + b.poles);
    if (b.startDate > today) changes.set(b.startDate, (changes.get(b.startDate) || 0) - b.poles);
  }
  const nextAvailable = [...changes.keys()].sort().find(day => changes.get(day) > 0) || null;
  return { ...site, free, pending, nextAvailable, released: changes.get(nextAvailable) };
}

export function siteStatus(site, today) {
  if (site.allocations?.length) {
    const free = site.free ?? freePoles(site, today, today);
    return !free ? "booked" : free < Number(site.poles) ? "partial" : "available";
  }
  if (!site.availability) return "unknown";
  if (site.nextAvailable && site.nextAvailable <= today) return "review";
  return site.availability;
}

export function filterByStatus(sites, filter, today) {
  if (!filter) return sites;
  if (filter === "unpriced") return sites.filter((site) => site.price == null);
  if (filter === "incomplete") return sites.filter((site) => site.availability === "booked" && !site.booking && !site.allocations?.length);
  if (filter === "upcoming") {
    const end = addDays(today, 30);
    return sites.filter((site) => site.nextAvailable > today && site.nextAvailable <= end)
      .sort((a, b) => a.nextAvailable.localeCompare(b.nextAvailable));
  }
  return sites.filter(site => {
    const status = siteStatus(site, today);
    if (filter === "full") return status === "booked";
    if (filter === "empty") return status === "available";
    if (filter === "booked" && site.pending?.length) return true;
    return status === filter || (status === "partial" && ["available", "booked"].includes(filter));
  });
}

export function monthlyPaise(site) {
  if (site.price == null || site.price === "") return null;
  const units = site.isKiosk && site.priceUnit === "pole" ? site.poles
    : site.isKiosk && site.priceUnit === "display" ? site.displays : 1;
  if (!Number(units) || !Number.isFinite(Number(site.price))) return null;
  return Math.round(Number(site.price) * 100) * Number(units);
}

export function money(paise) {
  return paise == null ? "—" : "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function monthlyValue(sites) {
  const priced = sites.map(site => {
    const rate = monthlyPaise(site);
    return rate != null && site.free != null ? Math.round(rate * site.free / Number(site.poles)) : rate;
  }).filter(value => value != null);
  return {
    count: priced.length,
    value: priced.length ? priced.reduce((sum, value) => sum + value, 0) : null,
  };
}

export function bookedValue(sites) {
  const priced = sites.map(site => {
    const bookings = site.booking ? [site.booking] : site.pending || site.allocations || [];
    return bookings.length ? bookings.reduce((sum, item) => sum + Math.round(item.bookedPrice * 100), 0) : null;
  }).filter(value => value != null);
  return {
    count: priced.length,
    value: priced.length ? priced.reduce((sum, value) => sum + value, 0) : null,
  };
}
