import { randomUUID } from "node:crypto";
import { requireAuth } from "../_lib/requireAuth.mjs";
import { getHoardingsCollection } from "../../server/mongo.mjs";
import { availabilityDetails, inventoryError, InventoryInputError, siteVersion } from "../../server/inventory.mjs";

class SiteConflict extends Error {}

function versions(rows) {
  if (!Array.isArray(rows) || !rows.length) throw new InventoryInputError("Select at least one site.");
  const result = new Map(rows.map(row => {
    const version = siteVersion(row);
    return [String(version._id), version];
  }));
  if (result.size !== rows.length) throw new InventoryInputError("Select each site only once.");
  return result;
}

const clientKey = value => value.trim().replace(/\s+/g, " ").toLowerCase();

async function checkMembers(sites, session, original, previous) {
  const id = original.campaignId;
  if ((id != null && typeof id !== "string") || typeof original.clientName !== "string") {
    throw new InventoryInputError("Reopen the campaign and try again.");
  }
  const booked = await sites.find(
    { availability: "booked", "booking.campaignId": id ?? null },
    { session, projection: { booking: 1, updatedAt: 1 } },
  ).toArray();
  const members = booked.filter(s => s.booking?.clientName && clientKey(s.booking.clientName) === clientKey(original.clientName));
  if (members.length !== previous.size ||
      members.some(s => previous.get(String(s._id))?.updatedAt !== s.updatedAt)) throw new SiteConflict();
}

export default async function handler(req, res) {
  const user = await requireAuth(req, res, ["ceo", "management"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");
  if (!["POST", "PUT"].includes(req.method)) {
    res.setHeader("Allow", "POST, PUT");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const { clientName, campaignName, lines, original } = req.body || {};
    const editing = req.method === "PUT";
    const previous = editing ? versions(original?.members) : new Map();
    const selected = versions(lines);
    const campaignId = editing && original.campaignId != null ? original.campaignId : randomUUID();
    const stamp = { updatedAt: new Date().toISOString(), updatedBy: user.name?.trim() || user.sub };
    const operations = lines.map(line => {
      const key = line._id.toLowerCase();
      const filter = previous.get(key) || {
        ...selected.get(key), availability: { $in: ["available", null, ""] }, booking: null,
      };
      const details = availabilityDetails({
        availability: "booked", booking: { ...line, clientName, campaignName, campaignId },
      });
      return { updateOne: { filter, update: { $set: { ...details, ...stamp } } } };
    });
    for (const [key, filter] of previous) {
      if (selected.has(key)) continue;
      operations.push({ updateOne: {
        filter, update: { $set: { availability: "available", booking: null, nextAvailable: null, ...stamp } },
      } });
    }
    const sites = await getHoardingsCollection();
    await sites.client.withSession((session) => session.withTransaction(async () => {
      if (editing) await checkMembers(sites, session, original, previous);
      const result = await sites.bulkWrite(operations, { session });
      if (result.matchedCount !== operations.length) throw new SiteConflict();
    }));
    return res.status(editing ? 200 : 201).json({ ok: true, campaignId });
  } catch (err) {
    if (err instanceof SiteConflict) {
      return res.status(409).json({ error: "A site or campaign changed. No changes were saved. Close this window and refresh the list." });
    }
    return inventoryError(res, err);
  }
}
