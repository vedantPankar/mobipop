import assert from "node:assert/strict";
import test from "node:test";
import { duplicateName, summarizeCampaign } from "../app/utils/campaign-summary.js";

const base = {
  name: "New Arrivals",
  active: true,
  startDate: "2026-10-01",
  endDate: "2026-10-31",
  pages: ["index", "product", "collection"],
  discountCode: "NEW10",
  delay: 10,
  duration: 8,
  cooldown: 1440,
  maxPerSession: 1,
  products: [{ id: "1" }, { id: "2" }],
};

test("summarizeCampaign describes the form values", () => {
  const rows = Object.fromEntries(summarizeCampaign(base).map((row) => [row.label, row.value]));
  assert.equal(rows.Status, "Active");
  assert.equal(rows.Products, "2");
  assert.equal(rows.Schedule, "1 Oct – 31 Oct");
  assert.equal(rows.Pages, "Home, Product, Collection");
  assert.equal(rows["Discount code"], "NEW10");
  assert.equal(rows["Delay before showing"], "10 seconds");
  assert.equal(rows["Display duration"], "8 seconds");
  assert.equal(rows.Cooldown, "1440 minutes");
  assert.equal(rows["Maximum rounds"], "1 per visit");
});

test("summarizeCampaign handles paused, draft, all pages and no discount", () => {
  const rows = (form) => Object.fromEntries(summarizeCampaign(form).map((row) => [row.label, row.value]));
  assert.equal(rows({ ...base, active: false }).Status, "Paused");
  assert.equal(rows({ ...base, products: [] }).Status, "Draft");
  assert.equal(rows({ ...base, pages: [] }).Pages, "All pages");
  assert.equal(rows({ ...base, discountCode: "" })["Discount code"], "—");
  assert.equal(rows({ ...base, maxPerSession: 3 })["Maximum rounds"], "3 per visit");
  assert.equal(rows({ ...base, delay: 1 })["Delay before showing"], "1 second");
});

test("duplicateName prefixes Copy of and respects the name limit", () => {
  assert.equal(duplicateName("Sale", 80), "Copy of Sale");
  assert.equal(duplicateName("x".repeat(80), 80).length, 80);
});
