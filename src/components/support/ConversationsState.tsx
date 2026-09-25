import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSupportConversations } from '@/components/support/useSupport'
import type { GetSupportConversationsResponse } from '@/types/support'

/** Loading and error states for anything that renders the conversation list. */
export function ConversationsState({
  className,
  children,
}: {
  className?: string
  children: (data: GetSupportConversationsResponse) => ReactNode
}) {
  const { data, isPending, refetch, isRefetching } = useSupportConversations(true)

  if (isPending) {
    return (
      <div className={className} aria-busy="true" aria-label="Loading conversations">
        <div className="flex items-center gap-3 px-5 py-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
      </div>
    )
  }

  if (!data) {
    // Only when nothing is loaded; a failed background refresh keeps showing the last good list.
    return (
      <div className={className} role="alert">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <p className="text-sm text-text-muted">Couldn't load your conversations.</p>
          <Button variant="secondary" className="h-11 px-3 lg:h-9" onClick={() => refetch()} disabled={isRefetching}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return <>{children(data)}</>
}
