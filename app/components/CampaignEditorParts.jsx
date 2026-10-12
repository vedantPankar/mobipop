/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link } from "react-router";
import { summarizeCampaign } from "../utils/campaign-summary";

export const EDITOR_CSS = `
.spe-layout { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:16px; align-items:start; }
@media (max-width:900px) { .spe-layout { grid-template-columns:1fr; } }
.spe-col { display:flex; flex-direction:column; gap:16px; min-width:0; }
.spe-card { padding:18px 20px; }
.spe-head { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
.spe-head h3 { margin:0; font-size:17px; }
.spe-head .spd-icon { width:40px; height:40px; font-size:18px; }
.spe-tiles { display:grid; grid-template-columns:repeat(auto-fill,minmax(104px,1fr)); gap:10px; }
.spe-tile { position:relative; display:flex; flex-direction:column; align-items:center; gap:6px; padding:10px 6px; border:1px solid var(--line); border-radius:12px; background:#fff; font:inherit; }
.spe-tile img, .spe-tile-ph { width:64px; height:64px; object-fit:contain; display:grid; place-items:center; font-size:26px; }
.spe-tile-name { font-size:12px; text-align:center; width:100%; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.spe-tile-x { position:absolute; top:4px; right:4px; width:22px; height:22px; border:0; border-radius:50%; background:#fff; color:var(--muted); cursor:pointer; font-size:16px; line-height:1; }
.spe-tile-add { justify-content:center; border-style:dashed; cursor:pointer; color:var(--g-dark); font-weight:600; font-size:13px; min-height:120px; }
.spe-tile-add span { font-size:26px; }
.spe-tabs { display:flex; border-bottom:1px solid var(--line); margin-bottom:12px; }
.spe-tabs button { flex:1; border:0; background:none; font:inherit; font-size:13px; font-weight:600; padding:8px; color:var(--muted); cursor:pointer; border-bottom:2px solid transparent; }
.spe-tabs button[aria-pressed="true"] { color:var(--g-dark); border-bottom-color:var(--g); }
.spe-stage { display:flex; align-items:flex-end; justify-content:center; min-height:200px; padding:16px; border-radius:12px; background:linear-gradient(135deg,#f4f6f5,#e3e8e5); }
.spe-stage[data-mode="mobile"] .spe-popup { width:230px; }
.spe-stage[data-mode="product"] { flex-direction:column; align-items:center; justify-content:flex-start; gap:10px; }
.spe-fakepage { width:100%; display:flex; gap:12px; align-items:center; padding:10px; border-radius:10px; background:#fff; }
.spe-fakepage i { display:block; width:56px; height:56px; border-radius:8px; background:#d9e1dd; }
.spe-fakepage b { display:block; height:10px; width:120px; border-radius:5px; background:#d9e1dd; margin-bottom:8px; }
.spe-popup { width:300px; max-width:100%; display:flex; gap:12px; align-items:center; padding:12px 14px; border-radius:12px; background:#fff; box-shadow:0 8px 24px rgba(16,40,28,.18); }
.spe-popup img, .spe-popup .spe-tile-ph { width:56px; height:56px; border-radius:8px; object-fit:cover; flex:none; background:var(--g-soft); }
.spe-popup small { display:block; color:var(--g-dark); font-size:12px; }
.spe-sum { display:flex; justify-content:space-between; gap:12px; padding:7px 0; font-size:13px; }
.spe-sum span:first-child { color:var(--muted); }
.spe-sum span:last-child { text-align:right; font-weight:500; }
.spe-fields { display:flex; flex-direction:column; gap:14px; }
`;

export function EditorCard({ icon, title, subtitle, children, id }) {
  return (
    <div className="spd-card spe-card" id={id}>
      <div className="spe-head">
        <span className="spd-icon" aria-hidden="true">{icon}</span>
        <div>
          <h3>{title}</h3>
          {subtitle ? <div className="spd-sub">{subtitle}</div> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

const PREVIEW_TABS = [
  ["desktop", "Desktop"],
  ["mobile", "Mobile"],
  ["product", "Product page"],
];

export function PreviewPanel({ form }) {
  const [mode, setMode] = useState("desktop");
  const first = form.products[0];
  const popup = (
    <div className="spe-popup">
      {first?.image ? <img src={first.image} alt="" /> : <div className="spe-tile-ph" aria-hidden="true">🛍️</div>}
      <div>
        <small>{form.message || "New arrivals"}</small>
        <strong>{first?.title || "Your product"}</strong>
        <small style={{ color: "var(--muted)" }}>1 minute ago</small>
      </div>
    </div>
  );

  return (
    <EditorCard icon="👁️" title="Preview" id="campaign-preview">
      <div className="spe-tabs" role="group" aria-label="Preview type">
        {PREVIEW_TABS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="spe-stage" data-mode={mode}>
        {mode === "product" ? (
          <>
            <div className="spe-fakepage" aria-hidden="true"><i /><div><b /><b style={{ width: 70 }} /></div></div>
            {popup}
          </>
        ) : (
          popup
        )}
      </div>
      <p className="spd-sub" style={{ margin: "10px 0 0" }}>
        A sample using your message and first product. The storefront shows each
        product&apos;s live price and image.
      </p>
    </EditorCard>
  );
}

export function TipCard() {
  return (
    <div className="spd-card sps-side sps-tip">
      <span className="spd-icon" aria-hidden="true">💡</span>
      <div>
        <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Tip</h3>
        <p className="spd-sub" style={{ margin: 0 }}>
          You can customize the colors, position, timing and text from the
          Design page to match your store&apos;s branding.
        </p>
        <Link className="sps-btn-out" to="/app/design">Go to design →</Link>
      </div>
    </div>
  );
}

export function SummaryCard({ form }) {
  return (
    <EditorCard icon="📄" title="Campaign summary">
      {summarizeCampaign(form).map((row) => (
        <div className="spe-sum" key={row.label}>
          <span>{row.label}</span>
          <span>{row.value}</span>
        </div>
      ))}
    </EditorCard>
  );
}
