import type { DbStaff } from '@/mocks/data/staff'
import type { CurrentUser } from '@/types/api'
import { createNotificationsSeed } from '@/mocks/data/notifications'
import { createCustomersSeed, createNewcomersSeed, createOrderMessagesSeed, createOrdersSeed } from '@/mocks/data/orders'
import type { Customer } from '@/types/customers'
import type { AppNotification } from '@/types/notifications'
import type { LibraryPhoto } from '@/types/photos'
import type { QuoteMessage, QuoteRequest } from '@/types/quotes'
import type { CatalogItem, CatalogListItem, CreateCatalogItemRequest } from '@/types/catalog'
import type { MessagingSettings, Order, OrderEvent, OrderMessage, PaymentSettings, PrintingSettings } from '@/types/orders'
import type { SupportConversationStatus, SupportMessage, SupportPreferences } from '@/types/support'

export const SUPPORT_NAME = 'BakeStreet'

export const GREETING_BODY = '👋 Hi there! How can we help you today?'
export const ENDED_BODY = 'Your chat session has ended'
export const AUTO_REPLY_BODY =
  "Live Chat operators are available daily from 8am to 7pm. For after-hours support, please send us a detailed message and we'll follow up via email."

export interface DbSupportMessage extends SupportMessage {
  /** Canned reply sent by the mock; at most one per cooldown window. */
  autoReply?: boolean
}

export interface DbSupportConversation {
  id: string
  status: SupportConversationStatus
  createdAt: string
  /** Support messages created after this are unread. null = nothing read yet. */
  lastReadAt: string | null
  messages: DbSupportMessage[]
}

export interface MockDb {
  version: number
  user: CurrentUser
  support: {
    conversations: DbSupportConversation[]
    preferences: SupportPreferences
  }
  customers: Customer[]
  orders: Order[]
  /** Actions taken in the app (progress, prints, edits, cancellations), per order id. */
  orderEvents: Record<string, OrderEvent[]>
  /** Bakery ↔ customer chat, per order id. */
  orderMessages: Record<string, OrderMessage[]>
  printing: PrintingSettings
  messaging: MessagingSettings
  payments: PaymentSettings
  notifications: {
    items: AppNotification[]
    /**
     * Pending order ids the user has already seen via a read/dismissed "New Orders" notification.
     * The notification reappears only when a pending order outside this list shows up.
     */
    acknowledgedOrderIds: string[]
  }
  /** Photos added to the library, newest first (the sample library itself ships in code). Optional for older saved databases. */
  photoUploads?: LibraryPhoto[]
  /** Items added from Catalog → Add Item (the built-in catalog ships in code). Optional for older saved databases. */
  catalogCreated?: { item: CatalogItem; listing: CatalogListItem; input?: CreateCatalogItemRequest }[]
  /** Built-in items changed with ⋮ → Edit, by id: they replace the built-in version. */
  /** Categories added from Add Item's Category box, with who added them (the built-in ones ship in code). Older ones have no userId: everyone's. */
  catalogCategoriesCreated?: { id: string; name: string; userId?: string }[]
  /** Sizes added in Variant Details, with who added them: only that user sees them (the standard list ships in code). */
  catalogSizesCreated?: { name: string; userId: string }[]
  catalogEdited?: Record<string, { item: CatalogItem; listing: CatalogListItem; input: CreateCatalogItemRequest }>
  /** Quote requests (seeded on first use). Optional for older saved databases. */
  quotes?: QuoteRequest[]
  /** Chat about a quote, per quote id (seeded on first use). */
  quoteMessages?: Record<string, QuoteMessage[]>
  /** Settings → Staff (seeded on first use). */
  staff?: DbStaff[]
  /** Local day (YYYY-MM-DD) the dates were last lined up with; on a later day they move forward by whole days. */
  datedOn?: string
}

export const DB_VERSION = 24

export function greetingMessage(conversationId: string, createdAt: string): DbSupportMessage {
  return {
    id: `msg_${crypto.randomUUID()}`,
    conversationId,
    kind: 'text',
    author: 'support',
    authorName: SUPPORT_NAME,
    body: GREETING_BODY,
    attachment: null,
    createdAt,
  }
}

export function createSeed(now = new Date()): MockDb {
  const regulars = createCustomersSeed()
  const newcomers = createNewcomersSeed()
  const customers = [...regulars, ...newcomers]
  const orders = createOrdersSeed(regulars, newcomers, now)
  const greetingAt = new Date(now.getTime() - 27 * 60_000).toISOString()

  return {
    version: DB_VERSION,
    user: { id: 'usr_george', name: 'George Ibrahim', businessName: 'Bakestreet', role: 'owner' },
    support: {
      conversations: [
        {
          id: 'conv_welcome',
          status: 'open',
          createdAt: greetingAt,
          lastReadAt: null,
          messages: [greetingMessage('conv_welcome', greetingAt)],
        },
      ],
      preferences: { muted: false },
    },
    customers,
    orders,
    orderEvents: {},
    orderMessages: createOrderMessagesSeed(orders, 'Bakestreet'),
    printing: { receiptPrinterConfigured: false },
    messaging: { smsConfigured: false },
    payments: { cardReaderConfigured: false },
    notifications: {
      items: createNotificationsSeed(now),
      acknowledgedOrderIds: [],
    },
    photoUploads: [],
  }
}
