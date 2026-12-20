import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

interface OverlayState {
  openedHere?: boolean
}

/**
 * A preview or full-screen view kept in the address (?print=1, ?item=…): Back closes it and a shared link opens it.
 * `open` can set other parameters along with it; `close` removes the parameter, and any that start with `alsoRemove`.
 */
export function useOverlayParam(name: string, alsoRemove?: string) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { state, key } = useLocation()
  const openedHere = Boolean((state as OverlayState | null)?.openedHere)
  // A double click on Close must not go back twice.
  const closing = useRef(false)
  useEffect(() => {
    closing.current = false
  }, [key])

  const open = useCallback(
    (value: string, others: Record<string, string> = {}) => {
      const next = new URLSearchParams(window.location.search)
      for (const [param, v] of Object.entries(others)) next.set(param, v)
      next.set(name, value)
      setParams(next, { state: { openedHere: true } satisfies OverlayState })
    },
    [name, setParams],
  )
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    if (openedHere) return void navigate(-1)
    const next = new URLSearchParams(window.location.search)
    for (const param of [...next.keys()]) if (param === name || (alsoRemove && param.startsWith(alsoRemove))) next.delete(param)
    setParams(next, { replace: true })
  }, [openedHere, navigate, setParams, name, alsoRemove])

  return { value: params.get(name), open, close }
}
