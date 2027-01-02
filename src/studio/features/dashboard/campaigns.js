import { afterBooking, monthlyPaise } from "../inventory/inventoryDetails";

export function campaignKey(site) {
  const booking = site.booking;
  if (!booking?.clientName) return site._id;
  return (booking.campaignId || "legacy") + ":" + booking.clientName.trim().replace(/\s+/g, " ").toLowerCase();
}

export function campaignSites(sites) {
  return sites.flatMap(site => site.allocations?.length
    ? site.allocations.map(booking => ({ ...site, booking, nextAvailable: afterBooking(booking.endDate) }))
    : [site]);
}

export function campaignsFor(sites) {
  const groups = new Map();
  for (const site of campaignSites(sites)) {
    if (site.availability !== "booked") continue;
    const key = campaignKey(site);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(site);
  }
  return Array.from(groups, ([key, members]) => ({
    key, members,
    name: members[0].booking?.campaignName || members[0].booking?.clientName || "Booking details missing",
    start: members.map(s => s.booking?.startDate).sort()[0],
    end: members.map(s => s.booking?.endDate).sort().pop(),
  })).sort((a, b) => (a.end || "9999").localeCompare(b.end || "9999"));
}

export function suggestedPrice(site, start, end, poles) {
  const rate = monthlyPaise(site);
  if (!rate || !start || !end || end < start) return "";
  const a = new Date(start);
  const b = new Date(end);
  const days = date => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  const fraction = months + b.getUTCDate() / days(b) - (a.getUTCDate() - 1) / days(a);
  const share = site.isKiosk && poles != null ? Number(poles) / Number(site.poles) : 1;
  if (!share) return "";
  return (Math.round(rate * share * fraction) / 100).toFixed(2);
}
