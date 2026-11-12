import { http, HttpResponse } from 'msw'
import { STOREFRONT_URL } from '@/mocks/storefront'
import { catalogCategories, catalogListing, myCategories, catalogSizes, createdCategories, createdItems, createdSizes, editedItems, findCatalogItem, rememberSizes, takenSize } from '@/mocks/catalogStore'
import { CATALOG } from '@/mocks/data/catalog'
import { builtInDescription } from '@/mocks/data/catalogList'
import { getDb, save, StorageFullError } from '@/mocks/db'
import { findLibraryPhoto } from '@/mocks/handlers/photos'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import {
  CATALOG_PAGE_SIZE,
  CATEGORY_NAME_MAX,
  VARIANT_NAME_MAX,
  type CatalogSizesResponse,
  type CreateSizeResponse,
  type CatalogExportResponse,
  type CatalogItem,
  type CatalogListFiltersResponse,
  type CatalogListItem,
  type CatalogListResponse,
  type CreateCatalogItemRequest,
  type CreateCatalogItemResponse,
  type CreateCategoryResponse,
  type EditableCatalogItemResponse,
} from '@/types/catalog'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const words = (s: string) => ` ${s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ')}`

export const catalogListHandlers = [
  http.get('/api/catalog/list/filters', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    // Every category, even empty ones (Add Item can put the first item in them).
    const categories = new Map(myCategories().map((c) => [c.id, c.name]))
    const fields = new Set<string>()
    for (const item of catalogListing()) {
      for (const f of item.fields) fields.add(f)
    }
    return HttpResponse.json<CatalogListFiltersResponse>({
      // A–Z ignoring capitals ("featured" next to "Featured"); same names keep the bakery's order.
      categories: [...categories].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
      channels: [
        { value: 'pos', label: 'POS' },
        { value: 'online', label: 'Online' },
      ],
      fields: [...fields].sort((a, b) => a.localeCompare(b)).map((f) => ({ value: f, label: f })),
      salesTax: [
        { value: 'not_taxable', label: 'Disabled' },
        { value: 'taxable', label: 'Enabled' },
      ],
    })
  }),

  http.get('/api/catalog/list', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const page = Number(url.searchParams.get('page') ?? 1)
    if (!Number.isInteger(page) || page < 1) return errorResponse(400, 'Invalid page.')
    const matches = matching(url)
    if (!matches) return errorResponse(400, 'Unknown status.')
    const items = matches.slice((page - 1) * CATALOG_PAGE_SIZE, page * CATALOG_PAGE_SIZE)
    return HttpResponse.json<CatalogListResponse>({ items, total: matches.length, page, pageSize: CATALOG_PAGE_SIZE })
  }),

  http.get('/api/catalog/export', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const matches = matching(new URL(request.url))
    if (!matches) return errorResponse(400, 'Unknown status.')
    return HttpResponse.json<CatalogExportResponse>({
      rows: matches.map((i) => {
        const item = findCatalogItem(i.id)
        return {
          id: i.id,
          title: i.name,
          // Added items carry their own description; built-in ones use the store copy.
          description: item?.description ?? (item && !i.id.startsWith('itm_new_') ? builtInDescription(item) : ''),
          categories: i.categories.map((c) => c.name),
          price: i.priceMin,
          url: i.channels.includes('online') ? `${STOREFRONT_URL}/items/${slug(i.name)}-${i.id}` : null,
          status: i.status,
        }
      }),
    })
  }),

  http.get('/api/catalog/sizes', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<CatalogSizesResponse>({ sizes: catalogSizes() })
  }),

  http.post('/api/catalog/sizes', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    let body: { name?: unknown }
    try {
      body = (await request.json()) as { name?: unknown }
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    if (!name) return errorResponse(400, 'Enter a size.', { name: 'Enter a size.' })
    if (name.length > VARIANT_NAME_MAX) return errorResponse(400, `Keep the size under ${VARIANT_NAME_MAX} characters.`, { name: `Keep the size under ${VARIANT_NAME_MAX} characters.` })
    const taken = takenSize(name)
    if (taken) return errorResponse(409, `A size named “${taken}” already exists.`, { name: `A size named “${taken}” already exists.` })
    const added = rememberSizes([name])
    try {
      save()
    } catch (error) {
      createdSizes().splice(createdSizes().length - added)
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<CreateSizeResponse>({ size: name }, { status: 201 })
  }),

  http.post('/api/catalog/categories', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    let body: { name?: unknown }
    try {
      body = (await request.json()) as { name?: unknown }
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const name = typeof body?.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : ''
    if (!name) return errorResponse(400, 'Enter a category name.', { name: 'Enter a category name.' })
    if (name.length > CATEGORY_NAME_MAX) return errorResponse(400, `Keep the category name under ${CATEGORY_NAME_MAX} characters.`, { name: `Keep the category name under ${CATEGORY_NAME_MAX} characters.` })
    const taken = myCategories().find((c) => c.name.toLowerCase() === name.toLowerCase())
    if (taken) return errorResponse(409, `A category named “${taken.name}” already exists.`, { name: `A category named “${taken.name}” already exists.` })
    const category = { id: `cat_new_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name }
    const store = createdCategories()
    store.push({ ...category, userId: getDb().user.id })
    try {
      save()
    } catch (error) {
      store.pop()
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<CreateCategoryResponse>({ category: { ...category, itemCount: 0 } }, { status: 201 })
  }),

  http.post('/api/catalog/items', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const input = await readItem(request)
    if (input instanceof Response) return input
    const id = `itm_new_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    const store = createdItems()
    const built = buildItem(id, input)
    store.push({ ...built, input })
    const sizesAdded = rememberSizes(input.variants.map((v) => v.name.trim()))
    try {
      save()
    } catch (error) {
      store.pop()
      createdSizes().splice(createdSizes().length - sizesAdded)
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<CreateCatalogItemResponse>({ item: built.listing }, { status: 201 })
  }),

  // ⋮ → Duplicate: a copy, added at once, titled "… (Copy)"; it keeps the item's categories and CUSTOM tiles.
  http.post('/api/catalog/items/:id/duplicate', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const original = findCatalogItem(String(params.id))
    const editable = editableInput(String(params.id))
    if (!original || !editable) return errorResponse(404, 'This item is no longer in the catalog.')
    const photoIds = editable.photoIds.filter((pid) => findItemPhoto(pid) !== undefined)
    const input: CreateCatalogItemRequest = { ...editable, photoIds, title: `${editable.title.trim()} (Copy)`.slice(0, 80) }
    const problem = validateNewItem(input, editable.categoryIds)
    if (problem) return errorResponse(400, problem.message, problem.field ? { [problem.field]: problem.message } : undefined)
    const id = `itm_new_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    const built = buildItem(id, input, original)
    const store = createdItems()
    store.push({ ...built, input })
    try {
      save()
    } catch (error) {
      store.pop()
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<CreateCatalogItemResponse>({ item: built.listing }, { status: 201 })
  }),

  // Edit: the item as the Add Item form fills it in.
  http.get('/api/catalog/items/:id/edit', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const input = editableInput(String(params.id))
    if (!input) return errorResponse(404, 'This item is no longer in the catalog.')
    const photos = input.photoIds.map((pid) => findItemPhoto(pid)).filter((p) => p !== undefined)
    // Names of the item's categories, so the form can show ones the user can't pick themselves (another user's).
    const all = catalogCategories()
    const categories = input.categoryIds.flatMap((cid) => all.filter((c) => c.id === cid).map((c) => ({ value: c.id, label: c.name })))
    return HttpResponse.json<EditableCatalogItemResponse>({ item: { ...input, photoIds: photos.map((p) => p.id), id: String(params.id), photos, categories } })
  }),

  http.put('/api/catalog/items/:id', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const id = String(params.id)
    const previous = findCatalogItem(id)
    if (!previous) return errorResponse(404, 'This item is no longer in the catalog.')
    const input = await readItem(request, editableInput(id)?.categoryIds ?? [])
    if (input instanceof Response) return input
    const built = buildItem(id, input, previous)
    const created = createdItems()
    const at = created.findIndex((c) => c.item.id === id)
    const edited = editedItems()
    const beforeCreated = created[at]
    const beforeEdited = edited[id]
    if (at >= 0) created[at] = { ...built, input }
    else edited[id] = { ...built, input }
    const sizesAdded = rememberSizes(input.variants.map((v) => v.name.trim()))
    try {
      save()
    } catch (error) {
      createdSizes().splice(createdSizes().length - sizesAdded)
      if (beforeCreated) created[at] = beforeCreated
      else if (beforeEdited) edited[id] = beforeEdited
      else delete edited[id]
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<CreateCatalogItemResponse>({ item: built.listing })
  }),
]

/** Items on the Catalog page that match the query (status, search, filters), A–Z; null for an unknown status. */
function matching(url: URL): CatalogListItem[] | null {
  const status = url.searchParams.get('status') ?? 'active'
  if (status !== 'active' && status !== 'draft') return null
  const q = url.searchParams.get('q')?.trim() ?? ''
  const categories = url.searchParams.getAll('category')
  const channels = url.searchParams.getAll('channel')
  const fields = url.searchParams.getAll('field')
  const salesTax = url.searchParams.getAll('salesTax')
  if (isEmptyDataForced()) return []
  // Any word of the name may start with the search ("pie" finds "Apple Cranberry Ginger Pie").
  return catalogListing().filter(
    (i) =>
      i.status === status &&
      (!q || words(i.name).includes(words(q))) &&
      (!categories.length || i.categories.some((c) => categories.includes(c.id))) &&
      (!channels.length || i.channels.some((c) => channels.includes(c))) &&
      (!fields.length || i.fields.some((f) => fields.includes(f))) &&
      (!salesTax.length || salesTax.includes(i.taxable ? 'taxable' : 'not_taxable')),
  )
}

/** The request body, checked; or the error response to send. */
async function readItem(request: Request, keep: string[] = []): Promise<CreateCatalogItemRequest | Response> {
  let input: CreateCatalogItemRequest
  try {
    input = (await request.json()) as CreateCatalogItemRequest
  } catch {
    return errorResponse(400, 'Request body must be JSON.')
  }
  const problem = validateNewItem(input, keep)
  if (problem) return errorResponse(400, problem.message, problem.field ? { [problem.field]: problem.message } : undefined)
  return input
}

/** A library photo, or a built-in item's own picture ("itemphoto_{itemId}"). */
function findItemPhoto(pid: string): { id: string; name: string; url: string } | undefined {
  const photo = findLibraryPhoto(pid)
  if (photo) return { id: photo.id, name: photo.name, url: photo.url }
  if (!pid.startsWith(ITEM_PHOTO)) return undefined
  const item = CATALOG.items.find((i) => i.id === pid.slice(ITEM_PHOTO.length))
  return item?.imageUrl ? { id: pid, name: item.name, url: item.imageUrl } : undefined
}

/** The item and its Catalog row, made from the Add Item form. Editing keeps each kept field's "CUSTOM" tile and default choice. */
function buildItem(id: string, input: CreateCatalogItemRequest, previous?: CatalogItem): { item: CatalogItem; listing: CatalogListItem } {
    const categories = catalogCategories()
    const photos = input.photoIds.map((pid) => findItemPhoto(pid)!)
    const prices = input.variants.map((v) => v.price)
    const selections = input.fields.filter((f) => f.kind === 'selection')
    const photoField = input.fields.find((f) => f.kind === 'photo')
    const textFields = input.fields.filter((f) => f.kind === 'text')
    const textTypes = textFields.map((f) => f.textType)
    // Skippable selections don't raise the "from" price.
    // An option's upcharge at a given size price (fixed, or a percent of the size).
    const upcharge = (o: { surcharge: number; percent: number }, size: number) => (o.percent ? Math.round((size * o.percent) / 100) : o.surcharge)
    const minSize = Math.min(...prices)
    const maxSize = Math.max(...prices)
    // Skippable selections don't raise the "from" price.
    const surchargeFloor = selections.reduce((sum, f) => sum + (f.required ? Math.min(...f.options.map((o) => upcharge(o, minSize))) : 0), 0)
    const item: CatalogItem = {
      id,
      categoryId: input.categoryIds[0]!,
      name: input.title.trim(),
      price: Math.min(...prices) + surchargeFloor,
      imageUrl: photos[0]?.url ?? null,
      optionGroups: [
        {
          id: `${id}_size`,
          name: 'Size',
          kind: 'base',
          allowCustom: false,
          defaultChoiceId: null,
          choices: input.variants.map((v, n) => ({ id: `${id}_size_${n + 1}`, name: v.name.trim(), price: v.price })),
        },
        ...selections.map((f, g) => ({
          id: `${id}_f${g + 1}`,
          name: f.name.trim(),
          kind: 'addon' as const,
          allowCustom: false,
          defaultChoiceId: null,
          required: f.required,
          multiple: f.multiple,
          ...(f.description.trim() ? { description: f.description.trim() } : {}),
          choices: f.options.map((o, n) => ({
            id: `${id}_f${g + 1}_${n + 1}`,
            name: o.name.trim(),
            price: o.surcharge,
            ...(o.percent ? { percent: o.percent } : {}),
            ...(o.description.trim() ? { description: o.description.trim() } : {}),
          })),
        })),
      ],
      // "Notes" is what the item screen calls Special Request.
      noteFields: [...(textTypes.includes('notes') ? (['specialRequest'] as const) : []), ...(textTypes.includes('inscription') ? (['inscription'] as const) : [])],
      noteSettings: Object.fromEntries(
        textFields.map((f) => [
          f.textType === 'notes' ? 'specialRequest' : 'inscription',
          { label: f.name.trim(), hint: f.description.trim(), maxLength: f.maxLength, required: f.required },
        ]),
      ),
      photoField: photoField
        ? {
            label: photoField.name.trim(),
            hint: photoField.description.trim() || 'For best results, use high-resolution photos in JPEG or PNG format.',
            maxPhotos: photoField.maxPhotos,
            required: photoField.required,
            ...(photoField.surcharge > 0 ? { surcharge: photoField.surcharge } : {}),
          }
        : null,
      taxable: input.taxable,
      description: input.description.trim(),
    }
    const listing: CatalogListItem = {
      id,
      name: item.name,
      imageUrl: item.imageUrl,
      status: input.available ? 'active' : 'draft',
      priceMin: Math.min(...prices) + surchargeFloor,
      priceMax: maxSize + selections.reduce((sum, f) => sum + Math.max(...f.options.map((o) => upcharge(o, maxSize))), 0) + (photoField?.surcharge ?? 0),
      leadTimeHours: input.rules.leadTimeHours,
      unavailableDates: [...new Set(input.blackoutDates)].sort(),
      availableFrom: input.rules.from,
      categories: input.categoryIds.map((cid) => ({ id: cid, name: categories.find((c) => c.id === cid)!.name })),
      fields: input.fields.map((f) => f.name.trim()),
      channels: input.channels,
      taxable: input.taxable,
    }
    if (previous) {
      for (const g of item.optionGroups) {
        const before = previous.optionGroups.find((p) => p.kind === g.kind && (g.kind === 'base' || p.name.toLowerCase() === g.name.toLowerCase()))
        if (!before) continue
        if (g.kind === 'base') g.name = before.name
        g.allowCustom = before.allowCustom
        const defaultName = before.choices.find((c) => c.id === before.defaultChoiceId)?.name
        g.defaultChoiceId = g.choices.find((c) => c.name === defaultName)?.id ?? null
      }
    }
    return { item, listing }
}

/** What the Add Item form shows for an item: as last saved, or worked out from a built-in item. */
function editableInput(id: string): CreateCatalogItemRequest | null {
  const saved = createdItems().find((c) => c.item.id === id)?.input ?? editedItems()[id]?.input
  if (saved) return saved
  const item = findCatalogItem(id)
  const listing = catalogListing().find((l) => l.id === id)
  if (!item || !listing) return null
  const base = item.optionGroups.find((g) => g.kind === 'base')
  const note = (key: 'specialRequest' | 'inscription') => ({ ...NOTE_DEFAULTS[key], ...item.noteSettings?.[key] })
  return {
    title: item.name,
    description: item.description ?? builtInDescription(item),
    // Its home category first (that's where "+ Standard item" shows it).
    categoryIds: [item.categoryId, ...listing.categories.map((c) => c.id).filter((c) => c !== item.categoryId)],
    photoIds: item.imageUrl ? [`${ITEM_PHOTO}${item.id}`] : [],
    variants: (base?.choices ?? [{ name: 'Regular', price: item.price }]).map((c) => ({ name: c.name, price: c.price })),
    fields: [
      ...item.optionGroups
        .filter((g) => g.kind === 'addon')
        .map((g) => ({
          kind: 'selection' as const,
          name: g.name,
          description: g.description ?? '',
          multiple: Boolean(g.multiple),
          required: g.required !== false,
          options: g.choices.map((c) => ({ name: c.name, description: c.description ?? '', surcharge: c.percent ? 0 : c.price, percent: c.percent ?? 0 })),
        })),
      ...(item.photoField
        ? [{ kind: 'photo' as const, name: item.photoField.label, description: item.photoField.hint, required: item.photoField.required, maxPhotos: item.photoField.maxPhotos, surcharge: item.photoField.surcharge ?? 0 }]
        : []),
      ...item.noteFields.map((key) => {
        const n = note(key)
        return { kind: 'text' as const, name: n.label, description: n.hint, required: n.required, textType: key === 'specialRequest' ? ('notes' as const) : ('inscription' as const), maxLength: n.maxLength }
      }),
    ],
    available: listing.status === 'active',
    channels: listing.channels,
    taxable: item.taxable,
    rules: { leadTimeHours: listing.leadTimeHours, from: listing.availableFrom, to: null, days: [] },
    blackoutDates: listing.unavailableDates,
  }
}

const ITEM_PHOTO = 'itemphoto_'
// Notes-tab defaults for built-in items (as the item screen shows them).
const NOTE_DEFAULTS = {
  specialRequest: { label: 'Special Request', hint: 'At our discretion, we will try to accommodate your request on a best-effort basis.', maxLength: 500, required: false },
  inscription: { label: 'Inscription', hint: '', maxLength: 60, required: false },
}

const MAX_PRICE = 1_000_000
const DAY = /^\d{4}-\d{2}-\d{2}$/
const isInt = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max
const isDay = (s: unknown): s is string => typeof s === 'string' && DAY.test(s) && !Number.isNaN(Date.parse(s))
const dupes = (names: string[]) => new Set(names.map((n) => n.trim().toLowerCase())).size !== names.length

/** The first thing wrong with a new item, or null. `keep`: category ids allowed besides the user's own (Edit keeps the item's). */
function validateNewItem(i: CreateCatalogItemRequest, keep: string[]): { message: string; field?: string } | null {
  const title = typeof i.title === 'string' ? i.title.trim() : ''
  if (!title) return { message: 'Title is required.', field: 'title' }
  if (title.length > 80) return { message: 'Keep the title under 80 characters.', field: 'title' }
  if (typeof i.description !== 'string' || i.description.length > 1000) return { message: 'Keep the description under 1,000 characters.', field: 'description' }
  const categoryIds = [...myCategories().map((c) => c.id), ...keep]
  if (!Array.isArray(i.categoryIds) || i.categoryIds.length === 0) return { message: 'Choose at least one category.', field: 'categoryIds' }
  if (i.categoryIds.some((c) => !categoryIds.includes(c))) return { message: 'One of the categories no longer exists.', field: 'categoryIds' }
  if (!Array.isArray(i.photoIds) || i.photoIds.length > 10 || i.photoIds.some((p) => typeof p !== 'string' || !findItemPhoto(p))) return { message: 'One of the photos was removed. Pick it again.' }
  if (!Array.isArray(i.variants) || i.variants.length === 0) return { message: 'Add at least one variant with its price.', field: 'variants' }
  if (i.variants.length > 30) return { message: 'Up to 30 variants.', field: 'variants' }
  for (const v of i.variants) {
    if (typeof v?.name !== 'string' || !v.name.trim() || v.name.trim().length > VARIANT_NAME_MAX) return { message: `Give every variant a name (up to ${VARIANT_NAME_MAX} characters).`, field: 'variants' }
    if (!isInt(v.price, 1, MAX_PRICE)) return { message: `Give every variant a price from $0.01 to $${MAX_PRICE / 100}.`, field: 'variants' }
  }
  if (dupes(i.variants.map((v) => v.name))) return { message: 'Variant names must be different.', field: 'variants' }
  if (!Array.isArray(i.fields) || i.fields.length > 10) return { message: 'Up to 10 fields.', field: 'fields' }
  for (const f of i.fields) {
    if (typeof f?.name !== 'string' || !f.name.trim() || f.name.trim().length > 40) return { message: 'Give every field a name (up to 40 characters).', field: 'fields' }
    if (f.name.trim().toLowerCase() === 'size') return { message: 'Sizes go under Variant Pricing, not Fields.', field: 'fields' }
    if (typeof f.description !== 'string' || f.description.length > 200) return { message: `Keep the description of ${f.name.trim()} under 200 characters.`, field: 'fields' }
    if (typeof f.required !== 'boolean') return { message: 'Check the fields.', field: 'fields' }
    if (f.kind === 'selection') {
      if (!Array.isArray(f.options) || f.options.length === 0 || f.options.length > 50) return { message: `Add at least one option to ${f.name.trim()}.`, field: 'fields' }
      for (const o of f.options) {
        if (typeof o?.name !== 'string' || !o.name.trim() || o.name.trim().length > 60) return { message: `Name every option in ${f.name.trim()}.`, field: 'fields' }
        if (!isInt(o.surcharge, 0, MAX_PRICE)) return { message: `Check the upcharges in ${f.name.trim()}.`, field: 'fields' }
        if (typeof o.percent !== 'number' || o.percent < 0 || o.percent > 100 || Math.round(o.percent * 100) !== o.percent * 100) return { message: `Check the percentage upcharges in ${f.name.trim()}.`, field: 'fields' }
        if (o.surcharge > 0 && o.percent > 0) return { message: `${o.name.trim()}: choose a fixed or a percentage upcharge, not both.`, field: 'fields' }
        if (typeof o.description !== 'string' || o.description.length > 120) return { message: `Keep option descriptions in ${f.name.trim()} under 120 characters.`, field: 'fields' }
      }
      if (dupes(f.options.map((o) => o.name))) return { message: `Option names in ${f.name.trim()} must be different.`, field: 'fields' }
    } else if (f.kind === 'photo') {
      if (!isInt(f.maxPhotos, 1, 10)) return { message: 'Allow 1 to 10 photos.', field: 'fields' }
      if (!isInt(f.surcharge, 0, MAX_PRICE)) return { message: 'Check the photo upload surcharge.', field: 'fields' }
    } else if (f.kind === 'text') {
      if (f.textType !== 'inscription' && f.textType !== 'notes') return { message: 'Check the text fields.', field: 'fields' }
      if (!isInt(f.maxLength, 1, 500)) return { message: `Max length of ${f.name.trim()} must be 1 to 500 characters.`, field: 'fields' }
    } else {
      return { message: 'Unknown field type.', field: 'fields' }
    }
  }
  if (i.fields.filter((f) => f.kind === 'photo').length > 1) return { message: 'An item can have one photo field.', field: 'fields' }
  for (const t of ['inscription', 'notes'] as const) {
    if (i.fields.filter((f) => f.kind === 'text' && f.textType === t).length > 1) return { message: 'Each text field can be added once.', field: 'fields' }
  }
  if (dupes(i.fields.map((f) => f.name))) return { message: 'Field names must be different.', field: 'fields' }
  if (!Array.isArray(i.channels) || i.channels.length === 0 || i.channels.some((c) => c !== 'pos' && c !== 'online')) return { message: 'Turn on at least one channel.', field: 'channels' }
  const r = i.rules
  if (!r || !isInt(r.leadTimeHours, 0, 720)) return { message: 'Lead time must be 0 to 720 hours.', field: 'leadTimeHours' }
  if (r.from !== null && !isDay(r.from)) return { message: 'Check the start date.', field: 'from' }
  if (r.to !== null && !isDay(r.to)) return { message: 'Check the end date.', field: 'to' }
  if (r.from && r.to && r.to < r.from) return { message: 'The end date must be on or after the start date.', field: 'to' }
  if (!Array.isArray(r.days) || r.days.some((d) => !isInt(d, 0, 6))) return { message: 'Check the days of the week.', field: 'days' }
  if (!Array.isArray(i.blackoutDates) || i.blackoutDates.length > 60 || i.blackoutDates.some((d) => !isDay(d))) return { message: 'Check the blackout dates.', field: 'blackoutDates' }
  return null
}
