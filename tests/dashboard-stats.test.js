import assert from "node:assert/strict";
import test from "node:test";
import {
  EVENT_TYPES,
  SPARK_BUCKETS,
  bucketCounts,
  buildKpis,
  formatDelta,
  isValidEventType,
  parseRangeDays,
} from "../app/utils/dashboard-stats.js";

const DAY = 24 * 60 * 60 * 1000;

test("parseRangeDays accepts 7 and 30 and defaults to 7", () => {
  assert.equal(parseRangeDays("7"), 7);
  assert.equal(parseRangeDays("30"), 30);
  assert.equal(parseRangeDays("90"), 7);
  assert.equal(parseRangeDays(null), 7);
  assert.equal(parseRangeDays("abc"), 7);
});

test("only shown and click are valid event types", () => {
  assert.deepEqual(EVENT_TYPES, ["shown", "click"]);
  assert.ok(isValidEventType("shown"));
  assert.ok(isValidEventType("click"));
  assert.ok(!isValidEventType("purchase"));
  assert.ok(!isValidEventType(undefined));
});

test("formatDelta returns a signed percent change, or null without a baseline", () => {
  assert.deepEqual(formatDelta(112, 100), { text: "12%", direction: "up" });
  assert.deepEqual(formatDelta(50, 100), { text: "50%", direction: "down" });
  assert.deepEqual(formatDelta(100, 100), { text: "0%", direction: "flat" });
  assert.equal(formatDelta(10, 0), null);
  assert.equal(formatDelta(0, 0), null);
  assert.equal(formatDelta(null, 5), null);
});

test("bucketCounts splits a range into equal buckets, oldest first", () => {
  const now = 100 * DAY;
  const times = [now - 0.5 * DAY, now - 0.5 * DAY, now - 6.5 * DAY, now - 3.5 * DAY];
  const buckets = bucketCounts(times, now, 7);
  assert.equal(buckets.length, SPARK_BUCKETS);
  assert.deepEqual(buckets, [1, 0, 0, 1, 0, 0, 2]);
});

test("bucketCounts supports weighted items and ignores out-of-range times", () => {
  const now = 100 * DAY;
  const buckets = bucketCounts(
    [{ time: now - 0.1 * DAY, weight: 3 }, { time: now - 8 * DAY, weight: 9 }, { time: now + DAY, weight: 9 }],
    now,
    7,
  );
  assert.deepEqual(buckets, [0, 0, 0, 0, 0, 0, 3]);
});

test("buildKpis computes totals, click rate and deltas", () => {
  const kpis = buildKpis({
    current: { shown: 200, clicks: 20, sold: 30 },
    previous: { shown: 100, clicks: 5, sold: 0 },
  });
  assert.equal(kpis.shown.value, 200);
  assert.deepEqual(kpis.shown.delta, { text: "100%", direction: "up" });
  assert.equal(kpis.clicks.value, 20);
  assert.deepEqual(kpis.clicks.delta, { text: "300%", direction: "up" });
  assert.equal(kpis.clickRate.value, 10);
  assert.deepEqual(kpis.clickRate.delta, { text: "100%", direction: "up" });
  assert.equal(kpis.sold.value, 30);
  assert.equal(kpis.sold.delta, null);
});

test("buildKpis gives a 0 click rate when nothing was shown", () => {
  const kpis = buildKpis({
    current: { shown: 0, clicks: 0, sold: 0 },
    previous: { shown: 0, clicks: 0, sold: 0 },
  });
  assert.equal(kpis.clickRate.value, 0);
  assert.equal(kpis.clickRate.delta, null);
});
