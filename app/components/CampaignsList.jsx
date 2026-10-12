/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link } from "react-router";
import {
  countByTab,
  filterCampaigns,
  formatClickRate,
  sortCampaigns,
} from "../utils/campaigns-list";

export const CAMPAIGNS_CSS = `
.spc-tabbar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:14px 16px; }
.spc-tabs { display:flex; gap:4px; flex-wrap:wrap; }
.spc-tab { border:0; background:none; font:inherit; font-weight:600; font-size:14px; color:var(--muted); padding:8px 14px; border-radius:10px; cursor:pointer; }
.spc-tab[aria-pressed="true"] { background:var(--g-soft); color:var(--g-dark); }
.spc-count { display:inline-block; margin-left:6px; min-width:22px; padding:1px 7px; border-radius:999px; background:#eef1ef; font-size:12px; text-align:center; }
.spc-tab[aria-pressed="true"] .spc-count { background:#bfe8d3; }
.spc-tools { display:flex; gap:10px; align-items:center; }
.spc-input, .spc-select { font:inherit; font-size:14px; border:1px solid var(--line); border-radius:10px; padding:8px 12px; background:#fff; color:var(--ink); }
.spc-input { min-width:220px; }
.spc-table { width:100%; border-collapse:collapse; }
.spc-table th { text-align:left; font-size:12px; font-weight:600; color:var(--muted); padding:10px 16px; background:#f7faf8; border-top:1px solid var(--line); border-bottom:1px solid var(--line); }
.spc-table td { padding:12px 16px; border-bottom:1px solid var(--line); font-size:14px; vertical-align:middle; }
.spc-table tr:last-child td { border-bottom:0; }
.spc-name { display:flex; align-items:center; gap:12px; min-width:220px; }
.spc-name .spd-thumb { width:52px; height:52px; display:grid; place-items:center; font-size:22px; }
.spc-badge { display:inline-block; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:600; background:#eef1ef; color:var(--muted); }
.spc-badge[data-tone="active"] { background:var(--g-soft); color:var(--g-dark); }
.spc-badge[data-tone="empty"], .spc-badge[data-tone="scheduled"] { background:#e4eefc; color:#1f55a4; }
.spc-badge[data-tone="ended"] { background:#f1f1f1; color:#666; }
.spc-actions { display:flex; align-items:center; gap:8px; }
.spc-edit, .spc-more > summary { border:1px solid var(--line); border-radius:10px; padding:7px 14px; background:#fff; font-weight:600; font-size:13px; cursor:pointer; list-style:none; }
.spc-more { position:relative; }
.spc-more > summary::-webkit-details-marker { display:none; }
.spc-menu { position:absolute; right:0; top:calc(100% + 4px); z-index:5; min-width:140px; background:#fff; border:1px solid var(--line); border-radius:10px; box-shadow:0 8px 24px rgba(16,40,28,.15); padding:4px; }
.spc-menu button { display:block; width:100%; text-align:left; border:0; background:none; font:inherit; font-size:14px; padding:8px 12px; border-radius:8px; cursor:pointer; }
.spc-menu button:hover { background:#f2f7f4; }
.spc-menu button[data-danger] { color:#a3281c; }
.spc-foot { padding:14px 20px; border-top:1px solid var(--line); }
.spc-scroll { overflow-x:auto; }
`;

const STATUS_LABELS = {
  active: "Active",
  paused: "Paused",
  scheduled: "Scheduled",
  ended: "Ended",
  empty: "Draft",
};

const TAB_LABELS = [
  ["all", "All campaigns"],
  ["active", "Active"],
  ["paused", "Paused"],
  ["drafts", "Drafts"],
];

export function CampaignStatCards({ campaigns }) {
  const counts = countByTab(campaigns);
  const cards = [
    { icon: "📊", label: "Total campaigns", value: counts.all, note: "All campaigns" },
    { icon: "▶️", label: "Active campaigns", value: counts.active, note: `${counts.share.active}% of total` },
    { icon: "⏸️", label: "Paused campaigns", value: counts.paused, note: `${counts.share.paused}% of total` },
    { icon: "📄", label: "Draft campaigns", value: counts.drafts, note: `${counts.share.drafts}% of total` },
  ];

  return (
    <div className="spd-kpis">
      {cards.map((card) => (
        <div className="spd-card spd-kpi" key={card.label}>
          <div className="spd-icon" aria-hidden="true">{card.icon}</div>
          <div className="spd-kpi-body">
            <div className="spd-kpi-label">{card.label}</div>
            <div className="spd-kpi-value">{card.value}</div>
            <span className="spd-delta">{card.note}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function CampaignRow({ campaign, onAction }) {
  const { stats } = campaign;
  const closeMenu = (event) => event.currentTarget.closest("details")?.removeAttribute("open");
  const run = (event, intent) => {
    closeMenu(event);
    onAction(intent, campaign);
  };

  return (
    <tr>
      <td>
        <div className="spc-name">
          {campaign.image ? (
            <img className="spd-thumb" src={campaign.image} alt="" />
          ) : (
            <div className="spd-thumb" aria-hidden="true">🛍️</div>
          )}
          <div>
            <div className="spd-row-title">{campaign.name}</div>
            <div className="spd-sub">{campaign.message}</div>
          </div>
        </div>
      </td>
      <td>
        <span className="spc-badge" data-tone={campaign.status}>{STATUS_LABELS[campaign.status]}</span>
      </td>
      <td>{campaign.productCount}</td>
      <td>{campaign.schedule}</td>
      <td>{stats.shown > 0 ? stats.shown.toLocaleString("en-US") : "—"}</td>
      <td>{stats.shown > 0 ? stats.clicks.toLocaleString("en-US") : "—"}</td>
      <td>{formatClickRate(stats.clicks, stats.shown)}</td>
      <td>
        <div className="spc-actions">
          <Link className="spc-edit" to={`/app/campaigns/${campaign.id}`}>Edit</Link>
          <details className="spc-more">
            <summary aria-label={`More actions for ${campaign.name}`}>⋯</summary>
            <div className="spc-menu">
              <button type="button" onClick={(event) => run(event, campaign.active ? "pause" : "resume")}>
                {campaign.active ? "Pause" : "Resume"}
              </button>
              <button type="button" data-danger="true" onClick={(event) => run(event, "delete")}>
                Delete
              </button>
            </div>
          </details>
        </div>
      </td>
    </tr>
  );
}

export function CampaignsTable({ campaigns, onAction }) {
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("newest");
  const counts = countByTab(campaigns);
  const visible = sortCampaigns(filterCampaigns(campaigns, tab, query), order);

  return (
    <div className="spd-card">
      <div className="spc-tabbar">
        <div className="spc-tabs">
          {TAB_LABELS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="spc-tab"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
              <span className="spc-count">{counts[id]}</span>
            </button>
          ))}
        </div>
        <div className="spc-tools">
          <input
            className="spc-input"
            type="search"
            placeholder="Search campaigns..."
            aria-label="Search campaigns"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select
            className="spc-select"
            aria-label="Sort by"
            value={order}
            onChange={(event) => setOrder(event.target.value)}
          >
            <option value="newest">Sort by: Newest</option>
            <option value="name">Sort by: Name</option>
          </select>
        </div>
      </div>

      <div className="spc-scroll">
        <table className="spc-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Products</th>
              <th>Schedule</th>
              <th>Impressions</th>
              <th>Clicks</th>
              <th>Click rate</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((campaign) => (
              <CampaignRow key={campaign.id} campaign={campaign} onAction={onAction} />
            ))}
          </tbody>
        </table>
        {visible.length === 0 ? (
          <div className="spd-empty">No campaigns match.</div>
        ) : null}
      </div>

      <div className="spc-foot spd-sub">
        Showing {visible.length} of {campaigns.length} campaigns. Impressions and clicks
        are counted from the last 90 days.
      </div>
    </div>
  );
}
