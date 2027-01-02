// Count the peak concurrent demand, not the sum of every booking touching the range.
function freePoles(site, start, end, excludeId) {
  const events = [];
  for (const booking of site.allocations || []) {
    if ((excludeId && booking.campaignId === excludeId) ||
        booking.endDate < start || booking.startDate > end) continue;
    events.push([booking.startDate, booking.poles], [booking.endDate, -booking.poles]);
  }
  // Starts precede releases on the same day because end dates are inclusive.
  events.sort(([a, x], [b, y]) => a.localeCompare(b) || y - x);
  let peak = 0;
  let used = 0;
  for (const [, delta] of events) {
    used += delta;
    peak = Math.max(peak, used);
  }
  return Number(site.poles) - peak;
}

module.exports = { freePoles };
