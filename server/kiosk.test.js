import test from "node:test";
import assert from "node:assert/strict";
import { kioskUpdate } from "./kiosk.mjs";
import capacity from "../src/shared/data/kioskCapacity.js";

const site = { address: "Test kiosk", poles: "100" };
const startDate = "2035-01-01", endDate = "2035-01-31";
const reservation = campaignId => ({ startDate, endDate, campaignId });
const booked = [10, 20, 40].reduce((row, poles, i) =>
  ({ ...row, ...kioskUpdate(row, reservation(String(i)), poles) }), site);

test("three clients leave 30 of 100 poles and cannot overbook", () => {
  assert.equal(capacity.freePoles(booked, startDate, endDate), 30);
  for (const n of [0, -1, 0.5, 31, ""]) assert.throws(() => kioskUpdate(booked, reservation("3"), n));
  const full = { ...site, ...kioskUpdate(booked, reservation("3"), 30) };
  assert.equal(capacity.freePoles(full, endDate, endDate), 0);
  assert.equal(capacity.freePoles(full, "2035-02-01", "2035-02-28"), 100);
});

test("editing and releasing a campaign never change other clients", () => {
  const edited = { ...site, ...kioskUpdate(booked, reservation("1"), 50, "1") };
  assert.deepEqual(edited.allocations.map(b => b.poles), [10, 40, 50]);
  assert.throws(() => kioskUpdate(edited, reservation("1"), 51, "1"));
  assert.deepEqual(kioskUpdate(edited, null, null, "1").allocations.map(b => b.poles), [10, 40]);
  assert.equal(booked.allocations[1].poles, 20);
});

test("only overlapping days compete for capacity, including a shared boundary", () => {
  const next = { campaignId: "4", startDate: "2035-02-01", endDate: "2035-02-14" };
  const consecutive = { ...site, ...kioskUpdate(booked, next, 50) };
  assert.equal(capacity.freePoles(consecutive, startDate, next.endDate), 30);
  assert.throws(() => kioskUpdate(booked, { ...next, startDate: endDate }, 50));
});
