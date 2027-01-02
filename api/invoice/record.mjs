import { requireAuth } from "../_lib/requireAuth.mjs";
import { getInvoicesCollection } from "../../server/mongo.mjs";

const VALID_INVOICE_NO = /^[A-Z0-9/-]{1,16}$/i;

export default async function handler(req, res) {
  const user = await requireAuth(req, res, ["ceo"]);
  if (!user) return;
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method === "GET") {
    try {
      const invoices = await getInvoicesCollection();
      const records = await invoices.find({})
        .sort({ issuedAt: -1 })
        .limit(200)
        .toArray();
      return res.status(200).json({ invoices: records });
    } catch {
      return res.status(503).json({ error: "Could not reach invoice records." });
    }
  }

  if (req.method === "POST") {
    const { invoiceNo, invoiceDate, dueDate, clientName, clientGST, campaignName, totalPaise } = req.body || {};
    if (
      !invoiceNo || !VALID_INVOICE_NO.test(String(invoiceNo).trim()) ||
      !invoiceDate || !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ||
      !clientName || typeof totalPaise !== "number"
    ) {
      return res.status(400).json({ error: "Missing or invalid invoice fields." });
    }
    try {
      const invoices = await getInvoicesCollection();
      await invoices.insertOne({
        _id: String(invoiceNo).trim(),
        invoiceNo: String(invoiceNo).trim(),
        invoiceDate: String(invoiceDate),
        dueDate: dueDate || null,
        clientName: String(clientName).trim().slice(0, 300),
        clientGST: clientGST || null,
        campaignName: campaignName || null,
        totalPaise: Number(totalPaise),
        issuedAt: new Date(),
        issuedBy: user.name || user.sub,
        paid: false,
        paidAt: null,
        paidBy: null,
      });
      return res.status(201).json({ ok: true });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(409).json({ error: "Invoice already recorded." });
      }
      return res.status(503).json({ error: "Could not save invoice record." });
    }
  }

  if (req.method === "PATCH") {
    const { invoiceNo, paid } = req.body || {};
    if (!invoiceNo || typeof paid !== "boolean") {
      return res.status(400).json({ error: "Provide invoiceNo and paid status." });
    }
    try {
      const invoices = await getInvoicesCollection();
      const update = paid
        ? { $set: { paid: true, paidAt: new Date(), paidBy: user.name || user.sub } }
        : { $set: { paid: false, paidAt: null, paidBy: null } };
      const result = await invoices.updateOne({ _id: String(invoiceNo).trim() }, update);
      if (!result.matchedCount) {
        return res.status(404).json({ error: "Invoice not found." });
      }
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(503).json({ error: "Could not update invoice record." });
    }
  }

  res.setHeader("Allow", "GET, POST, PATCH");
  return res.status(405).json({ error: "Method not allowed." });
}
