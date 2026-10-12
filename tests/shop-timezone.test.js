import assert from "node:assert/strict";
import test from "node:test";
import { getShopTimeZone } from "../app/utils/shop-timezone.server.js";

const adminReturning = (result) => ({ graphql: async () => ({ json: async () => result }) });

async function silently(fn) {
  const original = console.error;
  const lines = [];
  console.error = (...args) => lines.push(args.join(" "));
  try {
    return { value: await fn(), lines };
  } finally {
    console.error = original;
  }
}

test("returns the shop's IANA time zone", async () => {
  assert.equal(
    await getShopTimeZone(adminReturning({ data: { shop: { ianaTimezone: "Asia/Kolkata" } } })),
    "Asia/Kolkata",
  );
});

test("returns null for missing, invalid or error responses", async () => {
  for (const result of [
    { data: { shop: { ianaTimezone: "Not/AZone" } } },
    { data: { shop: { ianaTimezone: null } } },
    { data: { shop: null } },
    { errors: [{ message: "boom" }] },
    {},
  ]) {
    assert.equal(await getShopTimeZone(adminReturning(result)), null);
  }
});

test("returns null and logs only a static message when the request throws", async () => {
  const admin = { graphql: async () => { throw new Error("secret detail for test-shop.myshopify.com"); } };
  const { value, lines } = await silently(() => getShopTimeZone(admin));
  assert.equal(value, null);
  assert.deepEqual(lines, ["Could not read the store time zone."]);
});
