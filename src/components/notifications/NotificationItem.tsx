import { Clock, MessageSquare, ShoppingBag, X } from 'lucide-react'
import { formatRelative } from '@/lib/time'
import type { AppNotification } from '@/types/notifications'

function NotificationIcon({ notification }: { notification: AppNotification }) {
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center rounded bg-bg" aria-hidden>
      {notification.kind === 'app_version' ? (
        <span className="text-2xl leading-none">🚀</span>
      ) : notification.kind === 'new_orders' ? (
        <ShoppingBag size={22} strokeWidth={1.75} className="text-success" />
      ) : (
        <>
          <MessageSquare size={22} strokeWidth={1.75} className="fill-info-tint text-info" />
          {notification.messageCount ? (
            <span className="absolute -right-1.5 -bottom-1.5 flex size-5 items-center justify-center rounded-full bg-text-muted text-[11px] font-medium text-white ring-2 ring-surface tabular">
              {notification.messageCount > 9 ? '9+' : notification.messageCount}
            </span>
          ) : null}
        </>
      )}
    </span>
  )
}

interface NotificationItemProps {
  notification: AppNotification
  now: number
  onOpen: () => void
  onDismiss: () => void
}

export function NotificationItem({ notification, now, onOpen, onDismiss }: NotificationItemProps) {
  const unreadMessages =
    notification.messageCount && notification.messageCount > 1 ? `, ${notification.messageCount} unread messages` : ''

  return (
    <li className="flex items-start transition-colors duration-150 lg:hover:bg-bg">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${notification.title}${unreadMessages}. ${notification.body}. Mark as read`}
        className="flex min-w-0 flex-1 items-start gap-3 py-2.5 pl-4 text-left active:bg-border-subtle"
      >
        <NotificationIcon notification={notification} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm leading-5 text-text">{notification.title}</span>
          <span className="line-clamp-3 text-sm leading-5 text-text-muted">{notification.body}</span>
          {notification.createdAt ? (
            <span className="mt-1 flex items-center gap-1.5 text-xs text-text-muted">
              <Clock size={12} strokeWidth={2} aria-hidden />
              {formatRelative(notification.createdAt, now)}
            </span>
          ) : null}
        </span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={`Dismiss: ${notification.title}`}
        className="mt-0.5 mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-text-faint transition-colors duration-150 active:bg-border-subtle lg:mt-1.5 lg:mr-2 lg:size-8 lg:hover:bg-border-subtle lg:hover:text-text"
      >
        <X size={16} />
      </button>
    </li>
  )
}
