# Parity checks against the live site

Tools used to make the customer site match https://www.thebakeryhouse.net. They need Playwright (installed globally here) and
the dev server on port 5194 (`npx vite --port 5194`).

- `diff_layout.mjs <width> <path>…` — every visible text on the live page and ours: what's missing, extra, moved
  (more than 3px) or styled differently. "identical (within 3px)" is the goal.
- `compare.mjs <out-dir> <width> <path>…` — screenshots of both, side by side (live left, ours right).
