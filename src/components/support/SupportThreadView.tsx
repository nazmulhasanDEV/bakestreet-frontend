import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ChevronLeft, MessageSquareText, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { MessageBubble } from '@/components/support/MessageBubble'
import { MessageComposer } from '@/components/support/MessageComposer'
import { ReopenChatDialog } from '@/components/support/ReopenChatDialog'
import { SupportAvatar } from '@/components/support/SupportAvatar'
import { ThreadActionsMenu } from '@/components/support/ThreadActionsMenu'
import {
  supportKeys,
  useEndConversation,
  useMarkSupportRead,
  useSupportMessages,
  useSupportPreferences,
  useUpdateSupportPreferences,
} from '@/components/support/useSupport'
import { ApiError } from '@/services/http'
import { useQueryClient } from '@tanstack/react-query'

const headerButton =
  'flex size-11 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-150 active:bg-white/25 lg:size-9 lg:hover:bg-white/15'

interface SupportThreadViewProps {
  conversationId: string
  onBack: () => void
  onClose: () => void
  /** The chat panel element; dialogs render inside it. */
  panel: HTMLElement | null
}

export function SupportThreadView({ conversationId, onBack, onClose, panel }: SupportThreadViewProps) {
  const queryClient = useQueryClient()
  const { data, isPending, error, refetch, isRefetching } = useSupportMessages(conversationId)
  const { data: preferences } = useSupportPreferences()
  const updatePreferences = useUpdateSupportPreferences()
  const markRead = useMarkSupportRead(conversationId)
  const endChat = useEndConversation(conversationId)
  const [reopenOpen, setReopenOpen] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Where the "New messages" divider goes: captured once, when the thread first loads.
  const [dividerId, setDividerId] = useState<string | null | undefined>(undefined)
  if (dividerId === undefined && data) setDividerId(data.firstUnreadId)

  const firstUnreadId = data?.firstUnreadId ?? null
  const { mutate: markReadMutate, isPending: markingRead } = markRead
  useEffect(() => {
    if (firstUnreadId && !markingRead) markReadMutate()
  }, [firstUnreadId, markingRead, markReadMutate])

  const messageCount = data?.messages.length ?? 0
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    // A reply seen here should also reach the list (preview, reply sound) without waiting for its poll.
    void queryClient.invalidateQueries({ queryKey: supportKeys.conversations })
  }, [messageCount, queryClient])

  const ended = data?.conversation.status === 'ended'
  const muted = preferences?.muted ?? false
  const actionError = endChat.error ?? updatePreferences.error

  let body: ReactNode
  if (isPending) {
    body = (
      <div className="space-y-6" aria-busy="true" aria-label="Loading messages">
        <Skeleton className="h-16 w-3/4" />
        <Skeleton className="ml-auto h-12 w-1/2" />
        <Skeleton className="h-24 w-4/5" />
      </div>
    )
  } else if (!data) {
    const missing = error instanceof ApiError && error.status === 404
    body = (
      <div role="alert" className="flex flex-col items-center py-10 text-center">
        <p className="text-sm font-medium text-text">{missing ? 'Conversation not found' : "Couldn't load messages"}</p>
        <p className="mt-1 text-sm text-text-muted">
          {missing ? 'It may have been removed.' : 'Check your connection and try again.'}
        </p>
        {missing ? (
          <Button variant="secondary" className="mt-4" onClick={onBack}>
            Back to conversations
          </Button>
        ) : (
          <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
            Try again
          </Button>
        )}
      </div>
    )
  } else if (data.messages.length === 0) {
    body = (
      <div className="flex flex-col items-center py-10 text-center">
        <MessageSquareText size={28} strokeWidth={1.5} className="text-text-faint" aria-hidden />
        <p className="mt-3 text-sm font-medium text-text">No messages yet</p>
        <p className="mt-1 text-sm text-text-muted">Send us a message and we'll get back to you.</p>
      </div>
    )
  } else {
    body = (
      <ol className="space-y-5" aria-label="Messages" aria-live="polite">
        {data.messages.map((message) => (
          <Fragment key={message.id}>
            {message.id === dividerId ? (
              <li className="flex items-center gap-3 text-sm text-warning" aria-label="New messages">
                <span className="h-px flex-1 bg-border" />
                New messages
                <span className="h-px flex-1 bg-border" />
              </li>
            ) : null}
            <li>
              <MessageBubble message={message} />
            </li>
          </Fragment>
        ))}
      </ol>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-15 shrink-0 items-center gap-2 bg-accent px-2.5 text-white">
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <button type="button" onClick={onBack} aria-label="Back" className={headerButton}>
              <ChevronLeft size={20} />
            </button>
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content side="right" sideOffset={4} className="z-[70] rounded bg-text px-2 py-1 text-xs text-white">
              Back
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <SupportAvatar className="size-9 border-2 border-white" />
        <h2 className="flex-1 truncate text-base font-semibold">BakeStreet</h2>
        {data && !ended ? (
          <ThreadActionsMenu
            muted={muted}
            onToggleMute={() => updatePreferences.mutate({ muted: !muted })}
            onEndChat={() => endChat.mutate()}
            triggerClassName={headerButton}
            container={panel}
          />
        ) : null}
        <button type="button" onClick={onClose} aria-label="Close chat" className={`${headerButton} md:hidden`}>
          <X size={22} />
        </button>
      </header>

      {actionError ? (
        <p role="alert" className="shrink-0 bg-danger-tint px-4 py-2 text-xs text-danger">
          {actionError instanceof ApiError ? actionError.message : 'Something went wrong. Please try again.'}
        </p>
      ) : null}

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="flex min-h-full flex-col justify-end">{body}</div>
      </div>

      {data && ended ? (
        <div className="flex shrink-0 justify-center border-t border-border-subtle px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <button
            type="button"
            onClick={() => setReopenOpen(true)}
            className="flex min-h-11 items-center px-3 text-[15px] text-accent underline underline-offset-4 transition-colors duration-150 active:text-accent-hover lg:hover:text-accent-hover"
          >
            Reopen this chat
          </button>
          <ReopenChatDialog conversationId={conversationId} open={reopenOpen} onOpenChange={setReopenOpen} container={panel} />
        </div>
      ) : data ? (
        <MessageComposer conversationId={conversationId} />
      ) : null}
    </div>
  )
}
