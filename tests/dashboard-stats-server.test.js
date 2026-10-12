import assert from "node:assert/strict";
import test from "node:test";
import { loadDashboardStats, recordPopupEvent } from "../app/utils/dashboard-stats.server.js";

const DAY = 24 * 60 * 60 * 1000;
const now = 100 * DAY;

const fakeDb = ({ events = [], purchases = [] } = {}) => {
  const created = [];
  return {
    created,
    popupEvent: {
      create: async ({ data }) => created.push(data),
      deleteMany: async () => ({ count: 0 }),
      findMany: async ({ where }) => events.filter((e) => e.createdAt >= where.createdAt.gte),
    },
    purchase: {
      findMany: async ({ where }) => purchases.filter((p) => p.createdAt >= where.createdAt.gte),
    },
  };
};

test("recordPopupEvent stores only shop, type and time", async () => {
  const db = fakeDb();
  await recordPopupEvent(db, "a.myshopify.com", "shown", now);
  assert.deepEqual(db.created, [{ shop: "a.myshopify.com", type: "shown", createdAt: new Date(now) }]);
});

test("loadDashboardStats separates the current and previous periods", async () => {
  const at = (days) => new Date(now - days * DAY);
  const db = fakeDb({
    events: [
      { type: "shown", createdAt: at(1) },
      { type: "shown", createdAt: at(2) },
      { type: "click", createdAt: at(1) },
      { type: "shown", createdAt: at(10) },
      { type: "bogus", createdAt: at(1) },
    ],
    purchases: [
      { quantity: 2, createdAt: at(1) },
      { quantity: 1, createdAt: at(9) },
    ],
  });

  const { kpis, sparks } = await loadDashboardStats(db, "a.myshopify.com", 7, now);
  assert.equal(kpis.shown.value, 2);
  assert.equal(kpis.clicks.value, 1);
  assert.equal(kpis.clickRate.value, 50);
  assert.equal(kpis.sold.value, 2);
  assert.deepEqual(kpis.shown.delta, { text: "100%", direction: "up" });
  assert.deepEqual(kpis.sold.delta, { text: "100%", direction: "up" });
  assert.equal(sparks.shown.reduce((a, b) => a + b, 0), 2);
  assert.equal(sparks.sold.reduce((a, b) => a + b, 0), 2);
});

test("recordPopupEvent stores an optional campaign id", async () => {
  const db = fakeDb();
  await recordPopupEvent(db, "a.myshopify.com", "click", now, "camp1");
  assert.equal(db.created[0].campaignId, "camp1");
});

test("loadCampaignStats totals shown and click events per campaign", async () => {
  const { loadCampaignStats } = await import("../app/utils/dashboard-stats.server.js");
  const db = {
    popupEvent: {
      groupBy: async () => [
        { campaignId: "a", type: "shown", _count: { _all: 10 } },
        { campaignId: "a", type: "click", _count: { _all: 2 } },
        { campaignId: "b", type: "shown", _count: { _all: 4 } },
      ],
    },
  };
  assert.deepEqual(await loadCampaignStats(db, "s"), {
    a: { shown: 10, clicks: 2 },
    b: { shown: 4, clicks: 0 },
  });
});
