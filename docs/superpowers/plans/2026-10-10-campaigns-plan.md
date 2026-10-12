# Implementation plan: Campaigns

Status: revision 2, draft for review. Not implemented. Not committed.
Spec: `docs/superpowers/specs/2026-10-10-campaigns-design.md`

Ground rules: Shopify scopes and `shopify.app.toml` are not changed. No new
dependencies. Tests use `node:test`. No commits, pushes or deploys. Reorder is
not touched. Existing popup behavior (purchase queue, cart, shipping and product
triggers, templates) must keep working. Each phase ends with a checkpoint
(`npm test`, `npm run lint`, `npx react-router build`).

## Phase 1: Retire the old campaign trigger

| File | Change | Dependencies / reason | Tests |
|---|---|---|---|
| `app/utils/popup-triggers.js` | Remove the `campaign` definition, `isCampaignActive`, and its branch in `toStorefrontConfig`; update the header comment. | The Popup settings card is rendered from definitions, so it disappears with no UI edit. `normalizeTriggers` ignores unknown stored keys. | `tests/regression.test.js`: replace the old campaign-date test with (a) no `campaign` definition, (b) storefront config never has `campaign`, (c) legacy stored `{campaign: {...}}` is ignored without error and absent from the result, (d) explicit expected normalized defaults and storefront config for each remaining trigger. |
| `extensions/sales-popup/blocks/star_rating.liquid` | Delete `campaign` from `PRIORITY` and `ENGAGEMENT_TYPES` and delete `BUILDERS.campaign`. | Script must still parse. | Script-syntax test; assertion that remaining types are listed and `BUILDERS.campaign` is gone. |
| `app/routes/app.settings.jsx` | Edit text only if it mentions campaigns. | Cosmetic. | None. |

## Phase 2: Time zones, validation and data

| File | Change | Dependencies / reason | Tests |
|---|---|---|---|
| `app/utils/timezone.js` (new, pure) | `isValidTimeZone(tz)`, `localDateToUtcInstant(dateStr, tz)`, `utcInstantToLocalDate(instant, tz)`, `addDays(dateStr, n)`. `Intl` only. | Used by campaigns validation and the admin form. | `tests/timezone.test.js`: New York (both DST change days), Kolkata (+05:30), Auckland, UTC; start/end boundary instants; one-day campaign; `endsAt - 1ms` maps back to the end date; invalid zone and invalid dates throw or return errors; nonexistent-midnight rule. |
| `prisma/schema.prisma` | Add `model Campaign` per spec with `@@index([shop])`. | Additive. | `prisma validate`. |
| `prisma/migrations/<timestamp>_add_campaigns/migration.sql` | `CREATE TABLE "Campaign"` and index. Apply to the dev DB with `migrate deploy` (data kept). | Project's existing migration workflow. | Migration-vs-schema diff; the persistence test builds its DB from the migrations. |
| `app/utils/campaigns.js` (new, pure) | Constants and limits, `normalizeCampaignInput(input, { timezone })`, `mapPickerProduct`, `getCampaignStatus(campaign, now)`, `parseProducts`, `parsePages` (safe JSON), `toStorefrontCampaigns(campaigns, now)`, `campaignToFormValues(campaign)` (instants back to local dates). | Imports `timezone.js` with explicit `.js` paths. No I/O, no logging. | `tests/campaigns.test.js`: every validation rule and message, boundaries (80/120/40 chars, 20 products, duplicates), date order rules, status for all five states at exact boundary instants, malformed stored data, payload caps and shape (no titles/images), `mapPickerProduct` with real-shaped picker results (image present, no images, missing handle). |
| `app/utils/shop-timezone.server.js` (new) | `getShopTimeZone(admin)` runs `shop { ianaTimezone }`, validates the zone, returns `null` on any failure (static log only). | Admin client injected. GraphQL validated against the schema. | `tests/shop-timezone.test.js` with a fake admin: valid zone, invalid zone string, GraphQL errors, thrown error. |
| `app/utils/campaigns.server.js` (new) | With `db` injected: `listCampaigns`, `getCampaign`, `createCampaign` (10 per shop limit), `updateCampaign`, `deleteCampaign`, `setCampaignActive`, `loadActiveCampaigns(db, shop, now)`. Every query filters by `shop`; not found returns `null`. | Depends on `campaigns.js`. | `tests/campaigns-persistence.test.js` on a real temporary SQLite DB from migrations: CRUD, defaults, per-shop isolation (cross-shop get/update/delete return nothing), limit of 10, malformed stored JSON does not throw. |

## Phase 3: Storefront payload

| File | Change | Dependencies / reason | Tests |
|---|---|---|---|
| `app/utils/storefront-state.server.js` (new) | `loadStorefrontState(db, shop, now)` returns `{ purchase, template, triggers, campaigns }` (logic moved out of the route unchanged, plus campaigns). Campaign failure gives `campaigns: []` without affecting the rest. | Needed to test payloads without Shopify. | `tests/storefront-state.test.js` with a fake db: purchase only when enabled, template validation, trigger config, only active campaigns, `campaigns: []` on failure, exact top-level keys. |
| `app/routes/api.purchases.latest.jsx` | Keep the App Proxy signature check and error handling; call `loadStorefrontState`. Response stays backward compatible (new `campaigns` key only). | Existing popup JS ignores unknown keys. | Covered above; regression test for required keys and the 500 path. |

## Phase 4: Storefront engine

| File | Change | Dependencies / reason | Tests |
|---|---|---|---|
| `extensions/sales-popup/assets/sales-popup-helpers.js` (new) | Classic script assigning `globalThis.SalesPopupHelpers` with `matchesPage`, `selectHandles`, `isProductUsable`, `buildRoundItems`, `formatPrice`, `safeUrl`, `safeImage`, `fill`. Pure, no DOM. | Loaded before the inline script. | `tests/storefront-helpers.test.js` using `node:vm`: page filtering for each page type and empty list, handle cap and current-product skip and de-duplication, unusable products (`available: false`, bad shapes), round items (message, title, price shown or hidden by currency, code line, safe URLs, placeholder when no image), price formatting fallbacks. |
| `extensions/sales-popup/blocks/star_rating.liquid` | Add `<script src="{{ 'sales-popup-helpers.js' | asset_url }}" defer></script>`; `data-page-type="{{ request.page_type }}"`, `data-product-handle`, `data-root-url="{{ routes.root_url }}"`; add `productCampaign` to `PRIORITY` (3) and `ENGAGEMENT_TYPES`; store `campaigns` from the payload; new `runCampaigns()` inside the existing tick (eligibility, parallel `/products/{handle}.js` fetches, round enqueue, first item records cooldown/session count). The inline script switches to the helpers' `safeUrl`, `safeImage`, `fill` and skips campaigns if the helpers are missing. | Reuses the single popup element, queue and `renderItem`. | Script-syntax test; regression: one popup element, helpers referenced, all trigger types present. DOM, fetch, timers and ordering are manual. |

## Phase 5: Admin UI

| File | Change | Dependencies / reason | Tests |
|---|---|---|---|
| `app/routes/app.jsx` | Add `Campaigns` between Popup settings and Design. | Nav order per spec. | Update the navigation regression test. |
| `app/routes/app.campaigns._index.jsx` (new) | Loader lists campaigns with computed status and local date ranges; actions: delete (confirmation) and pause/resume; empty state; create disabled at 10. | `campaigns.server.js`, `shop-timezone.server.js`. | Logic covered in Phases 2 to 3; route wiring by lint/build and a file-existence regression test. |
| `app/routes/app.campaigns.$id.jsx` (new) | `id === "new"` creates; otherwise edit (404 if not this shop's). All fields, inline errors from `normalizeCampaignInput`, store time zone note, `s-date-field` dates, picker button with the options from the spec, product list with remove buttons, redirect to the list after create. Blocks saving dates when the zone is unavailable. | Picker facts verified in the spec. | Validation, time zones and persistence covered above. |
| `app/components/CampaignProductList.jsx` (new) | Selected products with thumbnails, titles and remove buttons. | Used by the form. | Lint/build. |

## Phase 6: Documentation

- `docs/superpowers/campaigns-manual-test-checklist.md` with the manual steps
  below (written during implementation).

## Commands (each checkpoint and at the end)

```
npm test
npm run lint
npx react-router build
npx prisma validate
# migration vs schema (apply migrations to a scratch SQLite first):
npx prisma migrate diff --from-url file:<scratch> --to-schema-datamodel prisma/schema.prisma --exit-code
shopify app config validate
shopify theme check --path extensions/sales-popup
```

`shopify app config validate` may open a Shopify CLI login if the session
expired. No deploy is run.

## Manual testing (not runnable from here)

Prerequisites: restart `npm run dev` and wait for "Ready" so the new table,
Prisma client and the helpers asset load; a dev store with at least 4 published
products, one sold out, one not published to the Online Store; a discount code;
the storefront password entered so the store is viewable.

### Admin product picker and form
1. Open **Campaigns**: empty state. Click **Create campaign**.
2. Save with an empty name: inline error, nothing saved.
3. Fill name and message. **Select products**: Shopify's picker opens, showing
   no draft, archived or unpublished products. Select 3; confirm: 3 thumbnails
   with titles appear.
4. Reopen the picker: the 3 are preselected. Add one, remove one, confirm: the
   list updates. Cancel the picker: the list is unchanged. Use a remove button.
5. Try to select more than 20: the picker stops you.
6. Dates: confirm the form names your store time zone. Set an end date before
   the start date: inline error. Enter an invalid code (`bad code!`): inline
   error.
7. Save: you return to the list with status Active and the right product count
   and dates. Reload: values persist. Edit: products and dates reload (dates
   show the same days you entered).
8. Pause, resume, then delete (confirmation shown).
9. Create campaigns up to 10: the 11th is blocked with a message.
10. If a second dev store exists: campaigns are not shared between stores.
11. Time zone check: save a campaign with start = today and note in the list
    that it is Active now (or Scheduled if you pick tomorrow); the status flips
    at your store's local midnight, not at UTC midnight.

### Storefront
Use a private window, set small values (delay 5, cooldown 0, duration 5, max 5)
and enable the Sales Popup app embed. Open the browser console and keep it open.

1. Confirm the page type: in the console run
   `document.getElementById("sales-popup").dataset.pageType`. Expect `index` on
   the home page, `collection` on a collection page, `product` on a product
   page. Report anything else; the page filter mapping depends on it.
2. All-pages campaign with 3 products: on the home page, after the delay, the
   popup shows product 1 (image, campaign message, title, price, Shop now),
   then 2, then 3, one at a time.
3. Click **Shop now**: you land on that product's page.
4. Sold-out and unpublished products are skipped; a campaign whose products are
   all unavailable shows nothing.
5. With a code set, each popup shows "Use code X".
6. Pages filter: Product only: nothing on home, popups on product pages.
   Repeat for Collection and Home.
7. On a campaign product's own page, that product is skipped.
8. Scheduling: start tomorrow shows nothing; end yesterday shows nothing;
   today shows it. Check just after your store's local midnight if practical.
9. Pause: it stops after the next payload check (within the notification
   interval).
10. Cooldown 1440 and max 1: after one round, reload and confirm no repeat;
    clear site data to reset.
11. Priority: with a cart item and a cart reminder enabled, the cart reminder
    shows before the campaign and only one popup is visible at a time.
12. Currency: if Markets are set up and you view in another currency, the price
    line is hidden.
13. Popup settings has no "Campaign / new arrivals" card; other triggers still
    work. Console and dev terminal show no errors.

## Risks and open questions

- Real `page_type` values were verified from Shopify's documentation only
  (the dev store is password protected); manual step 1 confirms them.
- The picker's behavior in the embedded admin (preselection, cancel, limit) is
  verified against types and docs, not run; the admin checklist covers it.
- The `assets` helpers file adds one extra request per storefront page and one
  more file to the theme extension; the inline script degrades gracefully if it
  fails to load.
- `/products/{handle}.js` returns 404 for unpublished products and can behave
  differently on password-protected stores or with localized URLs
  (`routes.root_url` is used for the prefix).
- Rounds cost up to 5 small public requests, only when the campaign is eligible.
- A shop time zone change leaves saved instants unchanged; the form flags the
  mismatch (documented in the spec).
- The old trigger's stored `campaign` JSON stays in `ShopSettings.triggers`
  until the merchant next saves Popup settings; harmless and intentional.

## Out of scope

Analytics, per-product custom messages, A/B testing, collections as a product
source, per-campaign styling, Reorder.
