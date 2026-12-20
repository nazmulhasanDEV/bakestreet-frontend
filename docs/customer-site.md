# The Bakery House — customer site

A copy of the customer website (https://www.thebakeryhouse.net/), rebuilt page by page.
It lives in `frontend.app/src/customer/`, next to the admin (see the [README](../README.md)).

It runs on the FastAPI backend (`backend.app/app/modules/storefront/`) when `VITE_REAL_API` lists `storefront`; otherwise on its own mocks (`src/customer/mocks/`).

## Pages

| Page | Address | Status |
|---|---|---|
| Home | `/` | done — hero, custom cakes gallery, bestsellers, Wall of Love, About Us, stores, footer |
| Shop | `/shop`, `/shop#bars` | done — sticky bar (Pick a Date, cart, category chips with 🔍), 31 categories / 218 items, search, a picked day moves what can't be had then to Unavailable |
| Item page | `/shop/{category}/{item}-{id}` | done — photos, notice pill, price range, availability box, show more; every field type (dropdowns with prices, multi-choice, Flavors by Layer / Half & Half, text, photos); live total; Add to Cart → back to the shop with a cart badge |
| Cart / Checkout | `/cart/{id}` | done — items (− n + / remove), pickup store, date + time slots, contact, full / deposit, card (mocked Stripe), PAY saves the order (mock) |
| Order | `/order/{id}` | done — items, pickup details with the pickup code, payment, "Pay Now" for a deposit's balance, completed / canceled boxes. The address is enough to open it: no login, so it shows only a first name, an initial and the last 4 phone digits |
| Balance payment | `/order/{id}/balance-payment` | done — "Payment Due", by card |
| Receipt | `/receipt/{id}` (the order's id) | done |
| Chat | "SEND MESSAGE" on orders and quotes; `#chat` in the address opens it | done — the same chat staff see; gone 3 days after the order unless the bakery wrote since |
| Booking | `/booking/{cart id}` | done — for classes and events (fixed place and time). Nothing in the admin makes bookings yet |
| Sign in, My orders | `/login` → emailed link `/my/sign-in#…` → `/my/orders` | done — the link works once, for 30 minutes; no email service yet, so in development / staging the page shows the link itself, and production refuses. Staff sign in at `/admin/login` |
| Get Quote | `/get-quote` → `/occasion` (→ `/occasion/birthday`) → `/search?keyword=…` → `/customize` → `/event` → `/contact`; also `/get-quote/upload`, `/get-quote/photo?pic=…` | done — pick a design (by occasion / age / theme, 1,748 gallery designs + shop items as "Express Options") or upload up to 5 photos; match or change it, dietary choices; zip, date, servings, budget; name, email, mobile, consent → GET QUOTES |
| Verify code | `/verify/{phone}/{id}` | done — 4-digit code (mock: **1234**), "Incorrect code"; the right code opens `/quote/{id}` |
| Quote request page | `/quote/{id}`, `/requests/{id}` | done — waiting, priced (PROCEED TO CHECKOUT makes a cart at the quoted prices, filled in with the event date and contact details), expired, or turned down. Once ordered it opens the order. Different from the site: delivery is arranged by message, as the checkout takes pickups only; "Select your Options" waits for the staff's quote-writing screen |
| Gallery, Flavors, Store Policy, Accessibility | `/gallery`, `/flavors`, `/store-policy`, `/accessibility` | done |

## Where things are

- `src/customer/pages/` pages; `src/customer/components/home/` Home sections; `src/customer/components/layout/` header, phone menu drawer, footer.
- `src/customer/services/storefrontService.ts` — the only way pages get data (`GET /api/storefront/home`).
- `src/customer/mocks/data/home.ts` — the Home page's content, copied from the live site.
- `src/customer/mocks/data/items.json` — each item's fields, choices, prices (per size too) and photos, from the live site; `src/customer/lib/item.ts` — the item page's pricing and checks (shared with the mock API).
- `src/customer/mocks/data/shop.json` — the shop's 218 items and 31 categories, taken from the live site's own data (prices, lead times, dates, categories); `src/customer/lib/shop.ts` — its rules (labels, availability on a day, search, order).
- `public/images/` — the client's photos, logo and item images, downloaded from the live site (`items/shop/{id}.jpg` for the shop, `designs/{id}.jpg` for the 1,748 gallery designs (≈120 MB), `quote/*.svg` for Get Quote's icons).
- Get Quote: `src/customer/pages/quote/` (one file per step, `GetQuoteLayout` keeps the answers between steps; a reload starts over, as on the site), `src/customer/components/quote/`, `src/customer/lib/quote.ts` (search rules: a design matches when a tag *is* the theme; some themes also bring related ones, e.g. "adult" → basketball, floral, …; shop items match on whole words of their name). Data: `src/customer/mocks/data/designs.json` (gallery tags), `design-themes.json`, `design-tags.json`; quote requests are kept in the browser (`bakeryhouse.quotes`) until the backend has them.
- Breakpoints follow the live site: phones < 600px, tablets 600–899, desktop ≥ 900, wide ≥ 1200.
