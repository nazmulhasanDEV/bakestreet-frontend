import { needsOptions, type CatalogItem } from '@/types/catalog'

/**
 * Which kind of item screen an item gets, worked out from its data. The numbers match
 * docs/catalog-item-variants.md so the backend can build and test them one at a time.
 * Development aid only: nothing in the app's behaviour depends on it.
 */
export type ItemVariant = 1 | 2 | 3 | 4 | 5 | 6

export const VARIANT_SUMMARY: Record<ItemVariant, string> = {
  1: 'No item screen: added straight to the invoice',
  2: 'Option groups only (e.g. Size + CUSTOM)',
  3: 'Add-on group that changes the price (e.g. Size + Flavor with upcharges)',
  4: 'Options + Notes tabs, with preselected choices',
  5: 'Photo field (edible image: library, upload, gallery)',
  6: 'Options + Notes tabs, nothing preselected',
}

// GET /api/dev/catalog-variants (mock only) → variants present in each category, ascending.
export interface CatalogVariantsResponse {
  categories: Record<string, ItemVariant[]>
}

export function itemVariant(item: Pick<CatalogItem, 'optionGroups' | 'noteFields' | 'photoField'>): ItemVariant {
  if (!needsOptions(item)) return 1
  if (item.photoField) return 5
  if (item.noteFields.length > 0) return item.optionGroups.some((g) => g.defaultChoiceId) ? 4 : 6
  if (item.optionGroups.some((g) => g.kind === 'addon')) return 3
  return 2
}
