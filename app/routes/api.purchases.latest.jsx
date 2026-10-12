import { authenticate } from "../shopify.server";
import db from "../db.server";
import { DEFAULT_TEMPLATE_ID } from "../utils/popup-templates";
import { loadStorefrontState } from "../utils/storefront-state.server";
import { isValidEventType } from "../utils/dashboard-stats";
import { recordPopupEvent } from "../utils/dashboard-stats.server";

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

export async function loader({ request }) {
  // Verifies the App Proxy signature (throws a 400 for unsigned/forged
  // requests), so the shop below comes from Shopify and not from the caller.
  const { session } = await authenticate.public.appProxy(request);

  if (!session) {
    return jsonResponse({
      purchase: null,
      template: DEFAULT_TEMPLATE_ID,
      triggers: { purchases: { enabled: true } },
      campaigns: [],
      appearance: {},
    });
  }

  try {
    return jsonResponse(await loadStorefrontState(db, session.shop));
  } catch (error) {
    console.error("Failed to load latest purchase:", error.message);
    return jsonResponse({ error: "Internal error" }, 500);
  }
}

// Anonymous popup counters ("shown" / "click"). The body carries only the
// event type; the shop comes from the verified App Proxy signature.
export async function action({ request }) {
  const { session } = await authenticate.public.appProxy(request);

  if (!session) {
    return jsonResponse({ ok: false }, 200);
  }

  let type;
  let campaignId = null;

  try {
    ({ type, campaignId } = await request.json());
  } catch (error) {
    return jsonResponse({ error: "Invalid event" }, 400);
  }

  if (!isValidEventType(type)) {
    return jsonResponse({ error: "Invalid event" }, 400);
  }

  try {
    // Campaign ids are opaque ids; anything else is ignored.
    const safeCampaignId =
      typeof campaignId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(campaignId)
        ? campaignId
        : null;

    await recordPopupEvent(db, session.shop, type, Date.now(), safeCampaignId);
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error("Failed to record popup event:", error.message);
    return jsonResponse({ error: "Internal error" }, 500);
  }
}
