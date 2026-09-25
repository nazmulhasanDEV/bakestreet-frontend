import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { notificationService } from '@/services/notificationService'
import type { GetNotificationsResponse } from '@/types/notifications'

export const notificationKeys = {
  unread: ['notifications', 'unread'] as const,
}

type Pages = InfiniteData<GetNotificationsResponse, string | null>

/** Unread notifications, 10 per page. Also feeds the bell's badge, so it polls while closed. */
export function useUnreadNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.unread,
    queryFn: ({ pageParam }) => notificationService.getUnread(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    refetchInterval: 15_000,
  })
}

/**
 * Opening (read) and × (dismiss) both take the notification out of "Unread" right away,
 * then roll back if the server says no.
 */
export function useResolveNotification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'read' | 'dismiss' }) =>
      action === 'read' ? notificationService.markRead(id) : notificationService.dismiss(id),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.unread })
      const previous = queryClient.getQueryData<Pages>(notificationKeys.unread)
      queryClient.setQueryData<Pages>(notificationKeys.unread, (data) =>
        data
          ? {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                items: page.items.filter((n) => n.id !== id),
                unreadCount: Math.max(0, page.unreadCount - 1),
              })),
            }
          : data,
      )
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(notificationKeys.unread, context.previous)
    },
    // Offsets shift after a removal, so re-sync the loaded pages with the server.
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.unread }),
  })
}
