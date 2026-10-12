# Campaigns: manual test checklist

Automated tests cover validation, time zone conversion, status and date
filtering, the API payload, persistence and the pure storefront helpers.
Everything below needs Shopify (admin, picker, storefront) and has NOT been run.

## Prerequisites
- Stop any old dev server, then run `npm run dev` and wait for "Ready, watching
  for changes". This loads the new `Campaign` table, the Prisma client and the
  storefront helper asset.
- A dev store with at least 4 published products: one sold out (or with
  inventory 0 and "continue selling" off), and one product not published to the
  Online Store. Plus a discount code (for example `SAVE10`).
- Enter the storefront password if the store is password protected.
- The Sales Popup app embed is switched on in the Theme Editor.

## A. Admin: navigation and list
1. The app nav shows: Dashboard, Popup settings, Campaigns, Design, Returns,
   Exchange & Reorder.
2. Open **Campaigns**: empty state "No campaigns yet" and a **Create campaign**
   button.
3. Popup settings has no "Campaign / new arrivals" card; the other triggers
   (Cart reminder, Abandoned cart, Discount, Free shipping, Product reminder, Low
   stock, Recent purchases) are still there and their saved values are intact.

## B. Admin: product picker (not yet exercised in a real admin)
1. Click **Create campaign**. The Schedule section names your store time zone.
2. Click **Save campaign** with an empty name: an inline error under the name;
   nothing is saved.
3. Fill in a name and message. Click **Select products**. Shopify's picker opens:
   confirm draft, archived and unpublished products are NOT listed.
4. Select 3 products and confirm: 3 rows appear with thumbnails and titles, and
   the counter shows "3 of 20 selected".
5. Reopen the picker: the same 3 are preselected. Add one, deselect one, confirm:
   the list updates to match.
6. Open the picker and cancel/close it without confirming: the list is unchanged.
7. Click **Remove** on one row: it disappears.
8. Try to select more than 20 products in the picker: it stops you at 20.
9. Save with a bad discount code (`bad code!`): inline error. Save with an end
   date before the start date: inline error. Nothing is saved either time.
10. Save a valid campaign: you return to the list; the row shows status Active,
    the right product count, and "Always on" (no dates).
11. Reload the page: it is still there. Click **Edit**: all fields and products
    reload exactly as saved.

## C. Admin: scheduling and time zones
1. Create a campaign with start date = tomorrow (store local). In the list its
   status is **Scheduled** and the dates show with your store time zone.
2. Edit it: the start date shown is the same date you entered (not shifted).
3. Set start = today: status becomes **Active**. Set end = yesterday (start
   earlier): status **Ended**. Set start = today and end = today: **Active**.
4. Boundary check, if practical: with start = tomorrow, reload the list shortly
   after your store's local midnight; it should flip to Active at local midnight,
   not at UTC midnight.
5. Time zone change (optional): change the store's time zone in Shopify
   settings, reopen a dated campaign: a warning says the dates were set in the
   old zone; the list still shows the original dates; the status does not change
   until you re-save.
6. If you can make the time zone unreadable (not normally possible), saving
   dates should be refused with a message, never silently using UTC.

## D. Admin: pause, delete, limits, isolation
1. **Pause**: status becomes Paused; **Resume**: back to Active.
2. **Delete** asks for confirmation; confirming removes the row, cancelling
   keeps it.
3. Create campaigns until you have 10: **Create campaign** becomes disabled with
   a limit message; opening `/app/campaigns/new` directly shows the warning and
   Save is disabled.
4. If you have a second dev store with the app: campaigns are not shared.
5. Opening `/app/campaigns/does-not-exist` shows a not-found page.

## E. Storefront: actual `request.page_type` values
Open the storefront in a private window, open the browser console, and run
`document.getElementById("sales-popup").dataset.pageType` on each page:
- Home page: expect `index`.
- A collection page (`/collections/<handle>`): expect `collection`.
- A product page: expect `product`.
- Also note (do not rely on): the all-collections page should be
  `list-collections`, the cart `cart`.
Report anything different; the page filter depends on these names.
Also check `document.getElementById("sales-popup").dataset.productHandle` on a
product page equals that product's handle.

## F. Storefront: popups
Set the campaign to small values for testing: delay 5, duration 5, cooldown 0,
max rounds 5. Keep the console open.

1. All-pages campaign with 3 products: on the home page, after ~5 seconds the
   popup shows product 1 (image, your message as the heading, product title,
   price, **Shop now**), then product 2, then product 3, one popup at a time,
   each for ~5 seconds.
2. Click **Shop now**: you land on that product's page.
3. The sold-out and the unpublished products are skipped. A campaign whose
   products are all unavailable shows nothing and no errors appear.
4. Add a discount code: each product popup shows "Use code SAVE10".
5. Pages filter: set Product pages only: nothing on the home page, popups on
   product pages. Repeat with Home only and Collection only.
6. On a campaign product's own page, that product is skipped (the others show).
7. Scheduling: a campaign with start tomorrow shows nothing; end yesterday shows
   nothing; today shows it.
8. Pause the campaign: within the Theme Editor's "Notification check interval"
   it stops appearing after the next check.
9. Cooldown and limit: set cooldown 1440 and max rounds 1. After one round,
   reload: no repeat. Clear site data to reset.
10. Priority: enable Cart reminder, add an item to the cart, and confirm the cart
    reminder shows before campaign popups and only one popup is ever visible.
11. Currency: if Markets are set up and you view the store in another currency,
    the price line is hidden (never converted).
12. Close button: closing a campaign popup moves on to the next product.
13. The console shows no errors, and the dev terminal shows no errors.
14. Network tab: confirm the helpers file `sales-popup-helpers.js` loads once and
    is cached on later pages, and campaign product requests (`/products/….js`)
    happen only when a round is eligible, at most 5 per round.

## What passing means
Every step above behaves as described. Report any failure with the step number,
what you saw, and any console or terminal text.
