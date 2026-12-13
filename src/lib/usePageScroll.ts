import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/** For the scrolling part of the page: another page starts at the top, and Back returns to where it was left. */
export function usePageScroll() {
  const area = useRef<HTMLElement>(null)
  const { pathname, key } = useLocation()
  const type = useNavigationType()
  const left = useRef(new Map<string, number>())
  // The newest address: sorting or filtering changes the key, not the page.
  const current = useRef({ key, type })
  useLayoutEffect(() => {
    current.current = { key, type }
  }, [key, type])

  useLayoutEffect(() => {
    const { key: now, type: how } = current.current
    area.current?.scrollTo({ top: how === 'POP' ? (left.current.get(now) ?? 0) : 0, behavior: 'instant' })
  }, [pathname])

  return {
    ref: area,
    onScroll: () => {
      if (area.current) left.current.set(current.current.key, area.current.scrollTop)
    },
  }
}
