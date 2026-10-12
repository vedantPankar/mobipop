import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

// Load the real browser asset into a sandbox, the way a browser would run it.
const source = readFileSync(
  new URL("../extensions/mobipop/assets/mobipop-helpers.js", import.meta.url),
  "utf8",
);
const sandbox = { Intl };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const helpers = sandbox.MobipopHelpers;

// Values created inside the sandbox have the sandbox's prototypes, so compare
// plain JSON copies.
const plain = (value) => JSON.parse(JSON.stringify(value));

const product = (overrides = {}) => ({
  id: 1, title: "Linen Shirt", handle: "linen-shirt", available: true, price: 4500,
  featured_image: "https://cdn.shopify.com/s/files/shirt.jpg", url: "/products/linen-shirt", ...overrides,
});

test("the helpers file defines exactly the expected API", () => {
  assert.deepEqual(Object.keys(helpers).sort(), [
    "buildRoundItems", "fill", "formatPrice", "isProductUsable", "matchesPage",
    "safeImage", "safeUrl", "selectHandles",
  ]);
  assert.ok(source.length < 8 * 1024, "helpers stay small");
});

test("safeUrl allows same-site paths and https only", () => {
  assert.equal(helpers.safeUrl("/products/x"), "/products/x");
  assert.equal(helpers.safeUrl("https://shop.example.com/x"), "https://shop.example.com/x");
  for (const bad of ["//evil.com", "http://x.com", "javascript:alert(1)", "data:text/html,x", "", null, undefined, 5]) {
    assert.equal(helpers.safeUrl(bad), null, String(bad));
  }
});

test("safeImage allows https and protocol-relative image URLs only", () => {
  assert.equal(helpers.safeImage("https://cdn.shopify.com/a.jpg"), "https://cdn.shopify.com/a.jpg");
  assert.equal(helpers.safeImage("//cdn.shopify.com/a.jpg"), "//cdn.shopify.com/a.jpg");
  for (const bad of ["http://x.com/a.jpg", "/a.jpg", "javascript:x", null, undefined]) {
    assert.equal(helpers.safeImage(bad), null, String(bad));
  }
});

test("fill replaces known placeholders and leaves unknown ones", () => {
  assert.equal(helpers.fill("You have {items} in {place}", { items: "2 items" }), "You have 2 items in {place}");
  assert.equal(helpers.fill(undefined, {}), "");
  assert.equal(helpers.fill("{toString}", {}), "{toString}");
});

test("matchesPage: empty list means all pages, otherwise the type must be listed", () => {
  for (const pages of [[], undefined, null, "product"]) {
    assert.equal(helpers.matchesPage(pages, "cart"), true, String(pages));
  }
  assert.equal(helpers.matchesPage(["product"], "product"), true);
  assert.equal(helpers.matchesPage(["product"], "index"), false);
  assert.equal(helpers.matchesPage(["index", "collection"], "collection"), true);
  assert.equal(helpers.matchesPage(["index"], "list-collections"), false);
  assert.equal(helpers.matchesPage(["index"], ""), false);
});

test("selectHandles de-duplicates, skips the current product and caps the count", () => {
  assert.deepEqual(plain(helpers.selectHandles(["a", "b", "a", "c"], "", 5)), ["a", "b", "c"]);
  assert.deepEqual(plain(helpers.selectHandles(["a", "b", "c"], "b", 5)), ["a", "c"]);
  assert.deepEqual(plain(helpers.selectHandles(["a", "b", "c", "d", "e", "f", "g"], "", 5)), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(plain(helpers.selectHandles(["a", "b", "c", "d", "e", "f", "g"])), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(plain(helpers.selectHandles(["a", "b", "c"], "a", 2)), ["b", "c"]);
  assert.deepEqual(plain(helpers.selectHandles(["", null, 5, "ok"], "", 5)), ["ok"]);
  assert.deepEqual(plain(helpers.selectHandles(undefined, "", 5)), []);
});

test("isProductUsable needs an available product with a title", () => {
  assert.equal(helpers.isProductUsable(product()), true);
  assert.equal(helpers.isProductUsable(product({ available: false })), false);
  assert.equal(helpers.isProductUsable(product({ available: "true" })), false);
  assert.equal(helpers.isProductUsable(product({ title: "" })), false);
  for (const bad of [null, undefined, "x", 5, {}]) {
    assert.equal(helpers.isProductUsable(bad), false, String(bad));
  }
});

test("formatPrice formats cents and refuses bad input", () => {
  assert.equal(helpers.formatPrice(4500, "USD", "en-US"), "$45");
  assert.equal(helpers.formatPrice(4599, "USD", "en-US"), "$45.99");
  assert.equal(helpers.formatPrice(0, "USD", "en-US"), "$0");
  for (const [cents, currency] of [[NaN, "USD"], [-1, "USD"], ["45", "USD"], [100, ""], [undefined, "USD"]]) {
    assert.equal(helpers.formatPrice(cents, currency, "en-US"), "", `${cents} ${currency}`);
  }
  // An unknown currency code falls back to a plain amount instead of throwing.
  assert.equal(helpers.formatPrice(1000, "NOTACURRENCY", "en-US"), "NOTACURRENCY 10.00");
});

const campaign = { id: "c1", message: "New arrivals", discountCode: "SAVE10" };
const context = { shopCurrency: "USD", activeCurrency: "USD", locale: "en-US" };

test("buildRoundItems makes one popup per usable product, in order", () => {
  const items = plain(helpers.buildRoundItems(
    campaign,
    [product(), product({ title: "Sold out", available: false }), product({ title: "Wool Scarf", price: 2999, url: "/products/wool-scarf", featured_image: null })],
    context,
  ));
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    title: "New arrivals", text: "Linen Shirt", subtext: "$45",
    image: "https://cdn.shopify.com/s/files/shirt.jpg", icon: "✨",
    code: "Use code SAVE10", buttonText: "Shop now", buttonUrl: "/products/linen-shirt",
  });
  assert.equal(items[1].text, "Wool Scarf");
  assert.equal(items[1].subtext, "$29.99");
  assert.equal(items[1].image, "");
});

test("buildRoundItems hides the price when currencies differ or are unknown", () => {
  for (const ctx of [
    { shopCurrency: "USD", activeCurrency: "EUR" },
    { shopCurrency: "USD", activeCurrency: "" },
    { shopCurrency: "", activeCurrency: "" },
    undefined,
  ]) {
    assert.equal(helpers.buildRoundItems(campaign, [product()], ctx)[0].subtext, "", JSON.stringify(ctx));
  }
});

test("buildRoundItems shows no code line without a code and rejects unsafe URLs", () => {
  const [plainItem] = helpers.buildRoundItems({ message: "Hi" }, [product()], context);
  assert.equal(plainItem.code, "");

  const [unsafe] = helpers.buildRoundItems(
    campaign,
    [product({ url: "javascript:alert(1)", featured_image: "http://insecure.example/a.jpg" })],
    context,
  );
  assert.equal(unsafe.buttonUrl, "");
  assert.equal(unsafe.image, "");
});

test("buildRoundItems returns nothing for no usable products or bad input", () => {
  assert.deepEqual(plain(helpers.buildRoundItems(campaign, [], context)), []);
  assert.deepEqual(plain(helpers.buildRoundItems(campaign, [null, { available: false, title: "x" }], context)), []);
  assert.deepEqual(plain(helpers.buildRoundItems(campaign, undefined, context)), []);
  assert.deepEqual(plain(helpers.buildRoundItems(undefined, [product()], context)).map((item) => item.title), [""]);
});
