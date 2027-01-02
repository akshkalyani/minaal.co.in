import { getHoardingsCollection } from "../../server/mongo.mjs";
import { inventoryError, InventoryInputError, parseSite, siteUpdate } from "../../server/inventory.mjs";
import { requireAuth } from "../_lib/requireAuth.mjs";

export default async function handler(req, res) {
  const user = await requireAuth(req, res, ["ceo", "management"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const rows = Array.isArray(req.body) ? req.body : req.body?.hoardings;
  if (!Array.isArray(rows) || !rows.length || rows.length > 1000) {
    return res.status(400).json({ error: "Import between 1 and 1,000 sites at a time." });
  }

  const seen = new Map();
  let rowNumber;
  try {
    const ops = rows.map((row, i) => {
      rowNumber = Number.isSafeInteger(row?.sheetRow) && row.sheetRow >= 2 ? row.sheetRow : i + 2;
      const site = parseSite(row, user, { importing: true });
      const previous = seen.get(site.addressKey);
      if (previous) {
        throw new InventoryInputError(`This address also appears in row ${previous}.`);
      }
      seen.set(site.addressKey, rowNumber);
      return {
        updateOne: {
          filter: {
            addressKey: site.addressKey,
            $or: [
              { "allocations.0": { $exists: false } },
              ...(!site.availability && site.isKiosk ? [{ isKiosk: true, poles: site.poles }] : []),
            ],
          },
          update: {
            ...siteUpdate(site),
            $setOnInsert: {
              source: "upload",
              ...(site.price == null && { price: null, priceUnit: "site" }),
              ...(!site.availability && { availability: null, nextAvailable: null }),
            },
          },
          upsert: true,
        },
      };
    });
    const sites = await getHoardingsCollection();
    const result = await sites.client.withSession(session => session.withTransaction(() =>
      sites.bulkWrite(ops, { session })));
    return res.status(200).json({
      ok: true,
      received: ops.length,
      inserted: result.upsertedCount,
      updated: result.matchedCount,
    });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({
      error: "Check for duplicate addresses or kiosks with campaigns. Leave their status blank and pole count unchanged.",
    });
    if (err instanceof InventoryInputError) {
      return res.status(400).json({ error: `Row ${rowNumber} — ${err.message}` });
    }
    return inventoryError(res, err);
  }
}
