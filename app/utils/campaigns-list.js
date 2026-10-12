// Pure helpers for the Campaigns list page.

export const TABS = ["all", "active", "paused", "drafts"];

const TAB_BY_STATUS = { active: "active", paused: "paused", empty: "drafts" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Scheduled and ended campaigns have no tab of their own: they show under All.
export function tabForStatus(status) {
  return TAB_BY_STATUS[status] ?? null;
}

export function countByTab(rows) {
  const counts = { all: rows.length, active: 0, paused: 0, drafts: 0 };

  for (const row of rows) {
    const tab = tabForStatus(row.status);
    if (tab) counts[tab] += 1;
  }

  const share = (count) =>
    rows.length === 0 ? 0 : Math.round((count / rows.length) * 1000) / 10;

  return {
    ...counts,
    share: { active: share(counts.active), paused: share(counts.paused), drafts: share(counts.drafts) },
  };
}

export function filterCampaigns(rows, tab, query) {
  const needle = String(query ?? "").trim().toLowerCase();

  return rows.filter(
    (row) =>
      (tab === "all" || tabForStatus(row.status) === tab) &&
      (!needle ||
        row.name.toLowerCase().includes(needle) ||
        (row.message ?? "").toLowerCase().includes(needle)),
  );
}

export function sortCampaigns(rows, order) {
  const copy = [...rows];

  return order === "name"
    ? copy.sort((a, b) => a.name.localeCompare(b.name))
    : copy.sort((a, b) => b.createdAt - a.createdAt);
}

const shortDate = (value) => {
  const [, month, day] = String(value).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
};

export function describeSchedule({ startDate, endDate }) {
  if (startDate && endDate) return `${shortDate(startDate)} – ${shortDate(endDate)}`;
  if (startDate) return `From ${shortDate(startDate)}`;
  if (endDate) return `Until ${shortDate(endDate)}`;
  return "Always on";
}

export function formatClickRate(clicks, shown) {
  return shown > 0 ? `${Math.round((clicks / shown) * 1000) / 10}%` : "—";
}
