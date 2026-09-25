import { useId, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as Popover from '@radix-ui/react-popover'
import { Bell } from 'lucide-react'
import { NotificationsPanel } from '@/components/notifications/NotificationsPanel'
import { useUnreadNotifications } from '@/components/notifications/useNotifications'
import { useMediaQuery } from '@/lib/useMediaQuery'

/** Topbar bell: a dropdown on md+, a full-screen view on phones. */
export function NotificationsBell({ buttonClassName }: { buttonClassName: string }) {
  const [open, setOpen] = useState(false)
  const isPhone = !useMediaQuery('(min-width: 768px)')
  const titleId = useId()
  const { data } = useUnreadNotifications()
  const unread = data?.pages[0]?.unreadCount ?? 0

  const trigger = (
    <button
      type="button"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      className={buttonClassName}
    >
      <Bell size={20} strokeWidth={1.75} />
      {unread > 0 ? (
        <span
          className="absolute top-0.5 right-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-medium text-white tabular"
          aria-hidden
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </button>
  )

  if (isPhone) {
    return (
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Content
            aria-labelledby={titleId}
            aria-describedby={undefined}
            className="support-panel-in fixed inset-0 z-[60] flex flex-col bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            <Dialog.Title className="sr-only">Unread Notifications</Dialog.Title>
            <NotificationsPanel titleId={titleId} onClose={() => setOpen(false)} />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          aria-labelledby={titleId}
          className="support-panel-in z-[60] flex h-[min(840px,calc(100dvh-5.5rem))] w-[345px] flex-col overflow-hidden rounded bg-surface shadow-[0_4px_20px_rgb(0_0_0/0.18)]"
        >
          <NotificationsPanel titleId={titleId} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
