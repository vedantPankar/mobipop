import { useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import {
  AppearanceCard,
  DESIGN_CSS,
  DesignPicker,
  LivePreview,
  PreviewMessageCard,
} from "../components/DesignParts";
import { CAMPAIGNS_CSS } from "../components/CampaignsList";
import { EDITOR_CSS } from "../components/CampaignEditorParts";
import { SETTINGS_CSS } from "../components/TriggerSettings";
import { DASHBOARD_CSS } from "../components/dashboard/sections";
import {
  APPEARANCE_DEFAULTS,
  normalizeAppearance,
  parseStoredAppearance,
} from "../utils/popup-appearance";
import {
  DEFAULT_TEMPLATE_ID,
  isValidTemplateId,
} from "../utils/popup-templates";
import { getThemeEditorUrl } from "../utils/theme-editor.server";
import { flag } from "../utils/web-components";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);

  let templateId = DEFAULT_TEMPLATE_ID;
  let appearance = {};

  try {
    const settings = await db.shopSettings.findUnique({
      where: { shop: session.shop },
      select: { popupTemplate: true, appearance: true },
    });

    appearance = parseStoredAppearance(settings?.appearance);

    if (isValidTemplateId(settings?.popupTemplate)) {
      templateId = settings.popupTemplate;
    }
  } catch (error) {
    console.error("Failed to load popup template:", error.message);
  }

  return { templateId, appearance, themeEditorUrl: getThemeEditorUrl(session.shop) };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const template = formData.get("template");

  if (typeof template !== "string" || !isValidTemplateId(template)) {
    return { ok: false, error: "Choose a valid design." };
  }

  let appearance = {};

  try {
    appearance = normalizeAppearance(JSON.parse(String(formData.get("appearance") ?? "{}")));
  } catch {
    return { ok: false, error: "The appearance settings could not be read." };
  }

  try {
    const json = JSON.stringify(appearance);

    await db.shopSettings.upsert({
      where: { shop: session.shop },
      update: { popupTemplate: template, appearance: json },
      create: { shop: session.shop, popupTemplate: template, appearance: json },
    });
  } catch (error) {
    console.error("Failed to save popup template:", error.message);
    return { ok: false, error: "The design couldn't be saved. Please try again." };
  }

  return { ok: true, template, appearance };
};

export default function Design() {
  const { templateId: savedTemplateId, appearance: savedAppearance, themeEditorUrl } = useLoaderData();
  const fetcher = useFetcher();
  const [selectedId, setSelectedId] = useState(savedTemplateId);
  const [appearance, setAppearance] = useState(savedAppearance);

  const isSaving = fetcher.state !== "idle";
  const saved = fetcher.data?.ok
    ? { template: fetcher.data.template, appearance: fetcher.data.appearance }
    : { template: savedTemplateId, appearance: savedAppearance };
  const hasChanges =
    selectedId !== saved.template ||
    JSON.stringify(normalizeAppearance(appearance)) !== JSON.stringify(saved.appearance);

  // Fields show raw input while typing; previews only use valid values.
  const view = { ...APPEARANCE_DEFAULTS, ...appearance };
  const previewView = { ...APPEARANCE_DEFAULTS, ...normalizeAppearance(appearance) };

  const save = () =>
    fetcher.submit(
      { template: selectedId, appearance: JSON.stringify(normalizeAppearance(appearance)) },
      { method: "post" },
    );

  return (
    <s-page heading="Design">
      <s-button
        slot="primary-action"
        variant="primary"
        loading={flag(isSaving)}
        disabled={flag(!hasChanges || isSaving)}
        onClick={save}
      >
        Save design
      </s-button>
      <s-button slot="secondary-actions" href={themeEditorUrl} target="_blank">
        Customize in Theme Editor
      </s-button>

      {fetcher.data?.ok && !hasChanges ? (
        <s-banner tone="success" dismissible>
          Design saved. It will appear on your storefront the next time the
          popup checks for purchases.
        </s-banner>
      ) : null}
      {fetcher.data && !fetcher.data.ok ? (
        <s-banner tone="critical">{fetcher.data.error}</s-banner>
      ) : null}

      <style>{DASHBOARD_CSS + SETTINGS_CSS + CAMPAIGNS_CSS + EDITOR_CSS + DESIGN_CSS}</style>
      <div className="spd">
        <span className="spd-sub">
          Choose a popup design and customize its appearance to match your brand.
        </span>
        <div className="spg-layout">
          <div className="spg-col">
            <DesignPicker selectedId={selectedId} onSelect={setSelectedId} />
          </div>
          <div className="spg-col">
            <LivePreview templateId={selectedId} view={previewView} />
            <AppearanceCard
              view={view}
              templateId={selectedId}
              hasOverrides={Object.keys(appearance).length > 0}
              onChange={(key, value) => setAppearance((current) => ({ ...current, [key]: value }))}
              onReset={() => setAppearance({})}
            />
            <PreviewMessageCard templateId={selectedId} view={previewView} />
          </div>
        </div>
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
