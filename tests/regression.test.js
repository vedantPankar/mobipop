import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  TRIGGER_DEFINITIONS,
  getDefaultTriggers,
  normalizeTriggers,
  safeUrl,
  toStorefrontConfig,
} from "../app/utils/popup-triggers.js";
import { POPUP_TEMPLATES, isValidTemplateId } from "../app/utils/popup-templates.js";
import { formatTimeAgo } from "../app/utils/time-ago.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const liquid = read("extensions/mobipop/blocks/star_rating.liquid");

// ---- Routing / navigation -------------------------------------------------

test("the four popup admin pages have routes and navigation links", () => {
  const nav = read("app/routes/app.jsx");
  const pages = [
    ["/app", "app._index.jsx", "Dashboard"],
    ["/app/settings", "app.settings.jsx", "Popup settings"],
    ["/app/campaigns", "app.campaigns._index.jsx", "Campaigns"],
    ["/app/design", "app.design.jsx", "Design"],
  ];

  for (const [href, file, label] of pages) {
    assert.ok(existsSync(new URL(`../app/routes/${file}`, import.meta.url)), `${file} exists`);
    assert.ok(nav.includes(`<s-link href="${href}">${label}</s-link>`), `nav links to ${href}`);
  }
  assert.equal((nav.match(/<s-link /g) || []).length, pages.length, "no other nav items");
  assert.ok(!nav.includes("/app/additional"), "template page link is gone");
  assert.ok(!existsSync(new URL("../app/routes/app.additional.jsx", import.meta.url)));
});

// ---- Storefront extension -------------------------------------------------

function parseSchema() {
  const match = liquid.match(/\{% schema %\}([\s\S]*?)\{% endschema %\}/);
  assert.ok(match, "schema block present");
  return JSON.parse(match[1]);
}

test("the popup block schema is valid JSON and keeps every existing setting", () => {
  const ids = parseSchema().settings.map((setting) => setting.id);
  for (const id of [
    "enabled", "customer_name", "product_name", "product_image", "time_ago",
    "position", "background_color", "text_color", "border_radius",
    "display_duration", "notification_interval", "initial_delay", "show_close_button",
  ]) {
    assert.ok(ids.includes(id), `setting ${id} is still present`);
  }
});

test("range setting units are at most 3 characters (Shopify's limit)", () => {
  for (const setting of parseSchema().settings.filter((item) => item.unit)) {
    assert.ok(setting.unit.length <= 3, `${setting.id} unit "${setting.unit}" is too long`);
  }
});

test("the popup script is syntactically valid JavaScript", () => {
  const script = liquid.slice(liquid.lastIndexOf("<script>") + 8, liquid.lastIndexOf("</script>"));
  assert.doesNotThrow(() => new vm.Script(script));
});

test("the popup always uses the generic purchase title and never the customer_name setting", () => {
  assert.ok(liquid.includes('"Someone just purchased"'));
  const markup = liquid.slice(0, liquid.indexOf("{% schema %}"));
  assert.ok(!markup.includes("block.settings.customer_name"));
});

test("the popup keeps its polling guard, queue and single-element design", () => {
  assert.ok(liquid.includes("window.__mobipopPolling"));
  assert.ok(liquid.includes("MAX_PURCHASES_QUEUED"));
  assert.equal((liquid.match(/id="mobipop"/g) || []).length, 1);
  assert.ok(liquid.includes("/apps/mobipop"));
});

// ---- Popup configuration (existing behavior) ------------------------------

test("by default only real-purchase popups are enabled", () => {
  const defaults = getDefaultTriggers();
  assert.equal(defaults.purchases.enabled, true);
  for (const definition of TRIGGER_DEFINITIONS.filter((item) => item.id !== "purchases")) {
    assert.equal(defaults[definition.id].enabled, false, `${definition.id} off by default`);
  }
  assert.deepEqual(toStorefrontConfig(defaults), { purchases: { enabled: true } });
});

test("trigger input is clamped and unsafe URLs are dropped", () => {
  const normalized = normalizeTriggers({
    cartReminder: { enabled: true, minItems: 999 },
    discount: { enabled: true, buttonUrl: "javascript:alert(1)", message: "Hi" },
  });
  assert.equal(normalized.cartReminder.minItems, 20);
  assert.equal(normalized.discount.buttonUrl, "");
  assert.equal(safeUrl("//evil.example.com"), "");
  assert.equal(safeUrl("/collections/all"), "/collections/all");
  assert.equal(safeUrl("https://shop.example.com/x"), "https://shop.example.com/x");
});

test("free shipping needs a threshold before it is sent to the storefront", () => {
  const config = toStorefrontConfig(
    normalizeTriggers({ freeShipping: { enabled: true, threshold: 0 } }),
  );
  assert.equal(config.freeShipping, undefined);
  const withThreshold = toStorefrontConfig(
    normalizeTriggers({ freeShipping: { enabled: true, threshold: 250 } }),
  );
  assert.equal(withThreshold.freeShipping.threshold, 250);
});

// ---- Retired "Campaign / new arrivals" trigger ----------------------------

const REMAINING_TRIGGERS = [
  "purchases", "cartReminder", "abandonedCart", "discount",
  "freeShipping", "productReminder", "lowStock",
];

test("the old campaign trigger is gone from the trigger definitions", () => {
  assert.deepEqual(TRIGGER_DEFINITIONS.map((definition) => definition.id), REMAINING_TRIGGERS);
  assert.deepEqual(Object.keys(getDefaultTriggers()), REMAINING_TRIGGERS);
});

test("legacy stored campaign data is ignored without error and dropped on normalize", () => {
  const legacy = {
    campaign: { enabled: true, message: "Old", imageUrl: "https://a.example/x.png", startDate: "2026-01-01" },
    cartReminder: { enabled: true, minItems: 3 },
  };
  const normalized = normalizeTriggers(legacy);
  assert.equal("campaign" in normalized, false);
  assert.equal(normalized.cartReminder.minItems, 3);
  assert.equal("campaign" in toStorefrontConfig(normalized), false);
});

test("the remaining triggers keep their exact defaults and storefront config", () => {
  const defaults = getDefaultTriggers();
  assert.deepEqual(defaults.cartReminder, {
    enabled: false, minItems: 1, message: "You have {items} waiting in your cart",
    buttonText: "View Cart", delay: 30, duration: 8, cooldown: 30, maxPerSession: 2,
  });
  assert.deepEqual(defaults.abandonedCart, {
    enabled: false, message: "Still thinking it over? Your cart is waiting.",
    buttonText: "Continue Shopping", delay: 10, duration: 8, cooldown: 120, maxPerSession: 1,
  });
  assert.deepEqual(defaults.discount, {
    enabled: false, message: "Get 10% OFF your first order", code: "WELCOME10",
    buttonText: "Shop Now", buttonUrl: "/collections/all", delay: 15, duration: 10,
    cooldown: 1440, maxPerSession: 1,
  });
  assert.deepEqual(defaults.productReminder, {
    enabled: false, message: "Still interested in this product?",
    delay: 45, duration: 8, cooldown: 60, maxPerSession: 1,
  });
  assert.deepEqual(defaults.lowStock, {
    enabled: false, threshold: 5, message: "Only {count} left in stock",
    delay: 10, duration: 8, cooldown: 60, maxPerSession: 2,
  });

  const enabledAll = normalizeTriggers(
    Object.fromEntries(REMAINING_TRIGGERS.map((id) => [id, { enabled: true }])),
  );
  enabledAll.freeShipping.threshold = 100;
  const config = toStorefrontConfig(enabledAll);
  assert.deepEqual(Object.keys(config).sort(), [...REMAINING_TRIGGERS].sort());
  assert.deepEqual(config.discount, {
    message: "Get 10% OFF your first order", code: "WELCOME10", buttonText: "Shop Now",
    buttonUrl: "/collections/all", delayMs: 15000, durationMs: 10000,
    cooldownMs: 86400000, maxPerSession: 1,
  });
});

test("the popup script no longer has the old campaign builder but keeps every other trigger", () => {
  assert.ok(!liquid.includes("BUILDERS.campaign"));
  assert.ok(!/async campaign\(/.test(liquid));
  assert.ok(!/\bcampaign: 3\b/.test(liquid));
  assert.ok(!/"campaign",/.test(liquid));
  for (const type of REMAINING_TRIGGERS.filter((id) => id !== "purchases")) {
    assert.ok(liquid.includes(`async ${type}(config)`), `builder for ${type} remains`);
    assert.ok(liquid.includes(`"${type}"`), `${type} remains in the engagement list`);
  }
});

test("popup templates are validated", () => {
  assert.ok(POPUP_TEMPLATES.length >= 4);
  assert.ok(isValidTemplateId("technology"));
  assert.ok(!isValidTemplateId("<script>"));
});

test("relative purchase times format correctly", () => {
  const now = Date.parse("2026-10-09T12:00:00Z");
  assert.equal(formatTimeAgo("2026-10-09T11:59:30Z", now), "1 minute ago");
  assert.equal(formatTimeAgo("2026-10-09T11:00:00Z", now), "1 hour ago");
  assert.equal(formatTimeAgo("nonsense", now), "");
});

// ---- Authentication logging -----------------------------------------------

test("the app never enables Shopify's debug logging (it logs full session tokens)", () => {
  const config = read("app/shopify.server.js");
  assert.ok(!/LogSeverity/.test(config));
  assert.ok(!/logger\s*:/.test(config));
  assert.ok(!/level\s*:\s*.*Debug/i.test(config));
});

// ---- Popup-only app: scopes and extensions --------------------------------

test("app scopes are exactly the popup scopes (no customer account scope)", () => {
  const toml = read("shopify.app.toml");
  const scopes = toml.match(/^scopes = "([^"]*)"/m)[1].split(",");
  assert.deepEqual(scopes, [
    "read_orders",
    "read_products",
    "write_products",
    "write_metaobjects",
    "write_metaobject_definitions",
  ]);
  assert.ok(!scopes.some((scope) => scope.startsWith("customer_")));
});

// ---- Campaigns: storefront wiring ------------------------------------------

test("the popup block loads the helpers asset and exposes the page data campaigns need", () => {
  assert.ok(existsSync(new URL("../extensions/mobipop/assets/mobipop-helpers.js", import.meta.url)));
  assert.ok(liquid.includes(`<script src="{{ 'mobipop-helpers.js' | asset_url }}" defer></script>`));
  assert.ok(liquid.includes('data-page-type="{{ request.page_type }}"'));
  assert.ok(liquid.includes('data-root-url="{{ routes.root_url }}"'));
  assert.ok(liquid.includes("data-product-handle="));
});

test("the popup script runs campaigns inside the existing queue and priority system", () => {
  assert.ok(liquid.includes("productCampaign: 3"));
  assert.ok(liquid.includes("await runCampaigns();"));
  assert.ok(liquid.includes("campaignsConfig = data && Array.isArray(data.campaigns)"));
  assert.ok(liquid.includes("countsDisplay: index === 0"));
  assert.ok(liquid.includes("encodeURIComponent(handle)"));
  assert.equal((liquid.match(/id="mobipop"/g) || []).length, 1);
});

test("the storefront helper asset stays tiny", () => {
  const size = readFileSync(new URL("../extensions/mobipop/assets/mobipop-helpers.js", import.meta.url)).length;
  assert.ok(size < 8 * 1024, `helpers are ${size} bytes`);
});

test("the campaign create/edit route and product list component exist", () => {
  assert.ok(existsSync(new URL("../app/routes/app.campaigns.$id.jsx", import.meta.url)));
  assert.ok(existsSync(new URL("../app/components/CampaignProductList.jsx", import.meta.url)));
});

test("the campaign form uses the product picker with the documented options", () => {
  const form = read("app/routes/app.campaigns.$id.jsx");
  assert.ok(form.includes('type: "product"'));
  assert.ok(form.includes("multiple: MAX_PRODUCTS_PER_CAMPAIGN"));
  assert.ok(form.includes("selectionIds: form.products.map"));
  assert.ok(form.includes("hidden: false, draft: false, archived: false"));
  assert.ok(form.includes("if (selected)"), "a cancelled picker keeps the current list");
});

test("campaign routes scope every read and write to the signed-in shop", () => {
  for (const file of ["app/routes/app.campaigns.$id.jsx", "app/routes/app.campaigns._index.jsx"]) {
    const source = read(file);
    assert.ok(source.includes("session.shop"), `${file} uses the session shop`);
    assert.ok(!/formData\.get\("shop"\)/.test(source), `${file} never trusts a shop from the form`);
  }
});

test("campaign routes log only static messages", () => {
  for (const file of ["app/routes/app.campaigns.$id.jsx", "app/routes/app.campaigns._index.jsx", "app/utils/campaigns.server.js"]) {
    const source = read(file);
    for (const call of source.match(/console\.\w+\([^)]*\)/g) || []) {
      assert.match(call, /^console\.error\("[^"$`]*"\)$/, `${file}: ${call}`);
    }
  }
});

// ---- Returns, Exchange and Reorder are removed ------------------------------

test("the Returns, Exchange and Reorder code is gone", () => {
  for (const file of [
    "extensions/reorder",
    "app/routes/app.returns.jsx",
    "app/routes/app.exchange-reorder.jsx",
    "app/routes/api.reorder.check.jsx",
    "app/utils/reorder.js",
    "app/utils/reorder-settings.server.js",
    "app/utils/reorder-check.server.js",
  ]) {
    assert.ok(!existsSync(new URL(`../${file}`, import.meta.url)), `${file} is removed`);
  }
});

test("the only app extension left is the sales popup theme extension", () => {
  const entries = readdirSync(new URL("../extensions/", import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.deepEqual(entries, ["mobipop"]);
  assert.match(read("extensions/mobipop/shopify.extension.toml"), /type = "theme"/);
});

test("no source file refers to the removed Reorder, Returns or Exchange pages", () => {
  const nav = read("app/routes/app.jsx");
  assert.ok(!/returns|exchange|reorder/i.test(nav));
  for (const file of ["app/routes/app._index.jsx", "app/routes/app.settings.jsx", "app/routes/app.design.jsx"]) {
    assert.ok(!/\/app\/(returns|exchange-reorder)/.test(read(file)), `${file} has no link to a removed page`);
  }
});
