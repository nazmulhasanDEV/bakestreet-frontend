import { getDb } from '@/mocks/db'
import { CATALOG } from '@/mocks/data/catalog'
import { CATALOG_LIST } from '@/mocks/data/catalogList'
import type { CatalogCategory, CatalogItem, CatalogListItem } from '@/types/catalog'

// The catalog as the mock API sees it: the built-in items plus anything added with Catalog → Add Item.

export function createdItems() {
  const db = getDb()
  db.catalogCreated ??= []
  return db.catalogCreated
}

/** Built-in items saved with ⋮ → Edit. */
export function editedItems() {
  const db = getDb()
  db.catalogEdited ??= {}
  return db.catalogEdited
}

/** A built-in item as last saved. */
const current = (item: CatalogItem) => editedItems()[item.id]?.item ?? item
/** Built-in items turned off with Edit stay out of "+ Standard item", like added drafts. */
const offered = (item: CatalogItem) => editedItems()[item.id]?.listing.status !== 'draft'

/** What "+ Standard item" can sell: added items saved as drafts stay out until they're available. */
export const catalogItems = (): CatalogItem[] => [...CATALOG.items.filter(offered).map(current), ...createdItems().filter((c) => c.listing.status === 'active').map((c) => c.item)]

export const catalogListing = (): CatalogListItem[] =>
  [...CATALOG_LIST.map((l) => editedItems()[l.id]?.listing ?? l), ...createdItems().map((c) => c.listing)].sort((a, b) => a.name.localeCompare(b.name))

export const findCatalogItem = (id: unknown) => (typeof id === 'string' ? editedItems()[id]?.item : undefined) ?? CATALOG.items.find((i) => i.id === id) ?? createdItems().find((c) => c.item.id === id)?.item

/** Categories with live item counts. */
export function catalogCategories(): CatalogCategory[] {
  const counts = new Map<string, number>()
  for (const item of catalogItems()) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1)
  return CATALOG.categories.map((c) => ({ ...c, itemCount: counts.get(c.id) ?? 0 }))
}
