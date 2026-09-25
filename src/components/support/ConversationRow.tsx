import { Headset } from 'lucide-react'
import { SupportAvatar } from '@/components/support/SupportAvatar'
import { cn } from '@/lib/cn'
import { formatRelative, useNow } from '@/lib/time'
import type { SupportConversation } from '@/types/support'

interface ConversationRowProps {
  conversation: SupportConversation
  onOpen: () => void
  className?: string
}

export function ConversationRow({ conversation, onOpen, className }: ConversationRowProps) {
  const now = useNow()
  const last = conversation.lastMessage
  const ended = conversation.status === 'ended'
  const preview = last ? last.body || (last.attachment ? `📎 ${last.attachment.name}` : '') : 'No messages yet'
  const unread = conversation.unreadCount > 0

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`BakeStreet conversation${ended ? ', ended' : ''}${unread ? `, ${conversation.unreadCount} unread` : ''}`}
      className={cn(
        'flex w-full items-center gap-3 bg-surface px-5 py-4 text-left transition-colors duration-150 active:bg-border-subtle lg:hover:bg-bg',
        className,
      )}
    >
      <SupportAvatar />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-base font-semibold text-text">BakeStreet</span>
          <span className="shrink-0 text-xs text-text-muted">{formatRelative(conversation.updatedAt, now)}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-sm',
              ended && 'italic',
              unread ? 'font-medium text-text' : 'text-text-muted',
            )}
          >
            {preview}
          </span>
          {ended ? null : <Headset size={15} strokeWidth={1.75} className="shrink-0 text-accent" aria-hidden />}
        </span>
      </span>
    </button>
  )
}
