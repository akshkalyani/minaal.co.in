import {
  createLookupService,
  LookupError
} from "../../server/gstLookup.mjs";
import { requireAuth } from "../_lib/requireAuth.mjs";

const lookup = createLookupService({
  apiKey: process.env.RAPIDAPI_KEY?.trim()
});

export default async function handler(req, res) {
  if (!(await requireAuth(req, res, ["ceo"]))) return;
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return res.status(405).json({
      error: "Method not allowed."
    });
  }

  try {
    const gstin =
      typeof req.query?.gstin === "string"
        ? req.query.gstin
        : "";

    const result = await lookup.verify(gstin);

    return res.status(200).json({
      success: true,
      ...result
    });

  } catch (err) {
    console.error("GST lookup failed:", {
      status: err.status,
      message: err.message
    });

    return res
      .status(err instanceof LookupError ? err.status : 500)
      .json({
        error:
          err instanceof LookupError
            ? err.message
            : "GST lookup failed. Try again."
      });
  }
}