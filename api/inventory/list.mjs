import { getHoardingsCollection } from "../../server/mongo.mjs";
import { inventoryError, withDraftPrices } from "../../server/inventory.mjs";
import { requireAuth } from "../_lib/requireAuth.mjs";

export default async function handler(req, res) {
  const dashboard = req.query?.view === "dashboard";
  const user = await requireAuth(req, res, dashboard ? ["ceo"] : ["ceo", "management"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const sites = await getHoardingsCollection();
    const hoardings = await sites.find({}, {
      projection: {
        address: 1, label: 1, isKiosk: 1, backlit: 1, widthFt: 1,
        heightFt: 1, poles: 1, displays: 1, updatedAt: 1, updatedBy: 1,
        price: 1, priceUnit: 1, availability: 1, nextAvailable: 1, booking: 1, allocations: 1,
      },
    }).sort({ addressKey: 1 }).toArray();
    return res.status(200).json({ ok: true, count: hoardings.length, hoardings: withDraftPrices(hoardings) });
  } catch (err) {
    return inventoryError(res, err);
  }
}
