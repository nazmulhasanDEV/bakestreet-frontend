import type { Cents } from '@/types/domain'

export interface CatalogCategory {
  id: string
  name: string
  itemCount: number
}

export interface CatalogChoice {
  id: string
  /** e.g. "Half", "Dozen", "Lorraine (Bacon)" */
  name: string
  /** Small print under the name, e.g. "1-Tier • 2 Layers • 4-6 Servings". */
  description?: string
  /** A base group's price, or an add-on's upcharge (0 = no extra). */
  price: Cents
}

export interface CatalogOptionGroup {
  id: string
  /** Shown as "Select {name}" and on the receipt line, e.g. "Size", "Flavor". */
  name: string
  /**
   * base: the choice sets the price (Size). addon: the choice adds to it (Flavor).
   * Every item has exactly one base group, listed first.
   */
  kind: 'base' | 'addon'
  choices: CatalogChoice[]
  /** "CUSTOM · Enter {name}": the cashier types their own choice and price. */
  allowCustom: boolean
  /** Preselected choice (e.g. the usual icing), or null to make the cashier pick. */
  defaultChoiceId: string | null
}

export interface PhotoField {
  /** Section title, e.g. "Edible Image". */
  label: string
  hint: string
  maxPhotos: number
  required: boolean
}

/** Free-text notes a cake can carry, shown on the item's Notes tab. */
export type NoteField = 'specialRequest' | 'inscription'

/**
 * An item's screen is driven entirely by this shape (option groups, notes, photo field). The real app has several
 * page variants built from it — see docs/catalog-item-variants.md before building the catalog API.
 */
export interface CatalogItem {
  id: string
  categoryId: string
  name: string
  /** Lowest possible price ("from"). */
  price: Cents
  imageUrl: string | null
  /** One choice is required from each group. */
  optionGroups: CatalogOptionGroup[]
  /** Empty: no Notes tab. */
  noteFields: NoteField[]
  /** Photos the customer supplies, e.g. for an edible image; null when the item takes none. */
  photoField: PhotoField | null
  /** Catalog tax setting; a cart line can override it. */
  taxable: boolean
}

/** Picking this item needs the options screen; otherwise its only choices go straight onto the invoice. */
export const needsOptions = (item: Pick<CatalogItem, 'optionGroups' | 'noteFields' | 'photoField'>) =>
  item.noteFields.length > 0 || item.photoField !== null || item.optionGroups.some((g) => g.choices.length !== 1 || g.allowCustom)

// GET /api/catalog/categories?q=
export interface CatalogCategoriesResponse {
  categories: CatalogCategory[]
}

// GET /api/catalog/items?categoryId=&q=  (one of them is required)
export interface CatalogItemsResponse {
  items: CatalogItem[]
  /** All matches, even when the list is capped. */
  total: number
}

// GET /api/catalog/items/:id
export interface CatalogItemResponse {
  item: CatalogItem
}

/** What a custom item is ("Cake", "Cupcakes"…), picked on Add Custom Item. */
export interface CatalogItemType {
  id: string
  name: string
  /** What to ask about this kind of item ("Size", "Flavor"…). Values carry no price: the item price is typed in. */
  variants: { name: string; values: string[] }[]
}

// GET /api/catalog/item-types
export interface CatalogItemTypesResponse {
  types: CatalogItemType[]
}

// GET /api/catalog/custom-item-tags → tags a custom item can carry (decorations: toppers, figures, candy…)
export interface CustomItemTagsResponse {
  tags: string[]
}
