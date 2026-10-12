import assert from "node:assert/strict";
import test from "node:test";
import {
  countByTab,
  describeSchedule,
  filterCampaigns,
  formatClickRate,
  sortCampaigns,
  tabForStatus,
} from "../app/utils/campaigns-list.js";

const rows = [
  { id: "a", name: "New Arrivals", message: "Show latest", status: "active", createdAt: 1 },
  { id: "b", name: "Snowboards", message: "All boards", status: "paused", createdAt: 3 },
  { id: "c", name: "Free Shipping", message: "Promote", status: "empty", createdAt: 2 },
  { id: "d", name: "Soon", message: "", status: "scheduled", createdAt: 4 },
];

test("tabForStatus maps statuses to tabs; scheduled and ended only show under all", () => {
  assert.equal(tabForStatus("active"), "active");
  assert.equal(tabForStatus("paused"), "paused");
  assert.equal(tabForStatus("empty"), "drafts");
  assert.equal(tabForStatus("scheduled"), null);
  assert.equal(tabForStatus("ended"), null);
});

test("countByTab counts totals and the share of total", () => {
  const counts = countByTab(rows);
  assert.deepEqual(
    { all: counts.all, active: counts.active, paused: counts.paused, drafts: counts.drafts },
    { all: 4, active: 1, paused: 1, drafts: 1 },
  );
  assert.equal(counts.share.active, 25);
  assert.equal(countByTab([]).share.active, 0);
  assert.equal(countByTab(new Array(8).fill(0).map((_, i) => ({ status: i < 5 ? "active" : "paused" }))).share.active, 62.5);
});

test("filterCampaigns applies the tab and a case-insensitive name/message search", () => {
  assert.deepEqual(filterCampaigns(rows, "all", "").map((r) => r.id), ["a", "b", "c", "d"]);
  assert.deepEqual(filterCampaigns(rows, "paused", "").map((r) => r.id), ["b"]);
  assert.deepEqual(filterCampaigns(rows, "all", "BOARDS").map((r) => r.id), ["b"]);
  assert.deepEqual(filterCampaigns(rows, "all", "promote").map((r) => r.id), ["c"]);
  assert.deepEqual(filterCampaigns(rows, "drafts", "snow").map((r) => r.id), []);
});

test("sortCampaigns sorts newest first or by name without mutating", () => {
  assert.deepEqual(sortCampaigns(rows, "newest").map((r) => r.id), ["d", "b", "c", "a"]);
  assert.deepEqual(sortCampaigns(rows, "name").map((r) => r.id), ["c", "a", "b", "d"]);
  assert.equal(rows[0].id, "a");
});

test("describeSchedule formats date ranges", () => {
  assert.equal(describeSchedule({ startDate: "", endDate: "" }), "Always on");
  assert.equal(describeSchedule({ startDate: "2026-10-01", endDate: "2026-10-31" }), "1 Oct – 31 Oct");
  assert.equal(describeSchedule({ startDate: "2026-10-01", endDate: "" }), "From 1 Oct");
  assert.equal(describeSchedule({ startDate: "", endDate: "2026-12-31" }), "Until 31 Dec");
});

test("formatClickRate shows a dash when there are no impressions", () => {
  assert.equal(formatClickRate(0, 0), "—");
  assert.equal(formatClickRate(320, 12340), "2.6%");
});
