import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_PRODUCTS_PER_CAMPAIGN,
  campaignToFormValues,
  getCampaignStatus,
  mapPickerProduct,
  normalizeCampaignInput,
  parsePages,
  parseProducts,
  toStorefrontCampaigns,
} from "../app/utils/campaigns.js";
import { localDateToUtcInstant } from "../app/utils/timezone.js";

const NY = "America/New_York";
const product = (n, extra = {}) => ({
  id: `gid://shopify/Product/${n}`,
  handle: `product-${n}`,
  title: `Product ${n}`,
  image: `https://cdn.shopify.com/p${n}.jpg`,
  ...extra,
});
const valid = (overrides = {}) => ({
  name: "Autumn picks",
  message: "New arrivals",
  active: true,
  products: [product(1)],
  ...overrides,
});
const run = (input, timezone = NY) => normalizeCampaignInput(input, { timezone });
const runWithoutZone = (input, timezone) => normalizeCampaignInput(input, { timezone });

// ---- Validation -----------------------------------------------------------

test("a minimal valid campaign gets defaults and clean values", () => {
  const result = run(valid({ name: "  Autumn picks  " }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.value, {
    name: "Autumn picks",
    message: "New arrivals",
    active: true,
    startsAt: null,
    endsAt: null,
    timezone: "",
    discountCode: "",
    pages: [],
    delay: 10,
    duration: 8,
    cooldown: 1440,
    maxPerSession: 1,
    products: [product(1)],
  });
});

test("name and message are required and length limited", () => {
  for (const field of ["name", "message"]) {
    for (const bad of [undefined, "", "   ", 5, null]) {
      const result = run(valid({ [field]: bad }));
      assert.equal(result.ok, false);
      assert.ok(result.errors[field], `${field} ${String(bad)}`);
    }
  }
  assert.equal(run(valid({ name: "a".repeat(80) })).ok, true);
  assert.ok(run(valid({ name: "a".repeat(81) })).errors.name);
  assert.equal(run(valid({ message: "a".repeat(120) })).ok, true);
  assert.ok(run(valid({ message: "a".repeat(121) })).errors.message);
});

test("active is only true for boolean true or the string true", () => {
  assert.equal(run(valid({ active: true })).value.active, true);
  assert.equal(run(valid({ active: "true" })).value.active, true);
  for (const bad of [false, "false", "yes", 1, undefined]) {
    assert.equal(run(valid({ active: bad })).value.active, false, String(bad));
  }
});

test("discount codes accept letters, digits, - and _ only", () => {
  assert.equal(run(valid({ discountCode: " WELCOME-10_a " })).value.discountCode, "WELCOME-10_a");
  assert.equal(run(valid({ discountCode: "" })).value.discountCode, "");
  for (const bad of ["A B", "a,b", "x?y=1", "<b>", "ünï", "A".repeat(41)]) {
    assert.ok(run(valid({ discountCode: bad })).errors.discountCode, bad);
  }
  assert.equal(run(valid({ discountCode: "A".repeat(40) })).ok, true);
});

test("pages must be known page types and are de-duplicated", () => {
  assert.deepEqual(run(valid({ pages: ["product", "index", "product"] })).value.pages, ["product", "index"]);
  assert.deepEqual(run(valid({ pages: [] })).value.pages, []);
  for (const bad of [["cart"], ["list-collections"], "product", [5], {}]) {
    assert.ok(run(valid({ pages: bad })).errors.pages, JSON.stringify(bad));
  }
});

test("timing values are clamped into their ranges and fall back when not numeric", () => {
  const high = run(valid({ delay: 9999, duration: 99, cooldown: 99999, maxPerSession: 99 })).value;
  assert.deepEqual([high.delay, high.duration, high.cooldown, high.maxPerSession], [300, 30, 1440, 20]);
  const low = run(valid({ delay: -5, duration: 0, cooldown: -1, maxPerSession: 0 })).value;
  assert.deepEqual([low.delay, low.duration, low.cooldown, low.maxPerSession], [0, 3, 0, 1]);
  const junk = run(valid({ delay: "abc", duration: null, cooldown: undefined, maxPerSession: {} })).value;
  assert.deepEqual([junk.delay, junk.duration, junk.cooldown, junk.maxPerSession], [10, 8, 1440, 1]);
  const blank = run(valid({ delay: "", duration: "  ", cooldown: false, maxPerSession: [] })).value;
  assert.deepEqual([blank.delay, blank.duration, blank.cooldown, blank.maxPerSession], [10, 8, 1440, 1]);
  const strings = run(valid({ delay: "30", duration: "12.6" })).value;
  assert.deepEqual([strings.delay, strings.duration], [30, 13]);
});

test("dates are converted to store-local instants (start inclusive, end date inclusive)", () => {
  const result = run(valid({ startDate: "2026-10-10", endDate: "2026-10-12" }));
  assert.equal(result.ok, true);
  assert.equal(result.value.startsAt.toISOString(), "2026-10-10T04:00:00.000Z");
  // The end date runs the whole day: the exclusive end is the next local midnight.
  assert.equal(result.value.endsAt.toISOString(), "2026-10-13T04:00:00.000Z");
  assert.equal(result.value.timezone, NY);
});

test("a one-day campaign and open-ended campaigns are allowed", () => {
  const oneDay = run(valid({ startDate: "2026-10-10", endDate: "2026-10-10" })).value;
  assert.equal(oneDay.endsAt.getTime() - oneDay.startsAt.getTime(), 24 * 3600 * 1000);
  const startOnly = run(valid({ startDate: "2026-10-10" })).value;
  assert.ok(startOnly.startsAt && startOnly.endsAt === null);
  const endOnly = run(valid({ endDate: "2026-10-10" })).value;
  assert.ok(endOnly.startsAt === null && endOnly.endsAt);
});

test("invalid dates and end before start are rejected", () => {
  assert.ok(run(valid({ startDate: "2026-02-31" })).errors.startDate);
  assert.ok(run(valid({ endDate: "10/10/2026" })).errors.endDate);
  assert.ok(run(valid({ startDate: "2026-10-12", endDate: "2026-10-11" })).errors.endDate);
});

test("dates cannot be saved without a readable store time zone (never falls back to UTC)", () => {
  for (const zone of [undefined, null, "", "Not/AZone"]) {
    const result = runWithoutZone(valid({ startDate: "2026-10-10" }), zone);
    assert.equal(result.ok, false);
    assert.ok(result.errors.timezone);
  }
  // No dates: the time zone is not needed and nothing is stored for it.
  const noDates = runWithoutZone(valid(), undefined);
  assert.equal(noDates.ok, true);
  assert.equal(noDates.value.timezone, "");
});

test("products are validated, de-duplicated and capped", () => {
  const twice = run(valid({ products: [product(1), product(1, { title: "dup" })] })).value.products;
  assert.deepEqual(twice.map((entry) => entry.id), ["gid://shopify/Product/1"]);

  const atCap = Array.from({ length: MAX_PRODUCTS_PER_CAMPAIGN }, (_, i) => product(i + 1));
  assert.equal(run(valid({ products: atCap })).ok, true);
  assert.ok(run(valid({ products: [...atCap, product(99)] })).errors.products);

  for (const bad of [
    [{ ...product(1), id: "gid://shopify/ProductVariant/1" }],
    [{ ...product(1), id: "1" }],
    [{ ...product(1), handle: "has space" }],
    [{ ...product(1), handle: "a/b" }],
    [{ ...product(1), handle: "x?y" }],
    [{ ...product(1), handle: "a%20b" }],
    [{ ...product(1), handle: "" }],
    [{ ...product(1), handle: "a".repeat(256) }],
    [null],
    ["not an object"],
  ]) {
    assert.ok(run(valid({ products: bad })).errors.products, JSON.stringify(bad));
  }
  assert.ok(run(valid({ products: "nope" })).errors.products);
});

test("product titles are truncated and unsafe image URLs are dropped", () => {
  const [stored] = run(valid({ products: [product(1, { title: "t".repeat(400), image: "http://insecure.example/x.jpg" })] })).value.products;
  assert.equal(stored.title.length, 255);
  assert.equal(stored.image, "");
});

test("a campaign without products is valid but reports the empty status", () => {
  const result = run(valid({ products: [] }));
  assert.equal(result.ok, true);
  assert.equal(getCampaignStatus({ ...result.value, products: [] }), "empty");
});

test("mapPickerProduct converts real-shaped picker results", () => {
  const picked = {
    id: "gid://shopify/Product/55",
    handle: "linen-shirt",
    title: "Linen Shirt",
    status: "ACTIVE",
    images: [{ id: "gid://shopify/ProductImage/1", altText: "x", originalSrc: "https://cdn.shopify.com/a.jpg" }],
    variants: [{ id: "gid://shopify/ProductVariant/9" }],
  };
  assert.deepEqual(mapPickerProduct(picked), {
    id: "gid://shopify/Product/55",
    handle: "linen-shirt",
    title: "Linen Shirt",
    image: "https://cdn.shopify.com/a.jpg",
  });
  assert.equal(mapPickerProduct({ ...picked, images: [] }).image, "");
  assert.equal(mapPickerProduct({ ...picked, images: undefined }).image, "");
  assert.equal(mapPickerProduct({ ...picked, handle: undefined }), null);
  assert.equal(mapPickerProduct({ ...picked, id: "bad" }), null);
  assert.equal(mapPickerProduct(null), null);
});

// ---- Status and active/date filtering --------------------------------------

const instant = (date, zone = NY) => localDateToUtcInstant(date, zone);
const base = (overrides = {}) => ({
  id: "c1", active: true, startsAt: null, endsAt: null, products: [product(1)],
  message: "m", discountCode: "", pages: "[]", delay: 10, duration: 8, cooldown: 1440,
  maxPerSession: 1, createdAt: new Date("2026-01-01T00:00:00Z"), ...overrides,
});

test("status precedence: paused, scheduled, ended, empty, active", () => {
  const now = instant("2026-10-10").getTime() + 3600_000;
  assert.equal(getCampaignStatus(base({ active: false, startsAt: instant("2026-11-01") }), now), "paused");
  assert.equal(getCampaignStatus(base({ startsAt: instant("2026-10-11") }), now), "scheduled");
  assert.equal(getCampaignStatus(base({ endsAt: instant("2026-10-10") }), now), "ended");
  assert.equal(getCampaignStatus(base({ products: [] }), now), "empty");
  assert.equal(getCampaignStatus(base(), now), "active");
  assert.equal(getCampaignStatus(base({ products: "[]" }), now), "empty");
  assert.equal(getCampaignStatus(base({ products: JSON.stringify([product(1)]) }), now), "active");
});

test("exact boundaries: start is inclusive, end is exclusive", () => {
  const startsAt = instant("2026-10-10");
  const endsAt = instant("2026-10-13"); // end date 2026-10-12 inclusive
  const campaign = base({ startsAt, endsAt });
  assert.equal(getCampaignStatus(campaign, startsAt.getTime() - 1), "scheduled");
  assert.equal(getCampaignStatus(campaign, startsAt.getTime()), "active");
  assert.equal(getCampaignStatus(campaign, endsAt.getTime() - 1), "active");
  assert.equal(getCampaignStatus(campaign, endsAt.getTime()), "ended");
});

test("the end date covers its whole local day in the store's time zone", () => {
  for (const zone of ["America/New_York", "Asia/Kolkata", "Pacific/Auckland"]) {
    const { value } = normalizeCampaignInput(valid({ startDate: "2026-10-10", endDate: "2026-10-10" }), { timezone: zone });
    const campaign = base({ startsAt: value.startsAt, endsAt: value.endsAt });
    const lastLocalSecond = value.endsAt.getTime() - 1000;
    assert.equal(getCampaignStatus(campaign, lastLocalSecond), "active", zone);
    assert.equal(getCampaignStatus(campaign, value.endsAt.getTime()), "ended", zone);
    assert.equal(getCampaignStatus(campaign, value.startsAt.getTime() - 1000), "scheduled", zone);
  }
});

test("saved instants are unaffected by what the store's time zone is later", () => {
  const { value } = normalizeCampaignInput(valid({ startDate: "2026-10-10", endDate: "2026-10-10" }), { timezone: "Asia/Kolkata" });
  const stored = base({ startsAt: value.startsAt, endsAt: value.endsAt, timezone: "Asia/Kolkata" });
  const now = Date.parse("2026-10-09T19:00:00Z"); // after Kolkata midnight, before UTC midnight
  assert.equal(getCampaignStatus(stored, now), "active");
  // The form shows the same dates the merchant originally entered.
  const form = campaignToFormValues({ ...stored, name: "n", pages: "[]", products: "[]" });
  assert.equal(form.startDate, "2026-10-10");
  assert.equal(form.endDate, "2026-10-10");
  assert.equal(form.timezone, "Asia/Kolkata");
});

test("malformed stored dates and JSON never throw and count as unset", () => {
  const now = Date.now();
  assert.equal(getCampaignStatus(base({ startsAt: "garbage", endsAt: "also bad" }), now), "active");
  assert.equal(getCampaignStatus(base({ products: "{not json" }), now), "empty");
  assert.deepEqual(parseProducts("{not json"), []);
  assert.deepEqual(parseProducts('{"a":1}'), []);
  assert.deepEqual(parsePages("nope"), []);
  assert.deepEqual(parsePages('["product","cart","product"]'), ["product"]);
});

// ---- Storefront payload ----------------------------------------------------

test("only active campaigns reach the storefront, oldest first, capped at 5", () => {
  const now = Date.now();
  const make = (id, createdAt, overrides = {}) =>
    base({ id, createdAt: new Date(createdAt), ...overrides });
  const campaigns = [
    make("late", "2026-03-01"),
    make("paused", "2026-01-01", { active: false }),
    make("early", "2026-01-02"),
    make("future", "2026-01-03", { startsAt: new Date(now + 86400_000) }),
    make("ended", "2026-01-04", { endsAt: new Date(now - 1000) }),
    make("empty", "2026-01-05", { products: [] }),
    make("c4", "2026-04-01"), make("c5", "2026-05-01"), make("c6", "2026-06-01"), make("c7", "2026-07-01"),
  ];
  const payload = toStorefrontCampaigns(campaigns, now);
  assert.deepEqual(payload.map((entry) => entry.id), ["early", "late", "c4", "c5", "c6"]);
});

test("payload entries have exactly the agreed shape and no product details", () => {
  const products = Array.from({ length: 8 }, (_, i) => product(i + 1));
  const [entry] = toStorefrontCampaigns(
    [base({ products, pages: '["product","index"]', discountCode: "SAVE10", delay: 5, duration: 6, cooldown: 30, maxPerSession: 2 })],
    Date.now(),
  );
  assert.deepEqual(entry, {
    id: "c1", message: "m", discountCode: "SAVE10", pages: ["product", "index"],
    delayMs: 5000, durationMs: 6000, cooldownMs: 1_800_000, maxPerSession: 2,
    handles: ["product-1", "product-2", "product-3", "product-4", "product-5"],
  });
  const json = JSON.stringify(entry);
  assert.ok(!json.includes("Product 1") && !json.includes("cdn.shopify.com") && !json.includes("gid://"));
});

test("an empty list produces an empty payload", () => {
  assert.deepEqual(toStorefrontCampaigns([], Date.now()), []);
});
