import { useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { SETTINGS_CSS, TriggerSettings } from "../components/TriggerSettings";
import { DASHBOARD_CSS } from "../components/dashboard/sections";
import { DEFAULT_TEMPLATE_ID, isValidTemplateId } from "../utils/popup-templates";
import {
  getDefaultTriggers,
  normalizeTriggers,
  parseStoredTriggers,
} from "../utils/popup-triggers";
import { getThemeEditorUrl } from "../utils/theme-editor.server";
import { flag } from "../utils/web-components";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);

  let triggers = getDefaultTriggers();
  let templateId = DEFAULT_TEMPLATE_ID;

  try {
    const settings = await db.shopSettings.findUnique({
      where: { shop: session.shop },
      select: { triggers: true, popupTemplate: true },
    });

    if (settings) {
      triggers = parseStoredTriggers(settings.triggers);

      if (isValidTemplateId(settings.popupTemplate)) {
        templateId = settings.popupTemplate;
      }
    }
  } catch (error) {
    console.error("Failed to load popup triggers:", error.message);
  }

  return { themeEditorUrl: getThemeEditorUrl(session.shop), triggers, templateId };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const raw = formData.get("triggers");

  let triggers;

  try {
    triggers = normalizeTriggers(JSON.parse(String(raw)));
  } catch {
    return { ok: false, error: "The settings could not be read." };
  }

  try {
    const json = JSON.stringify(triggers);

    await db.shopSettings.upsert({
      where: { shop: session.shop },
      update: { triggers: json },
      create: { shop: session.shop, triggers: json },
    });
  } catch (error) {
    console.error("Failed to save popup triggers:", error.message);
    return { ok: false, error: "The settings couldn't be saved. Please try again." };
  }

  return { ok: true, triggers };
};

export default function Settings() {
  const { themeEditorUrl, triggers: savedTriggers, templateId } = useLoaderData();
  const fetcher = useFetcher();
  const [triggers, setTriggers] = useState(savedTriggers);

  const isSaving = fetcher.state !== "idle";

  const save = () =>
    fetcher.submit({ triggers: JSON.stringify(triggers) }, { method: "post" });

  return (
    <s-page heading="Popup settings">
      <s-button
        slot="primary-action"
        variant="primary"
        loading={flag(isSaving)}
        disabled={flag(isSaving)}
        onClick={save}
      >
        Save popup triggers
      </s-button>
      <s-button slot="secondary-actions" href={themeEditorUrl} target="_blank">
        Customize in Theme Editor
      </s-button>

      {fetcher.data?.ok ? (
        <s-banner tone="success" dismissible>
          Popup triggers saved. Your storefront picks up changes on its next
          check.
        </s-banner>
      ) : null}
      {fetcher.data && !fetcher.data.ok ? (
        <s-banner tone="critical">{fetcher.data.error}</s-banner>
      ) : null}

      <style>{DASHBOARD_CSS + SETTINGS_CSS}</style>
      <div className="spd">
        <span className="spd-sub">
          Configure which popups appear on your storefront and how they behave.
        </span>
        <TriggerSettings
          value={triggers}
          onChange={setTriggers}
          themeEditorUrl={themeEditorUrl}
          templateId={templateId}
        />
      </div>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
