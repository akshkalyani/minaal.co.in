import { randomUUID } from "node:crypto";
import { kioskUpdate } from "../../server/kiosk.mjs";
import capacity from "../../src/shared/data/kioskCapacity.js";
import { getHoardingsCollection } from "../../server/mongo.mjs";
import { InventoryInputError, inventoryError, parseSite, siteUpdate, siteVersion } from "../../server/inventory.mjs";
import { requireAuth } from "../_lib/requireAuth.mjs";

export default async function handler(req, res) {
  const user = await requireAuth(req, res, ["ceo", "management"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");

  if (!["POST", "PUT", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "POST, PUT, DELETE");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const version = req.method === "POST" ? null : siteVersion(req.body);
    const sites = await getHoardingsCollection();
    const stored = version && await sites.findOne(version);
    const shared = stored?.allocations?.length > 0;
    if (shared && (req.method === "DELETE" || !req.body.preserveAllocations)) {
      throw new InventoryInputError("Edit the kiosk campaigns to release their poles first.");
    }
    const site = req.method === "DELETE" ? null : parseSite(shared
      ? { ...req.body, availability: "available", booking: null, nextAvailable: null } : req.body, user);
    if (shared) {
      if (!site.isKiosk || capacity.freePoles({ ...stored, poles: site.poles }, "", "9999-12-31") < 0) {
        throw new InventoryInputError("Keep enough kiosk poles for the existing bookings.");
      }
      Object.assign(site, { availability: "booked", allocations: stored.allocations });
    } else if (site?.isKiosk && site.booking && req.body.booking?.poles != null) {
      const booking = site.booking;
      booking.campaignId ||= randomUUID();
      booking.campaignName ||= booking.clientName + " campaign";
      Object.assign(site, kioskUpdate(site, booking, req.body.booking.poles));
    }

    if (req.method === "POST") {
      const { insertedId } = await sites.insertOne(site);
      return res.status(201).json({ ok: true, site: { ...site, _id: insertedId } });
    }

    if (req.method === "PUT") {
      const result = await sites.updateOne(version, siteUpdate(site));
      if (result.matchedCount) {
        return res.status(200).json({ ok: true, site: { ...site, _id: version._id } });
      }
    } else {
      const result = await sites.deleteOne(version);
      if (result.deletedCount) return res.status(200).json({ ok: true, deleted: 1 });
    }
    return res.status(409).json({
      error: "Someone changed or removed this site. Close this window and refresh the list.",
    });
  } catch (err) {
    return inventoryError(res, err);
  }
}
