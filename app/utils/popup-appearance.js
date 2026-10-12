// Merchant-chosen appearance overrides, saved per shop and applied by the
// storefront on top of the Theme Editor settings. Only keys the merchant has
// changed are stored: anything missing keeps following the Theme Editor.
//
// Merchant-authored values only; nothing here relates to visitors.

export const POSITIONS = [
  { value: "bottom-right", label: "Bottom right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "top-right", label: "Top right" },
  { value: "top-left", label: "Top left" },
];
export const SHADOWS = [
  { value: "none", label: "None" },
  { value: "soft", label: "Soft" },
  { value: "medium", label: "Medium" },
  { value: "strong", label: "Strong" },
];
export const IMAGE_SIZES = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];
export const ANIMATIONS = [
  { value: "slide", label: "Slide in" },
  { value: "fade", label: "Fade in" },
  { value: "none", label: "None" },
];

export const RADIUS_MAX = 30;

// What the Theme Editor starts with (and what the Design page shows for a
// field the merchant hasn't changed).
export const APPEARANCE_DEFAULTS = {
  backgroundColor: "#ffffff",
  textColor: "#111111",
  borderRadius: 12,
  position: "bottom-right",
  shadow: "medium",
  imageSize: "medium",
  animation: "slide",
  showClose: true,
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const expandHex = (value) =>
  value.length === 4
    ? `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`.toLowerCase()
    : value.toLowerCase();

const oneOf = (options) => (value) =>
  options.some((option) => option.value === value) ? value : undefined;

const color = (value) => (typeof value === "string" && HEX.test(value) ? expandHex(value) : undefined);

const radius = (value) => {
  const number = Number(value);
  return value === "" || value === null || !Number.isFinite(number)
    ? undefined
    : Math.min(RADIUS_MAX, Math.max(0, Math.round(number)));
};

const bool = (value) => (typeof value === "boolean" ? value : undefined);

const VALIDATORS = {
  backgroundColor: color,
  textColor: color,
  borderRadius: radius,
  position: oneOf(POSITIONS),
  shadow: oneOf(SHADOWS),
  imageSize: oneOf(IMAGE_SIZES),
  animation: oneOf(ANIMATIONS),
  showClose: bool,
};

export function normalizeAppearance(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }

  const result = {};

  for (const [key, validate] of Object.entries(VALIDATORS)) {
    const value = validate(input[key]);

    if (value !== undefined) {
      result[key] = value;
    }
  }

  return result;
}

export function parseStoredAppearance(json) {
  try {
    return normalizeAppearance(JSON.parse(json));
  } catch {
    return {};
  }
}
