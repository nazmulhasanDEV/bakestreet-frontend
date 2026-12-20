// Exports the mock catalog to the backend's demo data, so the backend seeds exactly what the mocks show.
// Run from frontend.app after changing the catalog mocks:  node scripts/export-demo-catalog.mjs
//
// Dates depend on "today", so they are written as rules the seed applies on its own today:
// blackoutDays = how many of the next holiday dates (Nov 24, Nov 25, Dec 23, Dec 24) the item skips;
// availableFrom = { months, day }: from day `day` of the month `months + 1` months after this one.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

process.env.TZ = 'UTC'
const FIXED_NOW = Date.UTC(2000, 0, 15, 12) // mid-January 2000: month offsets read straight off the dates
const RealDate = Date
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length ? args : [FIXED_NOW]))
  }
  static now() {
    return FIXED_NOW
  }
}

const root = fileURLToPath(new URL('..', import.meta.url))
const out = fileURLToPath(new URL('../../backend.app/app/modules/catalog/demo_catalog.json', import.meta.url))
const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
try {
  const { CATALOG, ITEM_TYPES, CUSTOM_ITEM_TAGS } = await vite.ssrLoadModule('/src/mocks/data/catalog.ts')
  const { CATALOG_LIST, builtInDescription } = await vite.ssrLoadModule('/src/mocks/data/catalogList.ts')
  const { STOREFRONT_URL } = await vite.ssrLoadModule('/src/mocks/storefront.ts')
  const listing = new Map(CATALOG_LIST.map((l) => [l.id, l]))

  const items = CATALOG.items.map((item) => {
    const l = listing.get(item.id)
    let availableFrom = null
    if (l.availableFrom) {
      const [y, m, d] = l.availableFrom.split('-').map(Number)
      availableFrom = { months: (y - 2000) * 12 + m - 2, day: d }
    }
    return {
      ...item,
      description: builtInDescription(item),
      status: l.status,
      priceMin: l.priceMin,
      priceMax: l.priceMax,
      leadTimeHours: l.leadTimeHours,
      blackoutDays: l.unavailableDates.length,
      availableFrom,
      categoryIds: l.categories.map((c) => c.id),
      fields: l.fields,
      channels: l.channels,
    }
  })
  const data = {
    source: 'frontend.app/src/mocks/data (catalog.ts, catalogList.ts) via scripts/export-demo-catalog.mjs; do not edit by hand',
    storefrontUrl: STOREFRONT_URL,
    categories: CATALOG.categories.map(({ id, name }) => ({ id, name })),
    items,
    itemTypes: ITEM_TYPES,
    customItemTags: CUSTOM_ITEM_TAGS,
  }
  writeFileSync(out, JSON.stringify(data, null, 1) + '\n')
  console.log(`Wrote ${data.categories.length} categories, ${items.length} items to ${out}`)
} finally {
  await vite.close()
}
