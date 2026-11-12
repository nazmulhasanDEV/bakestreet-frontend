import { CATALOG } from '@/mocks/data/catalog'
import type { CatalogItem, CatalogListItem, SalesChannel } from '@/types/catalog'

// Catalog page details for every item, made up deterministically from the item itself
// (extra categories, channels, lead times, blackout dates, drafts), so they never change between reloads.

const byName = new Map(CATALOG.categories.map((c) => [c.name, c]))
const categoryRef = (name: string) => {
  const c = byName.get(name)!
  return { id: c.id, name: c.name }
}

/** Small stable hash of a string. */
function hash(s: string): number {
  let h = 0
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

const NOTE_LABELS = { specialRequest: 'Special Request', inscription: 'Inscription' } as const
// The real catalog's field names, as its Field filter lists them.
const FIELD_ALIASES: Record<string, string> = { 'Dietary-options-': 'Dietary Options' }
const CAKE_EXTRAS = ['Frosting', 'Color Scheme', 'Decoration', 'Decorations', 'Decoration Option', 'Ruffles/shell Border Color', 'Inscription Color', 'Sprinkles Choice', 'Topping', 'Ribbon', 'Custom Item']
const CATEGORY_EXTRAS: Record<string, string[]> = {
  Graduation: ['Cap & Diploma Kit'],
  misc: ['Add-on'],
  Cupcakes: ['Sprinkles Choice', 'Topping'],
  'everyday cupcakes': ['Frosting'],
  Drinks: ['Size'],
  'Sports Cake': ['Photo'],
  Salads: ['Notes'],
  'custom cakes': ['Custom Item', 'Notes'],
  'Tasting Box': ['Size'],
}

/** Fields the bakery has set up on its items beyond what the item screens show (catalog page only). */
function extraFields(category: string, h: number): string[] {
  const extras = [...(CATEGORY_EXTRAS[category] ?? [])]
  if (LONG_LEAD.has(category)) {
    // Up to two decorating fields per cake.
    if (h % 3 !== 0) extras.push(CAKE_EXTRAS[h % CAKE_EXTRAS.length]!)
    if (h % 4 === 1) extras.push(CAKE_EXTRAS[(h >>> 3) % CAKE_EXTRAS.length]!)
  }
  return extras
}

const LONG_LEAD = new Set(['Cakes', 'Speciality Cakes', 'custom cakes', 'Sheet Cakes', 'Sports Cake', 'Graduation', 'Tube Cakes', 'Cheesecakes', 'Strawberry Shortcake'])
const HOLIDAY_BLACKOUT = new Set(['Pies', 'Bars', 'Breakfast', 'Cupcakes', 'Thanksgiving', 'Desserts', 'Fruit Tarts'])
const SEASONAL = new Set(['Pies', 'Bars', 'Breakfast', 'Cookies', 'Brownies', 'Crisp', 'Mini Desserts', 'Desserts'])

/** The next Nov 24 / Nov 25 / Dec 23 / Dec 24 ahead of today. */
function holidayDates(now = new Date()): string[] {
  const year = now.getMonth() === 11 && now.getDate() > 24 ? now.getFullYear() + 1 : now.getFullYear()
  return [`${year}-11-24`, `${year}-11-25`, `${year}-12-23`, `${year}-12-24`]
}

function priceRange(item: CatalogItem): [number, number] {
  const base = item.optionGroups.find((g) => g.kind === 'base')
  const prices = base?.choices.map((c) => c.price) ?? [item.price]
  const addOns = item.optionGroups.filter((g) => g.kind === 'addon').reduce((sum, g) => sum + Math.min(...g.choices.map((c) => c.price)), 0)
  return [Math.min(...prices) + addOns, Math.max(...prices) + addOns]
}

function details(item: CatalogItem, now: Date): CatalogListItem {
  const h = hash(item.id)
  const primary = CATALOG.categories.find((c) => c.id === item.categoryId)!
  const categories = [{ id: primary.id, name: primary.name }]
  // Many items are also listed under the season's collections.
  if (SEASONAL.has(primary.name) && h % 3 === 0) categories.push(categoryRef('Christmas'), categoryRef('Thanksgiving'))
  if (h % 9 === 0 && primary.name !== 'Featured') categories.push(categoryRef('Featured'))
  categories.sort((a, b) => a.name.localeCompare(b.name))

  const fields = [
    ...item.optionGroups.filter((g) => g.kind !== 'base').map((g) => FIELD_ALIASES[g.name] ?? g.name),
    ...item.noteFields.map((f) => NOTE_LABELS[f]),
    ...(item.photoField ? [item.photoField.label === 'Edible Image' ? 'Edible Image' : 'Photo'] : []),
    ...extraFields(primary.name, h),
  ].filter((f, n, all) => all.indexOf(f) === n)
  const [priceMin, priceMax] = priceRange(item)
  const channels: SalesChannel[] = h % 7 === 0 ? ['pos'] : ['pos', 'online']
  const leadTimeHours = LONG_LEAD.has(primary.name) ? [24, 36, 48, 99][h % 4]! : h % 5 === 0 ? 48 : 24
  const holidays = holidayDates(now)
  const unavailableDates = HOLIDAY_BLACKOUT.has(primary.name) && h % 2 === 0 ? holidays.slice(0, 2 + (h % 3)) : []
  // A few items only start selling at a later date.
  const availableFrom = h % 23 === 0 ? new Date(now.getFullYear(), now.getMonth() + 1 + (h % 4), 1 + (h % 27)).toISOString().slice(0, 10) : null

  return {
    id: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    status: h % 17 === 0 ? 'draft' : 'active',
    priceMin,
    priceMax,
    leadTimeHours,
    unavailableDates,
    availableFrom,
    categories,
    fields,
    channels,
    taxable: item.taxable,
  }
}

/** Every item as the Catalog page lists it, A–Z. */
export const CATALOG_LIST: CatalogListItem[] = CATALOG.items.map((i) => details(i, new Date())).sort((a, b) => a.name.localeCompare(b.name))

// What the online store says about each built-in item, by its category.
const DESCRIPTIONS: Record<string, string> = {
  Bars: 'Chewy, layered dessert bars cut fresh each morning. Sold by the piece or by the dozen.',
  Breakfast: 'Baked before sunrise with real butter and seasonal fruit. Best enjoyed the same day.',
  Brownies: 'Fudgy, dense chocolate brownies with a crackly top, made with Dutch-process cocoa.',
  Cakes: 'Moist layer cake finished in our house buttercream. Choose the size and flavor that suits your party.',
  Cheesecakes: 'Creamy New York–style cheesecake on a buttery graham cracker crust.',
  Christmas: 'A holiday favorite, available for the Christmas season only. Order early, it sells out.',
  Cookies: 'Big, soft-centered cookies baked in small batches throughout the day.',
  Crisp: 'Warm fruit baked under a brown-sugar oat crumble. Serves 6 to 8.',
  Cupcakes: 'Fluffy cupcakes topped with a generous swirl of buttercream.',
  'custom cakes': 'Designed with you for your celebration. Share your theme and we will sketch the cake.',
  Delete: 'No longer offered.',
  Desserts: 'Layered dessert cups with cake, cream and fruit, ready to grab and go.',
  Drinks: 'Freshly made to pair with your pastry.',
  'everyday cupcakes': 'Our classic cupcakes, boxed and ready for pickup any day of the week.',
  Featured: "This season's baker's pick, made in limited batches.",
  'Fruit Tarts': 'Crisp pastry shell filled with vanilla custard and topped with fresh glazed fruit.',
  'Gluten Free': 'Made without gluten-containing ingredients in a shared kitchen.',
  'Gluten Free/Vegan': 'Free of gluten, dairy and eggs, without giving up any flavor.',
  Graduation: 'Celebrate the graduate with a cake in their school colors. Add a name or a printed photo.',
  Halloween: 'Spooky treats for the Halloween season, decorated by hand.',
  'Mini Desserts': 'Two-bite desserts, perfect for dessert tables and sampling.',
  misc: 'Add this to your order for the finishing touch.',
  Pies: 'Flaky all-butter crust with a generous filling, baked fresh to order.',
  'Pound Loaves': 'Rich, tender pound cake baked in a loaf. Slices beautifully for sharing.',
  Salads: 'Made fresh daily with crisp greens and house dressing.',
  Savory: 'Savory bakes with a flaky crust, served warm or at room temperature.',
  Scones: 'Tender, buttery scones with a crisp sugared top.',
  'Sheet Cakes': 'A crowd-sized sheet cake, easy to cut and serve at parties and offices.',
  'Speciality Cakes': 'One of our signature cakes, layered and decorated by our cake artists.',
  'Sports Cake': 'Show your team spirit with a cake decorated in their colors and logo.',
  'Strawberry Shortcake': 'Light sponge layered with whipped cream and fresh strawberries.',
  'Tasting Box': 'A sampler of our most popular flavors, ideal for choosing your wedding or party cake.',
  Thanksgiving: 'A Thanksgiving table classic. Pick up on the day you choose before the holiday.',
  'Tube Cakes': 'A tall bundt-style cake with a light glaze. Serves 12 to 16.',
  Vegan: 'Plant-based and made without dairy or eggs.',
}

/** The store description of a built-in item. */
export function builtInDescription(item: CatalogItem): string {
  const category = CATALOG.categories.find((c) => c.id === item.categoryId)?.name ?? ''
  return DESCRIPTIONS[category] ?? 'Baked fresh in our kitchen.'
}
