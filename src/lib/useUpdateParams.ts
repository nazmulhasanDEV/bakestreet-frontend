import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'

/** Changes some of the address's ?parameters, keeping the rest; an empty value removes one. Doesn't add to the browser history. */
export function useUpdateParams() {
  const [, setParams] = useSearchParams()
  const { state } = useLocation()
  // Kept too: it says whether an open preview was opened from this page (see useOverlayParam).
  const stateRef = useRef<unknown>(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])
  return useCallback(
    (changes: Record<string, string | null>) => {
      // From the address bar, not the last render: two quick changes must not undo each other.
      const next = new URLSearchParams(window.location.search)
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      setParams(next, { replace: true, state: stateRef.current })
    },
    [setParams],
  )
}
