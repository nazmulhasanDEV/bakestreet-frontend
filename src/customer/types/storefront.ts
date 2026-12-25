/** GET /api/storefront/home: everything the Home page shows. */
export interface StorefrontHome {
  business: Business
  /** "Custom Cakes & Treats" photos (the slider next to the text). */
  gallery: GalleryPhoto[]
  customCakes: { title: string; text: string }
  bestsellers: BestsellerItem[]
  reviews: Review[]
  about: { imageUrl: string; paragraphs: string[] }
  locations: Location[]
}

export interface Business {
  name: string
  tagline: string
  logoUrl: string
  heroUrl: string
  /** Customer service, shown on Accessibility (E.164 phone). */
  contact: { phone: string; email: string }
}

export interface GalleryPhoto {
  url: string
  alt: string
}

export interface BestsellerItem {
  id: string
  name: string
  imageUrl: string | null
  /** The item's page, e.g. /shop/breakfast/croissant-WGflH9Mkirg8lcxHpjY8 */
  path: string
}

export interface Review {
  id: string
  author: string
  /** Shown in the grey circle; null when the reviewer has no initial shown. */
  initial: string | null
  rating: number
  text: string
  source: 'google'
}

/** 0 = Sunday … 6 = Saturday; times are 24-hour "HH:MM". */
export interface OpeningHours {
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6
  opens: string
  closes: string
}

export interface Location {
  id: string
  name: string
  street: string
  /** "Bryn Mawr, PA 19010" */
  cityLine: string
  /** E.164, e.g. +16105254139 */
  phone: string
  hours: OpeningHours[]
}

/** GET /api/storefront/shop: the Online Shop (every item the shop offers, and its categories in order). */
export interface ShopResponse {
  categories: ShopCategory[]
  items: ShopItem[]
}

export interface ShopCategory {
  /** As in the page address, e.g. "bars", "gluten-free/vegan" (/shop#bars). */
  slug: string
  name: string
}

/** When an item can be ordered for. */
export type Availability = Pick<ShopItem, 'leadTimeHours' | 'availableFrom' | 'availableUntil' | 'excludedWeekdays' | 'closedDates'>

export interface ShopItem {
  id: string
  name: string
  /** The item's page, e.g. /shop/breakfast/croissant-WGflH9Mkirg8lcxHpjY8 */
  path: string
  imageUrl: string | null
  description: string
  /** Lowest price, in cents ("from"). */
  price: number
  /** Notice needed: "Pre-order (min 24 hour)", "min 2 days notice"… */
  leadTimeHours: number
  /** YYYY-MM-DD, or null. */
  availableFrom: string | null
  availableUntil: string | null
  /** 0 = Sunday … 6 = Saturday. */
  excludedWeekdays: number[]
  /** Days it can't be ordered for (YYYY-MM-DD). */
  closedDates: string[]
  /** Category slugs, in the item's order. */
  categories: string[]
  /** The categories as the bakery wrote them (the tags on search results). */
  categoryNames: string[]
  /** Higher comes first within a category; ties A–Z. */
  rank: number
  /** "GF" / "VG" when a size is gluten-free / vegan (shown as "GF options"). */
  dietary: string[]
}

/** GET /api/storefront/items/:id: everything the item page needs. */
export interface ItemDetail {
  id: string
  name: string
  path: string
  /** The breadcrumb's category ("Online Shop › Breakfast"). */
  category: ShopCategory | null
  images: string[]
  /** Paragraphs. */
  description: string[]
  leadTimeHours: number
  availableFrom: string | null
  availableUntil: string | null
  closedDates: string[]
  /** Lowest and highest size price, in cents. */
  priceMin: number
  priceMax: number
  /** In the page's order (Size first). */
  fields: ItemField[]
}

/** A fixed amount (cents), or a share of the size's price (factor 0.10 = 10%). */
export type OptionPrice = { amount: number } | { factor: number }

export interface ItemField {
  /** "size", "flavor", "filling", "inscription", "notes", "photo"… */
  key: string
  name: string
  /** Shown under text fields, e.g. Notes' "At our discretion, …". */
  description: string
  required: boolean
  type: 'select' | 'text' | 'photo'
  /** Select: how many to pick (max > 1 = several). Text: character limit. Photo: how many photos. */
  min: number
  max: number
  options?: ItemOption[]
  /** Photo fields: added once a photo is attached. */
  price?: OptionPrice | null
}

export interface ItemOption {
  name: string
  description: string
  price: OptionPrice | null
  /** Per size name: another price, or not offered with that size. */
  overrides?: Record<string, { amount?: number; allow?: false }>
  /** Sizes only: how many layers (flavor per layer) and how flavors are chosen. */
  layers?: number
  flavorSelection?: 'layer' | 'half'
}

/** What a customer picked for one field. */
export interface LineChoice {
  field: string
  name: string
  /** Choices in order (layers / halves are labelled, e.g. "Layer-1: Carrot"). */
  values: string[]
  /** What it adds to the price of one, in cents. */
  amount: number
}

export interface CartLine {
  id: string
  itemId: string
  name: string
  path: string
  imageUrl: string | null
  choices: LineChoice[]
  /** Attached photos (data URLs until uploads go to the backend). */
  photos: string[]
  unitPrice: number
  quantity: number
  /** The item's date rules (the checkout's calendar keeps to every line's). */
  availability: Availability
}

export interface Cart {
  id: string
  lines: CartLine[]
  /** Number of pieces (the badge on the cart icon). */
  count: number
  /** Set when a quote is being paid for: its day, and who asked for it. */
  /** `tax`: sales tax the bakery added to the quote ("Collect Sales Tax"), paid at checkout. */
  quote?: { id: string; eventDate: string; contact: { firstName: string; lastName: string; email: string; phone: string }; tax?: number }
  /** Set for a booking (a class or an event): its place and time are fixed. `time` is "HH:MM-HH:MM". */
  booking?: { storeId: string; date: string; time: string }
}

/** Something ordered or quoted, as the customer sees it. */
export interface OrderedItem {
  id: string
  name: string
  quantity: number
  imageUrl: string | null
  options: { label: string; value: string }[]
  /** For all of them, in cents. */
  total: number
}

/** GET /api/storefront/orders/{id} : an order, for whoever has its address. Money is in cents. */
export interface CustomerOrder {
  id: string
  number: number
  /** completed: its pickup / delivery time has passed. */
  status: 'open' | 'completed' | 'canceled'
  /** "June P." */
  name: string
  /** The last 4 digits of the phone number. */
  pickupCode: string
  placedAt: string
  items: OrderedItem[]
  fulfillment: {
    type: 'pickup' | 'delivery' | 'to-go'
    /** YYYY-MM-DD and "HH:MM-HH:MM", on the bakery's clock. */
    date: string
    time: string
    /** The store. */
    street: string
    cityLine: string
    /** Where it's delivered; null for pickups. */
    address: string | null
    instructions: string | null
  }
  payment: { subtotal: number; discount: number; delivery: number; tip: number; tax: number; total: number; paid: number; due: number; dueDate: string; refunded: number }
  payments: { id: string; method: string; amount: number; at: string }[]
  refunds: { id: string; amount: number; at: string }[]
  /** Whether "SEND MESSAGE" is offered (not long after the order, unless the bakery wrote recently). */
  canMessage: boolean
}

/** POST /api/storefront/orders/{id}/payment : pay the balance. `amount` is what the customer was shown. */
export interface PayBalanceRequest {
  amount: number
  card: CheckoutRequest['card']
}

/** GET /api/storefront/quotes/{id} */
export interface CustomerQuote {
  id: string
  /** pending: no price yet. unavailable: withdrawn by the bakery. */
  status: 'pending' | 'active' | 'expired' | 'unavailable'
  firstName: string
  eventDate: string
  photos: string[]
  details: string
  servings: number
  location: string
  budget: number
  expiresAt: string | null
  /** unavailable: why, in the bakery's words (null when they didn't write one). */
  reason?: string | null
  /** What's quoted (empty while pending). */
  items: OrderedItem[]
  pickup: boolean
  delivery: boolean
  /** Set once it's ordered. */
  orderId: string | null
}

/** Chats: /api/storefront/{orders|quotes}/{id}/messages */
export interface ChatMessage {
  id: string
  author: 'staff' | 'customer'
  body: string
  attachment: { name: string; type: string; url: string } | null
  createdAt: string
}

export interface SendMessageRequest {
  body: string
  attachment?: { name: string; type: string; url: string }
}

/** A signed-in customer. */
export interface Account {
  name: string
  email: string
}

export type OrdersTab = 'open' | 'completed'

/** GET /api/storefront/my/orders?tab= (401 when not signed in) */
export interface MyOrdersResponse {
  customer: Account
  orders: CustomerOrder[]
}

/** POST /api/storefront/checkout: pay for the cart (pickup only for now, as on the site). */
export interface CheckoutRequest {
  cartId: string
  fulfillment: 'pickup'
  storeId: string
  /** YYYY-MM-DD and a slot "HH:MM-HH:MM". */
  date: string
  time: string
  firstName: string
  lastName: string
  email: string
  /** E.164, e.g. +16105254139 */
  phone: string
  payment: 'full' | 'deposit'
  /** Only what's safe to keep: the card itself goes to the payment provider. */
  card: { brand: string; last4: string }
}

export interface CheckoutResponse {
  orderId: string
  /** Charged now, in cents (the whole total, or the deposit). */
  paid: number
  total: number
}

/** POST /api/storefront/cart/lines */
export interface AddToCartRequest {
  itemId: string
  /** Field key → picked option names (layers / halves in order), or the text typed. */
  selections: Record<string, string[]>
  /** Layer / half picks for flavor (and the filling between layers). */
  layered?: { flavors: string[]; fillings: string[] } | null
  photos: string[]
  quantity: number
}

/** One photo from the bakery's gallery, with the themes it's tagged with. */
export interface Design {
  id: string
  imageUrl: string
  tags: string[]
}

/** GET /api/storefront/designs?q=&occasion= : the Get Quote search. */
export interface DesignSearchResponse {
  /** Shop items whose name has the theme ("Express Options"), highest rank first. */
  express: ShopItem[]
  /** Gallery designs tagged with the theme ("Our Custom Designs"), in a fresh random order. */
  designs: Design[]
  /** Related themes this keyword stands for, shown as chips (e.g. "adult" → basketball, floral, …). */
  related: string[]
  /** "Trending Designs": inspiration from across the web (Google image results), linked, not stored. */
  trending: Design[]
}

/** POST /api/storefront/quotes : "GET QUOTES" on the last step. */
export interface QuoteRequest {
  occasion: string
  lifestage: string
  keyword: string
  /** The inspiration photos: the design picked and/or the customer's own (data URLs until uploads go to the backend). */
  pics: string[]
  /** "no" = match the design; "yes" = change it as described. */
  tweak: 'no' | 'yes'
  /** The changes, with the dietary choices first ("Nut-free • Add a topper"), as the site sends them. */
  details: string
  dietary: string
  location: { zip: string; city: string; state: string; description: string }
  /** YYYY-MM-DD */
  date: string
  servings: number
  /** Dollars */
  budget: number
  firstName: string
  lastName: string
  email: string
  /** E.164 */
  phone: string
  consent: true
}

export interface QuoteResponse {
  id: string
  phone: string
}

/** PUT /api/storefront/quotes/{id}/verify-code */
export interface VerifyCodeResponse {
  status: 'verified' | 'invalid'
}

/** GET /api/storefront/gallery : the Gallery page (FEATURED first, then a tab per tag). */
export interface GalleryResponse {
  title: string
  description: string
  /** The tabs after FEATURED, e.g. wedding, kids, women, men. */
  tags: string[]
  /** One more than `limit` when there are more (the site uses that to know). */
  featured: Design[]
  /** How many are shown (60 on the site). */
  limit: number
}

/** GET /api/storefront/gallery/{tag}?limit= (500 when not given): up to limit + 1 photos. */
export interface GalleryTagResponse {
  photos: Design[]
  limit: number
}

export interface FlavorEntry {
  name: string
  description: string
}

/** GET /api/storefront/flavors : "Cake Flavors" and "Cake Fillings", A–Z. */
export interface FlavorsResponse {
  flavors: FlavorEntry[]
  fillings: FlavorEntry[]
}

export interface Faq {
  question: string
  answer: string
}

/** GET /api/storefront/events : upcoming events / classes (none at the moment). */
export interface EventCard {
  id: string
  title: string
  description: string
  imageUrl: string | null
  path: string
  rank: number
}
