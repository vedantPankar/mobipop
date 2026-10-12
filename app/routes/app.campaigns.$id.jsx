import { useState } from "react";
import { redirect, useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { CampaignProductList } from "../components/CampaignProductList";
import {
  EDITOR_CSS,
  EditorCard,
  PreviewPanel,
  SummaryCard,
  TipCard,
} from "../components/CampaignEditorParts";
import { CAMPAIGNS_CSS } from "../components/CampaignsList";
import { SETTINGS_CSS } from "../components/TriggerSettings";
import { DASHBOARD_CSS } from "../components/dashboard/sections";
import { duplicateName } from "../utils/campaign-summary";
import {
  DISCOUNT_CODE_MAX,
  MAX_CAMPAIGNS_PER_SHOP,
  MAX_PRODUCTS_PER_CAMPAIGN,
  MESSAGE_MAX,
  NAME_MAX,
  campaignToFormValues,
  mapPickerProduct,
  normalizeCampaignInput,
} from "../utils/campaigns";
import {
  createCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
} from "../utils/campaigns.server";
import { getShopTimeZone } from "../utils/shop-timezone.server";
import { flag } from "../utils/web-components";

const NEW_CAMPAIGN = {
  name: "",
  message: "New arrivals",
  active: true,
  startDate: "",
  endDate: "",
  timezone: "",
  discountCode: "",
  pages: [],
  delay: 10,
  duration: 8,
  cooldown: 1440,
  maxPerSession: 1,
  products: [],
};

const PAGE_OPTIONS = [
  { value: "index", label: "Home page" },
  { value: "product", label: "Product pages" },
  { value: "collection", label: "Collection pages" },
];

export const loader = async ({ request, params }) => {
  const { session, admin } = await authenticate.admin(request);
  const isNew = params.id === "new";
  const storeTimezone = await getShopTimeZone(admin);

  if (isNew) {
    const count = (await listCampaigns(db, session.shop)).length;

    return {
      isNew,
      values: NEW_CAMPAIGN,
      storeTimezone,
      atLimit: count >= MAX_CAMPAIGNS_PER_SHOP,
    };
  }

  const campaign = await getCampaign(db, session.shop, params.id);

  if (!campaign) {
    throw new Response("Campaign not found", { status: 404 });
  }

  return {
    isNew,
    values: campaignToFormValues(campaign),
    storeTimezone,
    atLimit: false,
  };
};

// Copies a campaign as a paused "Copy of ..." and opens the copy.
async function duplicate(shop, id, admin) {
  const source = await getCampaign(db, shop, id);

  if (!source) {
    throw new Response("Campaign not found", { status: 404 });
  }

  const values = campaignToFormValues(source);
  const timezone = values.timezone || (await getShopTimeZone(admin));
  const result = normalizeCampaignInput(
    { ...values, name: duplicateName(values.name, NAME_MAX), active: false },
    { timezone },
  );

  if (!result.ok) {
    return { ok: false, error: "The campaign couldn't be duplicated." };
  }

  try {
    const created = await createCampaign(db, shop, result.value);

    if (!created.ok) {
      return {
        ok: false,
        error: `You have reached the limit of ${MAX_CAMPAIGNS_PER_SHOP} campaigns.`,
      };
    }

    return redirect(`/app/campaigns/${created.campaign.id}`);
  } catch {
    console.error("Failed to duplicate campaign.");
    return { ok: false, error: "The campaign couldn't be duplicated. Please try again." };
  }
}

export const action = async ({ request, params }) => {
  const { session, admin } = await authenticate.admin(request);
  const formData = await request.formData();

  if (formData.get("intent") === "duplicate" && params.id !== "new") {
    return duplicate(session.shop, params.id, admin);
  }

  let payload;

  try {
    payload = JSON.parse(String(formData.get("payload")));
  } catch {
    return { ok: false, error: "The form could not be read. Please try again." };
  }

  const timezone = await getShopTimeZone(admin);
  const result = normalizeCampaignInput(payload, { timezone });

  if (!result.ok) {
    return { ok: false, errors: result.errors, error: "Fix the highlighted fields and save again." };
  }

  try {
    if (params.id === "new") {
      const created = await createCampaign(db, session.shop, result.value);

      if (!created.ok) {
        return {
          ok: false,
          error: `You have reached the limit of ${MAX_CAMPAIGNS_PER_SHOP} campaigns.`,
        };
      }
    } else {
      const updated = await updateCampaign(db, session.shop, params.id, result.value);

      if (!updated) {
        throw new Response("Campaign not found", { status: 404 });
      }
    }
  } catch (thrown) {
    if (thrown instanceof Response) {
      throw thrown;
    }

    console.error("Failed to save campaign.");
    return { ok: false, error: "The campaign couldn't be saved. Please try again." };
  }

  return redirect("/app/campaigns");
};

export default function CampaignForm() {
  const { isNew, values, storeTimezone, atLimit } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();
  const [form, setForm] = useState(values);

  const errors = fetcher.data?.errors ?? {};
  const isSaving = fetcher.state !== "idle";
  const hasDates = Boolean(form.startDate || form.endDate);
  const zoneChanged = Boolean(values.timezone && storeTimezone && values.timezone !== storeTimezone);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const togglePage = (page, checked) =>
    update(
      "pages",
      checked ? [...new Set([...form.pages, page])] : form.pages.filter((item) => item !== page),
    );

  const selectProducts = async () => {
    const selected = await shopify.resourcePicker({
      type: "product",
      action: "select",
      multiple: MAX_PRODUCTS_PER_CAMPAIGN,
      selectionIds: form.products.map(({ id }) => ({ id })),
      filter: { variants: false, hidden: false, draft: false, archived: false },
    });

    // Closing the picker without confirming returns undefined: keep the list.
    if (selected) {
      update("products", selected.map(mapPickerProduct).filter(Boolean));
    }
  };

  const save = () => fetcher.submit({ payload: JSON.stringify(form) }, { method: "post" });

  const duplicateCampaign = () => fetcher.submit({ intent: "duplicate" }, { method: "post" });

  const scrollToPreview = () =>
    document.getElementById("campaign-preview")?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <s-page heading={isNew ? "Create campaign" : "Edit campaign"}>
      <s-button slot="breadcrumb-actions" href="/app/campaigns">
        Campaigns
      </s-button>
      {isNew ? null : (
        <s-button slot="secondary-actions" onClick={duplicateCampaign} disabled={flag(isSaving)}>
          Duplicate
        </s-button>
      )}
      <s-button slot="secondary-actions" onClick={scrollToPreview}>
        Preview
      </s-button>
      <s-button
        slot="primary-action"
        variant="primary"
        loading={flag(isSaving)}
        disabled={flag(isSaving || atLimit)}
        onClick={save}
      >
        Save campaign
      </s-button>

      {atLimit ? (
        <s-banner tone="warning">
          You have reached the limit of {MAX_CAMPAIGNS_PER_SHOP} campaigns. Delete one to create another.
        </s-banner>
      ) : null}
      {fetcher.data && !fetcher.data.ok && fetcher.data.error ? (
        <s-banner tone="critical">{fetcher.data.error}</s-banner>
      ) : null}

      <style>{DASHBOARD_CSS + SETTINGS_CSS + CAMPAIGNS_CSS + EDITOR_CSS}</style>
      <div className="spd">
        <span className="spd-sub">
          {isNew
            ? "Create a product campaign, select products and configure when it appears."
            : "Update your campaign details, select products and configure when it appears."}
        </span>
        <div className="spe-layout">
          <div className="spe-col">
      <EditorCard icon="▢" title="Campaign details">
        <s-stack direction="block" gap="base">
          <s-text-field
            label="Campaign name"
            details="Only you see this name."
            value={form.name}
            maxLength={NAME_MAX}
            error={errors.name}
            onInput={(event) => update("name", event.currentTarget.value)}
          />
          <s-text-field
            label="Popup message"
            details="Shown above each product, for example &quot;New arrivals&quot;."
            value={form.message}
            maxLength={MESSAGE_MAX}
            error={errors.message}
            onInput={(event) => update("message", event.currentTarget.value)}
          />
          <s-switch
            label="Active"
            checked={flag(form.active)}
            onInput={(event) => update("active", event.currentTarget.checked)}
          />
        </s-stack>
      </EditorCard>

      <EditorCard icon="🛍️" title="Products">
        <s-stack direction="block" gap="base">
          <s-stack direction="inline" gap="base" alignItems="center" justifyContent="space-between">
            <s-paragraph>
              Choose up to {MAX_PRODUCTS_PER_CAMPAIGN} products. The popup shows each
              available product in turn with its live image and price.
            </s-paragraph>
            <s-stack direction="inline" gap="base" alignItems="center">
              <s-text color="subdued">
                {form.products.length} of {MAX_PRODUCTS_PER_CAMPAIGN} selected
              </s-text>
              <s-button onClick={selectProducts}>Select products</s-button>
            </s-stack>
          </s-stack>
          {errors.products ? <s-banner tone="critical">{errors.products}</s-banner> : null}
          <CampaignProductList
            products={form.products}
            onAdd={selectProducts}
            onRemove={(id) =>
              update("products", form.products.filter((product) => product.id !== id))
            }
          />
        </s-stack>
      </EditorCard>

      <EditorCard icon="🗓️" title="Schedule">
        <s-stack direction="block" gap="base">
          {storeTimezone ? (
            <s-paragraph>
              Dates use your store time zone: <strong>{storeTimezone}</strong>. A
              campaign starts at 00:00 on the start date and runs through the end
              of the end date.
            </s-paragraph>
          ) : (
            <s-banner tone="warning">
              Your store&apos;s time zone couldn&apos;t be read, so dates can&apos;t be
              saved right now. Leave the dates empty or try again later.
            </s-banner>
          )}
          {zoneChanged ? (
            <s-banner tone="warning">
              These dates were set in {values.timezone}. Saving will apply them in
              your current store time zone, {storeTimezone}.
            </s-banner>
          ) : null}
          <s-stack direction="inline" gap="base">
            <s-date-field
              label="Start date (optional)"
              value={form.startDate}
              error={errors.startDate}
              onInput={(event) => update("startDate", event.currentTarget.value)}
            />
            <s-date-field
              label="End date (optional)"
              value={form.endDate}
              error={errors.endDate}
              onInput={(event) => update("endDate", event.currentTarget.value)}
            />
          </s-stack>
          {errors.timezone ? <s-banner tone="critical">{errors.timezone}</s-banner> : null}
          {hasDates ? null : (
            <s-text color="subdued">With no dates, the campaign is always on while it is active.</s-text>
          )}
        </s-stack>
      </EditorCard>

      <EditorCard icon="🖥️" title="Where and when it shows">
        <s-stack direction="block" gap="base">
          <s-stack direction="block" gap="small">
            <s-text>Pages</s-text>
            {PAGE_OPTIONS.map((option) => (
              <s-checkbox
                key={option.value}
                label={option.label}
                checked={flag(form.pages.includes(option.value))}
                onInput={(event) => togglePage(option.value, event.currentTarget.checked)}
              />
            ))}
            <s-text color="subdued">Leave all unchecked to show on every page.</s-text>
            {errors.pages ? <s-banner tone="critical">{errors.pages}</s-banner> : null}
          </s-stack>
          <s-text-field
            label="Discount code (optional)"
            details="Shown on each product popup. Create the code in Shopify Discounts first."
            value={form.discountCode}
            maxLength={DISCOUNT_CODE_MAX}
            error={errors.discountCode}
            onInput={(event) => update("discountCode", event.currentTarget.value)}
          />
          <s-grid gridTemplateColumns="repeat(2, 1fr)" gap="base">
            <s-number-field
              label="Delay before showing (seconds)"
              min={0}
              max={300}
              value={String(form.delay)}
              onInput={(event) => update("delay", event.currentTarget.value)}
            />
            <s-number-field
              label="Display duration per product (seconds)"
              min={3}
              max={30}
              value={String(form.duration)}
              onInput={(event) => update("duration", event.currentTarget.value)}
            />
            <s-number-field
              label="Cooldown between rounds (minutes)"
              min={0}
              max={1440}
              value={String(form.cooldown)}
              onInput={(event) => update("cooldown", event.currentTarget.value)}
            />
            <s-number-field
              label="Maximum rounds per visit"
              min={1}
              max={20}
              value={String(form.maxPerSession)}
              onInput={(event) => update("maxPerSession", event.currentTarget.value)}
            />
          </s-grid>
        </s-stack>
      </EditorCard>
          </div>
          <div className="spe-col">
            <PreviewPanel form={form} />
            <TipCard />
            <SummaryCard form={form} />
          </div>
        </div>
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
