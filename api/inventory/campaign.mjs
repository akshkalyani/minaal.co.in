import { kioskUpdate } from "../../server/kiosk.mjs";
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

function matchesCampaign(booking, original) {
  return booking?.clientName && (booking.campaignId ?? null) === (original.campaignId ?? null)
    && clientKey(booking.clientName) === clientKey(original.clientName);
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
    if (editing && (typeof original.clientName !== "string" ||
        (original.campaignId != null && typeof original.campaignId !== "string"))) {
      throw new InventoryInputError("Reopen the campaign and try again.");
    }
    const release = editing && req.body.release === true && Array.isArray(lines) && !lines.length;
    const selected = release ? new Map() : versions(lines);
    const campaignId = editing && original.campaignId != null ? original.campaignId : randomUUID();
    const changes = new Map(lines.map(line => [line._id.toLowerCase(), {
      details: availabilityDetails({
        availability: "booked", booking: { ...line, clientName, campaignName, campaignId },
      }), poles: line.poles,
    }]));
    const versionsById = new Map([...selected, ...previous]);
    const query = [{ _id: { $in: [...versionsById.values()].map(v => v._id) } }];
    if (editing) {
      query.push({ "booking.campaignId": original.campaignId ?? null, availability: "booked" });
      if (original.campaignId) query.push({ "allocations.campaignId": original.campaignId });
    }
    const sites = await getHoardingsCollection();
    await sites.client.withSession(session => session.withTransaction(async () => {
      const rows = await sites.find({ $or: query }, { session }).toArray();
      const current = new Map(rows.map(row => [String(row._id), row]));
      const stamp = { updatedAt: new Date().toISOString(), updatedBy: user.name?.trim() || user.sub };
      if (editing) {
        for (const row of rows) {
          const member = matchesCampaign(row.booking, original) ||
            row.allocations?.some(b => matchesCampaign(b, original));
          if (Boolean(member) !== previous.has(String(row._id))) throw new SiteConflict();
        }
      }
      const operations = [...versionsById].map(([key, filter]) => {
        const row = current.get(key);
        if (!row || row.updatedAt !== filter.updatedAt) throw new SiteConflict();
        if (!previous.has(key) && !row.allocations?.length &&
            (row.booking || (row.availability && row.availability !== "available"))) throw new SiteConflict();
        const change = changes.get(key);
        const details = row.isKiosk
          ? kioskUpdate(row, change?.details.booking, change?.poles, previous.has(key) && original.campaignId)
          : change?.details || { availability: "available", booking: null, nextAvailable: null };
        return { updateOne: { filter, update: { $set: { ...details, ...stamp } } } };
      });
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
