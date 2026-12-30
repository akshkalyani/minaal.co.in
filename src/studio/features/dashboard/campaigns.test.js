import { campaignsFor, suggestedPrice } from "./campaigns";

test("monthly suggestions include the first and last day and all kiosk units", () => {
  const site = { isKiosk: true, displays: 4, priceUnit: "display", price: 310 };
  expect(suggestedPrice(site, "2032-01-31", "2032-02-29")).toBe("1280.00");
  expect(suggestedPrice(site, "2032-01-01", "2032-01-01")).toBe("40.00");
  expect(suggestedPrice({}, "2032-01-01", "2032-01-01")).toBe("");
});

test("campaign dates span all sites, and legacy bookings stay separate", () => {
  const booking = { campaignId: "id", clientName: "Example", startDate: "2030-01-15", endDate: "2030-02-01" };
  const sites = [booking, { ...booking, startDate: "2030-01-10" }, { ...booking, campaignId: undefined }]
    .map((item, i) => ({ _id: String(i), availability: "booked", booking: item }));
  const groups = campaignsFor(sites);
  expect(groups).toHaveLength(2);
  expect(groups[0]).toMatchObject({ start: "2030-01-10", end: "2030-02-01", members: sites.slice(0, 2) });
});
