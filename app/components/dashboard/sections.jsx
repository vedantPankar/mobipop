/* eslint-disable react/prop-types */
import { Link } from "react-router";
import { RANGE_OPTIONS } from "../../utils/dashboard-stats";

export const DASHBOARD_CSS = `
.spd { --g:#0b7a4f; --g-dark:#085c3b; --g-soft:#e3f5ec; --ink:#14201a; --muted:#66756d; --line:#e4ebe7;
  display:flex; flex-direction:column; gap:16px; padding:16px; color:var(--ink); font-family:inherit; }
.spd * { box-sizing:border-box; }
.spd a { color:inherit; text-decoration:none; }
.spd-card { background:#fff; border:1px solid var(--line); border-radius:14px; box-shadow:0 1px 2px rgba(16,40,28,.05); }
.spd-bar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.spd-sub { color:var(--muted); font-size:13px; }
.spd-ranges { display:inline-flex; border:1px solid var(--line); border-radius:10px; overflow:hidden; background:#fff; }
.spd-ranges a { padding:7px 14px; font-size:13px; font-weight:600; }
.spd-ranges a[aria-current="true"] { background:var(--g-soft); color:var(--g-dark); }
.spd-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; }
.spd-kpi { display:flex; gap:14px; align-items:center; padding:18px; }
.spd-icon { flex:none; width:48px; height:48px; border-radius:12px; background:var(--g-soft); color:var(--g);
  display:grid; place-items:center; font-size:22px; }
.spd-kpi-body { flex:1; min-width:0; }
.spd-kpi-label { font-size:13px; color:var(--muted); }
.spd-kpi-value { font-size:28px; font-weight:700; line-height:1.2; }
.spd-kpi-foot { display:flex; align-items:flex-end; justify-content:space-between; gap:8px; margin-top:4px; }
.spd-delta { display:inline-block; font-size:12px; font-weight:600; padding:2px 8px; border-radius:999px; background:var(--g-soft); color:var(--g-dark); }
.spd-delta[data-dir="down"] { background:#fde8e6; color:#a3281c; }
.spd-delta[data-dir="flat"] { background:#eef1ef; color:var(--muted); }
.spd-spark { flex:none; }
.spd-hero { position:relative; overflow:hidden; display:flex; align-items:center; justify-content:space-between; gap:24px;
  flex-wrap:wrap; padding:28px; border-radius:16px; background:linear-gradient(120deg,#e4f7ee 0%,#c9efdd 100%); }
.spd-hero h2 { margin:0 0 6px; font-size:28px; line-height:1.15; }
.spd-hero p { margin:0 0 16px; max-width:420px; color:#3b5448; }
.spd-btn { display:inline-flex; align-items:center; gap:8px; padding:10px 18px; border-radius:10px; background:var(--g);
  color:#fff !important; font-weight:600; }
.spd-btn:hover { background:var(--g-dark); }
.spd-toast { display:flex; gap:12px; align-items:center; background:#fff; border-radius:12px; padding:12px 16px;
  box-shadow:0 8px 24px rgba(16,40,28,.15); transform:rotate(-3deg); max-width:320px; }
.spd-toast img, .spd-thumb { width:48px; height:48px; border-radius:8px; object-fit:cover; background:var(--g-soft); flex:none; }
.spd-toast small { display:block; color:var(--muted); font-size:12px; }
.spd-cols { display:grid; grid-template-columns:minmax(0,3fr) minmax(0,2fr); gap:16px; align-items:start; }
@media (max-width:900px) { .spd-cols { grid-template-columns:1fr; } }
.spd-panel { padding:18px 20px; }
.spd-panel h3 { margin:0 0 8px; font-size:16px; }
.spd-row { display:flex; align-items:center; gap:14px; padding:12px 0; border-top:1px solid var(--line); }
.spd-row:first-of-type { border-top:0; }
.spd-row-main { flex:1; min-width:0; }
.spd-row-title { font-weight:600; font-size:14px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.spd-qa { display:flex; align-items:center; gap:14px; padding:14px; margin-top:10px; border:1px solid var(--line); border-radius:12px; }
.spd-qa:hover { border-color:var(--g); background:#fafdfb; }
.spd-qa .spd-icon { width:42px; height:42px; font-size:18px; border-radius:50%; }
.spd-qa-title { font-weight:600; font-size:14px; }
.spd-empty { padding:24px 0; text-align:center; color:var(--muted); }
`;

const KPI_ICONS = { shown: "🛍️", clicks: "👆", clickRate: "👁️", sold: "📦" };

function Sparkline({ values }) {
  const max = Math.max(...values, 0);
  const width = 6;
  const gap = 4;

  return (
    <svg
      className="spd-spark"
      width={values.length * (width + gap) - gap}
      height="40"
      viewBox={`0 0 ${values.length * (width + gap) - gap} 40`}
      aria-hidden="true"
    >
      {values.map((value, index) => {
        const height = max > 0 ? Math.max(4, Math.round((value / max) * 38)) : 4;
        return (
          <rect
            key={index}
            x={index * (width + gap)}
            y={40 - height}
            width={width}
            height={height}
            rx="2"
            fill="#0b7a4f"
            opacity={max > 0 ? 0.35 + 0.65 * (value / max) : 0.25}
          />
        );
      })}
    </svg>
  );
}

function KpiCard({ id, label, value, delta, spark, suffix = "" }) {
  return (
    <div className="spd-card spd-kpi">
      <div className="spd-icon" aria-hidden="true">{KPI_ICONS[id]}</div>
      <div className="spd-kpi-body">
        <div className="spd-kpi-label">{label}</div>
        <div className="spd-kpi-value">{value.toLocaleString("en-US")}{suffix}</div>
        <div className="spd-kpi-foot">
          {delta ? (
            <span className="spd-delta" data-dir={delta.direction}>
              {delta.direction === "up" ? "↗ " : delta.direction === "down" ? "↘ " : ""}
              {delta.text}
            </span>
          ) : (
            <span className="spd-sub">No prior data</span>
          )}
          <Sparkline values={spark} />
        </div>
      </div>
    </div>
  );
}

export function DashboardHeader({ rangeDays }) {
  return (
    <div className="spd-bar">
      <span className="spd-sub">Performance metrics, recent purchases, and quick actions.</span>
      <nav className="spd-ranges" aria-label="Date range">
        {RANGE_OPTIONS.map((days) => (
          <Link
            key={days}
            to={`/app?range=${days}`}
            aria-current={days === rangeDays ? "true" : undefined}
          >
            Last {days} days
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function KpiRow({ stats }) {
  const { kpis, sparks } = stats;

  return (
    <div className="spd-kpis">
      <KpiCard id="shown" label="Popups shown" {...kpis.shown} spark={sparks.shown} />
      <KpiCard id="clicks" label="Clicks" {...kpis.clicks} spark={sparks.clicks} />
      <KpiCard id="clickRate" label="Click rate" {...kpis.clickRate} spark={sparks.clickRate} suffix="%" />
      <KpiCard id="sold" label="Products sold" {...kpis.sold} spark={sparks.sold} />
    </div>
  );
}

export function HeroBanner({ latest }) {
  return (
    <div className="spd-hero">
      <div>
        <h2>Turn visitors into buyers</h2>
        <p>Show real-time activity, create urgency, and build trust with beautiful MOBIPOP popups.</p>
        <Link className="spd-btn" to="/app/campaigns">Create campaign →</Link>
      </div>
      <div className="spd-toast" aria-label="Popup example">
        {latest?.productImage ? (
          <img src={latest.productImage} alt="" />
        ) : (
          <div className="spd-thumb" aria-hidden="true" style={{ display: "grid", placeItems: "center" }}>🛍️</div>
        )}
        <div>
          <small>Someone just purchased</small>
          <strong>{latest?.productName || "The Collection Snowboard: Hydrogen"}</strong>
          <small>{latest?.timeAgo || "1 minute ago"}</small>
        </div>
      </div>
    </div>
  );
}

export function RecentPurchasesCard({ purchases, purchasesFailed }) {
  return (
    <div className="spd-card spd-panel">
      <h3>Recent purchases</h3>
      {purchasesFailed ? (
        <s-banner tone="critical">Recent purchases couldn&apos;t be loaded. Please try again.</s-banner>
      ) : purchases.length === 0 ? (
        <div className="spd-empty">
          No purchases yet. New orders will appear here and in your storefront popup.
        </div>
      ) : (
        purchases.map((purchase) => (
          <div className="spd-row" key={purchase.id}>
            {purchase.productImage ? (
              <img className="spd-thumb" src={purchase.productImage} alt="" />
            ) : (
              <div className="spd-thumb" aria-hidden="true" style={{ display: "grid", placeItems: "center" }}>🛍️</div>
            )}
            <div className="spd-row-main">
              <div className="spd-row-title">{purchase.productName}</div>
              <div className="spd-sub">
                {purchase.quantity} purchased · {purchase.timeAgo}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

const QUICK_ACTIONS = [
  { to: "/app/settings", icon: "⚙️", title: "Popup settings", text: "Configure popup triggers" },
  { to: "/app/campaigns", icon: "➕", title: "Create campaign", text: "Show specific products" },
  { to: "/app/design", icon: "✏️", title: "Design", text: "Customize popup appearance" },
];

export function QuickActionsCard() {
  return (
    <div className="spd-card spd-panel">
      <h3>Quick actions</h3>
      {QUICK_ACTIONS.map((action) => (
        <Link className="spd-qa" to={action.to} key={action.to}>
          <span className="spd-icon" aria-hidden="true">{action.icon}</span>
          <span style={{ flex: 1 }}>
            <div className="spd-qa-title">{action.title}</div>
            <div className="spd-sub">{action.text}</div>
          </span>
          <span className="spd-sub" aria-hidden="true">›</span>
        </Link>
      ))}
    </div>
  );
}
