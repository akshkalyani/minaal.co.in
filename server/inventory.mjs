import { ObjectId } from "mongodb";

export class InventoryInputError extends Error {}

function flag(value, name) {
  if ([undefined, null, "", false, 0].includes(value)) return false;
  if ([true, 1].includes(value)) return true;
  if (typeof value === "string") {
    const text = value.trim().toLowerCase();
    if (["yes", "y", "true", "1"].includes(text)) return true;
    if (["no", "n", "false", "0"].includes(text)) return false;
  }
  throw new InventoryInputError(`Use Yes or No for ${name}.`);
}

function measurement(value, name, whole = false) {
  const text = ["number", "string"].includes(typeof value) ? String(value).trim() : "";
  const pattern = whole ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(text) || Number(text) <= 0 || Number(text) > 99999) {
    throw new InventoryInputError(
      `Enter ${name} as a positive ${whole ? "whole number" : "number in feet"} up to 99,999.`,
    );
  }
  return String(Number(text));
}

export function parseSite(row) {
  const address = typeof row?.address === "string" ? row.address.trim().replace(/\s+/g, " ") : "";
  if (!address || address.length > 250) {
    throw new InventoryInputError("Enter a site address of up to 250 characters.");
  }
  const label = row.label ?? "";
  if (typeof label !== "string" || label.trim().length > 300) {
    throw new InventoryInputError("Use a site name of up to 300 characters.");
  }
  const isKiosk = flag(row.isKiosk ?? Boolean(row.poles || row.displays), "Kiosk");
  const size = isKiosk
    ? { poles: measurement(row.poles, "poles", true), displays: measurement(row.displays, "displays", true) }
    : { widthFt: measurement(row.widthFt, "width"), heightFt: measurement(row.heightFt, "height") };
  return {
    address,
    addressKey: address.toUpperCase(),
    label: label.trim() || address,
    backlit: flag(row.backlit, "Backlit"),
    isKiosk,
    ...size,
    updatedAt: new Date().toISOString(),
  };
}

export function siteUpdate(site) {
  return {
    $set: site,
    $unset: site.isKiosk ? { widthFt: "", heightFt: "" } : { poles: "", displays: "" },
  };
}

export function siteVersion(body) {
  if (typeof body?._id !== "string" || !ObjectId.isValid(body._id) ||
      typeof body.updatedAt !== "string" || !body.updatedAt) {
    throw new InventoryInputError("Refresh the inventory and choose a site again.");
  }
  return { _id: new ObjectId(body._id), updatedAt: body.updatedAt };
}

export function inventoryError(res, err) {
  if (err instanceof InventoryInputError) {
    return res.status(400).json({ error: err.message });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: "This address is already in use. Edit the existing site or use a different address." });
  }
  console.error("Inventory request failed", err?.name, err?.code);
  if (err?.code === "MISSING_MONGODB_URI") {
    return res.status(503).json({
      error: "Inventory hasn’t been connected yet. Ask your administrator to finish setup.",
    });
  }
  return res.status(503).json({ error: "We couldn’t reach the inventory. Please try again." });
}
