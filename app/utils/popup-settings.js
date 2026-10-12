// Mirrors the Theme Editor settings in extensions/mobipop/blocks/star_rating.liquid.
// The embedded app cannot read the merchant's saved values (that needs the
// read_themes scope), so these are the defaults the Theme Editor starts with.
export const SETTINGS_GROUPS = [
  {
    heading: "Behavior",
    items: [
      { label: "Display duration", value: "5 seconds" },
      { label: "Notification interval", value: "10 seconds" },
      { label: "Initial delay", value: "0 seconds" },
    ],
  },
  {
    heading: "Appearance",
    items: [
      { label: "Position", value: "Bottom right" },
      { label: "Show close button", value: "Yes" },
      { label: "Background color", value: "#ffffff" },
      { label: "Text color", value: "#111111" },
      { label: "Border radius", value: "12px" },
    ],
  },
];
