import { apiRequest } from '@/services/http'
import { NOTIFICATIONS_PAGE_SIZE, type GetNotificationsResponse } from '@/types/notifications'

export const notificationService = {
  getUnread: (cursor: string | null) => {
    const params = new URLSearchParams({ status: 'unread', limit: String(NOTIFICATIONS_PAGE_SIZE) })
    if (cursor) params.set('cursor', cursor)
    return apiRequest<GetNotificationsResponse>(`/notifications?${params}`)
  },

  markRead: (id: string) => apiRequest<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),

  dismiss: (id: string) => apiRequest<void>(`/notifications/${encodeURIComponent(id)}/dismiss`, { method: 'POST' }),
}
