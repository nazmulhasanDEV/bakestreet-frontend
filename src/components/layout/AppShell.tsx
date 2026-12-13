import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'
import { SupportWidget } from '@/components/support/SupportWidget'
import { useSupportConversations, useSupportReplySound } from '@/components/support/useSupport'
import { onOpenSupportChat } from '@/lib/supportChat'
import { usePageScroll } from '@/lib/usePageScroll'

export function AppShell() {
  const pageScroll = usePageScroll()
  const searchRef = useRef<HTMLInputElement>(null)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const [supportOpen, setSupportOpen] = useState(false)
  const { data: support } = useSupportConversations(supportOpen)
  useSupportReplySound(supportOpen)

  const closeSupport = useCallback(() => {
    setSupportOpen(false)
    helpButtonRef.current?.focus()
  }, [])

  useEffect(() => onOpenSupportChat(() => setSupportOpen(true)), [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable

      if (e.key === '/' && !isTyping) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div id="app-shell" className="flex h-dvh bg-bg">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          ref={searchRef}
          supportOpen={supportOpen}
          supportUnread={support?.unreadCount ?? 0}
          onToggleSupport={() => (supportOpen ? closeSupport() : setSupportOpen(true))}
          helpButtonRef={helpButtonRef}
        />
        <main
          {...pageScroll}
          className="relative flex-1 overflow-y-auto px-[clamp(1rem,3vw,2.5rem)] pt-[clamp(1.5rem,4vw,2.5rem)] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-10"
        >
          <Outlet />
        </main>
      </div>
      <MobileBottomNav />
      <SupportWidget open={supportOpen} onClose={closeSupport} />
    </div>
  )
}
