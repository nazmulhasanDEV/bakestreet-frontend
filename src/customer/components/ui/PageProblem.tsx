import { CircleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MessageCard } from '@/customer/pages/InfoPages'
import { ApiError } from '@/services/http'

export const ACTION = 'inline-flex min-h-11 items-center justify-center rounded-[4px] bg-brand px-[22px] text-[15px] font-medium tracking-[0.43px] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:bg-black/12 disabled:text-black/26 disabled:shadow-none [a&]:hover:bg-brand-hover'

/** A page that couldn't be shown: gone (a wrong or old address), or failed and worth another try. */
export function PageProblem({ error, what, onRetry }: { error: Error; what: string; onRetry: () => void }) {
  const gone = error instanceof ApiError && error.status === 404
  return (
    <MessageCard icon={<CircleAlert size={80} strokeWidth={1.25} aria-hidden />} title={gone ? error.message : `We couldn't load ${what}`} message={gone ? 'The link may be out of date. Please check it, or call the store for help.' : error.message}>
      {gone ? (
        <Link to="/" className={ACTION}>
          Go to homepage
        </Link>
      ) : (
        <button type="button" onClick={onRetry} className={ACTION}>
          Try again
        </button>
      )}
    </MessageCard>
  )
}
