import { getHoardingsCollection } from "../../server/mongo.mjs";
import { inventoryError, parseSite, siteUpdate, siteVersion } from "../../server/inventory.mjs";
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
    const site = req.method === "DELETE" ? null : parseSite(req.body, user);
    const sites = await getHoardingsCollection();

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
