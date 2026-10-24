import type { Customer } from '@/types/customers'
import type { Order, OrderItem, OrderItemOption, OrderMessage, OrderPayment, PaymentMethod, SalesChannel, Station, StationId, Store } from '@/types/orders'

export const STATIONS: Station[] = [
  { id: 'pos_1', name: 'POS.1', kind: 'terminal', badge: 'P1' },
  { id: 'pos_2', name: 'POS.2', kind: 'terminal', badge: 'P2' },
  { id: 'pos_3', name: 'POS.3', kind: 'terminal', badge: 'P3' },
  { id: 'virtual', name: 'Virtual POS', kind: 'virtual', badge: 'V' },
]

export const STORES: Store[] = [
  { id: 'store_bryn_mawr', name: '604 W. Lancaster Ave.', city: 'Bryn Mawr, PA', zip: '19010' },
  { id: 'store_paoli', name: '35 W Lancaster Ave', city: 'Paoli, PA', zip: '19301' },
]

// Fictional customers.
const CUSTOMERS = [
  'Amelia Hartley', 'Jonah Whitaker', 'Priya Raman', 'Marcus Delgado', 'Sofia Brennan', 'Caleb Okoro',
  'Hannah Lindqvist', 'Mateo Alvarez', 'Grace Kimura', 'Owen Fitzgerald', 'Leila Haddad', 'Noah Castellano',
  'Ruby Ashford', 'Elijah Moreau', 'Chloe Nakamura', 'Isaac Ferreira', 'Zara Whitfield', 'Theo Lindgren',
  'Maya Petrakis', 'Julian Abara', 'Nora Kessler', 'Felix Ortega', 'Ivy Callahan', 'Samuel Adeyemi',
  'Lucy Harrington', 'Daniel Novak', 'Aria Montague', 'Ezra Holloway', 'Stella Varga', 'Miles Carrington',
  'Hazel Dunmore', 'Adrian Solis', 'Violet Pemberton', 'Levi Anand', 'Naomi Fairbanks', 'Gabriel Duarte',
  'Clara Westbrook', 'Rowan Mbeki', 'Iris Donnelly', 'Jasper Quinlan', 'Penelope Sato', 'Tobias Reyes',
]

const STREETS = ['Oak Lane', 'Montgomery Ave', 'Haverford Rd', 'Morris Ave', 'County Line Rd', 'Old Gulph Rd']
const TOWNS = ['Bryn Mawr', 'Ardmore', 'Haverford', 'Wynnewood']

const INSTRUCTIONS = [
  'Customer picking up for a surprise party. Box it without the name on the lid.',
  'Use the gold leaf from the top shelf, not the new batch.',
  'Double-check the inscription spelling with the order notes before piping.',
  'Keep refrigerated until pickup. Customer is driving 40 minutes.',
]

export const STORE_POLICY = {
  intro:
    'This policy is available on your website footer. It is also shown to customers when they checkout and also on their order page.',
  sections: [
    {
      title: 'Order Cancellation policy',
      body: 'Cancellations made seven (7) or more days prior to the order due date are eligible for a partial refund based on the total amount paid. Customers who have paid fifty percent (50%) or less of the total order amount will not be entitled to any refund. Customers who have paid more than fifty percent (50%) will receive a refund equal to the amount paid in excess of fifty percent (50%) of the total order amount. No refunds will be issued for cancellations made within seven (7) days of the order due date. Refunds may take up to five (5) business days to process.',
    },
    {
      title: 'Late Payment Policy',
      body: 'If your order is not paid in full by the balance due date, your order will be canceled and there will be no refunds.',
    },
    {
      title: 'Fulfillment Policy',
      body: "Orders must be picked up at the scheduled date and time. If we're not informed of a delay, the order will be held only until close of business that day. No refunds or credits will be issued for missed pickups. For deliveries, someone 18 or older must be present to receive the order. If no one is available, the order will be returned to the bakery. A redelivery can be arranged, but a new delivery fee will apply and may be equal to or higher than the original.",
    },
    {
      title: 'Returns & Refund policy',
      body: 'All custom orders are handcrafted, made-to-order and perishable. Each product is hand-made and some design variation should be expected. We ask that you closely inspect your order during pickup or delivery. You are solely responsible for any damage to the items thereafter. Custom cakes and treats are very fragile and damage can happen if not handled properly during transportation & setup. Damage may also happen due to exposure to excessive heat & humidity, which may result in the appearance of cracks, smudges, melted icing/frosting, colors changes and other structural & cosmetic issues. We cannot be held liable for any damage when the items are in your possession. Furthermore, due to the highly subjective nature of taste, we are unable to offer any refund if you find the taste unsatisfactory.',
    },
  ],
}

interface Product {
  name: string
  price: number
  image: string | null
  options: () => OrderItemOption[]
}

const img = (name: string) => `/images/products/${name}.svg`

// Deterministic pseudo-random numbers, so the demo data is the same every reset.
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, '-')

/** One record per customer; phone numbers are 555 (fictional) numbers. */
export function createCustomersSeed(): Customer[] {
  return CUSTOMERS.map((name, i) => ({
    id: `cus_${slug(name)}`,
    name,
    phone: `+1 (610) 555-${String(100 + i).padStart(4, '0')}`,
    email: `${slug(name).replace(/-/g, '.')}@example.com`,
    notes: i % 7 === 0 ? 'Regular. Prefers text over phone calls.' : null,
  }))
}

// Staff on the counter (the account owner takes payments too).
const STAFF = ['Claire Whitaker', 'George Ibrahim', 'Maya Ortiz']

/** Who took a payment on a seeded order: the customer online, otherwise someone at the counter. */
export function seededTakenBy(order: Pick<Order, 'channel' | 'number' | 'customer'>): string {
  return order.channel === 'online' ? order.customer.name : STAFF[order.number % STAFF.length]!
}

export function createOrdersSeed(customers: Customer[], now = new Date()): Order[] {
  const rand = mulberry32(20260925)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!
  const chance = (p: number) => rand() < p
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))

  const standard: Product[] = [
    {
      name: 'Cupcake Box',
      price: 1900,
      image: img('cupcakes'),
      options: () => {
        const size = pick(['Half dozen', 'Dozen'])
        return [
          { label: 'SIZE', value: size, ...(size === 'Dozen' ? { priceDelta: 1700 } : {}) },
          { label: 'FLAVOR', value: pick(['Assorted', 'Chocolate', 'Vanilla bean', 'Red velvet']) },
          { label: 'ICING', value: pick(['Vanilla Buttercream', 'Chocolate Buttercream', 'Cream Cheese']) },
          { label: 'DECORATION', value: pick(['Blue Sprinkles', 'Rainbow Sprinkles', 'Chocolate Shavings', 'None']) },
        ]
      },
    },
    { name: 'Blueberry Muffins', price: 1450, image: img('muffins'), options: () => [{ label: 'SIZE', value: 'Half dozen' }] },
    { name: 'Banana Cream Pie', price: 2995, image: img('cream-pie'), options: () => [{ label: 'SIZE', value: '9-inch' }] },
    { name: 'Butter Croissants', price: 1650, image: img('croissants'), options: () => [{ label: 'SIZE', value: pick(['4-pack', '6-pack']) }] },
    { name: 'Chocolate Chip Cookies', price: 1200, image: img('cookies'), options: () => [{ label: 'SIZE', value: 'Dozen' }] },
    { name: 'Sourdough Loaf', price: 850, image: img('sourdough'), options: () => [] },
    {
      name: 'Macaron Box',
      price: 2400,
      image: img('macarons'),
      options: () => {
        const flavor = pick(['Assorted', 'Pistachio & rose', 'Salted caramel'])
        return [{ label: 'FLAVOR', value: flavor, ...(flavor === 'Pistachio & rose' ? { priceDelta: 375 } : {}) }]
      },
    },
    { name: 'Cinnamon Rolls', price: 1800, image: img('cinnamon-rolls'), options: () => [{ label: 'SIZE', value: '6-pack' }] },
  ]

  const customCake = (): OrderItem => {
    const tiers = pick(['1-Tier • 2 Layers • 10-12 Servings', '1-Tier • 3 Layers • 16-20 Servings', '2-Tier • 4 Layers • 30-40 Servings'])
    const size = pick(['6-inch Round', '8-inch Round (Double Layer)', '10-inch Round', 'Quarter Sheet'])
    const price = tiers.startsWith('2-Tier') ? 18500 : tiers.includes('3 Layers') ? 9800 : 6500
    return {
      id: '',
      name: 'Custom Cake',
      quantity: 1,
      unitPrice: price,
      imageUrl: pick([img('layer-cake'), img('birthday-cake'), null]),
      options: [
        { label: 'SIZE', value: `${size} • ${tiers}`, priceDelta: price - 6500 || undefined },
        { label: 'FLAVOR', value: pick(['Layer-1: Vanilla • Layer-2: Vanilla', 'Layer-1: Chocolate • Layer-2: Vanilla', 'Layer-1: Red Velvet • Layer-2: Red Velvet', 'Layer-1: Lemon • Layer-2: Lemon']) },
        { label: 'FILLING', value: pick(['Mocha', 'Raspberry', 'Salted Caramel', 'Lemon Curd', 'None']) },
        { label: 'ICING', value: pick(['Chocolate Buttercream', 'Vanilla Buttercream', 'Cream Cheese', 'Swiss Meringue']) },
        { label: 'INSCRIPTION-COLOR', value: pick(['Royal blue', 'Gold', 'Blush pink', 'Black']) },
        { label: 'COLOR-SCHEME', value: pick(['Pastels', 'White & gold', 'Check notes', 'Rainbow']) },
        { label: 'DECORATION', value: pick(['Fresh flowers', 'Sprinkles', 'Check Notes', 'Drip & macarons']) },
        { label: 'INSCRIPTION', value: pick(['Happy Birthday Ava!', 'Congrats Grad!', 'Happy 40th, Dan', 'Welcome Baby Theo']) },
        { label: 'NOTES', value: pick(['On top - primary color balloons, subtle', 'Please box with a window', 'Nut allergy in the family', 'Match the photo sent by email']) },
      ],
    }
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const at = (dayOffset: number, hour: number, minute = 0) =>
    new Date(startOfToday.getFullYear(), startOfToday.getMonth(), startOfToday.getDate() + dayOffset, hour, minute)
  // Orders placed today are spread from midnight to a few minutes ago.
  const minutesToday = Math.max(0, Math.floor((now.getTime() - startOfToday.getTime()) / 60_000) - 3)
  const clampToNow = (d: Date) => (d.getTime() > now.getTime() ? new Date(now.getTime() - between(5, 90) * 60_000) : d)

  // Busy around today, lighter further out.
  const perDay = (offset: number) => (offset < -7 ? 1 : offset < 0 ? 3 : offset === 0 ? 16 : offset <= 3 ? 12 - offset * 2 : 2)

  const orders: Order[] = []
  let number = 4100
  for (let offset = -40; offset <= 14; offset++) {
    for (let n = 0; n < perDay(offset); n++) {
      number++
      const hour = between(7, 17)
      const dueStart = at(offset, hour)
      const dueEnd = at(offset, hour + 1)

      // Future orders were mostly placed in the last few days; about half of them today (a busy Recent tab, ~30 orders).
      let createdAt: Date
      if (offset >= 0 && chance(0.5)) createdAt = new Date(startOfToday.getTime() + between(0, minutesToday) * 60_000)
      else createdAt = clampToNow(at(Math.min(offset, 0) - between(1, 8), between(8, 20), between(0, 59)))

      const isCustom = chance(0.3)
      const items: OrderItem[] = []
      if (isCustom) items.push(customCake())
      const standardCount = isCustom ? between(0, 1) : between(1, 3)
      for (let i = 0; i < standardCount; i++) {
        const p = pick(standard)
        const options = p.options()
        // The unit price includes any upcharges from the chosen options.
        const unitPrice = p.price + options.reduce((sum, o) => sum + (o.priceDelta ?? 0), 0)
        items.push({ id: '', name: p.name, quantity: between(1, 3), unitPrice, imageUrl: p.image, options })
      }
      items.forEach((item, i) => (item.id = `item_${number}_${i + 1}`))

      // Every 9th custom order is delivered (deterministic, so no extra random draws).
      const delivery =
        isCustom && number % 9 === 0
          ? {
              address: `${100 + (number % 800)} ${STREETS[number % STREETS.length]}, ${TOWNS[number % TOWNS.length]}, PA`,
              unit: number % 2 === 0 ? `Apt ${1 + (number % 20)}` : null,
              instructions: 'Call me when you arrive.',
              provider: 'in_house' as const,
              fee: 1500,
            }
          : null
      const total = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0) + (delivery?.fee ?? 0)
      const canceled = chance(0.07)
      const paidInFull = chance(0.85)
      const method: PaymentMethod = pick(['card', 'card', 'card', 'card', 'cash', 'cash', 'other'])
      const tip = chance(0.25) ? between(1, 5) * 100 : 0
      const payments: OrderPayment[] = [
        {
          id: `pay_${number}`,
          method,
          amount: (paidInFull ? total : Math.round(total / 2)) + tip,
          paidAt: createdAt.toISOString(),
          takenBy: '',
        },
      ]

      const updated = chance(0.2) ? clampToNow(new Date(createdAt.getTime() + between(1, 48) * 3_600_000)) : createdAt
      const dueSoon = offset >= -1 && offset <= 3
      let lastPrintedAt: string | null = null
      if (offset < 0 || (dueSoon && chance(0.6))) {
        // Some prints happened before the latest edit, so they need a re-print.
        const printed = chance(0.25) ? new Date(createdAt.getTime() + 30 * 60_000) : new Date(updated.getTime() + 60 * 60_000)
        lastPrintedAt = clampToNow(printed).toISOString()
      }

      const channel: SalesChannel = pick(['online', 'online', 'online', 'in_store', 'in_store', 'commercial'])
      const { notes: _notes, ...customer } = pick(customers)
      orders.push({
        id: `ord_${number}`,
        number,
        customer,
        type: isCustom ? 'custom' : 'standard',
        fulfillment: delivery ? 'delivery' : 'pickup',
        delivery,
        store: chance(0.8) ? STORES[0]! : STORES[1]!,
        status: canceled ? 'canceled' : 'confirmed',
        channel,
        // POS.3 is the busy front counter; deterministic so the rest of the seed is unchanged.
        station: channel === 'in_store' ? (['pos_3', 'pos_3', 'pos_1', 'virtual', 'pos_2', 'pos_3'] as StationId[])[number % 6]! : null,
        dueStart: dueStart.toISOString(),
        dueEnd: dueEnd.toISOString(),
        items,
        tax: 0,
        total,
        tip,
        payments: payments.map((x) => ({ ...x, takenBy: seededTakenBy({ channel, number, customer }) })),
        amountPaid: payments.reduce((s, p) => s + p.amount, 0) - tip,
        completedSteps: canceled ? 0 : offset < 0 ? 4 : offset === 0 ? between(0, 4) : 0,
        createdAt: createdAt.toISOString(),
        updatedAt: updated.toISOString(),
        lastPrintedAt,
        instructions: isCustom && chance(0.5) ? pick(INSTRUCTIONS) : null,
        canceledAt: canceled ? clampToNow(new Date(createdAt.getTime() + between(2, 72) * 3_600_000)).toISOString() : null,
      })
    }
  }
  return orders
}

// A few short conversations so the order chat has something to show.
const CONVERSATIONS: [author: 'customer' | 'staff', body: string][][] = [
  [
    ['customer', 'Hi! Could you add "Happy Birthday Mia" in pink on top?'],
    ['staff', "Of course, we'll pipe it in blush pink. See you at pickup!"],
    ['customer', 'Perfect, thank you!'],
  ],
  [
    ['customer', 'Is it okay if my husband picks it up instead of me?'],
    ['staff', 'Absolutely, just have him mention your name at the counter.'],
  ],
  [['customer', 'Running about 15 minutes late for pickup, sorry!']],
  [
    ['staff', 'Quick check: do you want the macarons boxed separately?'],
    ['customer', 'Yes please, one box for each table.'],
  ],
]

export function createOrderMessagesSeed(orders: Order[], businessName: string): Record<string, OrderMessage[]> {
  const result: Record<string, OrderMessage[]> = {}
  // Every 6th upcoming or recent order has a conversation.
  const candidates = orders.filter((o) => o.status === 'confirmed' && o.dueEnd >= o.createdAt).filter((_, i) => i % 6 === 0)
  candidates.forEach((order, n) => {
    const script = CONVERSATIONS[n % CONVERSATIONS.length]!
    const start = new Date(order.createdAt).getTime()
    result[order.id] = script.map(([author, body], i) => ({
      id: `omsg_${order.id}_${i + 1}`,
      orderId: order.id,
      author,
      authorName: author === 'customer' ? order.customer.name : businessName,
      body,
      attachment: null,
      createdAt: new Date(start + (i + 1) * 17 * 60_000).toISOString(),
    }))
  })
  return result
}
