# PROGRESS — new features

Order of work: 7 → 3 → 2 → 6 → 1 → 4 → 5. Step 0 (`firebase.json` + `deploy-rules.yml`) is done and the deploy works.

- [x] 7. "السعر قبل الخصم": an on/off checkbox in the product editor ("إظهار الخصم (-%)"). When on, the old price shows struck through with the discount % (e.g. -20%) on the card, in the product details and in the admin list. Old products keep showing it as before. No rules change.
- [x] 3. "تعديل" button: the product editor opens locked (🔒), and "تعديل" unlocks it and shows "حفظ" / "إلغاء" ("إلغاء" restores the saved values). In the product list, the quantity is read-only with a "تعديل" button; the -/+ only change a draft, "حفظ" writes it (as a difference, so orders that came in meanwhile are not lost), and "إلغاء" drops it. The order price fields get the same lock in feature 2. No rules change.
- [x] 2. Order price: a "السعر 💲" button on every order opens an editor (locked until "تعديل") for each item's price, the shipping, and a discount (amount or %). The total recalculates live. The customer's original prices stay in `items[].price`, the admin's go in `adminPricing`, and the original totals are kept once in `originalTotals`. The price check compares what the customer sent, so the admin discount doesn't raise "⚠️ السعر مش مطابق". The invoice, profits and monthly reports use the new totals. The order card shows "✏️ السعر معدّل" with the original struck through. No rules change (only the admin can update orders).
- [ ] 6. Separate "المخزون" tab and colors (quantity per color, "نفد", the color goes into the order and comes back on cancel).
- [ ] 1. Star ratings (Google customers, one per product, "✓ اشترى المنتج", admin can hide or delete, "إظهار بآراء الزبائن").
- [ ] 4. Arabic / English switch (rtl/ltr, saved in the browser; the admin panel stays Arabic).
- [ ] 5. Mobile at 360 / 390 / 414 (no horizontal scroll, tabs scroll sideways, tables become cards).
