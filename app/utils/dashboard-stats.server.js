import {
  EVENT_TYPES,
  bucketCounts,
  buildKpis,
} from "./dashboard-stats.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const EVENT_RETENTION_DAYS = 90;

// Records one anonymous popup event. `db` is injected for testing.
export async function recordPopupEvent(db, shop, type, now = Date.now(), campaignId = null) {
  await db.popupEvent.create({
    data: { shop, type, createdAt: new Date(now), ...(campaignId ? { campaignId } : {}) },
  });

  // Cheap housekeeping so the table can't grow without bound.
  if (Math.random() < 0.01) {
    await db.popupEvent.deleteMany({
      where: { shop, createdAt: { lt: new Date(now - EVENT_RETENTION_DAYS * DAY_MS) } },
    });
  }
}

// KPI totals for the last `rangeDays` plus the period before it, and a
// per-bucket series for each card's sparkline.
export async function loadDashboardStats(db, shop, rangeDays, now = Date.now()) {
  const span = rangeDays * DAY_MS;
  const currentStart = new Date(now - span);
  const previousStart = new Date(now - 2 * span);

  const [events, purchases] = await Promise.all([
    db.popupEvent.findMany({
      where: { shop, createdAt: { gte: previousStart } },
      select: { type: true, createdAt: true },
    }),
    db.purchase.findMany({
      where: { shop, createdAt: { gte: previousStart } },
      select: { quantity: true, createdAt: true },
    }),
  ]);

  const current = { shown: 0, clicks: 0, sold: 0 };
  const previous = { shown: 0, clicks: 0, sold: 0 };
  const series = { shown: [], clicks: [], sold: [] };

  const tally = (key, time, weight) => {
    if (time >= currentStart.getTime()) {
      current[key] += weight;
      series[key].push({ time, weight });
    } else {
      previous[key] += weight;
    }
  };

  for (const event of events) {
    if (EVENT_TYPES.includes(event.type)) {
      tally(event.type === "shown" ? "shown" : "clicks", event.createdAt.getTime(), 1);
    }
  }

  for (const purchase of purchases) {
    tally("sold", purchase.createdAt.getTime(), purchase.quantity || 1);
  }

  const kpis = buildKpis({ current, previous });
  const shownSpark = bucketCounts(series.shown, now, rangeDays);
  const clicksSpark = bucketCounts(series.clicks, now, rangeDays);
  const clickRateSpark = shownSpark.map((shown, index) =>
    shown > 0 ? clicksSpark[index] / shown : 0,
  );

  return {
    kpis,
    sparks: {
      shown: shownSpark,
      clicks: clicksSpark,
      clickRate: clickRateSpark,
      sold: bucketCounts(series.sold, now, rangeDays),
    },
  };
}

// Shown/click totals per campaign id, from the retained events.
export async function loadCampaignStats(db, shop) {
  const groups = await db.popupEvent.groupBy({
    by: ["campaignId", "type"],
    where: { shop, campaignId: { not: null } },
    _count: { _all: true },
  });
  const stats = {};

  for (const group of groups) {
    const entry = (stats[group.campaignId] ??= { shown: 0, clicks: 0 });

    if (group.type === "shown") entry.shown += group._count._all;
    else if (group.type === "click") entry.clicks += group._count._all;
  }

  return stats;
}
