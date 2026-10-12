import {
  MAX_CAMPAIGNS_PER_SHOP,
  toStorefrontCampaigns,
} from "./campaigns.js";

// Database access for campaigns, with `db` injected so it can be tested. Every
// query is scoped by `shop`: a campaign from another shop is never returned,
// changed or deleted.

const toRecord = (value) => ({
  ...value,
  pages: JSON.stringify(value.pages),
  products: JSON.stringify(value.products),
});

export function listCampaigns(db, shop) {
  return db.campaign.findMany({ where: { shop }, orderBy: { createdAt: "asc" } });
}

export function getCampaign(db, shop, id) {
  return db.campaign.findFirst({ where: { id, shop } });
}

// Returns { ok: true, campaign } or { ok: false, error: "limit" }.
export async function createCampaign(db, shop, value) {
  const count = await db.campaign.count({ where: { shop } });

  if (count >= MAX_CAMPAIGNS_PER_SHOP) {
    return { ok: false, error: "limit" };
  }

  const campaign = await db.campaign.create({ data: { shop, ...toRecord(value) } });

  return { ok: true, campaign };
}

// Returns the updated campaign, or null if it doesn't exist for this shop.
export async function updateCampaign(db, shop, id, value) {
  const { count } = await db.campaign.updateMany({
    where: { id, shop },
    data: toRecord(value),
  });

  return count > 0 ? getCampaign(db, shop, id) : null;
}

export async function setCampaignActive(db, shop, id, active) {
  const { count } = await db.campaign.updateMany({
    where: { id, shop },
    data: { active: Boolean(active) },
  });

  return count > 0;
}

export async function deleteCampaign(db, shop, id) {
  const { count } = await db.campaign.deleteMany({ where: { id, shop } });

  return count > 0;
}

// The campaigns the storefront may show right now (paused, scheduled, ended and
// empty campaigns are excluded).
export async function loadActiveCampaigns(db, shop, now = Date.now()) {
  const campaigns = await db.campaign.findMany({ where: { shop, active: true } });

  return toStorefrontCampaigns(campaigns, now);
}
