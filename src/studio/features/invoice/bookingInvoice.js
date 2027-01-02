import { formatDate } from "../inventory/inventoryDetails";
import { campaignKey, campaignsFor, campaignSites } from "../dashboard/campaigns";

export function bookingInvoice(sites, selection) {
  const rows = campaignSites(sites);
  const selected = rows.find(site => site._id === selection.id &&
    (!site.allocations?.length || site.booking.campaignId === selection.campaignId));
  if (!selected?.booking?.clientName || selected.availability !== "booked" ||
      selected.updatedAt !== selection.updatedAt) return null;

  const clientName = selected.booking.clientName;
  const matches = rows.filter((site) =>
    site.availability === "booked" && campaignKey(site) === campaignKey(selected),
  );
  if (matches.some(({ booking }) => !booking.startDate || !booking.endDate ||
      !Number.isFinite(booking.bookedPrice) || booking.bookedPrice <= 0)) return null;

  const from = matches.map(({ booking }) => booking.startDate).sort()[0];
  const to = matches.map(({ booking }) => booking.endDate).sort().pop();
  const mixedDates = matches.some(({ booking }) => booking.startDate !== from || booking.endDate !== to);
  const items = matches.map(({ booking, ...site }) => ({
    site: booking.poles ? { ...site, bookedPoles: booking.poles } : site,
    period: mixedDates ? `${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}` : "",
    rate: String(booking.bookedPrice),
    qty: "1",
    unit: "fixed",
  }));
  return { clientName, campaignName: selected.booking.campaignName, from, to, items };
}

export function runningCampaigns(sites, today) {
  return campaignsFor(sites).filter(({ members }) => members.some(({ booking }) =>
    booking && booking.startDate <= today && booking.endDate >= today));
}
