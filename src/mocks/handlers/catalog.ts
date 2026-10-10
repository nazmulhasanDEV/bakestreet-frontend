import { http, HttpResponse } from 'msw'
import { CATALOG, CUSTOM_ITEM_TAGS, ITEM_TYPES } from '@/mocks/data/catalog'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import { itemVariant, type CatalogVariantsResponse, type ItemVariant } from '@/lib/itemVariants'
import type { CatalogCategoriesResponse, CatalogItemResponse, CatalogItemsResponse, CatalogItemTypesResponse, CustomItemTagsResponse } from '@/types/catalog'

const MAX_ITEMS = 60
const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
const words = (s: string) => ` ${s.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean).join(' ')}`
/** Search matches the start of any word: "d" finds "Desserts" and "All Day Cake", not "Bridal". */
const wordStartsWith = (name: string, q: string) => !q.trim() || words(name).includes(words(q))
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

export const catalogHandlers = [
  http.get('/api/catalog/categories', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const q = normalize(new URL(request.url).searchParams.get('q') ?? '')
    const categories = isEmptyDataForced() ? [] : CATALOG.categories.filter((c) => wordStartsWith(c.name, q))
    return HttpResponse.json<CatalogCategoriesResponse>({ categories })
  }),

  http.get('/api/catalog/items', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const categoryId = url.searchParams.get('categoryId')
    const q = normalize(url.searchParams.get('q') ?? '')
    if (!categoryId && !q) return errorResponse(400, 'Pass a categoryId or a search term.')
    if (categoryId && !CATALOG.categories.some((c) => c.id === categoryId)) return errorResponse(404, 'This category no longer exists.')
    const matches = isEmptyDataForced()
      ? []
      : CATALOG.items.filter((i) => (!categoryId || i.categoryId === categoryId) && wordStartsWith(i.name, q))
    matches.sort(byName)
    return HttpResponse.json<CatalogItemsResponse>({ items: matches.slice(0, MAX_ITEMS), total: matches.length })
  }),

  http.get('/api/catalog/items/:id', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const item = CATALOG.items.find((i) => i.id === params.id)
    if (!item) return errorResponse(404, 'This item is no longer in the catalog.')
    return HttpResponse.json<CatalogItemResponse>({ item })
  }),

  http.get('/api/catalog/item-types', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<CatalogItemTypesResponse>({ types: isEmptyDataForced() ? [] : ITEM_TYPES })
  }),

  http.get('/api/catalog/custom-item-tags', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<CustomItemTagsResponse>({ tags: isEmptyDataForced() ? [] : CUSTOM_ITEM_TAGS })
  }),

  // Development aid only (not part of the real API): which item-screen variants each category contains,
  // for the V1–V6 badges on category tiles. See docs/catalog-item-variants.md.
  http.get('/api/dev/catalog-variants', () => {
    const categories: Record<string, ItemVariant[]> = {}
    for (const item of CATALOG.items) {
      const list = (categories[item.categoryId] ??= [])
      const v = itemVariant(item)
      if (!list.includes(v)) list.push(v)
    }
    for (const list of Object.values(categories)) list.sort((a, b) => a - b)
    return HttpResponse.json<CatalogVariantsResponse>({ categories })
  }),
]
