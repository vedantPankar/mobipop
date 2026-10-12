# Campaigns: product popups for merchant-created campaigns

Status: revision 2, draft for review. Not implemented. Not committed.
Changes since revision 1: verified product picker and page-type facts, merchant
time zone handling (replaces UTC dates), testable storefront helpers, explicit
checks that retiring the old trigger is safe.

## Goal

A merchant can create several campaigns in the admin app. Each campaign has a
set of attached products. On the storefront, the popup shows those products one
at a time, using live product data from the store. This replaces the old single
"Campaign / new arrivals" trigger, which is retired completely so Campaigns is
the only campaign concept.

## Scope

In scope: campaign CRUD in the admin, multi-product selection with Shopify's
product picker, storefront delivery and display, merchant-local scheduling,
retirement of the old trigger.

Out of scope: analytics, per-product custom messages, A/B testing, collections
as a product source, per-campaign popup styling, Reorder (set aside by the
user for later).

## Verified facts this design depends on

| Fact | Source |
|---|---|
| `shopify.resourcePicker({ type: "product", ... })` is available through the App Bridge script that `AppProvider` already loads. No extra scope. | Shopify docs (Resource Picker API); `AppProvider` source |
| Options: `type`, `action` (`"add"` or `"select"`), `multiple` (`true` or a number = maximum selectable), `selectionIds` (array of `{ id, variants? }`), `filter` (`hidden`, `variants`, `draft`, `archived`, `query`), `query`. | Installed `@shopify/app-bridge-types` and docs |
| Returns `undefined` if the merchant cancels, otherwise an array of Product objects. Used fields: `id` (GID), `handle`, `title`, `images: [{ id, altText, originalSrc }]`, `status`. | Installed types |
| Liquid `request.page_type` values: `index` (home), `collection`, `list-collections`, `product`, `cart`, `search`, `page`, `blog`, `article`, `404`, `password`, `policy`, `metaobject`, `captcha`, `gift_card`, `customers/*`. Home is `index`; a collection page is `collection`; the page listing all collections is the separate `list-collections`. | Shopify Liquid docs (`request` object) |
| Admin GraphQL `shop { ianaTimezone }` validates against the schema with no access scope listed. | Schema validator |
| Local midnight to UTC conversion works with the built-in `Intl` API and no library, including DST-change days (prototype run: `2026-11-01` New York = `04:00Z`, `2026-03-08` New York = `05:00Z`, `2026-10-10` Kolkata = `2026-10-09T18:30Z`, Auckland = `2026-10-09T11:00Z`). | Prototype run during Phase 1 |

Not verified (cannot be from here): the dev store storefront is
password-protected (it redirects to `/password`), so actual `page_type` values
could not be observed on real pages. The Liquid documentation is the source;
the manual checklist includes a console check on the real storefront.

## Definitions

- **Campaign**: a named set of products plus a headline message and display
  rules.
- **Round**: one pass through a campaign's available products, shown as
  consecutive popups, one product each.
- **Active**: a campaign the storefront may currently show (see Status).
- **Store time zone**: the IANA zone of the shop (for example
  `America/New_York`), read from Shopify.

## Data model

New table `Campaign` (additive migration; existing tables untouched).

| Field | Type | Notes |
|---|---|---|
| `id` | String, cuid, primary key | |
| `shop` | String, indexed | shop domain; every query filters on it |
| `name` | String | internal label, 1 to 80 characters |
| `message` | String | headline shown in the popup, 1 to 120 characters |
| `active` | Boolean, default true | merchant's on/off switch |
| `startsAt` | DateTime, nullable | UTC instant, inclusive; null = no start limit |
| `endsAt` | DateTime, nullable | UTC instant, exclusive; null = no end |
| `timezone` | String, default "" | IANA zone the dates were entered in; empty when no dates are set |
| `discountCode` | String, default "" | optional, shown on each product popup |
| `pages` | String, default "[]" | JSON array, subset of `index`, `product`, `collection`; empty = all pages |
| `delay` | Int, default 10 | seconds after page load, 0 to 300 |
| `duration` | Int, default 8 | seconds each popup stays, 3 to 30 |
| `cooldown` | Int, default 1440 | minutes between rounds, 0 to 1440 |
| `maxPerSession` | Int, default 1 | rounds per browser session, 1 to 20 |
| `products` | String, default "[]" | JSON array of `{id, handle, title, image}` |
| `createdAt`, `updatedAt` | DateTime | |

`title` and `image` in `products` exist so the admin can display the selection;
the storefront never uses them. The table holds merchant content only: no
visitor, customer or order data.

### Limits

- At most 10 campaigns per shop (an 11th is rejected with a clear message).
- At most 20 products per campaign.
- The storefront receives at most 5 active campaigns; each round shows at most
  5 products.

## Scheduling and time zones (merchant-local, explicit, predictable)

The merchant picks a **start date** and an **end date** (both optional) with
date fields. They are interpreted in the **store time zone**, never silently in
UTC.

- **Start (inclusive):** local 00:00:00 on the start date, converted to the UTC
  instant `startsAt`. The campaign is active at and after that instant.
- **End (exclusive instant, inclusive date):** local 00:00:00 on the day after
  the end date, converted to `endsAt`. The campaign is active up to but not
  including that instant, so the merchant's end date is shown as the last full
  day it runs.
- **Active test:** `startsAt <= now < endsAt` using instants only, so the
  server's own time zone never matters.
- **Conversion:** `localDateToUtcInstant("YYYY-MM-DD", ianaTimezone)` in
  `app/utils/timezone.js`, using `Intl` only (no dependency). It handles DST
  change days. If a local midnight does not exist or repeats, the first valid
  instant at or after local midnight is used. An invalid or unknown zone is an
  error.
- **Where the zone comes from:** the admin loader and action read
  `shop { ianaTimezone }` through the Admin API (no extra scope). The admin form
  shows the zone next to the date fields ("Dates use your store time zone:
  America/New_York"). The zone used is saved in `timezone`.
- **If the zone cannot be read:** a campaign with dates cannot be saved and the
  merchant sees an error; a campaign without dates saves normally. It never
  falls back to UTC silently.
- **Editing and display:** the form and list convert `startsAt` back to a local
  date in the saved `timezone`, and `endsAt - 1 ms` back to the local end date.
  If the store's time zone changes later, saved campaigns keep their original
  instants; re-saving re-interprets the displayed dates in the current zone, and
  the form says so when the saved zone differs from the current one.
- **Validation:** both dates must be real calendar dates (`2026-02-31` is
  rejected); the end date may equal the start date (a one-day campaign) but not
  precede it.

## Validation (server-side, pure functions, applied on every save)

`normalizeCampaignInput(input, { timezone })` returns `{ ok: true, value }` or
`{ ok: false, errors }` with per-field messages. Input is untrusted.

- `name`: trimmed, required, max 80.
- `message`: trimmed, required, max 120.
- `active`: only boolean `true` or the string `"true"` enables.
- `startDate`, `endDate`: empty or a real `YYYY-MM-DD`; `endDate >= startDate`;
  if either is set, `timezone` must be valid (see above).
- `discountCode`: empty, or 1 to 40 characters of letters, digits, `-`, `_`.
- `pages`: array whose values are all in `{index, product, collection}`;
  duplicates removed; unknown values rejected.
- `delay`, `duration`, `cooldown`, `maxPerSession`: integers clamped into their
  ranges; non-numeric falls back to the default.
- `products`: array, at most 20; each entry needs
  - `id` matching `gid://shopify/Product/<digits>`,
  - `handle` URL-safe (no whitespace, `/`, `?`, `#`, `%`, `\`; 1 to 255
    characters),
  - `title` string, truncated to 255,
  - `image` empty or an `https://` URL.
  Duplicate ids are removed (first wins). Invalid entries are rejected with an
  error rather than silently dropped.
- A campaign with no products can be saved but is never served; the list shows
  a "No products" status.

`mapPickerProduct(product)` converts a picker result to the stored shape
(`{ id, handle, title, image: images[0]?.originalSrc ?? "" }`) and returns
`null` for anything missing an `id` or `handle`.

## Status

`getCampaignStatus(campaign, now)` returns the first that applies:

1. `paused`: `active` is false,
2. `scheduled`: `startsAt` is set and `now < startsAt`,
3. `ended`: `endsAt` is set and `now >= endsAt`,
4. `empty`: no products,
5. `active`.

Invalid stored dates or JSON are treated as unset or empty so a bad row can
never break the storefront payload.

## Storefront payload

`/apps/sales-popup` (App Proxy, signature verified, shop from the verified
session) gains a top-level `campaigns` array next to `purchase`, `template` and
`triggers`: only `active` campaigns, ordered by `createdAt` ascending, at most 5.

```json
{
  "id": "…",
  "message": "New arrivals",
  "discountCode": "WELCOME10",
  "pages": ["product"],
  "delayMs": 10000,
  "durationMs": 8000,
  "cooldownMs": 86400000,
  "maxPerSession": 1,
  "handles": ["linen-shirt", "wool-scarf"]
}
```

`handles` has at most 5 entries (first five in saved order). Titles, images and
prices are not sent. If loading campaigns fails, the rest of the payload is
still returned with `campaigns: []`. The payload is built by
`loadStorefrontState(db, shop, now)` so it can be tested directly.

## Storefront behavior

New trigger type `productCampaign` (priority 3, the existing promotion slot,
after purchases and cart reminders). Per campaign:

1. **Page filter.** Liquid exposes `request.page_type` as `data-page-type`.
   An empty `pages` list means all pages; otherwise the current page type must
   be in the list (`index`, `product`, `collection`).
2. **Eligibility.** Per campaign key `campaign:<id>`: delay since page load,
   cooldown since the last round started, per-session round limit. A campaign
   already queued or showing is not queued again.
3. **Product data.** For each handle (up to 5, skipping the product page the
   visitor is on, identified by `data-product-handle`) fetch
   `{routes.root_url}products/{encodeURIComponent(handle)}.js` in parallel. A
   product is used only if the request succeeds and `available` is true;
   missing, unpublished, sold-out and failed products are skipped.
4. **Round.** If at least one product is usable, queue them as consecutive
   popups in saved order. The round counts as one display (cooldown and session
   limit) when its first popup is shown. If none is usable, nothing is shown or
   counted.
5. **Each popup:** product image (or placeholder), the campaign message as the
   heading line, product title, price, an optional "Use code X" line, and a
   "Shop now" button to the product URL from the product data (validated:
   same-site path or https).
6. **Price:** shown only when the visitor's active currency equals the shop
   currency (same rule as free shipping); otherwise omitted. Never converted.
7. **Queue:** one popup visible at a time, existing queue limits and priorities.
   The existing popup element and styling; no new DOM.
8. **Failure handling:** errors fail silently with no console output.

### Testable helpers

Pure storefront logic lives in a classic script,
`extensions/sales-popup/assets/sales-popup-helpers.js`, loaded with
`<script src="{{ 'sales-popup-helpers.js' | asset_url }}" defer>` so it runs
before the inline script (deferred scripts run before `DOMContentLoaded`). It
assigns `globalThis.SalesPopupHelpers`. Functions: `matchesPage`,
`selectHandles` (cap, skip current product, de-duplicate), `isProductUsable`,
`buildRoundItems` (turns product data into popup content objects),
`formatPrice`, and the small shared `safeUrl`, `safeImage` and `fill` that the
inline script then reuses instead of keeping its own copies. Tests load the file
with `node:vm` into a sandbox and call these functions. The inline script
requires the helpers: if `window.SalesPopupHelpers` is missing the popup stays
hidden rather than running half-configured (the file ships in the same
extension version, so a mismatch is not expected).

**Performance impact of the extra request:** one additional request per
storefront page view for a ~4.5 KB script (about 1.9 KB gzipped). It is served
from Shopify's CDN with a versioned URL, so browsers cache it after the first
view, and it loads with `defer`, so it never blocks page rendering or the
popup. Campaign product lookups (up to 5 small requests to the store's own
`/products/{handle}.js`) happen only when a campaign is eligible after the
page filter, delay, cooldown and per-visit limit, never on every page view.

Needs manual verification (cannot be unit tested without a browser): DOM
rendering, `fetch` against a real store, timers and queue interplay,
`data-page-type` actually matching the page, and the ordering against other
triggers.

## Admin behavior

New nav item **Campaigns** (order: Dashboard, Popup settings, Campaigns,
Design, Returns, Exchange & Reorder).

- **List** (`/app/campaigns`): table with name, status badge (Active, Paused,
  Scheduled, Ended, No products), date range in the store time zone, product
  count, and actions Edit, Pause/Resume, Delete (with confirmation). Empty
  state with a "Create campaign" button; creation disabled with an explanation
  at the 10 campaign limit.
- **Create/edit** (`/app/campaigns/new`, `/app/campaigns/:id`): all fields
  above, server validation with inline errors, success and error banners. Date
  fields use `s-date-field`. **Select products** calls
  `shopify.resourcePicker({ type: "product", action: "select", multiple: 20,
  selectionIds: current.map(({ id }) => ({ id })), filter: { variants: false,
  hidden: false, draft: false, archived: false } })`. A cancelled picker
  (`undefined`) changes nothing; a result replaces the list after
  `mapPickerProduct`. The selection shows as thumbnails, titles and remove
  buttons.
- A campaign of another shop is never readable or writable: every load and
  write filters on the session's shop and returns 404 otherwise.

## Retiring the old "Campaign / new arrivals" trigger

Removed completely:

- Its definition in `app/utils/popup-triggers.js` (`id: "campaign"` and its
  `imageUrl`, `startDate`, `endDate` fields), `isCampaignActive`, and the
  branch in `toStorefrontConfig`. The Popup settings card disappears
  automatically (the page renders from definitions).
- In `star_rating.liquid`: `campaign` in `PRIORITY` and `ENGAGEMENT_TYPES` and
  `BUILDERS.campaign`.
- Obsolete test assertions; any campaign wording in the Popup settings text.

Safety for everything else (verified by code inspection, locked in by tests):

- `normalizeTriggers` iterates `TRIGGER_DEFINITIONS` only, so a stale stored
  `campaign` object is ignored, never an error, and is dropped the next time the
  merchant saves Popup settings. No migration and no database rewrite.
- The other triggers (`purchases`, `cartReminder`, `abandonedCart`, `discount`,
  `freeShipping`, `productReminder`, `lowStock`) are independent definitions.
  Tests compare their normalized defaults and storefront config for a sample
  settings object against explicit expected values, and assert the popup script
  still parses and still lists all remaining types.
- The old data is not converted (it has no products). The `triggers` column
  stays.

## Privacy and safety

- No visitor data stored or sent; cooldown and limits are timestamps and
  counters in the visitor's own browser, as with the other triggers.
- Handles are validated server-side and URL-encoded on the storefront; button
  and image URLs are validated (same-site path or https).
- Storefront fetches use public store data only.

## Scopes and configuration

No scope changes and no change to `shopify.app.toml`: the picker runs in the
admin session and the store time zone is readable without a scope.

## Testing

Automated (`node:test`, no new dependencies):

- **Validation:** every rule, boundary and message.
- **Time zones:** `localDateToUtcInstant` for New York (including both DST
  change days), Kolkata, Auckland, UTC; start/end boundary instants; one-day
  campaigns; invalid zones; conversion back to display dates.
- **Status and filtering:** paused, scheduled, ended, empty, active, the exact
  boundary instants (`now == startsAt`, `now == endsAt`), malformed stored data.
- **Payload:** only active campaigns, caps of 5 campaigns and 5 handles, no
  titles or images, per-shop isolation, `campaigns: []` on failure.
- **Persistence** on a real temporary SQLite database built from the migrations:
  create, update, delete, list, defaults, per-shop isolation, the 10 campaign
  limit.
- **Picker mapping:** `mapPickerProduct` with real-shaped picker results.
- **Storefront helpers** via `vm`: page filter, handle selection, product
  usability, round building, price and URL helpers.
- **Regression:** old trigger gone from definitions, storefront config and
  script; other triggers unchanged; script syntax; navigation; helpers file
  exists and is referenced.

Also: ESLint, `react-router build`, `prisma validate`, migration-versus-schema
diff, `shopify app config validate`, Theme Check.

Manual (merchant dev store): see the implementation plan.
