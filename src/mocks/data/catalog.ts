import type { CatalogCategory, CatalogItem, CatalogItemType, CatalogOptionGroup, NoteField, PhotoField } from '@/types/catalog'

const img = (name: string) => `/images/products/${name}.svg`

// Categories and item counts as they appear in the bakery's catalog.
type SizeSet = 'single' | 'dozen' | 'cake' | 'pie' | 'sheet'

/** Size choices per kind of product: [name, multiple of the base price]. */
const SIZE_SETS: Record<SizeSet, { sizes: [string, number][]; custom: boolean }> = {
  single: { sizes: [['Single', 1]], custom: false },
  dozen: { sizes: [['Single', 1], ['Half Dozen', 5.5], ['Dozen', 10.5]], custom: true },
  cake: { sizes: [['6"', 0.75], ['8"', 1], ['10"', 1.4], ['12"', 1.85]], custom: true },
  pie: { sizes: [['9"', 1], ['10"', 1.25]], custom: false },
  sheet: { sizes: [['Quarter Sheet', 1], ['Half Sheet', 1.8], ['Full Sheet', 3.2]], custom: true },
}

// Prepared food is taxed; bakery goods to take home aren't.
const TAXED = new Set(['Drinks', 'Salads'])

const CATEGORIES: { name: string; count: number; noun: string; price: number; image: string | null; sizes?: SizeSet }[] = [
  { name: 'Bars', count: 5, noun: 'Bar', price: 375, image: img('cookies'), sizes: 'dozen' },
  // Categories the bakery has set up but not filled yet (count 0): offered on Add Item, hidden in "+ Standard item" until used.
  { name: 'Breads', count: 0, noun: 'Loaf', price: 900, image: img('sourdough') },
  { name: 'Breakfast', count: 19, noun: 'Muffin', price: 325, image: img('muffins') },
  { name: 'Brownies', count: 5, noun: 'Brownie', price: 350, image: img('cookies'), sizes: 'dozen' },
  { name: 'Cake Bites', count: 0, noun: 'Cake Bite', price: 350, image: img('cupcakes') },
  { name: 'Cake Jars', count: 0, noun: 'Cake Jar', price: 900, image: img('layer-cake') },
  { name: 'Cake Pops', count: 0, noun: 'Cake Pop', price: 350, image: img('cupcakes') },
  { name: 'Cakes', count: 25, noun: 'Cake', price: 4200, image: img('layer-cake'), sizes: 'cake' },
  { name: 'Cakesicles', count: 0, noun: 'Cakesicle', price: 450, image: img('cupcakes') },
  { name: 'Catering', count: 0, noun: 'Platter', price: 6500, image: img('macarons') },
  { name: 'Cheesecakes', count: 4, noun: 'Cheesecake', price: 3800, image: img('cream-pie'), sizes: 'cake' },
  { name: 'Christmas', count: 66, noun: 'Holiday Treat', price: 1800, image: img('cinnamon-rolls') },
  { name: 'Cookies', count: 14, noun: 'Cookie', price: 275, image: img('cookies'), sizes: 'dozen' },
  { name: 'Crisp', count: 5, noun: 'Crisp', price: 2400, image: img('cream-pie') },
  { name: 'Cupcakes', count: 32, noun: 'Cupcake', price: 375, image: img('cupcakes'), sizes: 'dozen' },
  { name: 'custom cakes', count: 1, noun: 'Custom Cake', price: 6500, image: img('birthday-cake'), sizes: 'cake' },
  { name: 'Delete', count: 1, noun: 'Retired Item', price: 100, image: null },
  { name: 'Desserts', count: 10, noun: 'Dessert Cup', price: 650, image: img('macarons') },
  { name: 'Drinks', count: 2, noun: 'Drink', price: 350, image: null },
  { name: 'everyday cupcakes', count: 16, noun: 'Cupcakes', price: 2250, image: img('cupcakes'), sizes: 'single' },
  { name: 'Featured', count: 13, noun: 'Special', price: 1200, image: img('macarons') },
  { name: 'Fruit Tarts', count: 3, noun: 'Fruit Tart', price: 3200, image: img('cream-pie'), sizes: 'pie' },
  { name: 'Gluten Free', count: 6, noun: 'Gluten-Free Treat', price: 450, image: img('cookies'), sizes: 'dozen' },
  { name: 'Gluten Free/Vegan', count: 8, noun: 'GF & Vegan Treat', price: 495, image: img('macarons') },
  { name: 'Graduation', count: 5, noun: 'Graduation Cake', price: 5200, image: img('birthday-cake'), sizes: 'sheet' },
  { name: 'Halloween', count: 6, noun: 'Halloween Treat', price: 450, image: img('cupcakes') },
  { name: 'Mini Desserts', count: 16, noun: 'Mini', price: 225, image: img('macarons') },
  { name: 'misc', count: 15, noun: 'Add-On', price: 300, image: null },
  { name: 'Pies', count: 22, noun: 'Pie', price: 2995, image: img('cream-pie'), sizes: 'pie' },
  { name: 'Pound Loaves', count: 6, noun: 'Pound Loaf', price: 1400, image: img('sourdough') },
  { name: 'Salads', count: 2, noun: 'Salad', price: 1100, image: null },
  { name: 'Savory', count: 14, noun: 'Quiche', price: 850, image: img('croissants') },
  { name: 'Scones', count: 2, noun: 'Scone', price: 375, image: img('croissants') },
  { name: 'Sheet Cakes', count: 5, noun: 'Sheet Cake', price: 5500, image: img('layer-cake'), sizes: 'sheet' },
  { name: 'Speciality Cakes', count: 69, noun: 'Speciality Cake', price: 5800, image: img('layer-cake'), sizes: 'cake' },
  { name: 'Sports Cake', count: 8, noun: 'Sports Cake', price: 5200, image: img('birthday-cake'), sizes: 'sheet' },
  { name: 'Strawberry Shortcake', count: 5, noun: 'Strawberry Shortcake', price: 3400, image: img('layer-cake'), sizes: 'cake' },
  { name: 'Tasting Box', count: 1, noun: 'Tasting Box', price: 2800, image: img('macarons') },
  { name: 'Thanksgiving', count: 50, noun: 'Thanksgiving Pie', price: 3200, image: img('cream-pie'), sizes: 'pie' },
  { name: 'Tube Cakes', count: 6, noun: 'Tube Cake', price: 3600, image: img('layer-cake'), sizes: 'cake' },
  { name: 'Vegan', count: 5, noun: 'Vegan Treat', price: 450, image: img('cookies'), sizes: 'dozen' },
]

// The bakery's other categories, as its Category list shows them (no demo items yet): offered on Add Item,
// hidden in "+ Standard item" until something is added to them. Some differ only in capitals, like in the real app.
const MORE_CATEGORIES = [
  'Cinco De Mayo',
  'Donuts',
  'Easter',
  'Father\'s Day',
  'featured',
  'Hanukkah',
  'July 4th',
  'Macarons',
  'Memorial Day',
  'mini desserts',
  'MINI DESSERTS',
  'Mother\'s Day',
  'New Years',
  'Paczki',
  'Party Supplies',
  'Passover',
  'Pi Day (3/14)',
  'Platters',
  'Pretzel Rods',
  'Pretzels',
  'Puddings',
  'Religious',
  'Rice Krispie Treats',
  'Rosh Hashanah',
  'salads',
  'Shooters',
  'SPECIALITY CAKES',
  'St. Joseph\'s Day',
  'St. Patrick\'s Day',
  'Tarts',
  'The Big Game',
  'Valentine\'s Day',
  'Whoopie Pies',
  'Yom Kippur',
]

// The order the bakery's app lists its categories in (A–Z ignoring capitals; same-name ones as entered).
const CATEGORY_ORDER = [
  'Bars',
  'Breads',
  'Breakfast',
  'Brownies',
  'Cake Bites',
  'Cake Jars',
  'Cake Pops',
  'Cakes',
  'Cakesicles',
  'Catering',
  'Cheesecakes',
  'Christmas',
  'Cinco De Mayo',
  'Cookies',
  'Crisp',
  'Cupcakes',
  'custom cakes',
  'Delete',
  'Desserts',
  'Donuts',
  'Drinks',
  'Easter',
  'everyday cupcakes',
  'Father\'s Day',
  'Featured',
  'featured',
  'Fruit Tarts',
  'Gluten Free',
  'Gluten Free/Vegan',
  'Graduation',
  'Halloween',
  'Hanukkah',
  'July 4th',
  'Macarons',
  'Memorial Day',
  'mini desserts',
  'MINI DESSERTS',
  'Mini Desserts',
  'misc',
  'Mother\'s Day',
  'New Years',
  'Paczki',
  'Party Supplies',
  'Passover',
  'Pi Day (3/14)',
  'Pies',
  'Platters',
  'Pound Loaves',
  'Pretzel Rods',
  'Pretzels',
  'Puddings',
  'Religious',
  'Rice Krispie Treats',
  'Rosh Hashanah',
  'Salads',
  'salads',
  'Savory',
  'Scones',
  'Sheet Cakes',
  'Shooters',
  'Speciality Cakes',
  'SPECIALITY CAKES',
  'Sports Cake',
  'St. Joseph\'s Day',
  'St. Patrick\'s Day',
  'Strawberry Shortcake',
  'Tarts',
  'Tasting Box',
  'Thanksgiving',
  'The Big Game',
  'Tube Cakes',
  'Valentine\'s Day',
  'Vegan',
  'Whoopie Pies',
  'Yom Kippur',
]

const FLAVORS = [
  'Vanilla Bean', 'Chocolate Fudge', 'Red Velvet', 'Lemon', 'Salted Caramel', 'Strawberry', 'Oreo', 'Coconut', 'Carrot',
  'Peanut Butter', 'Raspberry', 'Mocha', 'Pumpkin Spice', 'Apple Cinnamon', 'Blueberry', 'Pistachio', 'Funfetti',
  'Banana', 'Key Lime', 'Cherry', 'Maple Pecan', 'Hazelnut', 'Cookies & Cream', 'Black Forest', 'Tiramisu', 'Peach',
  'Mint Chip', 'Almond', 'Butterscotch', 'Cranberry Orange', 'Gingerbread', 'Eggnog', 'Marble', 'Boston Cream',
]
const SIZES = ['', ' – Large', ' – Party Size']

// The bakery's real croissant menu, as on the item screen.
const CROISSANT_SIZES: [string, number][] = [
  ['Plain Croissant (Small)', 350], ['Almond Croissant (Small)', 450], ['Large Plain', 475], ['Muffin Croissat', 475],
  ['Apple Turnover', 495], ['Plain Brioche', 495], ['Raspberry Croissant (Large)', 495], ['Brioche CC', 550],
  ['Raspberry Chocolate', 550], ['Almond Croissant (Large)', 575], ['Chocolate', 575], ['Pinwheel Raisin', 575],
  ['Chocolate Hazelnut', 625], ['Pinwheel Pistachio', 625], ['Ham and Cheese', 695], ['Turkey and Brie', 695],
  ['Pistachio Croissant', 775], ['Small Plain Croissant ~ 4 Pack', 1425], ['Almond Croissant (SM) ~ 4 Pack', 1795],
]

interface GroupSpec {
  name: string
  kind: CatalogOptionGroup['kind']
  /** [name, price, description?] */
  choices: [string, number, string?][]
  custom: boolean
  /** Name of the preselected choice. */
  default?: string
}

const zero = (names: string[]): [string, number][] => names.map((n) => [n, 0])
const FILLINGS = zero(['Chocolate Buttercream', 'Cream Cheese', 'Lemon Buttercream', 'Raspberry Buttercream', 'Strawberry Buttercream', 'Vanilla Buttercream'])
const ICINGS = zero(['Chocolate Buttercream', 'Coconut', 'Cream Cheese', 'Lemon', 'Mocha', 'Oreo', 'Peanut Butter', 'Raspberry', 'Strawberry', 'Vanilla Buttercream'])
const CAKE_NOTES: NoteField[] = ['specialRequest', 'inscription']

const EDIBLE_IMAGE: PhotoField = {
  label: 'Edible Image',
  hint: 'For best results, use high-resolution photos in JPEG or PNG format. We will crop the image to achieve the best possible fit, but we will not alter the design of the uploaded photos.',
  maxPhotos: 10,
  required: true,
}

/**
 * Hand-written items copied from the bakery's real app. Each one is the reference for an item PAGE VARIANT —
 * a different shape of item screen the backend must be able to describe. Full list and API notes:
 * docs/catalog-item-variants.md. Keep both in sync when a new variant shows up.
 */
const SPECIALS: Record<string, { name: string; image: string; groups: GroupSpec[]; notes?: NoteField[]; photo?: PhotoField }[]> = {
  Breakfast: [
    // PAGE VARIANT 2 — one option group, many choices + CUSTOM ("Select Size" only).
    { name: 'Croissant', image: img('croissants'), groups: [{ name: 'Size', kind: 'base', choices: CROISSANT_SIZES, custom: true }] },
    // PAGE VARIANT 1 — no item screen: a single choice and no custom/notes/photos, so picking it adds it straight to the invoice.
    { name: 'Donuts', image: img('cinnamon-rolls'), groups: [{ name: 'Size', kind: 'base', choices: [['Single', 250]], custom: false }] },
  ],
  Cakes: [
    // Custom choices use the "Add Custom …" dialog (name + optional surcharge), like every group with CUSTOM.
    // The real catalog names this group "Dietary-options-" (shown as is; "Enter Dietary options" in the tile).
    {
      name: 'Carrot Cake (Contains Nuts)',
      image: img('layer-cake'),
      notes: CAKE_NOTES,
      groups: [
        {
          name: 'Size',
          kind: 'base',
          choices: [
            ['6-inch Round (Single Layer) • 1-Tier • 3-5 Servings', 2250],
            ['6-inch Round (Double Layer) • 1-Tier • 2 Layers • 4-6 Servings', 4150],
            ['8-inch Round (Single Layer) • 1-Tier • 6-8 Servings', 3450],
            ['8-inch Round (Double Layer) • 1-Tier • 2 Layers • 10-12 Servings', 5750],
            ['9-inch Round (Single Layer) • 1-Tier • 8-10 Servings', 5250],
            ['9-inch Round (Double Layer) • 1-Tier • 2 Layers • 12-15 Servings', 7850],
          ],
          custom: true,
        },
        { name: 'Dietary-options-', kind: 'addon', choices: zero(['No Nut', 'Regular']), custom: true },
      ],
    },
  ],
  'Speciality Cakes': [
    // PAGE VARIANT 4 — OPTIONS / NOTES tabs (Special Request, Inscription); groups with a preselected default
    // (Filling, Icing → "✓ FILLING | Chocolate Buttercream"); Settings starts collapsed; bottom button CONTINUE → SAVE.
    {
      name: 'Beautiful Bouquet Cake',
      image: img('layer-cake'),
      notes: CAKE_NOTES,
      groups: [
        {
          name: 'Size',
          kind: 'base',
          choices: [['6-inch round, serves 4-6', 5450], ['8-inch round, serves 10-12', 7450], ['9-inch round, serves 12-15', 9150], ['10-inch round, serves 18-20', 10750]],
          custom: true,
        },
        { name: 'Flavor', kind: 'addon', choices: zero(['Chocolate', 'Vanilla', 'Vanilla w/ Chocolate Chips']), custom: true },
        { name: 'Filling', kind: 'addon', choices: FILLINGS, custom: true, default: 'Chocolate Buttercream' },
        { name: 'Icing', kind: 'addon', choices: ICINGS, custom: true, default: 'Chocolate Buttercream' },
      ],
    },
  ],
  Graduation: [
    // PAGE VARIANT 5 — choice descriptions (small print under the size name) + a photo field ("Edible Image"):
    // photo library with tag filter, upload from files/camera, gallery with download/remove. Group with no default (Icing).
    {
      name: 'Edible Image Graduation Cake',
      image: img('birthday-cake'),
      notes: CAKE_NOTES,
      photo: EDIBLE_IMAGE,
      groups: [
        {
          name: 'Size',
          kind: 'base',
          choices: [
            ['6-inch Round (Double Layer)', 5445, '1-Tier • 2 Layers • 4-6 Servings'],
            ['8-inch Round (Double Layer)', 6875, '1-Tier • 2 Layers • 10-12 Servings'],
          ],
          custom: true,
        },
        { name: 'Flavor', kind: 'addon', choices: zero(['Chocolate', 'Vanilla', 'Vanilla w/ Chocolate Chips']), custom: true },
        { name: 'Icing', kind: 'addon', choices: ICINGS, custom: true },
      ],
    },
    // PAGE VARIANT 6 — long choice names carrying the details (no description field), a "No Filling" choice,
    // three groups with no defaults, Notes tab.
    {
      name: 'Graduation Cake',
      image: img('birthday-cake'),
      notes: CAKE_NOTES,
      groups: [
        {
          name: 'Size',
          kind: 'base',
          // The size, tiers, layers and servings are all part of the name here (no small print).
          choices: [
            ['6-inch Round (Double Layer) • 1-Tier • 2 Layers • 4-6 Servings', 5995],
            ['8-inch Round (Double Layer) • 1-Tier • 2 Layers • 10-12 Servings', 7425],
            ['9-inch Round (Double Layer) • 1-Tier • 2 Layers • 12-15 Servings', 8525],
            ['10-inch Round (Double Layer) • 1-Tier • 2 Layers • 18-20 Servings', 9625],
            ['12-inch Round (Double Layer) • 1-Tier • 2 Layers • 25-30 Servings', 11825],
            ['14-inch Round (Double Layer) • 1-Tier • 2 Layers • 45-50 Servings', 14355],
            ['16-inch Round (Double Layer) • 1-Tier • 2 Layers • 60-65 Servings', 17875],
          ],
          custom: true,
        },
        {
          name: 'Flavor',
          kind: 'addon',
          choices: zero(['Carrot', 'Chocolate', 'Coconut', 'Devils Food', 'Funfetti', 'Lemon', 'Oreo', 'Red Velvet', 'Strawberry', 'Vanilla', 'Vanilla w/ Blueberry', 'Vanilla w/ Choc Chips']),
          custom: true,
        },
        {
          name: 'Filling',
          kind: 'addon',
          choices: zero([
            'Chocolate', 'Coconut', 'Cream Cheese', 'Lemon Buttercream', 'Mocha', 'No Filling', 'Oreo', 'Peanut Butter Buttercream',
            'Raspberry Buttercream', 'Strawberry Buttercream', 'Vanilla Buttercream', 'Vegan Chocolate', 'Vegan Vanilla',
          ]),
          custom: true,
        },
      ],
    },
  ],
  Savory: [
    // PAGE VARIANT 3 — base group (Size sets the price) + add-on group (Flavor adds to it; only upcharges show a price,
    // e.g. Lorraine +$2.25); each group has its own CUSTOM.
    {
      name: 'Quiche',
      image: img('cream-pie'),
      groups: [
        { name: 'Size', kind: 'base', choices: [['Half', 2695], ['Full', 5225]], custom: true },
        {
          name: 'Flavor',
          kind: 'addon',
          choices: [['Broccoli', 0], ['Lorraine (Bacon)', 225], ['Spinach', 0], ['Spinach/Tomato', 0], ['Three Cheese', 0]],
          custom: true,
        },
      ],
    },
  ],
}

// Cakes and cupcakes also ask for the flavor; a few cost extra.
const CAKE_FLAVORS: [string, number][] = [['Vanilla', 0], ['Chocolate', 0], ['Marble', 0], ['Red Velvet', 300], ['Lemon', 0], ['Carrot', 300]]
const FLAVOR_CATEGORIES = new Set(['Cakes', 'custom cakes', 'Sheet Cakes', 'Sports Cake', 'Graduation'])
// Cakes can be written on.
const NOTE_CATEGORIES = new Set([...FLAVOR_CATEGORIES, 'Speciality Cakes', 'Cheesecakes', 'Tube Cakes', 'Strawberry Shortcake'])

const roundTo25 = (cents: number) => Math.round(cents / 25) * 25

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

/** Deterministic catalog: real category names/counts, generated item names and prices. */
function build(): { categories: CatalogCategory[]; items: CatalogItem[] } {
  const categories: CatalogCategory[] = []
  const items: CatalogItem[] = []
  CATEGORIES.forEach((c, ci) => {
    const id = `cat_${slug(c.name)}`
    categories.push({ id, name: c.name, itemCount: c.count })
    const specials = SPECIALS[c.name] ?? []
    const set = SIZE_SETS[c.sizes ?? 'single']
    for (let i = 0; i < c.count; i++) {
      const itemId = `itm_${slug(c.name)}_${i + 1}`
      const toGroups = (specs: GroupSpec[]): CatalogOptionGroup[] =>
        specs.map((g, gi) => {
          const groupId = `${itemId}_g${gi + 1}`
          const choices = g.choices.map(([name, price, description], n) => ({ id: `${groupId}_c${n + 1}`, name, price, ...(description ? { description } : {}) }))
          return {
            id: groupId,
            name: g.name,
            kind: g.kind,
            allowCustom: g.custom,
            choices,
            defaultChoiceId: choices.find((ch) => ch.name === g.default)?.id ?? null,
          }
        })
      const special = specials[i]
      let item: Omit<CatalogItem, 'price'>
      if (special) {
        item = { id: itemId, categoryId: id, name: special.name, imageUrl: special.image, optionGroups: toGroups(special.groups), noteFields: special.notes ?? [], photoField: special.photo ?? null, taxable: TAXED.has(c.name) }
      } else {
        const flavor = FLAVORS[(i + ci * 7) % FLAVORS.length]!
        const size = SIZES[Math.floor(i / FLAVORS.length) % SIZES.length]!
        // Small, stable variation around the category's base price.
        const base = c.price + ((i * 37 + ci * 11) % 5) * Math.max(25, Math.round(c.price / 20 / 25) * 25)
        item = {
          id: itemId,
          categoryId: id,
          name: c.count === 1 ? c.noun : `${flavor} ${c.noun}${size}`,
          imageUrl: c.image,
          optionGroups: toGroups([
            { name: 'Size', kind: 'base', choices: set.sizes.map(([n, m]) => [n, roundTo25(base * m)]), custom: set.custom },
            ...(FLAVOR_CATEGORIES.has(c.name) ? [{ name: 'Flavor', kind: 'addon' as const, choices: CAKE_FLAVORS, custom: true }] : []),
          ]),
          noteFields: NOTE_CATEGORIES.has(c.name) ? CAKE_NOTES : [],
          photoField: null,
          taxable: TAXED.has(c.name),
        }
      }
      // Cheapest base choice plus the cheapest of each add-on.
      const price = item.optionGroups.reduce((sum, g) => sum + Math.min(...g.choices.map((ch) => ch.price)), 0)
      items.push({ ...item, price })
    }
  })
  for (const name of MORE_CATEGORIES) {
    // Names that differ only in capitals ("Featured", "featured") get their own id.
    const id = `cat_${slug(name)}`
    let unique = id
    for (let n = 2; categories.some((c) => c.id === unique); n++) unique = `${id}_${n}`
    categories.push({ id: unique, name, itemCount: 0 })
  }
  const rank = (name: string) => {
    const at = CATEGORY_ORDER.indexOf(name)
    return at < 0 ? CATEGORY_ORDER.length : at
  }
  categories.sort((a, b) => rank(a.name) - rank(b.name))
  return { categories, items }
}

export const CATALOG = build()

const ab = (values: string[]) => [...values].sort((x, y) => x.localeCompare(y))
const SIZE = (values: string[]) => ({ name: 'Size', values: ab(values) })
const FLAVOR = { name: 'Flavor', values: ab(['Chocolate', 'Vanilla', 'Red Velvet', 'Lemon', 'Carrot', 'Marble', 'Funfetti', 'Strawberry']) }
const ROUND_SIZES = SIZE(['6"', '8"', '9"', '10"', '12"', '14"'])
/** A variant whose choices may cost extra per item: [value, cents]. */
const PRICED = (name: string, choices: [string, number][]) => ({
  name,
  values: choices.map(([v]) => v),
  prices: Object.fromEntries(choices.filter(([, c]) => c).map(([v, c]) => [v, c])),
})
// Cupcakes, as the bakery's app shows them.
const CUPCAKE_FLAVOR = PRICED('Flavor', [
  ['Carrot', 28], ['Chocolate', 0], ['Coconut', 28], ['Funfetti', 28], ['GF Chocolate', 165], ['GF Chocolate Chips', 165], ['GF Vanilla', 165],
  ['Lemon', 28], ['Red Velvet', 28], ['Strawberry', 28], ['Vanilla', 0], ['Vanilla w/ Chocolate Chips', 28], ['Vanilla/Blueberry', 28],
  ['Vegan Chocolate', 165], ['Vegan Vanilla', 165],
])
const CUPCAKE_ICING = PRICED('Icing', [
  ['Chocolate Buttercream (Naturally GF)', 0], ['Coconut w/ Coconut Shavings', 28], ['Cream Cheese', 28], ['Lemon Buttercream', 28], ['Mocha', 28],
  ['Oreo', 28], ['Peanut Butter', 28], ['Raspberry', 28], ['Strawberry', 28], ['Vanilla Buttercream (Naturally GF)', 0], ['Vegan Vanilla', 55],
])

/** Item types for Add Custom Item, as the bakery sells them, with the variants each one asks for. */
// Cake's fillings and icings: the names on the bakery's own menu (as the backend's standard item types).
// Cake's sizes as in the bakery's app: [name, tier or shape, layers, servings] (as the backend's standard item types).
const CAKE_SIZE_ROWS: [string, string, number, string][] = [
  ["4-inch Smash (Single Layer)", 'Smash', 1, '1'],
  ["4-inch Smash (Double Layer)", 'Smash', 2, '1'],
  ["6-inch Heart (Single Layer)", 'Heart', 1, '3-5'],
  ["6-inch Heart (Double Layer)", 'Heart', 2, '4-6'],
  ["6-inch Heart (Triple Layer)", 'Heart', 3, '7-8'],
  ["6-inch Round (Single Layer)", '1-Tier', 1, '3-5'],
  ["6-inch / 10-inch Round (Double Layer)", '2-Tier', 1, '40'],
  ["6-inch / 8-inch / 10-inch / 12-inch / 14-inch Round (Double Layer)", '5-Tier', 1, '163'],
  ["6-inch / 8-inch / 10-inch / 12-inch Round (Double Layer)", '4-Tier', 1, '100'],
  ["6-inch / 8-inch / 10-inch Round (Double Layer)", '3-Tier', 1, '72'],
  ["6-inch / 8-inch Round (Double Layer)", '2-Tier', 1, '32'],
  ["6-inch / 9-inch / 12-inch / 14-inch Round (Double Layer)", '4-Tier', 1, '136'],
  ["6-inch / 9-inch / 12-inch Round (Double Layer)", '3-Tier', 1, '76'],
  ["6-inch / 9-inch Round (Double Layer)", '2-Tier', 1, '36'],
  ["6-inch Round (Double Layer)", '1-Tier', 2, '4-6'],
  ["6-inch (Triple Layer) / 10-inch Round (Triple Layer)", '2-Tier', 1, '55-65'],
  ["6-inch (Triple Layer) / 8-inch Round (Triple Layer)", '2-Tier', 1, '40'],
  ["6-inch (Triple Layer) / 9-inch Round (Triple Layer)", '2-Tier', 1, '45'],
  ["6-inch / 8-inch / 10-inch Round (Triple Layer)", '3-Tier', 1, '120'],
  ["6-inch / 9-inch / 12-inch Round (Triple Layer)", '3-Tier', 1, '145'],
  ["6-inch Round (Triple Layer)", '1-Tier', 3, '7-8'],
  ["8-inch Heart (Single Layer)", 'Heart', 1, '6-8'],
  ["8-inch Heart (Double Layer)", 'Heart', 2, '10-12'],
  ["8-inch Heart (Triple Layer)", 'Heart', 3, '15-20'],
  ["8-inch Round (Single Layer)", '1-Tier', 1, '6-8'],
  ["8-inch / 10-inch Round (Double Layer)", '2-Tier', 1, '48'],
  ["8-inch / 12-inch Round (Double Layer)", '2-Tier', 1, '60'],
  ["8-inch / 9-inch Round (Double Layer)", '2-Tier', 1, '44'],
  ["8-inch Round (Double Layer)", '1-Tier', 2, '10-12'],
  ["8-inch (Triple Layer) / 10-inch Round (Triple Layer)", '2-Tier', 1, '65-75'],
  ["8-inch Round (Triple Layer)", '1-Tier', 3, '15-20'],
  ["9-inch Round (Single Layer)", '1-Tier', 1, '8-10'],
  ["9-inch / 12-inch Round (Double Layer)", '2-Tier', 1, '64'],
  ["9-inch Round (Double Layer)", '1-Tier', 2, '12-15'],
  ["9-inch Round (Triple Layer)", '1-Tier', 3, '20-25'],
  ["10-inch Heart (Single Layer)", 'Heart', 1, '10-12'],
  ["10-inch Heart (Double Layer)", 'Heart', 2, '18-20'],
  ["10-inch Heart (Triple Layer)", 'Heart', 3, '25-30'],
  ["10-inch Round (Single Layer)", '1-Tier', 1, '10-12'],
  ["10-inch Round (Double Layer)", '1-Tier', 2, '18-20'],
  ["10-inch Round (Triple Layer)", '1-Tier', 3, '25-30'],
  ["12-inch Round (Single Layer)", '1-Tier', 1, '15-20'],
  ["12-inch Round (Double Layer)", '1-Tier', 2, '25-30'],
  ["14-inch Round (Single Layer)", '1-Tier', 1, '20-25'],
  ["14-inch Round (Double Layer)", '1-Tier', 2, '45-50'],
  ["16-inch Round (Single Layer)", '1-Tier', 1, '30-35'],
  ["16-inch Round (Double Layer)", '1-Tier', 2, '60-65'],
  ["1/4 Sheet (Single Layer)", 'Sheet', 1, '12-15'],
  ["1/4 Sheet (Double Layer)", 'Sheet', 2, '20-25'],
  ["1/2 Sheet (Single Layer)", 'Sheet', 1, '25-30'],
  ["1/2 Sheet (Double Layer)", 'Sheet', 2, '45-50'],
  ["Full Sheet (Single Layer)", 'Sheet', 1, '60-65'],
]
const CAKE_SIZE = {
  name: 'Size',
  values: CAKE_SIZE_ROWS.map((r) => r[0]),
  groups: Object.fromEntries(CAKE_SIZE_ROWS.map((r) => [r[0], r[1]])),
  details: Object.fromEntries(CAKE_SIZE_ROWS.map(([n, g, layers, servings]) => [n, [g, ...(layers > 1 ? [`${layers} Layers`] : []), `${servings} Servings`].join(' • ')])),
}
const CAKE_FLAVOR = {
  name: 'Flavor',
  values: ['Carrot', 'Chocolate', 'Coconut', 'Devils Food', 'Funfetti', 'Lemon', 'Oreo', 'Red Velvet', 'Strawberry', 'Vanilla', 'Vanilla w/ Blueberry', 'Vanilla w/ Choc Chips'],
}
const CAKE_FILLING = {
  name: 'Filling',
  values: ['Chocolate', 'Coconut', 'Cream Cheese', 'Lemon Buttercream', 'Mocha', 'No Filling', 'Oreo', 'Peanut Butter Buttercream', 'Raspberry Buttercream', 'Strawberry Buttercream', 'Vanilla Buttercream', 'Vegan Chocolate', 'Vegan Vanilla'],
}
const CAKE_ICING = {
  name: 'Icing',
  values: ['Chocolate Buttercream', 'Coconut', 'Cream Cheese', 'Lemon', 'Mocha', 'Oreo', 'Peanut Butter', 'Raspberry', 'Strawberry', 'Vanilla Buttercream'],
}
const DIETARY = { name: 'Dietary', values: ['Dairy-free', 'Eggless', 'Gluten-free', 'Nut-free', 'Vegan'], multiple: true }

export const ITEM_TYPES: CatalogItemType[] = (
  [
    ['Brownies', [SIZE(['Single', 'Half Dozen', 'Dozen', 'Tray'])]],
    ['Cake', [CAKE_SIZE, CAKE_FLAVOR, CAKE_FILLING, CAKE_ICING, DIETARY]],
    ['Cake Jar', []],
    ['Cake Pops', [SIZE(['Single', 'Half Dozen', 'Dozen'])]],
    // As in the bakery's app: Cheesecake asks for the size only.
    ['Cheesecake', [SIZE(['Jumbo', 'Large', 'Mini', 'Small', 'Standard'])]],
    ['Cookies', [SIZE(['Single', 'Half Dozen', 'Dozen'])]],
    ['Cupcakes', [SIZE(['Jumbo', 'Large', 'Mini', 'Small', 'Standard']), CUPCAKE_FLAVOR, CUPCAKE_ICING]],
    ['Custom Cake', [ROUND_SIZES, FLAVOR]],
    ['Dessert Table', [SIZE(['Small (20 guests)', 'Medium (50 guests)', 'Large (100 guests)'])]],
    ['Macarons', [SIZE(['Half Dozen', 'Dozen', 'Box of 24'])]],
    ['Mini Desserts', [SIZE(['Dozen', 'Two Dozen', 'Platter'])]],
    ['Pie', [SIZE(['9"', '10"'])]],
    ['Sheet Cake', [SIZE(['Quarter Sheet', 'Half Sheet', 'Full Sheet']), FLAVOR]],
    ['Smash Cake', [SIZE(['4"', '6"']), FLAVOR]],
    ['Tart', [SIZE(['Mini', '9"', '11"'])]],
    ['Tiered Cake', [SIZE(['2 Tier', '3 Tier', '4 Tier']), FLAVOR]],
    ['Wedding Cake', [SIZE(['2 Tier', '3 Tier', '4 Tier', '5 Tier']), FLAVOR]],
  ] as const
).map(([name, variants]) => ({
  id: `typ_${slug(name)}`,
  name,
  variants: variants.map((v) => ({ name: v.name, values: [...v.values], ...('prices' in v ? { prices: { ...v.prices } } : {}), ...('multiple' in v ? { multiple: v.multiple } : {}), ...('groups' in v ? { groups: { ...v.groups }, details: { ...v.details } } : {}) })),
}))

/** Tags for custom items (mostly what goes on the cake), in the bakery's order. */
export const CUSTOM_ITEM_TAGS: string[] = [
  '3D Caricature (edible)',
  '3D Figure (toy)',
  '3D Figure (edible)',
  '3D Figure (non-edible)',
  'Candy',
  'Chocolate Shards',
  'Cut-Outs (edible)',
  'Cut-Outs (non-edible)',
  'Decoration (edible)',
  'Decoration (non-edible)',
  'Drip',
  'Feather',
  'Flowers (dried)',
  'Flowers (edible)',
  'Flowers (fresh)',
  'Flowers (silk)',
  'Fruits (fresh)',
  'Geode',
  'Lace',
  'Liquor bottle (mini)',
  'Macarons',
  'Pampas',
  'Photo (edible)',
  'Rosettes',
  'Ruffles',
  'Splash',
  'Stencil',
  'Topper (edible)',
  'Topper (non-edible)',
]
