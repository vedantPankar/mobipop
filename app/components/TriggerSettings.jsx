/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link } from "react-router";
import { MobipopPreview } from "./MobipopPreview";
import { TRIGGER_DEFINITIONS } from "../utils/popup-triggers";

function TriggerField({ field, value, onChange }) {
  const details = [field.unit ? `Unit: ${field.unit}` : null, field.help]
    .filter(Boolean)
    .join(". ");
  const common = {
    label: field.label,
    details: details || undefined,
    value: String(value ?? ""),
  };

  switch (field.type) {
    case "number":
      return (
        <s-number-field
          {...common}
          min={field.min}
          max={field.max}
          onInput={(event) => onChange(event.currentTarget.value)}
        />
      );
    case "date":
      return (
        <s-date-field
          {...common}
          onInput={(event) => onChange(event.currentTarget.value)}
        />
      );
    default:
      // Text and URL fields. URL values are validated again on the server.
      return (
        <s-text-field
          {...common}
          maxLength={field.maxLength ?? 500}
          onInput={(event) => onChange(event.currentTarget.value)}
        />
      );
  }
}

export const SETTINGS_CSS = `
.sps-layout { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:16px; align-items:start; }
@media (max-width:900px) { .sps-layout { grid-template-columns:1fr; } }
.sps-col { display:flex; flex-direction:column; gap:12px; min-width:0; }
.sps-banner { display:flex; gap:14px; align-items:center; padding:20px; border-radius:14px; background:linear-gradient(120deg,#e4f7ee 0%,#cdf0df 100%); }
.sps-banner h2 { margin:0 0 4px; font-size:20px; }
.sps-banner p { margin:0; color:#3b5448; font-size:14px; }
.sps-trigger { padding:0; overflow:hidden; }
.sps-trigger-head { display:flex; align-items:center; gap:14px; padding:14px 18px; }
.sps-trigger-main { flex:1; min-width:0; background:none; border:0; padding:0; text-align:left; font:inherit; color:inherit; cursor:pointer; }
.sps-trigger-title { font-weight:600; font-size:15px; }
.sps-icon-orange { background:#fdeadb !important; color:#d9640a !important; }
.sps-chev { background:none; border:0; cursor:pointer; color:var(--muted); font-size:20px; padding:4px 8px; transition:transform .15s; }
.sps-chev[aria-expanded="true"] { transform:rotate(90deg); }
.sps-switch { position:relative; flex:none; width:48px; height:28px; border-radius:999px; border:0; cursor:pointer; background:#c9d3ce; transition:background .15s; }
.sps-switch::after { content:""; position:absolute; top:3px; left:3px; width:22px; height:22px; border-radius:50%; background:#fff; transition:transform .15s; box-shadow:0 1px 2px rgba(0,0,0,.25); }
.sps-switch[aria-pressed="true"] { background:var(--g); }
.sps-switch[aria-pressed="true"]::after { transform:translateX(20px); }
.sps-fields { padding:4px 18px 18px; border-top:1px solid var(--line); }
.sps-fields s-grid { margin-top:14px; display:block; }
.sps-preview { padding:18px 20px; }
.sps-side { display:flex; gap:14px; align-items:flex-start; padding:18px 20px; }
.sps-tip { background:var(--g-soft); border-color:#c9e9d8; }
.sps-btn-out { display:inline-flex; margin-top:10px; padding:8px 14px; border:1px solid var(--line); border-radius:10px; font-weight:600; font-size:13px; background:#fff; }
.sps-priority { display:flex; gap:14px; align-items:flex-start; padding:18px 20px; }
.sps-pills { display:flex; flex-wrap:wrap; gap:10px; margin-top:10px; }
.sps-pill { display:inline-flex; align-items:center; gap:8px; padding:6px 14px 6px 6px; border:1px solid var(--line); border-radius:999px; font-size:13px; background:#f7fbf9; }
.sps-pill b { display:grid; place-items:center; width:24px; height:24px; border-radius:50%; background:var(--g-soft); color:var(--g-dark); font-size:12px; }
`;

const TRIGGER_ICONS = {
  purchases: { icon: "🛍️" },
  cartReminder: { icon: "🛒" },
  abandonedCart: { icon: "🛒", orange: true },
  discount: { icon: "％" },
  freeShipping: { icon: "🚚" },
  productReminder: { icon: "👁️" },
  lowStock: { icon: "📦", orange: true },
};

const SHORT_DESCRIPTIONS = {
  purchases: "Show \u201cSomeone just purchased\u201d when a new order arrives.",
};

function TriggerCard({ definition, trigger, open, onToggleOpen, onChange }) {
  const update = (key, value) => onChange({ ...trigger, [key]: value });
  const { icon, orange } = TRIGGER_ICONS[definition.id] || { icon: "🔔" };
  const expandable = definition.fields.length > 0;

  return (
    <div className="spd-card sps-trigger">
      <div className="sps-trigger-head">
        <span className={`spd-icon${orange ? " sps-icon-orange" : ""}`} aria-hidden="true">{icon}</span>
        <button
          type="button"
          className="sps-trigger-main"
          onClick={expandable ? onToggleOpen : undefined}
          aria-expanded={expandable ? open : undefined}
        >
          <div className="sps-trigger-title">{definition.label}</div>
          <div className="spd-sub">
            {SHORT_DESCRIPTIONS[definition.id] || definition.description}
          </div>
        </button>
        <button
          type="button"
          className="sps-switch"
          aria-pressed={Boolean(trigger.enabled)}
          aria-label={`Enable ${definition.label}`}
          onClick={() => update("enabled", !trigger.enabled)}
        />
        {expandable ? (
          <button
            type="button"
            className="sps-chev"
            aria-expanded={open}
            aria-label={`${open ? "Hide" : "Show"} ${definition.label} options`}
            onClick={onToggleOpen}
          >
            ›
          </button>
        ) : (
          <span className="sps-chev" style={{ visibility: "hidden" }} aria-hidden="true">›</span>
        )}
      </div>

      {open && expandable ? (
        <div className="sps-fields">
          {!trigger.enabled ? (
            <div className="spd-sub" style={{ paddingTop: 12 }}>
              This trigger is off. Turn it on for these options to apply.
            </div>
          ) : null}
          <s-query-container>
            <s-grid
              gridTemplateColumns="@container (inline-size > 600px) 1fr 1fr, 1fr"
              gap="base"
            >
              {definition.fields.map((field) => (
                <TriggerField
                  key={field.key}
                  field={field}
                  value={trigger[field.key]}
                  onChange={(value) => update(field.key, value)}
                />
              ))}
            </s-grid>
          </s-query-container>
        </div>
      ) : null}
    </div>
  );
}

export function TriggerSettings({ value, onChange, themeEditorUrl, templateId }) {
  const [openId, setOpenId] = useState(null);
  const byPriority = [...TRIGGER_DEFINITIONS].sort((a, b) => a.priority - b.priority);

  return (
    <>
      <div className="sps-layout">
        <div className="sps-col">
          <div className="sps-banner">
            <span className="spd-icon" aria-hidden="true">🎯</span>
            <div>
              <h2>Configure popup triggers</h2>
              <p>
                Choose which popups to show on your storefront. Only one popup is
                shown at a time, in priority order. Purchase popups only appear
                for real new orders.
              </p>
            </div>
          </div>
          {TRIGGER_DEFINITIONS.map((definition) => (
            <TriggerCard
              key={definition.id}
              definition={definition}
              trigger={value[definition.id]}
              open={openId === definition.id}
              onToggleOpen={() => setOpenId(openId === definition.id ? null : definition.id)}
              onChange={(next) => onChange({ ...value, [definition.id]: next })}
            />
          ))}
        </div>

        <div className="sps-col">
          <div className="spd-card sps-preview">
            <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Live preview</h3>
            <p className="spd-sub" style={{ margin: "0 0 12px" }}>
              A sample popup using your selected design. It doesn&apos;t depend on a real order.
            </p>
            <MobipopPreview templateId={templateId} />
          </div>
          <div className="spd-card sps-side">
            <span className="spd-icon" aria-hidden="true">🎨</span>
            <div>
              <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Theme Editor settings</h3>
              <p className="spd-sub" style={{ margin: 0 }}>
                Appearance, position and purchase timing are configured in the Shopify Theme Editor.
              </p>
              <a className="sps-btn-out" href={themeEditorUrl} target="_blank" rel="noreferrer">
                Open Theme Editor ↗
              </a>
            </div>
          </div>
          <div className="spd-card sps-side sps-tip">
            <span className="spd-icon" aria-hidden="true">💡</span>
            <div>
              <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Tip</h3>
              <p className="spd-sub" style={{ margin: 0 }}>
                You can customize the colors, position, timing and text from the
                Theme Editor to match your store&apos;s branding. Change the popup
                style on the <Link to="/app/design">Design</Link> page.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="spd-card sps-priority">
        <span className="spd-icon" aria-hidden="true">☰</span>
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>Popup trigger priority</h3>
          <div className="spd-sub">Popups appear in this order (highest to lowest):</div>
          <div className="sps-pills">
            {byPriority.map((definition, index) => (
              <span className="sps-pill" key={definition.id}>
                <b>{index + 1}</b>
                {definition.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
