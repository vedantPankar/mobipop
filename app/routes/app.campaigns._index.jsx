import { useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  MAX_CAMPAIGNS_PER_SHOP,
  campaignToFormValues,
  getCampaignStatus,
  parseProducts,
} from "../utils/campaigns";
import {
  deleteCampaign,
  listCampaigns,
  setCampaignActive,
} from "../utils/campaigns.server";
import { flag } from "../utils/web-components";
import { CAMPAIGNS_CSS, CampaignStatCards, CampaignsTable } from "../components/CampaignsList";
import { DASHBOARD_CSS } from "../components/dashboard/sections";
import { describeSchedule } from "../utils/campaigns-list";
import { loadCampaignStats } from "../utils/dashboard-stats.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const now = Date.now();

  try {
    const campaigns = await listCampaigns(db, session.shop);

    // Counters are a bonus: the list still loads without them.
    let eventStats = {};

    try {
      eventStats = await loadCampaignStats(db, session.shop);
    } catch {
      console.error("Failed to load campaign stats.");
    }

    return {
      failed: false,
      limit: MAX_CAMPAIGNS_PER_SHOP,
      campaigns: campaigns.map((campaign) => {
        const form = campaignToFormValues(campaign);
        const status = getCampaignStatus(campaign, now);

        const products = parseProducts(campaign.products);

        return {
          id: campaign.id,
          name: campaign.name,
          message: campaign.message,
          active: campaign.active,
          status,
          schedule: describeSchedule(form),
          productCount: products.length,
          image: products.find((product) => product.image)?.image ?? null,
          createdAt: new Date(campaign.createdAt).getTime(),
          stats: eventStats[campaign.id] ?? { shown: 0, clicks: 0 },
        };
      }),
    };
  } catch {
    console.error("Failed to load campaigns.");
    return { failed: true, limit: MAX_CAMPAIGNS_PER_SHOP, campaigns: [] };
  }
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = String(formData.get("intent") ?? "");
  const id = String(formData.get("id") ?? "");

  try {
    let changed = false;

    if (intent === "delete") {
      changed = await deleteCampaign(db, session.shop, id);
    } else if (intent === "pause" || intent === "resume") {
      changed = await setCampaignActive(db, session.shop, id, intent === "resume");
    } else {
      return { ok: false, error: "Unknown action." };
    }

    return changed ? { ok: true, intent } : { ok: false, error: "Campaign not found." };
  } catch {
    console.error("Failed to update campaign.");
    return { ok: false, error: "The change couldn't be saved. Please try again." };
  }
};

export default function Campaigns() {
  const { campaigns, failed, limit } = useLoaderData();
  const fetcher = useFetcher();
  const atLimit = campaigns.length >= limit;

  const submit = (intent, id) => fetcher.submit({ intent, id }, { method: "post" });

  const confirmDelete = (campaign) => {
    if (window.confirm(`Delete "${campaign.name}"? This can't be undone.`)) {
      submit("delete", campaign.id);
    }
  };

  const onAction = (intent, campaign) =>
    intent === "delete" ? confirmDelete(campaign) : submit(intent, campaign.id);

  return (
    <s-page heading="Campaigns">
      <s-button
        slot="primary-action"
        variant="primary"
        href="/app/campaigns/new"
        disabled={flag(atLimit)}
      >
        Create campaign
      </s-button>

      {fetcher.data && !fetcher.data.ok ? (
        <s-banner tone="critical">{fetcher.data.error}</s-banner>
      ) : null}
      {failed ? (
        <s-banner tone="critical">
          Campaigns couldn&apos;t be loaded. Please try again.
        </s-banner>
      ) : null}
      {atLimit ? (
        <s-banner tone="warning">
          You have reached the limit of {limit} campaigns. Delete one to create
          another.
        </s-banner>
      ) : null}

      <style>{DASHBOARD_CSS + CAMPAIGNS_CSS}</style>
      <div className="spd">
        <span className="spd-sub">
          Create and manage product campaigns for your MOBIPOP popups.
        </span>
        <CampaignStatCards campaigns={campaigns} />
        {campaigns.length === 0 && !failed ? (
          <div className="spd-card spd-empty">
            <strong>No campaigns yet</strong>
            <div>Create a campaign, choose its products, and they will appear as popups on your storefront.</div>
          </div>
        ) : (
          <CampaignsTable campaigns={campaigns} onAction={onAction} />
        )}
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
