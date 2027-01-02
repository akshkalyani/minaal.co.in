import { requireAuth } from "../_lib/requireAuth.mjs";
import { validGSTIN } from "../../server/gstLookup.mjs";
import { getInvoiceClients } from "../../server/mongo.mjs";

const name = value => typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";

export default async function handler(req, res) {
  const user = await requireAuth(req, res, ["ceo"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");
  if (!["POST", "PUT"].includes(req.method)) {
    res.setHeader("Allow", "POST, PUT");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const clientName = name(req.body?.clientName);
  const bookingName = name(req.body?.bookingName);
  if (!clientName || clientName.length > 300 || bookingName.length > 150) {
    return res.status(400).json({ error: "Check the client name." });
  }
  const gstin = name(req.body?.gstin).toUpperCase();
  if (req.method === "PUT" && !validGSTIN(gstin)) {
    return res.status(400).json({ error: "Check the client GSTIN." });
  }

  try {
    const clients = await getInvoiceClients();
    if (req.method === "POST") {
      const results = await clients.find({ names: clientName.toLowerCase() }, {
        projection: { _id: 0, clientName: 1, gstin: 1 },
      }).sort({ updatedAt: -1 }).toArray();
      return res.status(200).json({ clients: results });
    }
    const names = [clientName, bookingName].filter(Boolean).map(n => n.toLowerCase());
    await clients.updateOne({ _id: gstin }, {
      $set: { gstin, clientName, updatedAt: new Date(), updatedBy: user.name || user.sub },
      $addToSet: { names: { $each: names } },
    }, { upsert: true });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(503).json({ error: "Could not reach saved GST numbers." });
  }
}
