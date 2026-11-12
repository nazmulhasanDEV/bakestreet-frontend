import { getDb } from '@/mocks/db'
import { CATALOG } from '@/mocks/data/catalog'
import { CATALOG_LIST } from '@/mocks/data/catalogList'
import { STANDARD_SIZES } from '@/mocks/data/sizes'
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

/** Categories added from Add Item (after the built-in ones). */
export function createdCategories() {
  const db = getDb()
  db.catalogCategoriesCreated ??= []
  return db.catalogCategoriesCreated
}

/** Every category, whoever added it, with live item counts ("+ Standard item" browses these). */
export function catalogCategories(): CatalogCategory[] {
  const counts = new Map<string, number>()
  for (const item of catalogItems()) counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1)
  return [...CATALOG.categories, ...createdCategories()].map((c) => ({ id: c.id, name: c.name, itemCount: counts.get(c.id) ?? 0 }))
}

/** What the signed-in user can pick (Add Item's Category box, the Catalog page's filter): not other users' own. */
export function myCategories(): CatalogCategory[] {
  const userId = getDb().user.id
  const others = new Set(createdCategories().filter((c) => c.userId && c.userId !== userId).map((c) => c.id))
  return catalogCategories().filter((c) => !others.has(c.id))
}

/** Sizes added in Variant Details, by any user. */
export function createdSizes() {
  const db = getDb()
  db.catalogSizesCreated ??= []
  return db.catalogSizesCreated
}

/** Variant Details → Size: the standard sizes plus the signed-in user's own, A–Z ignoring capitals. */
export function catalogSizes(): string[] {
  const userId = getDb().user.id
  const own = createdSizes()
    .filter((s) => s.userId === userId)
    .map((s) => s.name)
  return [...STANDARD_SIZES, ...own].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }) || (a < b ? -1 : 1))
}

/** The size with this name (ignoring capitals) the user already sees, if any. */
export const takenSize = (name: string) => catalogSizes().find((s) => s.toLowerCase() === name.toLowerCase())

/** Keep sizes not in the user's list yet (ignoring capitals); returns how many were added, to undo on a failed save. */
export function rememberSizes(names: string[]): number {
  const known = new Set(catalogSizes().map((s) => s.toLowerCase()))
  const userId = getDb().user.id
  const store = createdSizes()
  let added = 0
  for (const name of names) {
    if (known.has(name.toLowerCase())) continue
    known.add(name.toLowerCase())
    store.push({ name, userId })
    added++
  }
  return added
}
