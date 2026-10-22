import { authenticate } from "../shopify.server";
import db from "../db.server";

// Mandatory privacy webhooks. MOBIPOP stores no customer personal data
// (purchases hold only order/product ids, product name/image and quantity),
// so the customer topics have nothing to return or erase. shop/redact is sent
// 48 hours after uninstall and removes everything stored for the shop.
export const action = async ({ request }) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  if (topic.toUpperCase().replace("/", "_") === "SHOP_REDACT") {
    await db.$transaction([
      db.session.deleteMany({ where: { shop } }),
      db.purchase.deleteMany({ where: { shop } }),
      db.shopSettings.deleteMany({ where: { shop } }),
      db.campaign.deleteMany({ where: { shop } }),
      db.popupEvent.deleteMany({ where: { shop } }),
    ]);
  }

  return new Response();
};
