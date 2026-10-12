/* eslint-disable react/prop-types */
import { useState } from "react";
import { MobipopPreview } from "./MobipopPreview";
import {
  ANIMATIONS,
  IMAGE_SIZES,
  POSITIONS,
  RADIUS_MAX,
  SHADOWS,
} from "../utils/popup-appearance";
import { TEMPLATE_CATEGORIES, filterTemplates } from "../utils/popup-templates";
import { flag } from "../utils/web-components";

export const DESIGN_CSS = `
.spg-layout { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:16px; align-items:start; }
@media (max-width:1000px) { .spg-layout { grid-template-columns:1fr; } }
.spg-col { display:flex; flex-direction:column; gap:16px; min-width:0; }
.spg-card { padding:20px 22px; }
.spg-card h3 { margin:0 0 4px; font-size:18px; }
.spg-filters { display:flex; flex-wrap:wrap; gap:6px; margin:14px 0; }
.spg-filter { border:0; background:none; font:inherit; font-weight:600; font-size:14px; color:var(--muted); padding:8px 16px; border-radius:10px; cursor:pointer; }
.spg-filter[aria-pressed="true"] { background:var(--g-soft); color:var(--g-dark); }
.spg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(250px,1fr)); gap:14px; }
.spg-design { position:relative; text-align:left; font:inherit; color:inherit; padding:10px; border:1px solid var(--line); border-radius:14px; background:#fff; cursor:pointer; }
.spg-design[aria-pressed="true"] { border:2px solid var(--g); padding:9px; }
.spg-design-name { font-weight:600; margin-top:8px; }
.spg-check { position:absolute; top:-8px; right:-8px; z-index:2; width:28px; height:28px; border-radius:50%; background:var(--g); color:#fff; display:grid; place-items:center; font-size:15px; }
.spg-tabs { display:flex; border-bottom:1px solid var(--line); margin:12px 0; }
.spg-tabs button { flex:1; border:0; background:none; font:inherit; font-weight:600; font-size:14px; padding:10px; color:var(--muted); cursor:pointer; border-bottom:2px solid transparent; }
.spg-tabs button[aria-pressed="true"] { color:var(--g-dark); border-bottom-color:var(--g); }
.spg-fields { display:grid; grid-template-columns:1fr 1fr; gap:14px 18px; margin-top:14px; }
@media (max-width:600px) { .spg-fields { grid-template-columns:1fr; } }
.spg-field label, .spg-field > span { display:block; font-size:13px; font-weight:600; margin-bottom:6px; }
.spg-field .spc-input, .spg-field .spc-select { width:100%; min-width:0; }
.spg-color { display:flex; gap:8px; align-items:center; border:1px solid var(--line); border-radius:10px; padding:5px 10px; background:#fff; }
.spg-color input[type="color"] { width:26px; height:26px; border:0; padding:0; background:none; cursor:pointer; }
.spg-color input[type="text"] { flex:1; min-width:0; border:0; font:inherit; font-size:14px; background:none; }
.spg-row { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.spg-fakepage { position:absolute; inset:14px; display:flex; gap:12px; opacity:.9; }
.spg-fakepage i { flex:1; border-radius:10px; background:rgba(255,255,255,.7); }
.spg-fakepage b { flex:1.3; border-radius:10px; background:rgba(255,255,255,.45); }
`;

const PREVIEW_STAGE_BG = "linear-gradient(135deg, #cfd9d4 0%, #a9bdb3 100%)";

const previewProps = (templateId, view) => ({
  templateId,
  position: view.position,
  backgroundColor: view.backgroundColor,
  textColor: view.textColor,
  borderRadius: view.borderRadius,
  showCloseButton: view.showClose,
  shadow: view.shadow,
  imageSize: view.imageSize,
});

export function DesignPicker({ selectedId, onSelect }) {
  const [category, setCategory] = useState("all");

  return (
    <div className="spd-card spg-card">
      <h3>Choose a popup design</h3>
      <div className="spd-sub">
        Pick a design for your MOBIPOP popup. You can customize colors, position and more below.
      </div>
      <div className="spg-filters" role="group" aria-label="Design category">
        {[{ id: "all", label: "All designs" }, ...TEMPLATE_CATEGORIES].map((item) => (
          <button
            key={item.id}
            type="button"
            className="spg-filter"
            aria-pressed={category === item.id}
            onClick={() => setCategory(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="spg-grid">
        {filterTemplates(category).map((template) => {
          const selected = template.id === selectedId;

          return (
            <button
              key={template.id}
              type="button"
              className="spg-design"
              aria-pressed={selected}
              aria-label={`Select the ${template.label} design`}
              onClick={() => onSelect(template.id)}
            >
              {selected ? <span className="spg-check" aria-hidden="true">✓</span> : null}
              <MobipopPreview templateId={template.id} position="bottom-left" height={130} width={230} />
              <div className="spg-design-name">{template.label}</div>
              <div className="spd-sub">{template.description}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const MODES = [
  ["desktop", "Desktop"],
  ["mobile", "Mobile"],
  ["product", "Product page"],
];

export function LivePreview({ templateId, view }) {
  const [mode, setMode] = useState("desktop");

  return (
    <div className="spd-card spg-card">
      <h3>Live preview</h3>
      <div className="spg-tabs" role="group" aria-label="Preview type">
        {MODES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div style={{ background: PREVIEW_STAGE_BG, borderRadius: 12, padding: mode === "mobile" ? "0 60px" : 0 }}>
        <MobipopPreview
          {...previewProps(templateId, view)}
          height={mode === "mobile" ? 260 : 230}
          width={mode === "mobile" ? 240 : 340}
        >
          {mode === "product" ? (
            <div className="spg-fakepage" aria-hidden="true"><i /><b /></div>
          ) : null}
        </MobipopPreview>
      </div>
    </div>
  );
}

function SelectField({ label, value, options, onChange }) {
  return (
    <div className="spg-field">
      <label>
        {label}
        <select className="spc-select" value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

function ColorField({ label, value, locked, onChange }) {
  return (
    <div className="spg-field">
      <span>{label}</span>
      <div className="spg-color">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
          disabled={flag(locked)}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          type="text"
          aria-label={label}
          value={value}
          maxLength={7}
          disabled={flag(locked)}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  );
}

export function AppearanceCard({ view, templateId, hasOverrides, onChange, onReset }) {
  const colorsLocked = templateId !== "default";

  return (
    <div className="spd-card spg-card">
      <div className="spg-row">
        <div className="spe-head" style={{ margin: 0 }}>
          <span className="spd-icon" aria-hidden="true" style={{ width: 40, height: 40, fontSize: 18 }}>✏️</span>
          <h3 style={{ margin: 0 }}>Customize appearance</h3>
        </div>
        {hasOverrides ? (
          <button type="button" className="sps-btn-out" style={{ margin: 0 }} onClick={onReset}>
            Use Theme Editor settings
          </button>
        ) : null}
      </div>
      <div className="spd-sub" style={{ marginTop: 8 }}>
        Settings you change here are saved with the design and replace the matching Theme Editor
        settings. Anything you leave untouched keeps following the Theme Editor.
        {colorsLocked ? " Colors come from the selected design; choose Default to set your own." : ""}
      </div>
      <div className="spg-fields">
        <ColorField label="Background color" value={view.backgroundColor} locked={colorsLocked} onChange={(v) => onChange("backgroundColor", v)} />
        <SelectField label="Position" value={view.position} options={POSITIONS} onChange={(v) => onChange("position", v)} />
        <ColorField label="Text color" value={view.textColor} locked={colorsLocked} onChange={(v) => onChange("textColor", v)} />
        <SelectField label="Shadow" value={view.shadow} options={SHADOWS} onChange={(v) => onChange("shadow", v)} />
        <div className="spg-field">
          <label>
            Border radius (px)
            <input
              className="spc-input"
              type="number"
              min={0}
              max={RADIUS_MAX}
              value={view.borderRadius}
              onChange={(event) => onChange("borderRadius", event.target.value)}
            />
          </label>
        </div>
        <SelectField label="Image size" value={view.imageSize} options={IMAGE_SIZES} onChange={(v) => onChange("imageSize", v)} />
        <div className="spg-field spg-row">
          <span style={{ margin: 0 }}>Show close button</span>
          <button
            type="button"
            className="sps-switch"
            aria-label="Show close button"
            aria-pressed={view.showClose}
            onClick={() => onChange("showClose", !view.showClose)}
          />
        </div>
        <SelectField label="Animation" value={view.animation} options={ANIMATIONS} onChange={(v) => onChange("animation", v)} />
      </div>
    </div>
  );
}

export function PreviewMessageCard({ templateId, view }) {
  return (
    <div className="spd-card spg-card">
      <h3>Preview message</h3>
      <div className="spd-sub" style={{ marginBottom: 12 }}>
        This is how your popup message will look with the current settings.
      </div>
      <MobipopPreview {...previewProps(templateId, view)} position="bottom-left" height={110} />
    </div>
  );
}
