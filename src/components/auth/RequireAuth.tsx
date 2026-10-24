import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useCurrentUser } from '@/components/support/useSupport'
import { Button } from '@/components/ui/Button'
import { ApiError } from '@/services/http'

/**
 * Only signed-in users get past here. Logged out (401) → the login page (which then opens the dashboard).
 * Any later 401 (e.g. the 1-day session ran out) re-checks "me" and lands here too.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data, error, isPending, refetch, isRefetching } = useCurrentUser()

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/login" replace />
  }
  if (isPending) {
    return (
      <div className="flex h-dvh items-center justify-center bg-bg" aria-busy="true" aria-label="Loading">
        <Loader2 size={28} className="animate-spin text-text-muted" aria-hidden />
      </div>
    )
  }
  if (!data) {
    // The server couldn't be reached (or another error): offer a retry instead of a blank page.
    return (
      <div role="alert" className="flex h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <p className="text-base text-text">{error instanceof ApiError ? error.message : "Couldn't load your account."}</p>
        <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
          Try again
        </Button>
      </div>
    )
  }
  return children
}
