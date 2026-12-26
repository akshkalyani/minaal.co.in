import { createLookupService, LookupError } from "../../server/gstLookup.mjs";
import { authorizeRequest } from "../../server/gstAuth.mjs";

const lookup = createLookupService({ apiKey: process.env.RAPIDAPI_KEY });

// Vercel Node.js / compatible req,res handler. Server-side auth is mandatory
// in production; see README for connecting Minaal's existing admin session.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!await authorizeRequest(req)) {
    return res.status(401).json({ error: "GST lookup requires an authenticated admin session." });
  }
  try {
    const gstin = typeof req.query?.gstin === "string" ? req.query.gstin : "";
    const result = await lookup.verify(gstin);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return res.status(err instanceof LookupError ? err.status : 500).json({
      error: err instanceof LookupError ? err.message : "GST lookup failed. Try again.",
    });
  }
}
