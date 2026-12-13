# CLAUDE.md — متجر وصلة (Wasleh.jo)

Online store for phone accessories, aimed at students in Jordan. The UI is Arabic (RTL).
The owner speaks **Jordanian Arabic**. Reply to them in Jordanian Arabic and keep explanations simple and non-technical.

## Project layout
- `index.html` holds the whole site (store, customer account and admin panel) in one file.
  - Tailwind is a built file, `styles.css` (no CDN). It holds only the classes written in `index.html`, so never build a class name from pieces in JS; write it in full or add it to the safelist in `tools/tailwind.config.cjs`. Fonts are Cairo and Space Grotesk.
  - Firebase v10.12.2 loads with a dynamic `import()` from gstatic, inside try/catch. If it fails, the site goes into **preview mode** with demo data.
- `firestore.rules` is the real protection. Anything checked only in the UI is cosmetic.
- `tools/update-csp.mjs` updates the script hashes in the Content-Security-Policy.
- `tools/package.json` + `tools/tailwind.config.cjs` + `tools/tailwind.css` rebuild `styles.css`: `cd tools && npm ci && npm run build:css`.
- `.github/workflows/csp-hash.yml` runs on every push to `main` that touches `index.html`: it rebuilds `styles.css` and updates the CSP hashes, and commits them.
- `SECURITY.md` explains the protections and the manual steps.
- Offline / install (PWA): `sw.js` (service worker, scope = the site folder), `manifest.webmanifest`, `icons/`. Firestore uses `persistentLocalCache` (a copy on the device). Change `VERSION` in `sw.js` to drop old saved copies; a new Firebase SDK version needs its URL updated there too. Ordering offline is blocked in the checkout (`navigator.onLine`).

## Hosting
- GitHub Pages serves branch `main`, root folder: https://wasleh.github.io/wasleh/
- Firebase project `wasleh-37af8`. appId: `wasleh-jo-default`.

## Data (Firestore)
Everything lives under `artifacts/wasleh-jo-default/public/data/`:

| Path | What it holds |
|---|---|
| `storeConfig/main` | Store settings. Public read. Must never contain `adminPin` or any secret. `promoCode` = the code shown in the top bar ('' = none; `promoActive` follows it); `promoPercent` is old and unused. Delivery: `govFees` {governorate: fee} (12 boxes in the admin delivery tab, 0–50; an old config without it falls back to `ammanFee` / `govFee`), `freeShipMin` (free delivery when productsTotal after discount ≥ it; 0 = never free). |
| `products/{id}` | Products and stock. `sortOrder` = position in the store (1 = first, set by the admin with ↑↓ / a position box; products without it go last; a new product gets max+1). `suggested` = up to 4 product ids shown under the product in the quick view ([] = automatic: up to 4 from the same category, store order; hidden/sold-out picks are skipped, and if none is left it goes automatic). Only the admin can change these (buyers may touch only `stock`/`colorStock`/`lastOrderId`). |
| `orders/{id}` | Orders. Status is one of: جديد / قيد التجهيز / مع المندوب / تم التسليم / ملغي. Each line has `colorId` (colour id, `#<position>` for an old colour without id, `''` = no colour); lines are sorted by (docId, colorId). `stockTake` = `{ docId or docId__colorId: qty }`, exactly the lines; a buyer may lower a product's stock only by that (checked in the product, order and `customers/{uid}` rules, split because of the 1000-expression limit per document). Promo: `promoCode` ('' = none), `promoType` ('percent' / 'fixed' / ''), `promoValue`, `discount` (JD); productsTotal = sum − discount. No code: the order rule checks the sum for ≤5 lines; with a code the `promoCodes/{code}` rule checks everything over all lines. `ref` (optional) = the promoter code the customer came through (`?ref=`, kept on the device 30 days, last link wins; the rule checks only its shape). Old orders have `promoApplied` + `promoPercent` instead (the admin panel handles both; new orders can't carry them). The admin panel shows "⚠️ الخصم مش مطابق" for any order. |
| `promoCodes/{CODE}` | One doc per code, id = the code (`^[A-Z0-9]{3,20}$`): `type` percent/fixed, `value` (≤90 % / ≤500 JD), `minOrder` (sum before discount), `startMs`, `endMs` (0 = none; Amman midnight, endMs = the day after the last day), `maxUses` (0 = no limit), `perCustomer`, `active`, `uses`, `lastOrderId`, `createdAtMs`. Anyone may `get` one code, only the admin may list/write. A buyer may only do `uses + 1` and `lastOrderId` = their new order, in the order's commit (`promoUseOk`). Cancelling an order gives the use back (admin), bringing it back takes it again. The old single code is moved here once, the first time the admin opens the panel. |
| `promoters/{code}` | Promoters (المعلنين والمروّجين): id = the link code `^[a-z0-9-]{2,24}$` (link `<site>/?ref=<code>`), `{name 2–60, phone ≤20, note ≤200, active, createdAtMs}` (`validPromoter`). Admin only (read/write). Stats = orders with that `ref` (orders, delivered, sales, profit before expenses) + server count of visits (`getCountFromServer`, by month on `at`). |
| `promoters/{code}/visits/{uid}` | `{at}` (= server time): one per visitor, created by that visitor (anonymous too) for an ACTIVE promoter, create only, so a device counts once. Admin reads/deletes (deleting a promoter deletes these). Not in the backup. |
| `promoCodes/{CODE}/uses/{phone}` | `{orderId}`: once-per-customer record, created by the buyer with the order (create only, so a phone can't use the code twice). Admin reads/deletes; deleting a code deletes these too. |
| `promoCodes/BDAY<year>_<uid>` | A customer's birthday gift: a code doc of the same shape (maxUses 1, perCustomer false), created by that customer (Google) with one of the `birthdayOffers/main` offers, `startMs`/`endMs` = the `days` (default 7) from their birthday's Amman midnight (`bdayGiftOk`; no waiting period after saving the date: the owner removed it). Only that uid may use it (`promoUseOk`). Kept out of the admin codes list (`appState.bdayGifts`); shown as "هدية عيد ميلاد 🎂". |
| `promoCodes/W<10 chars>` | A scratch-card prize: a code doc of the same shape plus `phone` (only that phone may use it) and `srcOrder` (the order that won it), maxUses 1. Created by the buyer in the card's transaction, stopped (`active` false, `endMs` 0); the admin's تم التسليم turns it on for `validDays` (`scratchFollowOrder`), leaving that status or cancelling stops it. Kept out of the admin codes list (`appState.scratchCodes`). |
| `scratchConfig/main` | `{active, minOrder, loseWeight 0–1000 ("حظ أوفر" chance), validDays 1–365, hours 1–168 (how long after the order the card can be scratched), title ≤80, loseText ≤200, guests}`. Admin writes; signed-in read. |
| `scratchPrizes/{id}` | `{label, type percent/fixed, value, minOrder, weight 0–1000 (chance), max (0 = no limit), won, active, lastOrderId, createdAtMs}`. Admin writes; a buyer may only do `won + 1` + `lastOrderId` = their new card's order, in the card's transaction (`prizeWonOk`). |
| `scratchCards/{orderId}` | `{uid, prizeId ('' = حظ أوفر), code ('' or W<order number's 10 chars>), createdAtMs}`: one per order, created by that order's owner (`scratchCardOk`); the draw is client-side. Admin lists/edits/deletes. |
| `birthdays/{uid}` | `{month, day, setAt}` (no year; 29 Feb not allowed): created once by the customer (Google, `setAt` = server time); admin reads/lists/changes/deletes (deleting lets the customer set it again). |
| `birthdayOffers/main` | `{offers: [{type percent/fixed, value, minOrder}] ≤ 10, active, days (gift length 1–30, default 7), title (≤80), message (≤300, `{name}` = first name), collect (show the date box), remind (daily reminder)}`. Admin writes; any signed-in user reads. The gift rule reads `days` from it (`waitDays` is old: allowed in the doc, ignored). The admin can also create `birthdays/{uid}` and hand out `BDAY<year>_<uid>` gifts. |
| `customers/{uid}` | Customer profiles. `lastOrderAt` / `lastOrderId` hold the throttle (one order per minute). |
| `adminPrivate/productCosts` | Cost prices. Admin only. |
| `adminPrivate/orderCosts` | The cost frozen for each order: `orders: { orderId: [cost per item] }`. Admin only. Never put costs on the order (the customer can read their order). |
| `adminPrivate/customerOverrides` | Admin edits and deletions of customers. Admin only. |
| `adminPrivate/finance` | Finance settings: `accounts` [{id, name, opening}], `salesAccountId`, `startedAtMs` (sales count from then), `expenseTypes`, `suppliers`, `couriers` [{id, name, phone, pay, govPay: {governorate: pay}}], `partners` [{id, name, share %}] (the owner gets 100 − the partners' total), `slowDays` (slow-mover threshold, default 60), `coverDays` (running-low alert, default 14), `recurring` (monthly expenses, `lastMonth` = last month added), `closedThrough` ('YYYY-MM' or '': finance docs dated up to the end of that month are locked by the rules), `closings` {month: {net, sales, profit, expenses, closedAtMs, by}} (snapshot taken at closing), `tax` {on, rate %, fromMs} (prices include the tax), `targets` {'YYYY-MM': {type: 'sales' (products after discount, no delivery) / 'profit' (before expenses), amount}} (monthly target card at the top of the orders tab, for the picked month, or this month on "كل الشهور"; a month without its own uses the last earlier one; 0 = none). Admin only. |
| `adminPrivate/orderCancels` | `orders: { orderId: {by: 'customer' / 'admin', atMs, reason ≤120} }`: who cancelled an order (asked when the admin picks ملغي; removed when the order leaves ملغي). The admin order card warns when the same phone / uid has cancelled orders. Admin only. Never on the order. |
| `adminPrivate/orderCouriers` | `orders: { orderId: {courierId, pay} }`: which courier took the order and his pay, frozen when picked. Admin only. Never on the order. |
| `finance/{id}` | One doc per money movement (`kind`: expense / transfer / adjust (cash count) / purchase / supplierPay / courierSettle (`orderIds`, `collected`, `pay`, `amount` = handed over) / capital / drawing (`partnerId`, '' = owner) / stockAdjust (`reason`: damaged, lost, found, count → stock loss; gift, sample → marketing; personal → goods drawing; `lines` with signed `qty` + `unitCost`; moves the product stock in the same batch, deleting it moves it back; a count (`countAll: true`) keeps every counted item, qty 0 = matching, with `systemQty`/`countedQty`, for its Excel (.xlsx written in the page by `xlsxBytes`) / PDF (print view `#countPrint`) report) / taxPay (sales tax paid to the government) / return (`orderId`, `lines` [{item, docId, colorId, qty, unitPrice after discount, unitCost, restock}], `amount` = refund paid from `accountId`, `shipRefund` (part of it), `shipCost` (return trip we paid); restock lines go back to stock in the same batch; only for delivered orders; an order with a return can't change status; nothing is written on the order); `date` YYYY-MM-DD, `amount`, `accountId`...). A purchase adds stock and updates the cost price (weighted average). Admin only (rules). `date` is required; a doc dated in a closed month can't be created, edited or deleted (rules). |
| `finLog/{id}` | Change log: `{atMs, by (admin email), action, detail}`. The admin can only add (rules); nobody can edit or delete. |

- Cancelling an order restores its stock automatically.
- Setting an order to تم التسليم saves `deliveredAtMs` (0 when it leaves that status); the finance tab counts the cash of delivered orders into the sales account. A delivered order with a courier is held by that courier until a courierSettle entry lists it.
- Orders placed in a closed month can't change status, price or courier, and can't be deleted (UI only; the order rules are unchanged).
- Profit = sales − cost of goods (before expenses). Net profit = profit + delivery fees − expenses − courier pay ± cash-count differences − stock losses − goods given as gifts/samples − refunds + cost of returned pieces back in stock − return delivery paid − sales tax (when on: (sales + delivery − refunds) × rate/(100+rate)). Buying stock, capital and drawings are not expenses.
- The monthly reports are computed from the orders.
- Backup (security tab): one JSON file `{format: 'wasleh-backup', version: 2, appId, createdAtMs, counts, data: {collection: {docId: data}}}` (timestamps as `{__ts: ms}`, `promoUses` = `{code: {phone: data}}`). Restore only creates missing docs (`BACKUP_RESTORE`), never overwrites. A new collection must be added to `BACKUP_LIST` (or `BACKUP_SINGLE` for get-only docs) and, if the admin may create it, `BACKUP_RESTORE`.
- Product share link: `?p=<product docId>` opens that product's quick view (`openSharedProduct`), then the param is removed.
- Promoter link: `?ref=<code>` is saved in localStorage `wasleh_ref` {code, atMs} and removed from the URL (`refLanding`); the visit is written once per device (`refRecordVisit`); `refCurrent()` puts `ref` on orders for 30 days. Admin tab `promoters`.

## Hard rules: don't break these
1. **Any change to how data is written** (new order fields, new collection, new customer field) needs a matching change in `firestore.rules`.
   - `validNewOrder` uses `hasOnly`, so any new field gets rejected otherwise.
   - Tell the owner they must re-**Publish** the rules in Firebase Console → Firestore → Rules.
2. **Never weaken the rules** to make something work, for example `allow read, write: if true` or `if request.auth != null` on everything. Find the correct narrow rule instead.
3. **CSP**: after editing anything inside `<script>`, run `node tools/update-csp.mjs`. Without it the site loads blank. The workflow fixes this too, but run it locally to be safe.
   - Don't add `onclick=` or other inline handlers. Use `data-*` attributes plus `addEventListener`.
   - Any new external domain has to be added to the CSP.
4. **XSS**: any text that comes from a user or from the database must pass through the escaping function before it goes into `innerHTML`. Never put raw strings in.
5. `ADMIN_EMAILS` in `index.html` must match `isAdmin()` in `firestore.rules` exactly.
6. Admin sign-in is Google only (the provider is `google.com`). Guests sign in anonymously. Don't add a PIN or password stored in the frontend.
7. Prices: the cart is repriced from the catalog, and the admin panel shows "⚠️ السعر مش مطابق" on any mismatch. Keep both behaviours.
8. Forms are submitted from script by dispatching a submit event, because sandboxed iframes block native submit. Keep this pattern.

## Validation limits (must match the rules)
- Phone: `^07[789][0-9]{7}$`
- Name: 2–60 characters. Address: 3–150 characters.
- Governorate: one of the 12 Jordanian governorates.
- Up to 10 lines per order, and 1–10 pieces per line.
- Payment: cash on delivery only (`كاش عند الاستلام`).
- Order number: `WSL-` followed by 10 uppercase letters or digits.
- Delivery fee: `shippingFee` = the governorate's fee from `storeConfig` (or 0 at/above `freeShipMin`), ±0.01. Checked by `shipOk()`, called from the `customers/{uid}` rule of the same commit (the order rule has no expression budget left for 10 lines). Client: `shipFeeFor` / `shipFeeForTotal` in `index.html` must stay the same maths.

## Workflow
- Work on a new branch and open a PR. Don't push straight to `main`.
- In the PR description, write in plain Arabic what changed, and whether the owner needs to re-publish the rules.
- Before finishing, check:
  - The page loads with no CSP errors in the console.
  - A guest order goes through.
  - The order shows up in the admin panel.
  - Cancelling an order restores stock.
  - The invoice prints.
