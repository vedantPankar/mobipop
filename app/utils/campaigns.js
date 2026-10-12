// Pure campaign logic: validation, status, and the storefront payload. No I/O
// and no logging, so it is easy to test and cannot leak data.

import {
  addDays,
  isValidDateString,
  isValidTimeZone,
  localDateToUtcInstant,
  utcInstantToLocalDate,
} from "./timezone.js";

export const MAX_CAMPAIGNS_PER_SHOP = 10;
export const MAX_PRODUCTS_PER_CAMPAIGN = 20;
export const MAX_STOREFRONT_CAMPAIGNS = 5;
export const MAX_STOREFRONT_HANDLES = 5;
export const PAGE_TYPES = ["index", "product", "collection"];

export const NAME_MAX = 80;
export const MESSAGE_MAX = 120;
export const DISCOUNT_CODE_MAX = 40;

const LIMITS = {
  delay: { min: 0, max: 300, default: 10 },
  duration: { min: 3, max: 30, default: 8 },
  cooldown: { min: 0, max: 1440, default: 1440 },
  maxPerSession: { min: 1, max: 20, default: 1 },
};

const PRODUCT_GID = /^gid:\/\/shopify\/Product\/\d{1,20}$/;
const DISCOUNT_CODE = /^[A-Za-z0-9_-]+$/;
// URL-safe handle: no whitespace, slashes, query/fragment characters or "%".
const HANDLE = /^[^\s/\\?#%]{1,255}$/;

// Only numbers and non-empty numeric strings count; null, blank and other types
// fall back to the default instead of becoming 0.
const clampInt = (value, { min, max, default: fallback }) => {
  const isNumeric =
    typeof value === "number" || (typeof value === "string" && value.trim() !== "");
  const number = isNumeric ? Math.round(Number(value)) : NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

// Stored values are JSON strings; already-parsed arrays are accepted too.
const readJsonArray = (input) => {
  if (Array.isArray(input)) {
    return input;
  }

  try {
    const parsed = JSON.parse(input);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

function normalizeProduct(entry) {
  if (!entry || typeof entry !== "object") {
    return null;
  }

  const id = typeof entry.id === "string" ? entry.id : "";
  const handle = typeof entry.handle === "string" ? entry.handle : "";

  if (!PRODUCT_GID.test(id) || !HANDLE.test(handle)) {
    return null;
  }

  const image = typeof entry.image === "string" ? entry.image : "";

  return {
    id,
    handle,
    title: typeof entry.title === "string" ? entry.title.slice(0, 255) : "",
    image: /^https:\/\//i.test(image) ? image : "",
  };
}

// Converts a result from the Shopify product picker to the stored shape.
export function mapPickerProduct(product) {
  if (!product || typeof product !== "object") {
    return null;
  }

  const firstImage = Array.isArray(product.images) ? product.images[0] : null;

  return normalizeProduct({
    id: product.id,
    handle: product.handle,
    title: product.title,
    image: firstImage?.originalSrc ?? "",
  });
}

// Reads stored JSON safely. Bad rows yield empty lists, never an exception.
export function parseProducts(input) {
  const seen = new Set();

  return readJsonArray(input)
    .map(normalizeProduct)
    .filter((product) => product && !seen.has(product.id) && seen.add(product.id));
}

export function parsePages(input) {
  return [...new Set(readJsonArray(input).filter((page) => PAGE_TYPES.includes(page)))];
}

// Validates untrusted form input. `timezone` is the store's IANA time zone, or
// a falsy value when it could not be read (dated campaigns then cannot be saved).
// Returns { ok: true, value } or { ok: false, errors: { field: message } }.
export function normalizeCampaignInput(input, { timezone } = {}) {
  const source = input && typeof input === "object" ? input : {};
  const errors = {};

  const name = typeof source.name === "string" ? source.name.trim() : "";
  if (!name) errors.name = "Enter a campaign name.";
  else if (name.length > NAME_MAX) errors.name = `The name can be up to ${NAME_MAX} characters.`;

  const message = typeof source.message === "string" ? source.message.trim() : "";
  if (!message) errors.message = "Enter a message for the popup.";
  else if (message.length > MESSAGE_MAX) errors.message = `The message can be up to ${MESSAGE_MAX} characters.`;

  const discountCode = typeof source.discountCode === "string" ? source.discountCode.trim() : "";
  if (discountCode && (discountCode.length > DISCOUNT_CODE_MAX || !DISCOUNT_CODE.test(discountCode))) {
    errors.discountCode = `Use up to ${DISCOUNT_CODE_MAX} letters, numbers, "-" or "_".`;
  }

  let pages = [];
  if (source.pages !== undefined && source.pages !== null) {
    if (!Array.isArray(source.pages) || !source.pages.every((page) => PAGE_TYPES.includes(page))) {
      errors.pages = "Choose from home, product and collection pages.";
    } else {
      pages = [...new Set(source.pages)];
    }
  }

  const startDate = typeof source.startDate === "string" ? source.startDate.trim() : "";
  const endDate = typeof source.endDate === "string" ? source.endDate.trim() : "";
  let startsAt = null;
  let endsAt = null;

  if (startDate && !isValidDateString(startDate)) errors.startDate = "Enter a valid start date.";
  if (endDate && !isValidDateString(endDate)) errors.endDate = "Enter a valid end date.";

  if (!errors.startDate && !errors.endDate && startDate && endDate && endDate < startDate) {
    errors.endDate = "The end date can't be before the start date.";
  }

  const hasDates = Boolean((startDate || endDate) && !errors.startDate && !errors.endDate);

  if (hasDates && !isValidTimeZone(timezone)) {
    errors.timezone =
      "Your store's time zone couldn't be read, so dates can't be saved right now. Remove the dates or try again.";
  } else if (hasDates && !errors.endDate) {
    // Start is inclusive at local midnight; the end date is inclusive, so the
    // exclusive end instant is local midnight of the following day.
    if (startDate) startsAt = localDateToUtcInstant(startDate, timezone);
    if (endDate) endsAt = localDateToUtcInstant(addDays(endDate, 1), timezone);
  }

  let products = [];
  if (source.products !== undefined && source.products !== null) {
    if (!Array.isArray(source.products)) {
      errors.products = "The product selection is invalid.";
    } else if (source.products.length > MAX_PRODUCTS_PER_CAMPAIGN * 2) {
      errors.products = `Choose up to ${MAX_PRODUCTS_PER_CAMPAIGN} products.`;
    } else {
      const normalized = source.products.map(normalizeProduct);
      if (normalized.some((product) => product === null)) {
        errors.products = "One of the selected products is invalid. Select your products again.";
      } else {
        const seen = new Set();
        products = normalized.filter((product) => !seen.has(product.id) && seen.add(product.id));
        if (products.length > MAX_PRODUCTS_PER_CAMPAIGN) {
          errors.products = `Choose up to ${MAX_PRODUCTS_PER_CAMPAIGN} products.`;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      message,
      active: source.active === true || source.active === "true",
      startsAt,
      endsAt,
      timezone: startsAt || endsAt ? timezone : "",
      discountCode,
      pages,
      delay: clampInt(source.delay, LIMITS.delay),
      duration: clampInt(source.duration, LIMITS.duration),
      cooldown: clampInt(source.cooldown, LIMITS.cooldown),
      maxPerSession: clampInt(source.maxPerSession, LIMITS.maxPerSession),
      products,
    },
  };
}

const toTime = (value) => {
  if (value === null || value === undefined) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
};

// paused > scheduled > ended > empty > active. Invalid stored dates count as unset.
export function getCampaignStatus(campaign, now = Date.now()) {
  const current = toTime(now);
  const startsAt = toTime(campaign.startsAt);
  const endsAt = toTime(campaign.endsAt);

  if (!campaign.active) return "paused";
  if (startsAt !== null && current < startsAt) return "scheduled";
  if (endsAt !== null && current >= endsAt) return "ended";

  return parseProducts(campaign.products).length === 0 ? "empty" : "active";
}

// The campaigns the storefront may show right now, with only what it needs:
// no titles, images or prices.
export function toStorefrontCampaigns(campaigns, now = Date.now()) {
  return [...campaigns]
    .filter((campaign) => getCampaignStatus(campaign, now) === "active")
    .sort((a, b) => toTime(a.createdAt) - toTime(b.createdAt))
    .slice(0, MAX_STOREFRONT_CAMPAIGNS)
    .map((campaign) => ({
      id: campaign.id,
      message: campaign.message,
      discountCode: campaign.discountCode,
      pages: parsePages(campaign.pages),
      delayMs: campaign.delay * 1000,
      durationMs: campaign.duration * 1000,
      cooldownMs: campaign.cooldown * 60000,
      maxPerSession: campaign.maxPerSession,
      handles: parseProducts(campaign.products)
        .slice(0, MAX_STOREFRONT_HANDLES)
        .map((product) => product.handle),
    }));
}

// Values for the edit form, with saved instants shown as dates in the zone they
// were entered in.
export function campaignToFormValues(campaign) {
  const zone = isValidTimeZone(campaign.timezone) ? campaign.timezone : "";
  const startsAt = toTime(campaign.startsAt);
  const endsAt = toTime(campaign.endsAt);

  return {
    name: campaign.name,
    message: campaign.message,
    active: campaign.active,
    startDate: zone && startsAt !== null ? utcInstantToLocalDate(startsAt, zone) : "",
    endDate: zone && endsAt !== null ? utcInstantToLocalDate(endsAt - 1, zone) : "",
    timezone: zone,
    discountCode: campaign.discountCode,
    pages: parsePages(campaign.pages),
    delay: campaign.delay,
    duration: campaign.duration,
    cooldown: campaign.cooldown,
    maxPerSession: campaign.maxPerSession,
    products: parseProducts(campaign.products),
  };
}
