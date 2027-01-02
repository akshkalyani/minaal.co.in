import capacity from "../src/shared/data/kioskCapacity.js";
import { InventoryInputError } from "./inventory.mjs";

export function kioskUpdate(site, booking, quantity, replaceId) {
  const allocations = (site.allocations || []).filter(b => !replaceId || b.campaignId !== replaceId);
  if (booking) {
    const raw = quantity ?? site.poles;
    const poles = typeof raw === "string" || typeof raw === "number" ? Number(raw) : NaN;
    const remaining = capacity.freePoles({ ...site, allocations }, booking.startDate, booking.endDate);
    if (!Number.isSafeInteger(poles) || !/^\d+$/.test(String(raw)) || poles < 1 || poles > remaining) {
      throw new InventoryInputError(`${site.address} has ${remaining} poles free for these dates. Choose a whole number within that limit.`);
    }
    allocations.push({ ...booking, poles });
  }
  return {
    allocations, booking: null, nextAvailable: null,
    availability: allocations.length ? "booked" : "available",
  };
}
