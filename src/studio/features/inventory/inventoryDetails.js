export const statuses = {
  available: "Available",
  booked: "Booked",
  hold: "On hold",
  unavailable: "Unavailable",
};

export const statusFilters = {
  ...statuses,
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

export function siteStatus(site, today) {
  if (!site.availability) return "unknown";
  if (site.nextAvailable && site.nextAvailable <= today) return "review";
  return site.availability;
}

export function filterByStatus(sites, filter, today) {
  if (!filter) return sites;
  if (filter === "unpriced") return sites.filter((site) => site.price == null);
  if (filter === "incomplete") return sites.filter((site) => site.availability === "booked" && !site.booking);
  if (filter === "upcoming") {
    const end = addDays(today, 30);
    return sites.filter((site) => site.nextAvailable > today && site.nextAvailable <= end)
      .sort((a, b) => a.nextAvailable.localeCompare(b.nextAvailable));
  }
  return sites.filter((site) => siteStatus(site, today) === filter);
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
  const priced = sites.map(monthlyPaise).filter((value) => value != null);
  return {
    count: priced.length,
    value: priced.length ? priced.reduce((sum, value) => sum + value, 0) : null,
  };
}

export function bookedValue(sites) {
  const priced = sites.filter((site) => site.booking?.bookedPrice != null);
  return {
    count: priced.length,
    value: priced.length ? priced.reduce((sum, site) => sum + Math.round(site.booking.bookedPrice * 100), 0) : null,
  };
}
