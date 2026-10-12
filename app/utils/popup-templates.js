// Popup templates a merchant can choose on the Design page.
// The same ids and colors are mirrored as CSS in
// extensions/mobipop/blocks/star_rating.liquid ([data-template="..."]).
// "default" keeps the colors set in the Theme Editor.
// `categories` drives the filter tabs on the Design page.
export const POPUP_TEMPLATES = [
  {
    id: "default",
    label: "Default",
    description: "Clean and neutral. Uses your Theme Editor colors.",
    background: "#ffffff",
    color: "#111111",
    categories: ["minimal", "modern"],
  },
  {
    id: "valentine",
    label: "Valentine",
    description: "Soft pink gradient.",
    background: "linear-gradient(135deg, #ffe3ec 0%, #ffb3c8 100%)",
    color: "#7a1f3d",
    categories: ["gradient", "colorful"],
  },
  {
    id: "technology",
    label: "Technology",
    description: "Deep blue gradient.",
    background: "linear-gradient(135deg, #0b1b3a 0%, #12356b 100%)",
    color: "#e6f0ff",
    categories: ["modern", "gradient", "dark"],
  },
  {
    id: "halloween",
    label: "Halloween",
    description: "Dark purple with warm orange text.",
    background: "linear-gradient(135deg, #1a1a2e 0%, #4a2c6d 100%)",
    color: "#ffb347",
    categories: ["dark", "colorful"],
  },
  {
    id: "success",
    label: "Success",
    description: "Fresh green with celebration effect.",
    background: "linear-gradient(135deg, #e6fbef 0%, #b9f0d2 100%)",
    color: "#0b5a36",
    categories: ["gradient", "colorful"],
  },
  {
    id: "elegantDark",
    label: "Elegant Dark",
    description: "Professional dark style.",
    background: "#16181d",
    color: "#f4f5f7",
    categories: ["dark", "modern"],
  },
];

export const TEMPLATE_CATEGORIES = [
  { id: "minimal", label: "Minimal" },
  { id: "modern", label: "Modern" },
  { id: "gradient", label: "Gradient" },
  { id: "dark", label: "Dark" },
  { id: "colorful", label: "Colorful" },
];

export function filterTemplates(category) {
  return category === "all"
    ? POPUP_TEMPLATES
    : POPUP_TEMPLATES.filter((template) => template.categories.includes(category));
}

export const DEFAULT_TEMPLATE_ID = "default";

export function isValidTemplateId(id) {
  return POPUP_TEMPLATES.some((template) => template.id === id);
}
