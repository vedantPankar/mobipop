// Popup trigger definitions. This single list drives:
//   - the admin Settings form (labels, field types, limits)
//   - server-side validation of what a merchant saves
//   - the configuration sent to the storefront popup engine
// To add a trigger type: add a definition here, a builder in
// extensions/mobipop/blocks/star_rating.liquid (BUILDERS), and its
// priority/type id in that file's PRIORITY and ENGAGEMENT_TYPES.
//
// Nothing here stores visitor data: it is merchant-authored content only.

const timingFields = ({ delay, duration, cooldown, maxPerSession, delayUnit = "seconds" }) => [
  {
    key: "delay",
    label: "Delay before showing",
    type: "number",
    min: delayUnit === "minutes" ? 1 : 0,
    max: delayUnit === "minutes" ? 1440 : 300,
    unit: delayUnit,
    default: delay,
  },
  {
    key: "duration",
    label: "Display duration",
    type: "number",
    min: 3,
    max: 30,
    unit: "seconds",
    default: duration,
  },
  {
    key: "cooldown",
    label: "Cooldown between showings",
    type: "number",
    min: 0,
    max: 1440,
    unit: "minutes",
    default: cooldown,
  },
  {
    key: "maxPerSession",
    label: "Maximum displays per visit",
    type: "number",
    min: 1,
    max: 20,
    default: maxPerSession,
  },
];

const message = (defaultValue, help) => ({
  key: "message",
  label: "Message",
  type: "text",
  maxLength: 120,
  default: defaultValue,
  help,
});

const buttonText = (defaultValue) => ({
  key: "buttonText",
  label: "Button text",
  type: "text",
  maxLength: 30,
  default: defaultValue,
});

const URL_HELP = "A path such as /collections/all, or a full https:// link.";

export const TRIGGER_DEFINITIONS = [
  {
    id: "purchases",
    label: "Recent purchases",
    description:
      "Shows \"Someone just purchased\" only when a genuinely new order arrives. Timing uses your Theme Editor settings.",
    priority: 1,
    enabledByDefault: true,
    fields: [],
  },
  {
    id: "cartReminder",
    label: "Cart reminder",
    description: "Reminds visitors who have items in their cart.",
    priority: 2,
    fields: [
      {
        key: "minItems",
        label: "Minimum items in cart",
        type: "number",
        min: 1,
        max: 20,
        default: 1,
      },
      message(
        "You have {items} waiting in your cart",
        "Use {items} for the item count, such as \"2 items\".",
      ),
      buttonText("View Cart"),
      ...timingFields({ delay: 30, duration: 8, cooldown: 30, maxPerSession: 2 }),
    ],
  },
  {
    id: "abandonedCart",
    label: "Abandoned cart",
    description:
      "Shown when items have stayed in the cart for a while. Hidden once the cart is empty or the order is completed.",
    priority: 2,
    fields: [
      message("Still thinking it over? Your cart is waiting."),
      buttonText("Continue Shopping"),
      ...timingFields({
        delay: 10,
        duration: 8,
        cooldown: 120,
        maxPerSession: 1,
        delayUnit: "minutes",
      }),
    ],
  },
  {
    id: "discount",
    label: "Discount offer",
    description: "Promote a discount code to visitors.",
    priority: 3,
    fields: [
      message("Get 10% OFF your first order"),
      {
        key: "code",
        label: "Discount code",
        type: "text",
        maxLength: 40,
        default: "WELCOME10",
        help: "Create the code in Shopify Discounts. Leave blank to show no code.",
      },
      buttonText("Shop Now"),
      {
        key: "buttonUrl",
        label: "Button link",
        type: "url",
        default: "/collections/all",
        help: URL_HELP,
      },
      ...timingFields({ delay: 15, duration: 10, cooldown: 1440, maxPerSession: 1 }),
    ],
  },
  {
    id: "freeShipping",
    label: "Free shipping progress",
    description:
      "Shows how much more a visitor needs to spend to reach free shipping, calculated from their real cart.",
    priority: 4,
    fields: [
      {
        key: "threshold",
        label: "Free shipping threshold",
        type: "number",
        min: 0,
        max: 1000000,
        unit: "store currency",
        default: 0,
        help: "Set above 0 to enable. Not shown if the visitor browses in another currency.",
      },
      message(
        "You're {amount} away from FREE shipping",
        "Use {amount} for the remaining amount.",
      ),
      buttonText("Continue Shopping"),
      ...timingFields({ delay: 10, duration: 8, cooldown: 30, maxPerSession: 2 }),
    ],
  },
  {
    id: "productReminder",
    label: "Product reminder",
    description:
      "On a product page, reminds visitors who haven't added that product to their cart.",
    priority: 5,
    fields: [
      message("Still interested in this product?"),
      ...timingFields({ delay: 45, duration: 8, cooldown: 60, maxPerSession: 1 }),
    ],
  },
  {
    id: "lowStock",
    label: "Low stock",
    description:
      "On a product page, shows the real remaining inventory from Shopify when it is low.",
    priority: 6,
    fields: [
      {
        key: "threshold",
        label: "Show when stock is at or below",
        type: "number",
        min: 1,
        max: 100,
        default: 5,
      },
      message("Only {count} left in stock", "Use {count} for the remaining quantity."),
      ...timingFields({ delay: 10, duration: 8, cooldown: 60, maxPerSession: 2 }),
    ],
  },
];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Same-site paths and https links only (no javascript:, data:, // etc.).
export function safeUrl(value) {
  if (typeof value !== "string") {
    return "";
  }

  const url = value.trim();

  if (/^\/(?!\/)/.test(url) || /^https:\/\//i.test(url)) {
    return url.slice(0, 500);
  }

  return "";
}

function normalizeField(field, raw) {
  switch (field.type) {
    case "number": {
      const number = Math.round(Number(raw));
      if (!Number.isFinite(number)) {
        return field.default;
      }
      return Math.min(field.max, Math.max(field.min, number));
    }
    case "url": {
      const url = safeUrl(raw);
      return url || (raw === undefined ? field.default : "");
    }
    case "date":
      return typeof raw === "string" && DATE_PATTERN.test(raw) ? raw : "";
    default: {
      if (typeof raw !== "string") {
        return field.default;
      }
      const text = raw.trim().slice(0, field.maxLength ?? 120);
      return text || (field.key === "message" ? field.default : text);
    }
  }
}

export function getDefaultTriggers() {
  return normalizeTriggers({});
}

// Accepts untrusted input and returns a complete, valid settings object.
export function normalizeTriggers(input) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};

  for (const definition of TRIGGER_DEFINITIONS) {
    const raw =
      source[definition.id] && typeof source[definition.id] === "object"
        ? source[definition.id]
        : {};
    const trigger = {
      enabled:
        typeof raw.enabled === "boolean"
          ? raw.enabled
          : Boolean(definition.enabledByDefault),
    };

    for (const field of definition.fields) {
      trigger[field.key] = normalizeField(field, raw[field.key]);
    }

    result[definition.id] = trigger;
  }

  return result;
}

export function parseStoredTriggers(json) {
  try {
    return normalizeTriggers(JSON.parse(json));
  } catch {
    return getDefaultTriggers();
  }
}

const UNIT_MS = { seconds: 1000, minutes: 60000 };

// Builds the configuration the storefront reads. Only enabled, valid triggers
// are included, and times are converted to milliseconds.
export function toStorefrontConfig(triggers) {
  const config = { purchases: { enabled: triggers.purchases.enabled } };

  for (const definition of TRIGGER_DEFINITIONS) {
    if (definition.id === "purchases") {
      continue;
    }

    const trigger = triggers[definition.id];

    if (!trigger.enabled) {
      continue;
    }
    if (definition.id === "freeShipping" && !(trigger.threshold > 0)) {
      continue;
    }

    const output = {};

    for (const field of definition.fields) {
      const value = trigger[field.key];

      if (field.key === "delay") {
        output.delayMs = value * UNIT_MS[field.unit];
      } else if (field.key === "duration") {
        output.durationMs = value * UNIT_MS[field.unit];
      } else if (field.key === "cooldown") {
        output.cooldownMs = value * UNIT_MS[field.unit];
      } else {
        output[field.key] = value;
      }
    }

    config[definition.id] = output;
  }

  return config;
}
