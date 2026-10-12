import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadStorefrontState } from "../app/utils/storefront-state.server.js";

const SHOP = "test-shop.myshopify.com";
const NOW = Date.parse("2026-10-10T12:00:00Z");
const product = (n) => ({ id: `gid://shopify/Product/${n}`, handle: `p-${n}`, title: `P ${n}`, image: "" });
const campaignRow = (overrides = {}) => ({
  id: "c1", shop: SHOP, name: "Internal name", message: "New arrivals", active: true,
  startsAt: null, endsAt: null, timezone: "", discountCode: "", pages: "[]",
  delay: 10, duration: 8, cooldown: 1440, maxPerSession: 1,
  products: JSON.stringify([product(1), product(2)]),
  createdAt: new Date("2026-01-01T00:00:00Z"), ...overrides,
});

function fakeDb({ settings = null, purchase = null, campaigns = [], campaignError = false } = {}) {
  const calls = { purchaseQueries: 0, campaignWhere: null };
  return {
    calls,
    db: {
      shopSettings: { findUnique: async () => settings },
      purchase: { findFirst: async () => { calls.purchaseQueries += 1; return purchase; } },
      campaign: {
        findMany: async ({ where }) => {
          calls.campaignWhere = where;
          if (campaignError) throw new Error("boom");
          return campaigns.filter((row) => row.shop === where.shop && row.active === where.active);
        },
      },
    },
  };
}

const latest = { id: "p1", productName: "Hat", productImage: null, quantity: 1, createdAt: new Date(NOW) };

test("the payload has exactly the expected top-level keys", async () => {
  const { db } = fakeDb({ purchase: latest });
  const state = await loadStorefrontState(db, SHOP, NOW);
  assert.deepEqual(Object.keys(state).sort(), ["appearance", "campaigns", "purchase", "template", "triggers"]);
});

test("defaults: no settings means default template, purchases on, no campaigns", async () => {
  const { db } = fakeDb({ purchase: latest });
  const state = await loadStorefrontState(db, SHOP, NOW);
  assert.equal(state.template, "default");
  assert.deepEqual(state.triggers, { purchases: { enabled: true } });
  assert.deepEqual(state.purchase, latest);
  assert.deepEqual(state.campaigns, []);
});

test("an invalid stored template falls back to the default", async () => {
  const { db } = fakeDb({ settings: { popupTemplate: "<script>", triggers: "{}" } });
  assert.equal((await loadStorefrontState(db, SHOP, NOW)).template, "default");
  const valid = fakeDb({ settings: { popupTemplate: "technology", triggers: "{}" } });
  assert.equal((await loadStorefrontState(valid.db, SHOP, NOW)).template, "technology");
});

test("purchases are only queried and returned when that trigger is enabled", async () => {
  const off = fakeDb({ settings: { popupTemplate: "default", triggers: JSON.stringify({ purchases: { enabled: false } }) }, purchase: latest });
  const state = await loadStorefrontState(off.db, SHOP, NOW);
  assert.equal(state.purchase, null);
  assert.equal(off.calls.purchaseQueries, 0);
  assert.deepEqual(state.triggers, { purchases: { enabled: false } });
});

test("other trigger settings still reach the storefront config", async () => {
  const triggers = JSON.stringify({ cartReminder: { enabled: true, minItems: 2 } });
  const { db } = fakeDb({ settings: { popupTemplate: "default", triggers } });
  const state = await loadStorefrontState(db, SHOP, NOW);
  assert.equal(state.triggers.cartReminder.minItems, 2);
  assert.equal("campaign" in state.triggers, false);
});

test("only active campaigns of this shop are returned, with the storefront shape", async () => {
  const campaigns = [
    campaignRow({ id: "live", pages: '["product"]', discountCode: "SAVE10" }),
    campaignRow({ id: "paused", active: false }),
    campaignRow({ id: "future", startsAt: new Date(NOW + 86400000) }),
    campaignRow({ id: "past", endsAt: new Date(NOW - 1) }),
    campaignRow({ id: "empty", products: "[]" }),
    campaignRow({ id: "foreign", shop: "other.myshopify.com" }),
  ];
  const { db, calls } = fakeDb({ campaigns });
  const state = await loadStorefrontState(db, SHOP, NOW);
  assert.deepEqual(state.campaigns, [{
    id: "live", message: "New arrivals", discountCode: "SAVE10", pages: ["product"],
    delayMs: 10000, durationMs: 8000, cooldownMs: 86400000, maxPerSession: 1,
    handles: ["p-1", "p-2"],
  }]);
  assert.equal(calls.campaignWhere.shop, SHOP);
});

test("the payload never exposes internal campaign names, titles, images or timestamps", async () => {
  const { db } = fakeDb({ campaigns: [campaignRow({ products: JSON.stringify([{ ...product(1), image: "https://cdn.shopify.com/x.jpg" }]) })] });
  const json = JSON.stringify(await loadStorefrontState(db, SHOP, NOW));
  for (const hidden of ["Internal name", "P 1", "cdn.shopify.com", "gid://", "startsAt", "timezone", "createdAt\":\"2026"]) {
    assert.ok(!json.includes(hidden), `payload leaked ${hidden}`);
  }
});

test("a campaign failure returns empty campaigns without affecting the rest", async () => {
  const { db } = fakeDb({ purchase: latest, campaignError: true });
  const original = console.error;
  const lines = [];
  console.error = (...args) => lines.push(args.join(" "));
  let state;
  try {
    state = await loadStorefrontState(db, SHOP, NOW);
  } finally {
    console.error = original;
  }
  assert.deepEqual(state.campaigns, []);
  assert.deepEqual(state.purchase, latest);
  assert.deepEqual(lines, ["Failed to load campaigns for the storefront."]);
});

test("the API route keeps its signature check and a static error path", () => {
  const route = readFileSync(new URL("../app/routes/api.purchases.latest.jsx", import.meta.url), "utf8");
  assert.ok(route.includes("authenticate.public.appProxy"));
  assert.ok(route.includes("loadStorefrontState(db, session.shop)"));
  assert.ok(route.includes("campaigns: []"));
});

test("saved appearance overrides reach the storefront, sanitized", async () => {
  const { db } = fakeDb({
    settings: {
      popupTemplate: "default",
      triggers: "{}",
      appearance: JSON.stringify({ shadow: "strong", position: "evil", textColor: "#fff" }),
    },
  });
  assert.deepEqual((await loadStorefrontState(db, SHOP, NOW)).appearance, { shadow: "strong", textColor: "#ffffff" });
  const none = fakeDb({});
  assert.deepEqual((await loadStorefrontState(none.db, SHOP, NOW)).appearance, {});
});
