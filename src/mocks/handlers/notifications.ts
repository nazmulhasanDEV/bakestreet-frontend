import { http, HttpResponse } from 'msw'
import { getDb, save } from '@/mocks/db'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import { allOrders, dayKey } from '@/mocks/handlers/orders'
import { NOTIFICATIONS_PAGE_SIZE, type AppNotification, type GetNotificationsResponse } from '@/types/notifications'

const NEW_ORDERS_ID = 'ntf_new_orders'

/** Confirmed orders placed today (not to-go sales: they're already done) that the user hasn't acknowledged via a "New Orders" notification. */
function unacknowledgedPendingOrders() {
  const acknowledged = new Set(getDb().notifications.acknowledgedOrderIds)
  const today = dayKey(new Date())
  return allOrders().filter((o) => o.status === 'confirmed' && o.fulfillment !== 'to-go' && dayKey(o.createdAt) === today && !acknowledged.has(o.id))
}

/** "N New Orders", derived from pending orders the user hasn't acknowledged yet. */
function newOrdersNotification(): { notification: AppNotification; sortKey: string } | null {
  const pending = unacknowledgedPendingOrders()
  if (pending.length === 0) return null
  const newest = pending.map((o) => o.createdAt).sort().at(-1)!
  return {
    notification: {
      id: NEW_ORDERS_ID,
      kind: 'new_orders',
      status: 'unread',
      title: `${pending.length} New ${pending.length === 1 ? 'Order' : 'Orders'}`,
      body: 'Click to view',
      createdAt: null,
      messageCount: null,
    },
    sortKey: newest,
  }
}

/** Every non-dismissed notification, newest first. */
function allNotifications(): AppNotification[] {
  if (isEmptyDataForced()) return []
  const rows = getDb()
    .notifications.items.filter((n) => n.status !== 'dismissed')
    .map((n) => ({ notification: n, sortKey: n.createdAt ?? '' }))
  const newOrders = newOrdersNotification()
  if (newOrders) rows.push(newOrders)
  return rows.sort((a, b) => b.sortKey.localeCompare(a.sortKey)).map((r) => r.notification)
}

/** Applies read/dismiss to a notification. Returns false if it doesn't exist (or was dismissed). */
function setStatus(id: string, status: 'read' | 'dismissed'): boolean {
  const db = getDb()
  if (id === NEW_ORDERS_ID) {
    const pending = unacknowledgedPendingOrders()
    if (pending.length === 0) return false
    db.notifications.acknowledgedOrderIds.push(...pending.map((o) => o.id))
    return true
  }
  const item = db.notifications.items.find((n) => n.id === id)
  if (!item || item.status === 'dismissed') return false
  item.status = status === 'dismissed' ? 'dismissed' : item.status === 'unread' ? 'read' : item.status
  return true
}

export const notificationHandlers = [
  http.get('/api/notifications', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const url = new URL(request.url)
    const status = url.searchParams.get('status') ?? 'all'
    if (status !== 'all' && status !== 'unread') {
      return errorResponse(400, '"status" must be "unread" or "all".')
    }
    const limit = Number(url.searchParams.get('limit') ?? NOTIFICATIONS_PAGE_SIZE)
    const offset = Number(url.searchParams.get('cursor') ?? 0)
    if (!Number.isInteger(limit) || limit < 1 || limit > 50 || !Number.isInteger(offset) || offset < 0) {
      return errorResponse(400, 'Invalid "limit" or "cursor".')
    }

    const all = allNotifications()
    const matching = status === 'unread' ? all.filter((n) => n.status === 'unread') : all
    const items = matching.slice(offset, offset + limit)
    const next = offset + limit
    return HttpResponse.json<GetNotificationsResponse>({
      items,
      nextCursor: next < matching.length ? String(next) : null,
      unreadCount: all.filter((n) => n.status === 'unread').length,
    })
  }),

  ...(['read', 'dismiss'] as const).map((action) =>
    http.post(`/api/notifications/:id/${action}`, async ({ params }) => {
      const failure = await simulateNetwork()
      if (failure) return failure

      if (!setStatus(String(params.id), action === 'read' ? 'read' : 'dismissed')) {
        return errorResponse(404, 'This notification no longer exists.')
      }
      save()
      return new HttpResponse(null, { status: 204 })
    }),
  ),
]
