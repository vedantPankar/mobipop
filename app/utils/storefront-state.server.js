import { loadActiveCampaigns } from "./campaigns.server.js";
import { DEFAULT_TEMPLATE_ID, isValidTemplateId } from "./popup-templates.js";
import { parseStoredAppearance } from "./popup-appearance.js";
import { parseStoredTriggers, toStorefrontConfig } from "./popup-triggers.js";

// Everything the storefront popup needs, for one shop. `db` is injected so this
// can be tested without a real database.
//
// Merchant-authored settings and public product handles only: no visitor,
// customer or order data other than the generic latest purchase.
export async function loadStorefrontState(db, shop, now = Date.now()) {
  const settings = await db.shopSettings.findUnique({
    where: { shop },
    select: { popupTemplate: true, triggers: true, appearance: true },
  });

  const template = isValidTemplateId(settings?.popupTemplate)
    ? settings.popupTemplate
    : DEFAULT_TEMPLATE_ID;
  const appearance = parseStoredAppearance(settings?.appearance);
  const triggers = toStorefrontConfig(parseStoredTriggers(settings?.triggers));

  // Only real purchases are ever returned, and only when that trigger is on.
  const purchase = triggers.purchases.enabled
    ? await db.purchase.findFirst({
        where: { shop },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          productName: true,
          productImage: true,
          quantity: true,
          createdAt: true,
        },
      })
    : null;

  // A problem with campaigns must never take down purchases or other triggers.
  let campaigns = [];

  try {
    campaigns = await loadActiveCampaigns(db, shop, now);
  } catch {
    console.error("Failed to load campaigns for the storefront.");
  }

  return { purchase, template, triggers, campaigns, appearance };
}
