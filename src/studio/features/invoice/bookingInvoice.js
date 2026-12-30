import { formatDate } from "../inventory/inventoryDetails";
import { campaignKey } from "../dashboard/campaigns";

export function bookingInvoice(sites, selection) {
  const selected = sites.find((site) => site._id === selection.id);
  if (!selected?.booking?.clientName || selected.availability !== "booked" ||
      selected.updatedAt !== selection.updatedAt) return null;

  const clientName = selected.booking.clientName;
  const matches = sites.filter((site) =>
    site.availability === "booked" && campaignKey(site) === campaignKey(selected),
  );
  if (matches.some(({ booking }) => !booking.startDate || !booking.endDate ||
      !Number.isFinite(booking.bookedPrice) || booking.bookedPrice <= 0)) return null;

  const from = matches.map(({ booking }) => booking.startDate).sort()[0];
  const to = matches.map(({ booking }) => booking.endDate).sort().pop();
  const mixedDates = matches.some(({ booking }) => booking.startDate !== from || booking.endDate !== to);
  const items = matches.map(({ booking, ...site }) => ({
    site,
    period: mixedDates ? `${formatDate(booking.startDate)} to ${formatDate(booking.endDate)}` : "",
    rate: String(booking.bookedPrice),
    qty: "1",
    unit: "fixed",
  }));
  return { clientName, campaignName: selected.booking.campaignName, from, to, items };
}
