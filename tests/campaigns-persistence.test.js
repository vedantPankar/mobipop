import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { PrismaClient } from "@prisma/client";
import { MAX_CAMPAIGNS_PER_SHOP, normalizeCampaignInput } from "../app/utils/campaigns.js";
import {
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  loadActiveCampaigns,
  setCampaignActive,
  updateCampaign,
} from "../app/utils/campaigns.server.js";

// Real SQLite database built from the project's migrations.
const migrationsDir = new URL("../prisma/migrations/", import.meta.url);
let directory;
let db;

before(async () => {
  directory = mkdtempSync(join(tmpdir(), "campaigns-"));
  db = new PrismaClient({ datasources: { db: { url: `file:${join(directory, "test.sqlite")}` } } });

  const folders = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const folder of folders) {
    const sql = readFileSync(new URL(`${folder}/migration.sql`, migrationsDir), "utf8");
    const statements = sql
      .split(/;\s*(?:\n|$)/)
      .map((statement) => statement.replace(/^\s*--.*$/gm, "").trim())
      .filter(Boolean);

    for (const statement of statements) {
      await db.$executeRawUnsafe(statement);
    }
  }
});

after(async () => {
  await db?.$disconnect();
  rmSync(directory, { recursive: true, force: true });
});

const product = (n) => ({
  id: `gid://shopify/Product/${n}`, handle: `p-${n}`, title: `P ${n}`, image: "",
});
const input = (overrides = {}) => {
  const result = normalizeCampaignInput(
    { name: "Autumn", message: "New", active: true, products: [product(1), product(2)], ...overrides },
    { timezone: "America/New_York" },
  );
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  return result.value;
};

test("a new campaign persists with defaults and reads back correctly", async () => {
  const { ok, campaign } = await createCampaign(db, "a.myshopify.com", input());
  assert.equal(ok, true);
  const stored = await getCampaign(db, "a.myshopify.com", campaign.id);
  assert.equal(stored.name, "Autumn");
  assert.equal(stored.active, true);
  assert.equal(stored.startsAt, null);
  assert.equal(stored.timezone, "");
  assert.equal(stored.delay, 10);
  assert.equal(stored.cooldown, 1440);
  assert.deepEqual(JSON.parse(stored.products).map((p) => p.handle), ["p-1", "p-2"]);
  assert.equal(stored.pages, "[]");
});

test("saved dates are stored as the exact UTC instants with their time zone", async () => {
  const value = input({ startDate: "2026-10-10", endDate: "2026-10-12" });
  const { campaign } = await createCampaign(db, "dates.myshopify.com", value);
  const stored = await getCampaign(db, "dates.myshopify.com", campaign.id);
  assert.equal(stored.startsAt.toISOString(), "2026-10-10T04:00:00.000Z");
  assert.equal(stored.endsAt.toISOString(), "2026-10-13T04:00:00.000Z");
  assert.equal(stored.timezone, "America/New_York");
});

test("update changes fields; delete removes the campaign", async () => {
  const shop = "update.myshopify.com";
  const { campaign } = await createCampaign(db, shop, input());
  const updated = await updateCampaign(db, shop, campaign.id, input({ name: "Renamed", pages: ["product"], active: false }));
  assert.equal(updated.name, "Renamed");
  assert.equal(updated.pages, '["product"]');
  assert.equal(updated.active, false);

  assert.equal(await setCampaignActive(db, shop, campaign.id, true), true);
  assert.equal((await getCampaign(db, shop, campaign.id)).active, true);

  assert.equal(await deleteCampaign(db, shop, campaign.id), true);
  assert.equal(await getCampaign(db, shop, campaign.id), null);
  assert.equal(await deleteCampaign(db, shop, campaign.id), false);
});

test("campaigns are isolated per shop for read, update, delete and pause", async () => {
  const { campaign } = await createCampaign(db, "owner.myshopify.com", input());
  assert.equal(await getCampaign(db, "other.myshopify.com", campaign.id), null);
  assert.equal(await updateCampaign(db, "other.myshopify.com", campaign.id, input({ name: "Hacked" })), null);
  assert.equal(await setCampaignActive(db, "other.myshopify.com", campaign.id, false), false);
  assert.equal(await deleteCampaign(db, "other.myshopify.com", campaign.id), false);
  assert.equal((await getCampaign(db, "owner.myshopify.com", campaign.id)).name, "Autumn");
  assert.equal((await listCampaigns(db, "other.myshopify.com")).length, 0);
  assert.deepEqual(await loadActiveCampaigns(db, "other.myshopify.com"), []);
});

test("a shop cannot create more than the campaign limit", async () => {
  const shop = "limit.myshopify.com";
  for (let i = 0; i < MAX_CAMPAIGNS_PER_SHOP; i += 1) {
    assert.equal((await createCampaign(db, shop, input({ name: `C${i}` }))).ok, true);
  }
  assert.deepEqual(await createCampaign(db, shop, input({ name: "One too many" })), { ok: false, error: "limit" });
  assert.equal((await listCampaigns(db, shop)).length, MAX_CAMPAIGNS_PER_SHOP);
  // Another shop is not affected by this shop's count.
  assert.equal((await createCampaign(db, "free.myshopify.com", input())).ok, true);
});

test("loadActiveCampaigns returns only currently active campaigns with the storefront shape", async () => {
  const shop = "active.myshopify.com";
  const now = Date.parse("2026-10-10T12:00:00Z");
  await createCampaign(db, shop, input({ name: "live", discountCode: "SAVE10", pages: ["index"] }));
  await createCampaign(db, shop, input({ name: "paused", active: false }));
  await createCampaign(db, shop, input({ name: "future", startDate: "2026-12-01" }));
  await createCampaign(db, shop, input({ name: "past", startDate: "2026-01-01", endDate: "2026-01-31" }));
  await createCampaign(db, shop, input({ name: "empty", products: [] }));

  const active = await loadActiveCampaigns(db, shop, now);
  assert.equal(active.length, 1);
  assert.deepEqual(Object.keys(active[0]).sort(), [
    "cooldownMs", "delayMs", "discountCode", "durationMs", "handles", "id", "maxPerSession", "message", "pages",
  ]);
  assert.deepEqual(active[0].handles, ["p-1", "p-2"]);
  assert.deepEqual(active[0].pages, ["index"]);
  assert.equal(active[0].discountCode, "SAVE10");
});

test("corrupt stored JSON never breaks loading", async () => {
  const shop = "corrupt.myshopify.com";
  await db.campaign.create({
    data: { shop, name: "bad", message: "m", products: "{nope", pages: "also bad" },
  });
  assert.deepEqual(await loadActiveCampaigns(db, shop), []);
  assert.equal((await listCampaigns(db, shop)).length, 1);
});

test("the Campaign table has no visitor, customer or order columns", async () => {
  const columns = (await db.$queryRawUnsafe(`PRAGMA table_info("Campaign")`)).map((column) => column.name).sort();
  assert.deepEqual(columns, [
    "active", "cooldown", "createdAt", "delay", "discountCode", "duration", "endsAt", "id", "maxPerSession",
    "message", "name", "pages", "products", "shop", "startsAt", "timezone", "updatedAt",
  ]);
});
