# Order display rules

What an order looks like in each special case, and the data the backend must send for it. Used by Planner → Calendar,
Planner → Fulfillment, the Orders page and the order page. Types: [`src/types/orders.ts`](../src/types/orders.ts).
Working reference: [`src/mocks/handlers/orders.ts`](../src/mocks/handlers/orders.ts), and `counterSales` in
[`src/mocks/data/orders.ts`](../src/mocks/data/orders.ts), which has an example of every case.

**Source** says where a rule comes from: *original* = seen in a screenshot of the original app; *assumed* = our choice, to confirm.

## Kinds of order (`fulfillment`)

| | `pickup` | `delivery` | `to-go` (counter sale) | Source |
|---|---|---|---|---|
| Time | `8AM - 9AM` | `8AM - 9AM` | `7AM`, one time | original |
| Place | Pickup • store street | Delivery • address | `TOGO`, no place | original |
| Print button | yes | yes | no | original |
| Progress circle | until completed | until completed | no | original |
| In Planner → Calendar | yes | yes | yes | original |
| In Planner → Fulfillment | yes | yes | no (none of the 104 orders in the screenshot) | original |
| Edit Order | yes | yes | no; API answers 409 | assumed |
| Counts as a "New Order" notification | yes | yes | no | assumed |

Data for `to-go`:

- `dueStart` and `dueEnd` hold the **same** value: the start of the hour of the sale (sold 7:12 → `7:00`). Equal values are what make the card show one time. The exact time is in `createdAt`. *(the hour is assumed: the screenshots only show 7AM and 8AM)*
- `completedSteps: 4` and `status: 'confirmed'` from the start.
- `store` is still set (the store that made the sale), so the Store filter works.

## Walk-in customers

A sale with no customer details has `customer: { id: null, name: 'Walk-In', phone: '', email: '' }`. Don't create a customer row for it.
The order page then hides the profile link, phone, email and message button, and receipts can't be emailed or texted (API answers 409).
A counter sale *with* a name or phone is a normal customer.

## Status icon

| Icon | When | Source |
|---|---|---|
| Grey clock | `confirmed`, `completedSteps` below 4 | original |
| Green check | `confirmed`, `completedSteps` is 4 | original |
| Red cross | `canceled` | original |

Completed is worked out from `completedSteps`; there is no `completed` status. On the Calendar a completed order also loses its progress circle.

## Photo

The Calendar shows the first photo found among the items; the Orders page shows up to 4.

| Shown | When | Source |
|---|---|---|
| Photo | any item has an `imageUrl` | original |
| Grey picture icon | no photo, and at least one item is a product (`kind` missing or `'product'`); also when a photo fails to load | look: original, rule: assumed |
| Empty frame | every item is a keypad amount (`kind: 'charge'`) | look: original, rule: assumed |

## Print button

| Icon | When |
|---|---|
| Printer | `lastPrintedAt` is null |
| Printer + check | `lastPrintedAt` ≥ `updatedAt` |
| Printer + orange warning | `lastPrintedAt` < `updatedAt`: changed since it was printed |

Only edits that change the printed sheet move `updatedAt`. Progress and printing must not.
The dialog's button reads "Open print preview" and is off until a layout is picked. Packing Slip is off while `receiptPrinterConfigured` is false.

## Lists

- Calendar: `GET /api/orders/range-days` and `GET /api/orders?view=range`, both with `status=confirmed`. To-go sales count in the day and month totals; canceled orders don't *(canceled: assumed)*.
- Fulfillment: `GET /api/orders?view=range&status=confirmed&fulfillment=pickup,delivery&limit=50`. The page always sends `fulfillment`, so the API needs no special rule.
- Both lists are sorted by `dueStart`, earliest first.

## Fulfillment print preview

The printer icon on Planner → Fulfillment opens a modal preview with its dates in the address (`?from=2026-12-13&to=2026-12-13&print=1`), not the print dialog. It holds the whole list
(Date & Time, Address, Customer, Notes), then one slip per order with a signature box. On paper each slip starts a new page. *(original)*

- No new endpoint: it uses the orders already loaded, with `items[].options` printed as `LABEL: value` in the order sent.
- Slips carry the bakery's logo. `GET /api/me` should send `logoUrl`; until it does, The Bakery House logo is used.
- Notes is blank, for handwriting. *(assumed: it was empty in the screenshot)*
- Share opens the device's share sheet, or copies the preview's address. Opening it needs a staff login. *(assumed)*

## Production plan

Planner → Production adds up how many of each item are due in a date range (today to a week later at first).
`GET /api/production/summary?from=&to=&store=&q=&sort=&page=&pageSize=`; types in [`src/types/production.ts`](../src/types/production.ts),
reference in [`src/mocks/handlers/production.ts`](../src/mocks/handlers/production.ts). It goes live with the `orders` area.

- One row per **catalog item** (`OrderItem.itemId`), not per name: the original lists "Brownie" twice. *(grouping by item: assumed from that)* Items without `itemId` (custom items) are grouped by name.
- `quantity` is the sum of `OrderItem.quantity`. All sizes and flavors of an item count together; the split is for the itemized view.
- Left out: canceled orders, to-go sales and keypad amounts. Completed orders are counted. *(assumed)*
- `sort` is `name`, `-name`, `quantity` or `-quantity`; `pageSize` is 25, 50 or 100 (default). A page past the end returns the last one.

### Print (printer icon)

Opens in a modal with the dates in the address (`?from=&to=&print=1`), like the fulfillment print.

- Lists **every** row, not just the page on screen: title "Production Plan Summary", the dates, then Quantity and Item Name. Names are title-cased.
- Keeps the list's store filter, name filter and sorting, and prints the filters under the dates. *(assumed: the original's address has only the dates)*

### Itemized view (click an item)

`GET /api/production/items?key=&from=&to=&store=&option[size]=&sort=&page=&pageSize=`, same reference file.

- `key` is the summary row's `key`. The dates and store filter are the list's, so the title's total equals the summary's.
- One row per **order line**, not per size and flavor: the original lists Chocolate Chip twice (2 and 1).
- `columns` are the options found on those lines (Size, Flavor…). Labels that differ only in capitals are one column.
- Each column gets a filter listing the values actually ordered in the range, A–Z. The list doesn't shrink when another filter is on. One value per filter; several filters must all match.
- Free text (notes, inscription, photo) is a column without a filter. *(assumed)* The backend should store with each order item option whether it was picked or typed; the mock goes by label.
- "Quantity (n)" in the table's heading follows the filters; the title's total doesn't. *(assumed)*
- Rows with equal names go by quantity (largest first), then size, flavor…, then order number. *(the order in the screenshot fits this)*
- The icon at the end of a row opens its order in a new tab. *(assumed)*
- Download saves all matching rows, every page, as Excel, with the order number added. *(assumed: file type and contents)*
- It opens in a modal over the list (`?item=<key>&from=&to=` in the address); ✕, Escape or a click outside closes it. The original uses a full screen.
- Nothing due in the range: an empty list. Unknown item: 404.

## End of Day report

Reports → End of Day (`/admin/reports/end-of-day?date=&store=`): `GET /api/reports/end-of-day?date=&store=`.
Types in [`src/types/reports.ts`](../src/types/reports.ts), reference in [`src/mocks/handlers/reports.ts`](../src/mocks/handlers/reports.ts).
It goes live with the `orders` area. Rules marked "checked" were worked out from the figures in the original's screenshot.

- A day is midnight to midnight in the **bakery's time zone** (Eastern), wherever the viewer is. Today at first. The other pages still use the viewer's own day.
- **Sales:** orders *placed* that day, without canceled ones. Amounts are order totals, paid or not, without tips. *(tips left out: assumed)*
- Every percentage is a share of the **amount**, not of the number of orders. *(checked)*
- To-Go + Future = Total Sales. *(checked)* To-Go is `fulfillment: 'to-go'`; everything else is Future, also a pickup later the same day. *(assumed)* The Dashboard's To-Go / Future use the same split.
- **Online** is split by `Order.source`, highest amount first; they add up to Online. *(checked)* The shop has to record where a visit came from and send it with the order: `google`, `direct`, `email:click:<campaign>`, or the website's address. Missing = `direct`.
- **In-Store** is split by station, highest first, then Cash and Card; they add up. *(checked)* A station paid one way only shows that under its name.
- Under a station, **"Cash" includes "Other" payments**. *(checked: the stations' cash is $1,214.18 over 57 orders, the ledger has Cash $1,196.18 (56) + Other $18.00 (1); the Cash Drawer page shows POS.PL1 without that $18.00)*
- An order counts once, under its first payment's method. An order not paid yet shows as "Unpaid", so the station still adds up. *(assumed)*
- **Customers** covers the **Future** orders only: New + Repeat = Future. *(checked)*
- New = no order before that day, at any store. Lifetime = all their orders up to and including that day, canceled ones left out. *(assumed)*
- **Transactions:** payments taken that day, also for orders placed earlier or canceled since, tips included. Refunds are not taken off. *(assumed)* Card + Cash + Other = Total Payments. *(checked)*
- The store filter goes by the order's store, for sales and payments. *(assumed)*

## Cash Drawer Activity

Reports → Payments → Cash Drawer Activity (`/admin/reports/cash-drawer-activity?from=&to=&store=`): `GET /api/reports/cash-drawers?from=&to=&store=`.
Types and reference in the same files as End of Day; it goes live with the `orders` area. "Checked" again means worked out from the screenshots' figures.

- The past week at first (a week before today to today). One card per day, newest first; the newest is open. *(open at first: assumed)* Several days can be open at once.
- An entry is one **cash** payment, in the drawer of the station that took it, with the staff member's initials. "Other" payments aren't in a drawer. *(checked)*
- A day's net activity equals the End of Day report's **Cash** for that day. *(checked: Dec 12, $1,196.18 over 56 sales)*
- Opening = the drawer's closing balance of the last day it was used; closing = opening + net. *(checked)* Balances only grow: no cash-out was seen. The backend needs each drawer's balance from before the first imported order.
- Days without cash, and drawers not used that day, are left out. *(checked)* Sales of $0.00 are listed.
- Days **and times** are the bakery's (Eastern). The original shows times in the viewer's own time zone, so outside Eastern a sale at 9:42 PM is listed before one at 12:11 AM.
- Drawers are listed in station order. *(assumed: no order could be made out in the original)*
- Online orders are never paid in cash. A cash payment must have a station.

## Payouts

Reports → Payments → Payouts (`/admin/reports/payouts?from=&to=&sort=&page=&rows=`): `GET /api/reports/payouts?from=&to=&sort=&page=&pageSize=`.
Types and reference in the same files as End of Day.

- With the real backend these must come from the **payment processor's** payout list, not be worked out from orders. The rules below only make the demo data behave the same.
- The range goes by payout date, in the bakery's time zone; the past week at first, newest first. Total Amount and the count cover the whole range, not just the page. *(total checked)*
- Card payments only; cash and other payments never go through the bank transfer.
- The card fee is **2.7% + 10¢**, the percentage rounded to the cent. *(checked: all six sales in the detailed report, and $0.55 on $16.85 in an order's transfers, and nine online payments in the Transaction report, whatever the card)* The real fee comes from the processor.
- **Refunds come off the payout**, in full: the payment's fee isn't given back. *(checked: -$52.25, fee $0.00)* A refund leaves with the first payout dated that day or later. *(assumed, fits the one seen)* When refunds are larger than the sales, nothing is sent and they come off the next payout. *(assumed)*
- The money is in the bank ("Available On") **2 business days** after the payment, weekend payments counting as Monday's, and the payout is dated the day before. So there are none on Fridays and Saturdays, and Tuesday's holds the sales of Saturday to Monday. *(fits all five payouts, and the newest sale in the Dec 10 payout being from Dec 9)*
- Status is `paid` once it has arrived, `in_transit` before. *(only "paid" was seen; a processor can also send "failed" or "canceled")*
- The download icons save every row in the range as Excel. *(file type assumed)*

**Get detailed report** shows a Transactions table in the button's place (`&details=1` in the address, its sorting and page as `tsort`, `tpage`, `trows`):
`GET /api/reports/payouts/transactions?from=&to=&sort=&page=&pageSize=`.

- Every card payment and refund in the payouts of the range, so the net amounts add up to Total Amount. `from` / `to` are the payouts' dates, not the transactions'.
- Newest first. Net = gross − fee. Times are the bakery's (Eastern).

## Refunds

Reports → Payments → Refunds (`/admin/reports/refunds?from=&to=&store=&page=&rows=`): `GET /api/reports/refunds?from=&to=&store=&page=&pageSize=`.
Types and reference in the same files as End of Day.

- Refunds **given** in the range (bakery's time zone), whenever the order was placed. The past week at first, **oldest first**. *(checked)* No sorting: the original shows no arrow.
- Every payment method, card or not. *(assumed)* Total and the count cover the whole range.
- Amounts are positive here, negative in a payout's transactions. *(checked: the Dec 10, 10:13 AM refund of $52.25 is the -$52.25 in the detailed payouts report)*
- "By" is the staff member who gave the refund. Reason is the reason in a word and a full stop, then the note if there is one: "Other. Coffee was cold". *(checked)*
- "Adjustment" and "Cancel" also occur, though staff can't choose them in Refund Payment. They are `adjustment` and `cancel` here and `POST /api/orders/:id/refunds` refuses them. For now only demo orders have them: canceling an order doesn't refund it.
- Customer is empty for walk-ins. The eye opens the order.
- The store filter goes by the order's store. *(assumed)*

## Transactions

Reports → Payments → Transactions (`/admin/reports/transactions?from=&to=&store=&station=&sort=&page=&rows=`): `GET /api/reports/transactions?from=&to=&store=&station=&sort=&page=&pageSize=`.
Not to be confused with `…/payouts/transactions`, which has only card money and goes by payout date.

- Every payment **taken** in the range (bakery's time zone), by any method, tips included. Yesterday and today at first, newest first.
- The same payments as End of Day's Transactions. *(checked: Cash $1,196.18 over 56)* Its **"Other" $18.00 is a gift card** here.
- Refunds are not in it. *(assumed)* Card + Cash + Gift Card = Total, in money and in count. *(checked)* The number in a tile's corner is its number of payments.
- Card and Cash always have a tile; Gift Card, Check and Other only when there were any. *(assumed)*
- Net = gross − fee; the fee is 2.7% + 10¢ for cards *(checked on nine)* and $0.00 for the rest *(assumed)*.
- Online payments show "Online" and no staff or POS. *(checked)* At the register it shows Terminal, Cash, Gift Card or Check, the staff member's initials and the station. *(assumed)*
- The backend has to save, per payment: the card's brand and last four digits (`payment.card`, never the full number) and what an "other" payment was (`payment.tender`).
- The Pos filter lists every station, from `stations` in `GET /api/orders/filters`.

## Sales reports: what they share

Reports → Sales. Types in [`src/types/reports.ts`](../src/types/reports.ts), reference in [`src/mocks/handlers/salesReports.ts`](../src/mocks/handlers/salesReports.ts).

- **Item Sales, Revenue Recognition and Sales Tax** count an order on the day it is **due** (pickup, delivery or counter sale), in the bakery's time zone. *(the original's text says so for the last two; assumed for Item Sales)* An order due today counts before it's picked up. *(fits the original: today's orders are in it, all placed the day before)*
- **Sales Summary** counts orders when they are **placed**, like End of Day, and payments when they are taken.
- Orders need three things they didn't have: `discount`, `items[].taxable`, and `items[].kind: 'custom'` for a "+ Custom item" line. Order total = items − discount + tax + delivery.

## Item Sales

`/admin/reports/item-sales?from=&to=&store=&sort=&page=&rows=`: `GET /api/reports/item-sales?from=&to=&store=&sort=&page=&pageSize=`.

- From the 1st of the month to today at first, highest sales first.
- One row per catalog item, so two items with the same name stay apart. *(checked: "Quiche" is listed twice)* Custom items are added up per item type, under "Custom Item", without a photo. *(checked)*
- Sales = quantity × price, before discount and tax. *(assumed)* Canceled orders are left out. *(assumed)* Keypad amounts are one row, "Quick charge". *(assumed)*
- Quantities can be fractions (243.5) in the original. Orders here only have whole ones; the backend should allow two decimals.
- An item opens the same itemized view as Production (`&item=`), with what was sold instead of what has to be made: `GET /api/reports/item-sales/items`, same parameters and answer as `/api/production/items`. *(the original's own view hasn't been seen)*

## Revenue Recognition

`/admin/reports/revenue-recognition?from=&to=&type=&fulfillment=&store=` (the All Orders table's sorting and page as `osort`, `opage`, `orows`):
`GET /api/reports/revenue` (chart, days, totals) and `GET /api/reports/revenue/orders` (All Orders), both with `from`, `to`, `type`, `fulfillment`, `store`, `sort`, `page`, `pageSize`.

- **Total = subtotal + delivery − discount + tips + sales tax + convenience fee.** *(checked on all eight days; tips and fee were $0.00 there)* Refunds are not taken off. *(checked)*
- The heading is the sum of Total in whole dollars, and the number of orders. *(checked: $123,953, 2608)* The chart shows the same totals; days without orders are 0 there and left out of the table.
- **Refunds are listed on their order's day**, not the day they were given. *(checked: Dec 12 is exactly the three walk-in refunds of that day; Dec 13 is a cancelation refunded on Dec 11)*
- That last one means a canceled order's refund is shown, so a canceled order that was paid stays in the report with its refund next to it. *(assumed)*
- All Orders: Timestamp is when the order was placed, newest first. *(worked out)* Customer is empty for walk-ins. Total and Refunds at the end are assumed: the screenshot is cut off after Convenience Fee.
- Nothing charges a convenience fee yet: always $0.00.

## Sales Tax

`/admin/reports/sales-tax?from=&to=&store=`: `GET /api/reports/sales-tax?from=&to=&store=`.

- Taxes Collected equals Revenue Recognition's Sales Tax for the same days. *(checked: $109.39)*
- Tax is per item: one order can be in both rows. *(checked: $0.18 tax on a $29.88 order)*
- Applicable Sales = items less their share of the discount, without delivery and tips. *(assumed: the original's total is $125.30 above its subtotals less discounts, which isn't explained; orders may have come in between the two screenshots)*
- Taxes Refunded = the refund's share of the order's tax. *(assumed: $0.00 in the original)* Net = collected − refunded.

## Sales Summary

`/admin/reports/sales-summary?from=YYYY-MM-DDTHH:mm&to=…&store=`: `GET /api/reports/sales-summary?from=&to=&store=`.

- Today from 5:00 AM until the page was opened, on the **bakery's clock**; both minutes count. Before 5 AM it starts the day before. *(assumed)*
- One block per register with sales or payments in the window, in station order. *(checked)* The figures on top are the registers added up. *(checked: $6,479.78 and $6,402.41)*
- **Online and commercial orders are not in it**: they have no register. *(assumed from the point above)*
- Total Sales = order totals, tax included, tips not, without canceled ones. Card, Cash and TOTAL = payments taken, whenever the order was placed, so the two can differ. *(checked: Virtual POS)*
- Cards are split by brand, A to Z, only those used. *(checked)* Gift cards and checks get their own line. *(assumed: none were seen)*
- Opening = all cash in that drawer before the window, as in Cash Drawer Activity; expected balance = opening + cash sales. *(checked)* A register that never took cash has no Cash block. *(fits POS.PL4 and Virtual POS)*

## To confirm

1. Which orders get the empty frame and which get the grey picture icon?
2. Does the Fulfillment filter on the Orders page offer "Togo"? For now it lists Pickup and Delivery.
3. Do canceled orders count in the Calendar totals?
4. Where do staff mark a single item as finished (`OrderItem.completed`)?
5. Is the Notes column on the fulfillment print always blank?
6. What does the share button on the fulfillment print preview do?
7. Production: what are the checkboxes for?
8. Production: are completed orders counted?
9. Production, itemized view: what does the download icon save (Excel, CSV, PDF)?
10. End of Day: do refunds lower Total Payments, and are tips part of it?
11. Cash drawers: does a refund, or cash taken to the bank, show up as an entry? Only "Cash Sale" was seen, so refunds don't lower a drawer for now.
12. Refunds: where do the reasons "Adjustment" and "Cancel" come from? Staff can only choose Mistake, Change, Delay or Other. Does canceling an order refund it automatically?
13. Transactions: what do the Method, Card, Staff and POS columns show for a payment at the register? Only online ones were seen.
14. Transactions: is the total before or after refunds?
15. Item Sales: what does the view look like when you click an item? Are sales before or after discounts?
16. Revenue Recognition: which columns come after Convenience Fee in All Orders, and does a canceled order count?
17. Sales Tax: how is the tax in a refund worked out?
18. Sales Summary: are online orders really left out?
