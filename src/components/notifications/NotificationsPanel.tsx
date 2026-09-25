import { useEffect, useRef, type ReactNode } from 'react'
import { Bell, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { NotificationItem } from '@/components/notifications/NotificationItem'
import { useResolveNotification, useUnreadNotifications } from '@/components/notifications/useNotifications'
import { useNow } from '@/lib/time'
import { ApiError } from '@/services/http'

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex gap-3 px-4 py-2.5">
          <Skeleton className="size-10 rounded" />
          <div className="flex-1 space-y-2 py-0.5">
            <Skeleton className="h-3.5 w-3/5" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </>
  )
}

interface NotificationsPanelProps {
  /** Phones show a close button in the header; the desktop dropdown closes on outside click / Esc. */
  onClose?: () => void
  titleId: string
}

export function NotificationsPanel({ onClose, titleId }: NotificationsPanelProps) {
  const { data, isPending, isError, refetch, isRefetching, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useUnreadNotifications()
  const resolve = useResolveNotification()
  const now = useNow()
  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Load the next page when the bottom of the list scrolls into view.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage()
      },
      { root: scrollRef.current, rootMargin: '120px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, data])

  const items = data?.pages.flatMap((p) => p.items) ?? []

  let body: ReactNode
  if (isPending) {
    body = (
      <div aria-busy="true" aria-label="Loading notifications" className="py-2">
        <SkeletonRows count={5} />
      </div>
    )
  } else if (isError && !data) {
    // Only when nothing is loaded; a failed background refresh keeps showing the last good list.
    body = (
      <div role="alert" className="flex flex-col items-center px-6 py-10 text-center">
        <p className="text-sm font-medium text-text">Couldn't load notifications</p>
        <p className="mt-1 text-sm text-text-muted">Check your connection and try again.</p>
        <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
          Try again
        </Button>
      </div>
    )
  } else if (items.length === 0) {
    body = (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-bg text-text-faint" aria-hidden>
          <Bell size={20} />
        </span>
        <p className="mt-3 text-sm font-medium text-text">You're all caught up</p>
        <p className="mt-1 text-sm text-text-muted">New notifications will show up here.</p>
      </div>
    )
  } else {
    body = (
      <>
        <ul className="py-2" aria-label="Unread notifications">
          {items.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              now={now}
              onOpen={() => resolve.mutate({ id: n.id, action: 'read' })}
              onDismiss={() => resolve.mutate({ id: n.id, action: 'dismiss' })}
            />
          ))}
        </ul>
        <div ref={sentinelRef} aria-hidden />
        {isFetchingNextPage ? (
          <div aria-busy="true" aria-label="Loading more notifications">
            <SkeletonRows count={2} />
          </div>
        ) : null}
      </>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center justify-between border-b border-border-subtle py-2 pr-2 pl-4 md:py-4">
        <h2 id={titleId} className="text-base font-semibold text-text">
          Unread Notifications
        </h2>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-border-subtle"
          >
            <X size={22} />
          </button>
        ) : null}
      </header>
      {resolve.isError ? (
        <p role="alert" className="shrink-0 bg-danger-tint px-4 py-2 text-xs text-danger">
          {resolve.error instanceof ApiError ? resolve.error.message : 'Something went wrong. Please try again.'}
        </p>
      ) : null}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {body}
      </div>
    </div>
  )
}
