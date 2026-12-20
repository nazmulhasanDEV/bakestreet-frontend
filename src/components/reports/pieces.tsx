import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/initials'
import { showDay } from '@/lib/reportFormat'
import { bakeryClock, bakeryDay } from '@/lib/time'
import { ApiError } from '@/services/http'

// Small pieces the payment reports share.

/** A little darker than text-muted, to stay readable on grey. */
export const caption = 'text-[13px] text-text/70'

/** The bakery's day with the time under it. */
export const Timestamp = ({ at }: { at: string }) => (
  <time dateTime={at} className="inline-block py-2 text-left text-sm">
    {showDay(bakeryDay(at))}
    <span className={cn('mt-0.5 block tracking-wide', caption)}>{bakeryClock(at)}</span>
  </time>
)

/** Initials in a dark circle; the name shows on hover. */
export const StaffBadge = ({ name }: { name: string }) => (
  <span title={name} className="inline-flex size-9 shrink-0 align-middle items-center justify-center rounded-full bg-text text-sm font-medium text-white">
    <span aria-hidden>{initials(name)}</span>
    <span className="sr-only">{name}</span>
  </span>
)

export function LoadError({ what, error, onRetry, retrying }: { what: string; error: unknown; onRetry: () => void; retrying: boolean }) {
  // Dates the server refuses: trying again won't help.
  const refused = error instanceof ApiError && error.status === 400
  return (
    <div role="alert" className="mt-6 flex flex-col items-center rounded bg-surface px-6 py-12 text-center">
      <p className="text-sm font-medium text-text">Couldn't load the {what}</p>
      <p className="mt-1 text-sm text-text-muted">{refused ? error.message : 'Check your connection and try again.'}</p>
      {refused ? null : (
        <Button variant="secondary" className="mt-4" onClick={onRetry} disabled={retrying}>
          Try again
        </Button>
      )}
    </div>
  )
}
