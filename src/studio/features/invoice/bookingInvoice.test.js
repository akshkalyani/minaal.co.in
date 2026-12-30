import { bookingInvoice } from "./bookingInvoice";

const site = {
  _id: "a", updatedAt: "v1", availability: "booked", address: "Central Road",
  price: 500, isKiosk: true, displays: 20, priceUnit: "display",
  booking: { clientName: "Example Company", startDate: "2030-05-03", endDate: "2030-05-31", bookedPrice: 8500.25 },
};
const selection = { id: "a", updatedAt: "v1" };

test("a kiosk uses its agreed total once, independent of units and list price", () => {
  const draft = bookingInvoice([site], selection);
  expect(draft.clientName).toBe("Example Company");
  expect(draft.items[0]).toMatchObject({ rate: "8500.25", unit: "fixed", qty: "1", period: "" });
  draft.items[0].rate = "5000";
  expect(site.booking.bookedPrice).toBe(8500.25);
});

test("groups only matching client bookings and retains different periods", () => {
  const other = { ...site, _id: "b", booking: {
    ...site.booking, clientName: " example  COMPANY ", startDate: "2030-05-01", endDate: "2030-06-10",
  } };
  const draft = bookingInvoice([
    site, other, { ...site, _id: "c", availability: "hold" },
    { ...site, _id: "d", booking: { ...site.booking, clientName: "Example Company Ltd" } },
  ], selection);
  expect(draft.items).toHaveLength(2);
  expect(draft.from).toBe("2030-05-01");
  expect(draft.to).toBe("2030-06-10");
  expect(draft.items[0].period).toContain("31 May 2030");
  expect(draft.items[1].period).toContain("10 Jun 2030");
});

test("missing, stale and incomplete bookings do not start an invoice", () => {
  expect(bookingInvoice([], selection)).toBeNull();
  expect(bookingInvoice([{ ...site, updatedAt: "v2" }], selection)).toBeNull();
  expect(bookingInvoice([{ ...site, booking: null }], selection)).toBeNull();
  expect(bookingInvoice([{ ...site, availability: "available" }], selection)).toBeNull();
});

test("separate campaigns for the same client stay on separate invoices", () => {
  const campaign = { ...site, booking: { ...site.booking, campaignId: "one", campaignName: "Winter" } };
  const other = { ...site, _id: "b", booking: { ...campaign.booking, campaignId: "two" } };
  const items = [campaign, other, { ...site, _id: "c" }, { ...campaign, _id: "d" }];
  const draft = bookingInvoice(items, selection);
  expect(draft.campaignName).toBe("Winter");
  expect(draft.items.map(line => line.site._id)).toEqual(["a", "d"]);
  expect(bookingInvoice(items, { ...selection, id: "c" }).items).toHaveLength(1);
});
