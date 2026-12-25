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
  /** Add-ons only: upcharge as a percent of the chosen size's price (instead of a fixed price). */
  percent?: number
  /** Add-ons only: what differs with a size (its choice id), another price, or not offered (a single cake's filling). */
  bySize?: Record<string, { price?: Cents; allow?: false }>
  /** Sizes only: takes a flavor per layer (or per half), with this many fillings between. Missing = one flavor. */
  layers?: { mode: 'layer' | 'half'; flavors: number; fillings: number }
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
  /** false = the cashier may skip it. Missing means required (every built-in group). */
  required?: boolean
  /** Customers may pick several (set on Add Field; "+ Standard item" still takes one for now). */
  multiple?: boolean
  /** Shown under the group's title. */
  description?: string
  /** Asked once per layer (flavor) or between the layers (filling) with sizes that have `layers`. */
  layered?: 'flavor' | 'filling'
}

export interface PhotoField {
  /** Section title, e.g. "Edible Image". */
  label: string
  hint: string
  maxPhotos: number
  required: boolean
  /** Added to the price once a photo is attached (0 / missing = free). */
  surcharge?: Cents
}

/** How a Notes-tab field behaves (set on Add Field). Missing = the built-in defaults. */
export interface NoteFieldSettings {
  /** Shown as the field's label, e.g. "Notes" (the built-in name is "Special Request"). */
  label: string
  /** Shown under the field. */
  hint: string
  maxLength: number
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
  /** Per-field label, hint, length and required flag (items made with Add Item). */
  noteSettings?: Partial<Record<NoteField, NoteFieldSettings>>
  /** Photos the customer supplies, e.g. for an edible image; null when the item takes none. */
  photoField: PhotoField | null
  /** Catalog tax setting; a cart line can override it. */
  taxable: boolean
  /** Shown on the online store (items made with Add Item; built-in ones get theirs from the listing). */
  description?: string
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
  /** What to ask about this kind of item ("Size", "Flavor"…). The item price is typed in; some values add to it,
   *  per item (`prices`: value → cents, e.g. { Lemon: 28 } shows "Lemon (+$0.28)"). */
  /** `multiple`: several values can be ticked (Dietary), and none is fine. */
  variants: {
    name: string
    values: string[]
    prices?: Record<string, Cents>
    multiple?: boolean
    /** Cake sizes: each value's filter chip ("2-Tier") and the line under it ("2-Tier • 40 Servings"). */
    groups?: Record<string, string>
    details?: Record<string, string>
  }[]
}

// GET /api/catalog/item-types
export interface CatalogItemTypesResponse {
  types: CatalogItemType[]
}

// GET /api/catalog/custom-item-tags → tags a custom item can carry (decorations: toppers, figures, candy…)
export interface CustomItemTagsResponse {
  tags: string[]
}

// ───────────── Catalog page (managing items) ─────────────

// GET /api/catalog/export?status=&q=&category=&channel=&field=&salesTax= → every matching item, for the Excel download
export interface CatalogExportRow {
  id: string
  title: string
  description: string
  categories: string[]
  /** Lowest price ("from"). */
  price: Cents
  /** Its page on the online store; null when it isn't sold online. */
  url: string | null
  status: CatalogItemStatus
}

export interface CatalogExportResponse {
  rows: CatalogExportRow[]
}

export type CatalogItemStatus = 'active' | 'draft'
export type SalesChannel = 'pos' | 'online'

/** One row on the Catalog page. */
export interface CatalogListItem {
  id: string
  name: string
  imageUrl: string | null
  status: CatalogItemStatus
  /** Cheapest and dearest it can be (equal when there's one price). */
  priceMin: Cents
  priceMax: Cents
  /** Notice needed before pickup/delivery. */
  leadTimeHours: number
  /** YYYY-MM-DD days it can't be ordered for, soonest first. */
  unavailableDates: string[]
  /** YYYY-MM-DD it can be ordered from ("Aug 28 onwards"); null = any time. */
  availableFrom: string | null
  categories: { id: string; name: string }[]
  /** What the item asks for besides its price/size: option groups, notes, photo. */
  fields: string[]
  channels: SalesChannel[]
  taxable: boolean
}

export interface CatalogListQuery {
  status: CatalogItemStatus
  q?: string
  categories?: string[]
  channels?: SalesChannel[]
  fields?: string[]
  /** 'taxable' | 'not_taxable' */
  salesTax?: string[]
  page?: number
}

// GET /api/catalog/list?status=&q=&category=&channel=&field=&salesTax=&page=  (100 per page, A–Z)
export interface CatalogListResponse {
  items: CatalogListItem[]
  total: number
  page: number
  pageSize: number
}

export interface FilterOptionItem {
  value: string
  label: string
}

// GET /api/catalog/list/filters
export interface CatalogListFiltersResponse {
  categories: FilterOptionItem[]
  channels: FilterOptionItem[]
  fields: FilterOptionItem[]
  salesTax: FilterOptionItem[]
}

export const CATALOG_PAGE_SIZE = 100

/** Longest category name. */
export const CATEGORY_NAME_MAX = 60

/** Longest variant (size) name. */
export const VARIANT_NAME_MAX = 80

/** GET /api/catalog/sizes: Variant Details → Size, the standard sizes plus the user's own, A–Z ignoring capitals. */
export interface CatalogSizesResponse {
  sizes: string[]
}

/** POST /api/catalog/sizes: Variant Details' "+ Add “…”", a size only the user who adds it sees. */
export interface CreateSizeRequest {
  name: string
}

export interface CreateSizeResponse {
  size: string
}

// POST /api/catalog/categories { name } → 201 { category } (Add Item: "+ Add “…”" in the Category box)
// 400 "Enter a category name." / "Keep the category name under 60 characters."; 409 "A category named “…” already exists."
export interface CreateCategoryRequest {
  name: string
}

export interface CreateCategoryResponse {
  category: CatalogCategory
}

export type NewItemField =
  | {
      kind: 'selection'
      name: string
      description: string
      multiple: boolean
      required: boolean
      /** At least one. Pricing: free (both 0), a fixed upcharge, or a percent of the size's price. */
      options: { name: string; description: string; surcharge: Cents; percent: number }[]
    }
  | {
      kind: 'photo'
      name: string
      description: string
      required: boolean
      maxPhotos: number
      /** "Have Surcharge For Photo Upload": added once a photo is attached. 0 = No Surcharge. */
      surcharge: Cents
    }
  | { kind: 'text'; name: string; description: string; required: boolean; textType: 'inscription' | 'notes'; maxLength: number }

// POST /api/catalog/items → 201 { item }   (Catalog → Add Item)
export interface CreateCatalogItemRequest {
  title: string
  description: string
  /** At least one; the first is where it shows in "+ Standard item". */
  categoryIds: string[]
  /** Photo library ids; the first is the item's picture. */
  photoIds: string[]
  /** Size / price variants, e.g. 6" $45, 8" $60. At least one. */
  variants: { name: string; price: Cents }[]
  /** Added with "Add Field": choices (Flavor…), a photo upload, or Inscription / Notes. */
  fields: NewItemField[]
  /** Off = saved as a draft (not offered for sale). */
  available: boolean
  channels: SalesChannel[]
  taxable: boolean
  rules: {
    leadTimeHours: number
    /** YYYY-MM-DD or null */
    from: string | null
    to: string | null
    /** Days it can be ordered for: 0 = Sunday … 6 = Saturday. Empty = every day. */
    days: number[]
  }
  /** YYYY-MM-DD */
  blackoutDates: string[]
}

export interface CreateCatalogItemResponse {
  item: CatalogListItem
}

// GET /api/catalog/items/:id/edit → the item as the Add Item form fills it in (⋮ → Edit / Duplicate)
// PUT /api/catalog/items/:id  (body: CreateCatalogItemRequest) → { item }   (saves an edit)
export interface EditableCatalogItem extends CreateCatalogItemRequest {
  id: string
  /** The photos behind photoIds, to show on the form. */
  photos: { id: string; name: string; url: string }[]
  /** The categories behind categoryIds, to name them on the form (also ones another user added). */
  categories: FilterOptionItem[]
}

export interface EditableCatalogItemResponse {
  item: EditableCatalogItem
}
