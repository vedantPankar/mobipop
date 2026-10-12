import { describeSchedule } from "./campaigns-list.js";

const PAGE_LABELS = { index: "Home", product: "Product", collection: "Collection" };

const plural = (count, unit) => `${count} ${unit}${Number(count) === 1 ? "" : "s"}`;

// Read-only rows for the "Campaign summary" card, from the live form values.
export function summarizeCampaign(form) {
  const status = !form.active ? "Paused" : form.products.length === 0 ? "Draft" : "Active";

  return [
    { label: "Status", value: status },
    { label: "Products", value: String(form.products.length) },
    { label: "Schedule", value: describeSchedule(form) },
    {
      label: "Pages",
      value: form.pages.length ? form.pages.map((page) => PAGE_LABELS[page] ?? page).join(", ") : "All pages",
    },
    { label: "Discount code", value: form.discountCode || "—" },
    { label: "Delay before showing", value: plural(form.delay, "second") },
    { label: "Display duration", value: plural(form.duration, "second") },
    { label: "Cooldown", value: plural(form.cooldown, "minute") },
    { label: "Maximum rounds", value: `${form.maxPerSession} per visit` },
  ];
}

export function duplicateName(name, max) {
  return `Copy of ${name}`.slice(0, max);
}
