import { usePageTitle } from '@/customer/lib/usePageTitle'
import { Link, useLocation } from 'react-router-dom'

/** Pages copied in later steps (Shop, Get Quote, Gallery…) land here for now, so no link is dead. */
export function NotBuiltYet() {
  usePageTitle()
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-semibold text-ink">Coming soon</h1>
      <p className="text-muted">
        <code className="rounded bg-black/5 px-1.5 py-0.5 text-sm">{pathname}</code> is being copied from the live site next.
      </p>
      <Link to="/" className="mt-2 text-brand underline">
        Back to Home
      </Link>
    </div>
  )
}
