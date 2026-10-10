import type { CurrentUser } from '@/types/api'
import { createNotificationsSeed } from '@/mocks/data/notifications'
import { createCustomersSeed, createOrderMessagesSeed, createOrdersSeed } from '@/mocks/data/orders'
import type { Customer } from '@/types/customers'
import type { AppNotification } from '@/types/notifications'
import type { LibraryPhoto } from '@/types/photos'
import { createPhotoLibrarySeed } from '@/mocks/data/photos'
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
  /** Photo library, newest first. Optional: databases saved before it existed get it on first use. */
  photoLibrary?: LibraryPhoto[]
}

export const DB_VERSION = 14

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
  const customers = createCustomersSeed()
  const orders = createOrdersSeed(customers, now)
  const greetingAt = new Date(now.getTime() - 27 * 60_000).toISOString()

  return {
    version: DB_VERSION,
    user: { id: 'usr_george', name: 'George Ibrahim', businessName: 'The Bakery House' },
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
    orderMessages: createOrderMessagesSeed(orders, 'The Bakery House'),
    printing: { receiptPrinterConfigured: false },
    messaging: { smsConfigured: false },
    payments: { cardReaderConfigured: false },
    notifications: {
      items: createNotificationsSeed(now),
      acknowledgedOrderIds: [],
    },
    photoLibrary: createPhotoLibrarySeed(now.getTime()),
  }
}
