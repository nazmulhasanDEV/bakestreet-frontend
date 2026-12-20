# Two areas in one app
- `src/customer/` is the public customer website (`/`); the rest of `src/` is the staff admin (`/admin`). See README.md.
- Each has its own styles, components, services and mocks: never mix them. The UI and breakpoint rules below are the admin's; the customer site copies thebakeryhouse.net.

# UI/UX rules
## Don't keep unnecessary extra space in left, and right side for desktop
## Scope: stay confined to the screenshot
- Build only what is visible in the provided screenshot. Do not add pages, features, buttons, settings, or sections that are not in it.
- If something in the screenshot is unclear (behavior, missing state, data source), ask before building. Do not guess and add extras.
- If the screenshot shows only one viewport (mobile or desktop), build the other viewport using the Responsive layout rules below. Same features only: adapt the layout, never add or remove functionality.
- Match the screenshot's layout, spacing, hierarchy, and content order closely.

## Visual quality
- Design system: Tailwind + shadcn/ui. Use the existing theme tokens in tailwind.config; no hard-coded colors.
- Spacing on a 4/8px scale. Max 2 font families. Clear type hierarchy (one H1 per page).
- Every interactive element needs hover (desktop), focus-visible, active, and disabled states.
- Every data view needs loading (skeleton), empty, and error states.
- Subtle motion only (150–250ms transitions). No decorative animation.

## Accessibility
- Semantic HTML, labels on all inputs, WCAG AA contrast, fully keyboard navigable.

# Responsive layout rules
The site has two distinct experiences built from the same features and components:
mobile = app-like, desktop = full desktop layout. It must work at every width in between.

## Breakpoints (Tailwind)
- Mobile: < 768px (base styles, mobile-first)
- Tablet: md 768px–1023px (adapt mobile layout, can use 2 columns)
- Desktop: lg ≥ 1024px (desktop layout)
- Wide: xl/2xl ≥ 1280px (same layout, wider grid, content max-width ~1440px, centered)

## Mobile (app-like)
- Fixed bottom tab bar for primary navigation (max 5 items, icon + label)
- Compact sticky top header with page title and 1–2 actions
- Full-width cards and lists, single column, 16px side padding
- Touch targets at least 44x44px; no features that depend on hover
- Use bottom sheets instead of centered modals; full-screen views for forms
- Respect safe areas: env(safe-area-inset-*) for notch and home bar
- Sticky primary action button at the bottom where the screen has one main action
- Use 100dvh, not 100vh, for full-height screens

## Desktop
- Persistent left sidebar or top navigation instead of the bottom tab bar
- Multi-column layouts using CSS grid that reflow as width changes (auto-fit/minmax)
- Show more information at once: tables instead of card lists where it fits, side panels for details
- Centered modals and dropdown menus are fine here
- Hover states, tooltips, and keyboard shortcuts are welcome
- Layout must stretch and reflow smoothly between 1024px and 1920px, no fixed-width pages

## Rules for both
- Same features on both: layout changes, functionality does not
- No horizontal scrolling at any width from 320px up
- Fluid type and spacing (clamp()) so nothing jumps awkwardly between breakpoints
- Images responsive (max-width: 100%, correct aspect ratio)

# Mock data and full user flow
The frontend is built before the real backend. It must behave like a real,
backend-connected website so the user can click through every flow end to end.

## Architecture (so the real backend can be swapped in later)
- All data access goes through a service layer: src/services/*.ts (e.g. authService, productService).
- Components NEVER import mock data directly. They call services only.
- Services call the API with real HTTP requests (fetch/axios) to real-looking endpoints (e.g. GET /api/products).
- Use MSW (Mock Service Worker) to intercept those requests in development. Handlers live in src/mocks/handlers/.
- Switch with an env flag: VITE_USE_MOCKS=true (or NEXT_PUBLIC_USE_MOCKS). Turning it off must be the only change needed to use the real backend.
- Define request/response types in src/types/ and share them between services and mock handlers.

## Mock behavior must feel real
- Realistic seed data in src/mocks/data/: real-looking names, images (local or data URIs), prices, dates, statuses. Enough items to test lists, pagination, and search (20–50 per list). No "Lorem ipsum" or "Test 1".
- Stateful: create, update, and delete actually change the mock database, so the change shows up everywhere in the app.
- Persist the mock database in localStorage, so data survives a page refresh. Provide a "Reset demo data" action.
- Simulated network delay of 300–800ms, so loading states are visible.
- Real validation and errors: required fields, duplicate email, wrong password, 404 for missing items, returned with proper HTTP status codes and error messages.
- Auth flow works: sign up, log in, log out, protected routes redirect to login, session survives refresh (mock token).
- Search, filters, sorting, and pagination are actually applied by the mock handlers, not faked in the UI.

## Dev panel for testing states (development only)
- A small floating dev panel, hidden in production builds, that lets the user:
  - Switch mock user / role (e.g. guest, user, admin)
  - Force states: slow network, server error, empty data
  - Reset demo data
- This panel is the only UI allowed that is not in the screenshots.

## Full flow requirement
- Every button, link, and form in the built screens must lead somewhere and do something. No dead clicks, no "#" links, no console.log placeholders.
- If a flow needs a screen that is not in any screenshot (e.g. a success page after checkout), ask before building it. Do not invent it silently.

# Verification
- For any UI change, run the app and screenshot it at 375px, 768px, 1024px, 1440px, and 1920px before calling it done.
- For any flow, click through it in the browser end to end (e.g. sign up → log in → create item → see it in the list → edit → delete → refresh page and confirm data persisted).
- Also test the forced states from the dev panel: slow network, server error, empty data.
- Show the screenshots or describe what you checked. Do not just claim it works.