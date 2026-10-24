import type { Customer } from '@/types/customers'
import type { QuoteMessage, QuoteRequest, SentQuote } from '@/types/quotes'

const img = (name: string) => `/images/products/${name}.svg`

const PLACES = ['Wayne PA (19087)', 'Bryn Mawr PA (19010)', 'Paoli PA (19301)', 'Malvern PA (19355)', 'Ardmore PA (19003)', 'Villanova PA (19085)', 'Berwyn PA (19312)', 'Haverford PA (19041)']

/** Servings, place and budget for the n-th seeded request (also fills in requests saved before these existed). */
export function quoteExtras(n: number): Pick<QuoteRequest, 'servings' | 'location' | 'budget'> {
  const servings = [16, 24, 12, 30, 20, 40, 60, 100, 8][n % 9]!
  return { servings, location: PLACES[n % PLACES.length]!, budget: Math.round((servings * 6.5 + 20) / 10) * 1000 }
}

// [customer index, event in days, requested hours ago, photos, request]
const REQUESTS: [number, number, number, string[], string][] = [
  [0, 6, 11, ['birthday-cake'], 'Lion cake for my son Leo\'s 5th birthday, about 16 servings. Could the mane be buttercream rosettes in orange and gold, with his name piped on the board? He is allergic to tree nuts, so please let me know if that changes anything. We\'d pick up the morning of the party.'],
  [3, 6, 17, ['layer-cake'], 'Pink two-tier cake with hearts and a small topper, serves 30.'],
  [5, 13, 24 * 90, ['layer-cake', 'cream-pie', 'macarons'], 'Three-tier wedding cake, white textured buttercream with blush roses.'],
  [8, 21, 15, ['birthday-cake'], 'Bright orange furry monster cake for a hockey party, 25 people.'],
  [11, 27, 24 * 30, ['cupcakes'], 'Cupcake tower with a small 6" cake on top, green and white, 80 cupcakes.'],
  [14, 34, 24 * 4, ['layer-cake'], 'Three-tier wedding cake like the photo, fresh flowers supplied by our florist.'],
  [17, 35, 24 * 210, ['layer-cake', 'macarons'], 'Long sheet cake with sparklers for a corporate gala, 150 guests.'],
  [20, 42, 24 * 31, ['cookies'], 'Six dozen decorated sugar cookies in fall colors for a bridal shower.'],
  [23, 48, 24 * 15, ['birthday-cake'], '45th anniversary cake with a vintage floral design and gold lettering.'],
  [26, 181, 24 * 120, ['layer-cake', 'cream-pie', 'cupcakes', 'macarons'], 'Long white wedding cake with piped borders and greenery, 120 guests.'],
  [29, 209, 24 * 60, ['layer-cake', 'cream-pie', 'birthday-cake', 'cupcakes', 'macarons'], 'Vintage lambeth piped wedding cake, three tiers, ivory.'],
  [32, 370, 24 * 61, ['layer-cake'], 'Four-tier white wedding cake with cascading roses for October next year.'],
]

/** Twelve quote requests waiting on the bakery, around today. */
export function createQuotesSeed(customers: Customer[], now = new Date()): QuoteRequest[] {
  return REQUESTS.map(([c, inDays, hoursAgo, photos, details], i) => {
    const { notes: _notes, ...customer } = customers[c % customers.length]!
    return {
      id: `quo_${2201 + i}`,
      number: 2201 + i,
      customer,
      eventDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() + inDays, 12).toISOString(),
      photos: photos.map(img),
      details,
      ...quoteExtras(i),
      productionNotes: null,
      status: 'pending',
      requestedAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
    }
  })
}

const SENT_PHOTOS = ['birthday-cake', 'layer-cake', 'cupcakes', 'cookies', 'macarons', 'cream-pie', 'cinnamon-rolls']
const SENT_DETAILS = [
  'Baby shower cake with little gold baby shoes, about 15 servings.',
  'Race track birthday cake with toy cars, quarter sheet.',
  'Two-tier floral cake in sage and cream for an engagement party.',
  'Number cake "30" with berries and macarons on top.',
  'Graduation cake in school colors with the class year piped on.',
  'Gender reveal cake, pink and blue filling hidden inside.',
]
// Who sends quotes: the account owner (shown with a crown) and the counter staff.
const SENDERS = ['George Ibrahim', 'Lena Park', 'George Ibrahim', 'Maya Ortiz']

/** 31 quotes already sent and still open for the customer to accept. */
export function createSentQuotesSeed(customers: Customer[], now = new Date()): QuoteRequest[] {
  return Array.from({ length: 31 }, (_, i) => {
    const { notes: _notes, ...customer } = customers[(i * 7 + 2) % customers.length]!
    const sentDaysAgo = (i * 3) % 20
    const sentAt = new Date(now.getTime() - (sentDaysAgo * 24 + 2 + (i % 9)) * 3_600_000)
    const photos = Array.from({ length: 1 + (i % 4 === 0 ? 1 : 0) + (i % 9 === 0 ? 1 : 0) }, (_, k) => img(SENT_PHOTOS[(i + k) % SENT_PHOTOS.length]!))
    const itemCount = 1 + (i % 5 === 0 ? 1 : 0)
    return {
      id: `quo_${2301 + i}`,
      number: 2301 + i,
      customer,
      eventDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 3 + i * 4, 12).toISOString(),
      photos,
      details: SENT_DETAILS[i % SENT_DETAILS.length]!,
      ...quoteExtras(i + 12),
      productionNotes: i % 3 === 0 ? 'Customer is picking up early, have it boxed by 9am.' : null,
      status: 'sent',
      requestedAt: new Date(sentAt.getTime() - (5 + (i % 30)) * 3_600_000).toISOString(),
      quote: {
        total: 4500 + ((i * 1735) % 18000) - (((i * 1735) % 18000) % 50),
        itemCount,
        sentAt: sentAt.toISOString(),
        sentBy: SENDERS[i % SENDERS.length]!,
        expiresAt: new Date(sentAt.getTime() + 30 * 24 * 3_600_000).toISOString(),
        ...sentQuoteItems(`quo_${2301 + i}`, 4500 + ((i * 1735) % 18000) - (((i * 1735) % 18000) % 50), itemCount, photos[0] ?? null, i),
      },
    }
  })
}

// Short conversations on a few pending requests: [quote index, [author, text][]]
const QUOTE_CHATS: [number, ['customer' | 'staff', string][]][] = [
  [0, [['customer', 'Hi! Just checking you got my lion cake request.'], ['staff', "We did! We'll have a quote for you today."], ['customer', 'Great, thank you!']]],
  [2, [['customer', 'Is the three-tier price including delivery to the venue?']]],
  [5, [['staff', 'Do you have a photo of the flowers your florist is using?'], ['customer', "Yes, I'll send it tonight."]]],
]

/** A few chats on quote requests so the chat box has something to show. */
export function createQuoteMessagesSeed(quotes: QuoteRequest[], businessName: string): Record<string, QuoteMessage[]> {
  const result: Record<string, QuoteMessage[]> = {}
  for (const [index, script] of QUOTE_CHATS) {
    const quote = quotes.filter((q) => q.status === 'pending')[index]
    if (!quote) continue
    const start = new Date(quote.requestedAt).getTime()
    result[quote.id] = script.map(([author, body], i) => ({
      id: `qmsg_${quote.id}_${i + 1}`,
      quoteId: quote.id,
      author,
      authorName: author === 'customer' ? quote.customer.name : businessName,
      body,
      attachment: null,
      createdAt: new Date(start + (i + 1) * 23 * 60_000).toISOString(),
    }))
  }
  return result
}

const QUOTED_ITEMS = ['Cake', 'Cupcakes (dozen)', 'Cookie Platter']

/** The quoted items, pickup/delivery for a sent quote (also fills in quotes saved before items existed). */
export function sentQuoteItems(id: string, total: number, itemCount: number, imageUrl: string | null, n: number): Pick<SentQuote, 'items' | 'pickup' | 'delivery'> {
  const first = itemCount > 1 ? Math.round((total * 0.7) / 50) * 50 : total
  const items = Array.from({ length: itemCount }, (_, k) => ({
    id: `${id}_item_${k + 1}`,
    name: QUOTED_ITEMS[k % QUOTED_ITEMS.length]!,
    quantity: 1,
    unitPrice: k === 0 ? first : total - first,
    imageUrl: k === 0 ? imageUrl : null,
    options:
      k === 0
        ? [
            { label: 'SIZE', value: ['Quarter Sheet', '8-inch Round', '2-Tier • 6" & 8"'][n % 3]! },
            { label: 'FLAVOR', value: ['Vanilla', 'Chocolate', 'Red Velvet'][n % 3]! },
            { label: 'DECORATION', value: 'As discussed, see request photos' },
          ]
        : [{ label: 'FLAVOR', value: 'Assorted' }],
  }))
  return { items, pickup: true, delivery: n % 4 === 1 }
}
