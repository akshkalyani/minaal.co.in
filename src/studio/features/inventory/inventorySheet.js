const headers = [
  "Address", "Label", "Width (ft)", "Height (ft)", "Backlit", "Kiosk", "Poles", "Displays",
];

const normalize = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
export const addressKey = (address) => address.trim().replace(/\s+/g, " ").toUpperCase();

export async function readInventorySheet(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an Excel file smaller than 5 MB.");
  const { read, utils } = await import("xlsx");
  let rows;
  try {
    const book = read(await file.arrayBuffer(), { type: "array", sheets: 0, sheetRows: 1002 });
    rows = utils.sheet_to_json(book.Sheets[book.SheetNames[0]], {
      header: 1, defval: "", blankrows: true,
    });
  } catch {
    throw new Error("We couldn’t read this file. Try the Excel template below.");
  }

  const columns = (rows.shift() || []).map(normalize);
  const column = (...names) => names.map((name) => columns.indexOf(name)).find((i) => i >= 0) ?? -1;
  const address = column("address", "location", "addresslocation", "siteaddress", "landmark", "sitename", "site");
  if (address < 0) throw new Error("Include an Address column on the first sheet.");
  const label = column("label", "name", "description");
  const width = column("width", "widthft", "widthfeet");
  const height = column("height", "heightft", "heightfeet");
  const backlit = column("backlit", "lighting");
  const kiosk = column("kiosk", "iskiosk");
  const poles = column("poles", "pole");
  const displays = column("displays", "display");
  const sites = [];
  const seen = new Set();
  rows.forEach((row, index) => {
    const cell = (i) => String(row[i] ?? "").trim();
    if (!row.some((value) => String(value).trim())) return;
    const key = addressKey(cell(address));
    if (!key) throw new Error(`Row ${index + 2} needs an address.`);
    if (seen.has(key)) throw new Error(`Row ${index + 2} repeats an address. Keep one row per site.`);
    seen.add(key);
    sites.push({
      sheetRow: index + 2,
      address: cell(address),
      label: cell(label),
      widthFt: cell(width),
      heightFt: cell(height),
      backlit: cell(backlit),
      isKiosk: cell(kiosk) || Boolean(cell(poles) || cell(displays)),
      poles: cell(poles),
      displays: cell(displays),
    });
  });
  if (!sites.length) throw new Error("Fill in at least one site on the first sheet.");
  if (rows.length > 1000) {
    throw new Error("Use up to 1,000 rows per file. Split larger lists into separate files.");
  }
  return sites;
}

export async function downloadInventorySheet(sites) {
  const { utils, writeFile } = await import("xlsx");
  const book = utils.book_new();
  const appendSheet = (name, rows) => {
    const sheet = utils.aoa_to_sheet([headers, ...rows]);
    sheet["!cols"] = [48, 36, 14, 14, 12, 12, 10, 12].map((wch) => ({ wch }));
    utils.book_append_sheet(book, sheet, name);
  };
  appendSheet("Inventory", (sites || []).map((site) => [
    site.address, site.label === site.address ? "" : site.label,
    site.widthFt || "", site.heightFt || "", site.backlit ? "Yes" : "No",
    site.isKiosk ? "Yes" : "No", site.poles || "", site.displays || "",
  ]));
  if (!sites) {
    appendSheet("Examples", [
      ["Main Road, near the park", "Park entrance", 20, 10, "Yes", "No", "", ""],
      ["Station Road", "Station kiosks", "", "", "No", "Yes", 15, 30],
    ]);
  }
  writeFile(book, sites ? "minaal-inventory.xlsx" : "minaal-inventory-template.xlsx");
}
