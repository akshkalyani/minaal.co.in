import { statuses, updatedTime } from "./inventoryDetails";

const headers = [
  "Address", "Label", "Width (ft)", "Height (ft)", "Backlit", "Kiosk", "Poles", "Displays",
  "Monthly price (INR)", "Price unit", "Availability", "Next available", "Updated by", "Updated at (IST)",
  "Client name", "Booking start", "Booking end", "Actual booked price (INR)", "Campaign name", "Campaign ID",
];

const normalize = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
export const addressKey = (address) => address.trim().replace(/\s+/g, " ").toUpperCase();

export async function readInventorySheet(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an Excel file smaller than 5 MB.");
  const { read, utils, SSF } = await import("xlsx");
  let rows;
  let date1904;
  try {
    const book = read(await file.arrayBuffer(), { type: "array", sheets: 0, sheetRows: 1002 });
    date1904 = book.Workbook?.WBProps?.date1904;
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
  const price = column("monthlypriceinr", "monthlyprice", "price", "priceperunit");
  const unit = column("priceunit", "unit");
  const availability = column("availability", "availabilitystatus", "status");
  const next = column("nextavailable", "nextavailabledate");
  const client = column("clientname", "client");
  const start = column("bookingstart", "bookingstartdate", "startdate");
  const end = column("bookingend", "bookingenddate", "enddate");
  const bookedPrice = column("actualbookedpriceinr", "actualbookedprice", "bookedprice", "bookedpriceinr");
  const campaign = column("campaignname");
  const id = column("campaignid");
  const sites = [];
  const seen = new Set();
  rows.forEach((row, index) => {
    const cell = (i) => String(row[i] ?? "").trim();
    if (!row.some((value) => String(value).trim())) return;
    const key = addressKey(cell(address));
    if (!key) throw new Error(`Row ${index + 2} needs an address.`);
    if (seen.has(key)) throw new Error(`Row ${index + 2} repeats an address. Keep one row per site.`);
    seen.add(key);
    const dateCell = (i) => {
      if (typeof row[i] !== "number") return cell(i);
      const date = SSF.parse_date_code(row[i], { date1904 });
      if (!date) throw new Error(`Row ${index + 2} needs a valid date.`);
      return [date.y, date.m, date.d].map((v) => String(v).padStart(2, "0")).join("-");
    };
    const booking = {
      ...(cell(id) || cell(campaign) ? { campaignId: cell(id), campaignName: cell(campaign) } : {}),
      clientName: cell(client), startDate: dateCell(start), endDate: dateCell(end), bookedPrice: cell(bookedPrice),
    };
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
      price: cell(price),
      priceUnit: cell(unit),
      availability: cell(availability),
      nextAvailable: dateCell(next),
      booking: Object.values(booking).some(Boolean) ? booking : null,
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
    sheet["!cols"] = [48, 36, 14, 14, 12, 12, 10, 12, 22, 15, 18, 20, 26, 30, 32, 18, 18, 28, 32, 40].map((wch) => ({ wch }));
    utils.book_append_sheet(book, sheet, name);
  };
  appendSheet("Inventory", (sites || []).map((site) => [
    site.address, site.label === site.address ? "" : site.label,
    site.widthFt || "", site.heightFt || "", site.backlit ? "Yes" : "No",
    site.isKiosk ? "Yes" : "No", site.poles || "", site.displays || "",
    site.price ?? "", site.price == null ? "" : site.priceUnit || "site",
    site.allocations?.length ? "" : statuses[site.availability] || "", site.allocations?.length ? "" : site.nextAvailable || "",
    site.updatedBy || "", updatedTime(site.updatedAt) || "",
    site.booking?.clientName || "", site.booking?.startDate || "", site.booking?.endDate || "",
    site.booking?.bookedPrice ?? "", site.booking?.campaignName || "", site.booking?.campaignId || "",
  ]));
  const allocations = (sites || []).flatMap(site => (site.allocations || []).map(b => [
    site.address, b.clientName, b.campaignName, b.poles, b.startDate, b.endDate, b.bookedPrice, b.campaignId,
  ]));
  if (allocations.length) {
    const sheet = utils.aoa_to_sheet([
      ["Address", "Client", "Campaign", "Booked poles", "Start", "End", "Booked total (INR)", "Campaign ID"],
      ...allocations,
    ]);
    sheet["!cols"] = [48, 32, 36, 16, 16, 16, 22, 40].map(wch => ({ wch }));
    utils.book_append_sheet(book, sheet, "Kiosk bookings (reference)");
  }
  if (!sites) {
    appendSheet("Examples", [
      ["Main Road, near the park", "Park entrance", 20, 10, "Yes", "No", "", "", 20000, "site", "Available"],
      ["Station Road", "Station kiosks", "", "", "No", "Yes", 15, 30, 500, "display", "Booked", "", "", "",
        "Example client", "2030-11-01", "2030-11-30", 14000],
    ]);
    utils.book_append_sheet(book, utils.aoa_to_sheet([
      ["Monthly price", "Enter rupees per site, or per kiosk pole or display."],
      ["Price unit", "site, pole or display. Hoardings use site."],
      ["Availability", "Available, Booked, On hold or Unavailable."],
      ["Bookings", "Include client name, start and end dates (YYYY-MM-DD) and the agreed total for the whole booking."],
      ["Next available", "Automatic for Booked. Required for On hold. Optional for Unavailable. Leave blank for Available."],
      ["Updated by and at", "Filled in automatically when you import."],
    ]), "Instructions");
  }
  writeFile(book, sites ? "minaal-inventory.xlsx" : "minaal-inventory-template.xlsx");
}
