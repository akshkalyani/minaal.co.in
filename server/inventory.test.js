import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { SignJWT } from "jose";
import { InventoryInputError, parseSite, siteUpdate } from "./inventory.mjs";

const user = { name: "Test editor", sub: "editor@example.invalid" };
const site = {
  address: "Garden Road", widthFt: 24, heightFt: 12, price: "1435.50", availability: "Available",
};

test("writes price and authenticated editor, ignoring user-supplied attribution", () => {
  const saved = parseSite({ ...site, updatedBy: "Other person" }, user);
  assert.equal(saved.price, 1435.5);
  assert.equal(saved.priceUnit, "site");
  assert.equal(saved.availability, "available");
  assert.equal(saved.nextAvailable, null);
  assert.equal(saved.updatedBy, user.name);
  assert.equal(parseSite(site, { sub: user.sub }).updatedBy, user.sub);
});

test("rejects invalid prices, units, statuses and dates", () => {
  for (const invalid of [
    { price: -1 }, { price: 0 }, { price: "2.001" }, { price: null }, { priceUnit: "display" },
    { availability: "other" }, { availability: "booked" }, { availability: "hold" },
    { nextAvailable: "2099-03-05" }, { availability: "hold", nextAvailable: "2099-02-29" },
    { availability: "booked", nextAvailable: "2001-01-01" },
  ]) {
    assert.throws(() => parseSite({ ...site, ...invalid }, user), InventoryInputError);
  }
});

test("Excel can supply kiosk pricing, status and date but cannot set the editor", () => {
  const row = {
    address: "Station", isKiosk: true, poles: 6, displays: 12, price: "125", priceUnit: "Display",
    availability: "On hold", nextAvailable: "2099-01-02", updatedBy: "Other person",
  };
  const saved = parseSite(row, user, { importing: true });
  assert.equal(saved.priceUnit, "display");
  assert.equal(saved.availability, "hold");
  assert.equal(saved.nextAvailable, row.nextAvailable);
  assert.equal(saved.updatedBy, user.name);
});

test("older imports leave existing prices and bookings untouched", () => {
  const row = { address: "Park", widthFt: 24, heightFt: 12 };
  const update = siteUpdate(parseSite(row, user, { importing: true }));
  for (const field of ["price", "priceUnit", "availability", "nextAvailable", "booking"]) {
    assert.ok(!(field in update.$set) && !(field in update.$unset));
  }
});

const booked = {
  ...site, availability: "Booked",
  booking: { clientName: "  Client A  ", bookedPrice: "1372.35", startDate: "2099-12-31", endDate: "2099-12-31" },
};

test("an inclusive one-day booking sets next availability on the server and retains the list price", () => {
  const result = parseSite({ ...booked, nextAvailable: "2099-11-18" }, user);
  assert.equal(result.nextAvailable, "2100-01-01");
  assert.equal(result.price, 1435.5);
  assert.deepEqual(result.booking, { ...booked.booking, clientName: "Client A", bookedPrice: 1372.35 });
});

test("bookings require a client, real ordered calendar dates and a positive price", () => {
  for (const invalid of [
    { clientName: " " }, { clientName: "x".repeat(151) }, { bookedPrice: 0 }, { bookedPrice: -45 },
    { bookedPrice: "9.999" }, { bookedPrice: null }, { startDate: null }, { endDate: "2099-12-30" },
    { startDate: "2099-02-29" }, { endDate: "2100-02-29" }, { endDate: "9999-12-31" },
  ]) {
    assert.throws(() => parseSite({ ...booked, booking: { ...booked.booking, ...invalid } }, user), InventoryInputError);
  }
});

test("a booked spreadsheet row uses the same date calculation and requires complete details", () => {
  const options = { importing: true };
  assert.equal(parseSite({
    ...booked, booking: { ...booked.booking, startDate: "2028-02-01", endDate: "2028-02-28" },
  }, user, options).nextAvailable, "2028-02-29");
  assert.throws(() => parseSite({ ...booked, booking: null }, user, options), InventoryInputError);
  assert.throws(() => parseSite({ ...booked, availability: "available" }, user, options), InventoryInputError);
});

test("switching away from Booked clears the stored booking", () => {
  const saved = siteUpdate(parseSite({ ...booked, availability: "available" }, user));
  assert.equal(saved.$set.booking, null);
  assert.equal(saved.$set.nextAvailable, null);
});

test("dashboard requests require a CEO session while management retains inventory access", async () => {
  const original = process.env.JWT_SECRET;
  const secret = randomBytes(32).toString("hex");
  process.env.JWT_SECRET = secret;
  try {
    const { default: list } = await import("../api/inventory/list.mjs");
    const check = async (role, view) => {
      const token = await new SignJWT({ role }).setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1m").sign(new TextEncoder().encode(secret));
      const res = { setHeader() {}, status(code) { this.code = code; return this; }, json() {} };
      // POST exercises authorization before the method check without contacting MongoDB.
      await list({ method: "POST", query: { view }, headers: { cookie: `session=${token}` } }, res);
      return res.code;
    };
    assert.equal(await check("management", "dashboard"), 401);
    assert.equal(await check("ceo", "dashboard"), 405);
    assert.equal(await check("management", undefined), 405);
  } finally {
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
  }
});

test("editing a booked site retains campaign membership and derives its next available day", () => {
  const booking = {
    campaignId: "a0000000-0000-4000-8000-000000000000", campaignName: "Spring",
    clientName: "Example", startDate: "2099-03-01", endDate: "2099-03-31", bookedPrice: 500,
  };
  const row = { ...site, availability: "booked", booking };
  assert.deepEqual(parseSite(row, user).booking, booking);
  assert.equal(parseSite(row, user).nextAvailable, "2099-04-01");
  assert.throws(() => parseSite({ ...row, booking: { ...booking, campaignId: "" } }, user), InventoryInputError);
  assert.equal(parseSite({ ...row, availability: "available" }, user).booking, null);
});
