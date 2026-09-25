# Project: Bakery House — Admin Portal

You are building an internal admin portal for a bakery business. Read this whole
brief, then confirm your plan with me before writing code.

## Who uses it
- **Owner/Manager** — full access, reports, pricing, staff.
- **Counter staff** — orders, customer pickup, daily sales. Used standing up, in a
  hurry, often one-handed.
- **Kitchen/Production lead** — bake sheets, ingredient stock, waste log.

Design for the counter staff first. They are the highest-frequency users and the
least tolerant of friction.

## Stack
- [FILL: e.g. Next.js 15 App Router + TypeScript + Tailwind + shadcn/ui, Postgres
  via Drizzle, server actions. Or: Django REST + React/Vite.]
- Auth with role-based access (owner / manager / counter / kitchen).
- Deployment target: [FILL]

Do not add libraries beyond this without asking me first.

## Scope — Phase 1 only
1. **Products** — items, variants (size/flavor), price, category, active/inactive,
   photo.
2. **Orders** — walk-in sale + advance order (custom cakes: pickup date & time,
   deposit paid, balance due, notes for the decorator). Order status pipeline:
   `pending → in production → ready → picked up / cancelled`.
3. **Customers** — phone as primary lookup key, name, order history.
4. **Daily production sheet** — auto-aggregates tomorrow's advance orders +
   manager's standing daily quantities into one printable bake list.
5. **Ingredient stock** — units, current quantity, low-stock threshold, expiry
   date. Perishables matter: flag anything expiring within 3 days.
6. **Waste log** — unsold/damaged items at end of day, with reason.
7. **Dashboard** — today's sales, orders due today, items ready for pickup,
   low-stock alerts, yesterday's waste.

Out of scope for now (stub the nav, don't build): staff scheduling, multi-outlet,
supplier POs, loyalty points.

## UX requirements — these are the point of the project
- **Fast over pretty.** Every common action must be reachable in ≤2 clicks from
  the dashboard. Creating a walk-in order should take under 15 seconds.
- **Keyboard first.** Global command palette (Cmd/Ctrl+K). Tab order that actually
  works. `/` focuses search. Enter submits. Esc closes.
- **No modal stacks.** One modal deep, maximum. Prefer inline editing and side
  panels over navigating away.
- **Dense, scannable tables.** Sticky headers, sortable columns, persistent
  filters in the URL, no pagination under 200 rows — virtualize instead.
- **Optimistic updates** with clear rollback on failure. Never block the UI on a
  spinner for an action the user expects to be instant.
- **Numeric input for quantities and prices** — big tap targets, no spinner
  arrows, select-on-focus so typing overwrites.
- **Empty, loading, and error states for every view.** Skeletons, not spinners.
- **Destructive actions** need confirmation with the item name typed or a 5-second
  undo toast. Prefer the undo toast.
- **Print styles** for the bake sheet and order receipt. This will be printed
  daily on a cheap printer — black on white, no background images.

## Visual direction
Professional and calm, not playful. Neutral base with one accent color for
primary actions and one for warnings/expiry. Consistent 4px spacing scale. One
font family, 3 weights maximum. Readable at arm's length: body text no smaller
than 14px, table numbers tabular-aligned.

## Engineering constraints
- TypeScript strict mode. No `any`.
- All money as integers in the smallest currency unit — never floats.
- Timezone: [FILL, e.g. Asia/Dhaka]. Store UTC, display local. "Due today" must
  mean the bakery's today.
- Server-side validation on every mutation; client validation is a convenience
  only.
- Every list endpoint paginated and indexed. No N+1 queries.
- Seed script with realistic sample data (~40 products, ~200 orders across 30
  days) so the UI can be judged with real density.

## How to work
1. First, respond with: the data model (tables + relations), the route map, and
   any decisions you think I got wrong. Wait for my approval.
2. Then build in this order: schema + seed → auth/roles → products → orders →
   dashboard → production sheet → stock → waste.
3. After each step, tell me what to click to verify it, and stop.
4. Ask me instead of guessing on any business rule (tax, deposit %, refund
   policy, whether stock deducts on order or on pickup).