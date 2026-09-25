---
name: build-from-screenshot
description: Build a UI screen from a screenshot, strictly limited to what the screenshot shows, responsive for mobile (app-like) and desktop, with a working mock backend so the full flow can be tested
disable-model-invocation: true
---
Build the screen from the attached screenshot. $ARGUMENTS

Follow the UI/UX rules, Responsive layout rules, and Mock data rules in CLAUDE.md throughout.

1. List every element and feature you see in the screenshot. Note which viewport the screenshot shows (mobile or desktop).
2. List the user flows this screen is part of (e.g. "user adds a product to cart, cart count updates, cart page shows it"). For each flow, list the API endpoints and data it needs.
3. List anything ambiguous (behavior, states, data source, screens a flow needs that are not in any screenshot) and ask me about it. Do not invent behavior. Stop and wait for my confirmation.
4. Describe briefly how this screen will look in the other viewport (mobile app-like layout or desktop layout), using the same features only.
5. After I confirm, build in this order:
   a. Types in src/types/
   b. Realistic seed data and stateful MSW handlers in src/mocks/ (delay, validation, errors, localStorage persistence)
   c. Services in src/services/ that call the endpoints
   d. UI, mobile-first, then desktop layout, calling services only
6. Verify the UI: take screenshots at 375px, 768px, 1024px, 1440px, and 1920px.
   Compare against the original screenshot and the responsive rules. Check:
   - No horizontal scroll at any width
   - Mobile has the bottom tab bar, sticky header, 44px touch targets, safe areas respected
   - Desktop has sidebar/top nav and a multi-column layout that reflows smoothly
   - The switch at 1024px is clean, with nothing broken or overlapping
   - Loading, empty, and error states exist
7. Verify the flows: click through every flow from step 2 in the browser, end to end, on both mobile and desktop widths. Confirm data changes show up everywhere and survive a page refresh. Test slow network, server error, and empty data from the dev panel. Confirm there are no dead clicks.
8. List the issues from steps 6 and 7 and fix them. Repeat until clean.
9. Finish with:
   - Files changed
   - Screenshots or a summary of what you checked
   - A short "How to test" list for me: the flows to click through, and demo login credentials if any
   - The API endpoints the real backend will need to implement (method, path, request, response)
   - Anything you did NOT build and why