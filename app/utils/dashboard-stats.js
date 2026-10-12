// Pure helpers for the dashboard KPI cards. Counts only: no visitor data.

export const EVENT_TYPES = ["shown", "click"];
export const RANGE_OPTIONS = [7, 30];
export const DEFAULT_RANGE_DAYS = 7;
export const SPARK_BUCKETS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

export function isValidEventType(type) {
  return EVENT_TYPES.includes(type);
}

export function parseRangeDays(value) {
  const days = Number(value);
  return RANGE_OPTIONS.includes(days) ? days : DEFAULT_RANGE_DAYS;
}

// Relative change vs the previous period. Null when there is no baseline.
export function formatDelta(current, previous) {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) {
    return null;
  }

  const change = Math.round(((current - previous) / previous) * 100);

  if (change === 0) {
    return { text: "0%", direction: "flat" };
  }

  return { text: `${Math.abs(change)}%`, direction: change > 0 ? "up" : "down" };
}

// Splits the last `rangeDays` into equal buckets (oldest first). Items are
// timestamps, or { time, weight } objects.
export function bucketCounts(items, now, rangeDays, buckets = SPARK_BUCKETS) {
  const counts = new Array(buckets).fill(0);
  const span = rangeDays * DAY_MS;
  const start = now - span;

  for (const item of items) {
    const time = typeof item === "number" ? item : item.time;
    const weight = typeof item === "number" ? 1 : item.weight;

    if (!(time >= start && time <= now)) {
      continue;
    }

    const index = Math.min(buckets - 1, Math.floor(((time - start) / span) * buckets));
    counts[index] += weight;
  }

  return counts;
}

const clickRate = ({ shown, clicks }) =>
  shown > 0 ? Math.round((clicks / shown) * 1000) / 10 : 0;

export function buildKpis({ current, previous }) {
  const rate = clickRate(current);
  const previousRate = clickRate(previous);

  return {
    shown: { value: current.shown, delta: formatDelta(current.shown, previous.shown) },
    clicks: { value: current.clicks, delta: formatDelta(current.clicks, previous.clicks) },
    clickRate: { value: rate, delta: formatDelta(rate, previousRate) },
    sold: { value: current.sold, delta: formatDelta(current.sold, previous.sold) },
  };
}
