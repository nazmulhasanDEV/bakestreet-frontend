export type NotificationKind = 'app_version' | 'new_orders' | 'customer_message'

export type NotificationStatus = 'unread' | 'read' | 'dismissed'

export interface AppNotification {
  id: string
  kind: NotificationKind
  status: NotificationStatus
  title: string
  body: string
  /** null for aggregate notifications that have no single moment (e.g. "52 New Orders"). */
  createdAt: string | null
  /** customer_message only: how many unread messages that customer has sent. */
  messageCount: number | null
}

export const NOTIFICATIONS_PAGE_SIZE = 10

// GET /api/notifications?status=unread&cursor=&limit=
export interface GetNotificationsResponse {
  items: AppNotification[]
  /** Pass back as ?cursor= for the next page; null on the last page. */
  nextCursor: string | null
  unreadCount: number
}

// POST /api/notifications/:id/read → 204 (opening a notification)
// POST /api/notifications/:id/dismiss → 204 (the × button: marks read and removes it)
