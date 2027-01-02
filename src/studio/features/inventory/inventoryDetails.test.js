import {
  afterBooking, bookedValue, filterByStatus, indiaDate, money, monthlyPaise, monthlyValue, siteStatus, withPoleCapacity,
} from "./inventoryDetails";
import { readInventorySheet } from "./inventorySheet";

const today = "2027-01-01";

test("a kiosk can be quoted per location, pole or display without counting units twice", () => {
  const kiosk = { isKiosk: true, poles: "6", displays: "12", price: 51.05 };
  expect(monthlyPaise({ ...kiosk, priceUnit: "site" })).toBe(5105);
  expect(monthlyPaise({ ...kiosk, priceUnit: "pole" })).toBe(30630);
  expect(monthlyPaise({ ...kiosk, priceUnit: "display" })).toBe(61260);
  expect(money(12345678)).toBe("₹1,23,456.78");
});

test("only saved prices contribute to monthly totals", () => {
  const legacy = { draftPrice: 700 };
  expect(monthlyValue([legacy])).toEqual({ count: 0, value: null });
  expect(monthlyValue([legacy, { price: 500 }, { price: 24.5 }])).toEqual({ count: 2, value: 52450 });
  expect(filterByStatus([legacy], "unpriced", today)).toEqual([legacy]);
  expect(siteStatus(legacy, today)).toBe("unknown");
});

test("bookings need confirmation from midnight in India, including on New Year's Day", () => {
  const site = { availability: "booked", nextAvailable: today };
  expect(siteStatus(site, indiaDate(new Date("2026-12-31T18:29:59Z")))).toBe("booked");
  expect(siteStatus(site, indiaDate(new Date("2026-12-31T18:30:00Z")))).toBe("review");
  expect(filterByStatus([site], "available", today)).toEqual([]);
  expect(filterByStatus([site], "booked", today)).toEqual([]);
});

test("the next available day respects month and year boundaries and leap days", () => {
  expect(afterBooking("2028-02-28")).toBe("2028-02-29");
  expect(afterBooking("2028-02-29")).toBe("2028-03-01");
  expect(afterBooking("2027-12-31")).toBe("2028-01-01");
  expect(afterBooking("2027-02-29")).toBe("");
  expect(afterBooking("")).toBe("");
});

test("booked value uses the agreed total once per site and excludes expired or incomplete bookings", () => {
  const kiosk = {
    isKiosk: true, displays: 20, priceUnit: "display", price: 120, availability: "booked",
    nextAvailable: "2027-02-01", booking: { bookedPrice: 1830.45 },
  };
  const legacy = { availability: "booked", nextAvailable: "2027-02-02", price: 123 };
  const sites = [kiosk, legacy, { ...kiosk, nextAvailable: today }];
  expect(bookedValue(filterByStatus(sites, "booked", today))).toEqual({ count: 1, value: 183045 });
  expect(filterByStatus(sites, "incomplete", today)).toEqual([legacy]);
  expect(bookedValue([legacy])).toEqual({ count: 0, value: null });
});

test("upcoming inventory includes days 1 through 30 in date order", () => {
  const sites = ["2027-01-31", "2027-02-01", today, "2027-01-02"].map((nextAvailable) => ({
    availability: "hold", nextAvailable,
  }));
  expect(filterByStatus(sites, "upcoming", today)).toEqual([sites[3], sites[0]]);
});

test("Excel handles date cells and ignores editor names supplied by a spreadsheet", async () => {
  const { utils, write } = await import("xlsx");
  const book = utils.book_new();
  const sheet = utils.aoa_to_sheet([
    ["Address", "Monthly price (INR)", "Price unit", "Availability", "Next available", "Updated by",
      "Client name", "Booking start", "Booking end", "Actual booked price (INR)"],
    ["Market", 123.45, "pole", "Booked", 46388, "Another name", "Example client", 46386, 46387, 685.25],
  ]);
  utils.book_append_sheet(book, sheet, "Inventory");
  const rows = await readInventorySheet({ arrayBuffer: () => write(book, { type: "array", bookType: "xlsx" }) });
  expect(rows[0]).toMatchObject({ price: "123.45", priceUnit: "pole", availability: "Booked", nextAvailable: today });
  expect(rows[0]).not.toHaveProperty("updatedBy");
  expect(rows[0].booking).toEqual({
    clientName: "Example client", startDate: "2026-12-30", endDate: "2026-12-31", bookedPrice: "685.25",
  });
});

test("partial capacity is counted once, with booked totals and free list value separated", () => {
  const site = withPoleCapacity({
    isKiosk: true, poles: "100", price: 1000, priceUnit: "pole", availability: "booked",
    allocations: [10, 20, 40].map(poles => ({ startDate: today, endDate: today, poles, bookedPrice: poles * 100 })),
  }, today);
  expect(siteStatus(site, today)).toBe("partial");
  expect(site.free).toBe(30);
  expect(monthlyValue([site])).toEqual({ count: 1, value: 3000000 });
  expect(bookedValue([site])).toEqual({ count: 1, value: 700000 });
  expect(withPoleCapacity(site, "2027-01-02").free).toBe(100);
});
