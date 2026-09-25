import { useEffect, useRef, useState } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { House, MessageSquareText, X } from 'lucide-react'
import { SupportHomeView } from '@/components/support/SupportHomeView'
import { SupportListView } from '@/components/support/SupportListView'
import { SupportThreadView } from '@/components/support/SupportThreadView'
import { useSupportConversations } from '@/components/support/useSupport'
import { cn } from '@/lib/cn'

type View = { name: 'home' | 'list' } | { name: 'thread'; conversationId: string }

interface SupportWidgetProps {
  open: boolean
  onClose: () => void
}

export function SupportWidget({ open, onClose }: SupportWidgetProps) {
  if (!open) return null
  return <OpenWidget onClose={onClose} />
}

function OpenWidget({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState<View>({ name: 'home' })
  // Which tab the thread was opened from, so Back returns there.
  const [tab, setTab] = useState<'home' | 'list'>('home')
  const panelRef = useRef<HTMLDivElement>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const { data } = useSupportConversations(true)
  const unread = data?.unreadCount ?? 0

  useEffect(() => {
    panelRef.current?.focus()
    function onKeyDown(e: KeyboardEvent) {
      // Let an open menu or dialog inside the chat handle Esc first.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[data-support-overlay]')) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function showTab(next: 'home' | 'list') {
    setTab(next)
    setView({ name: next })
  }

  function openThread(conversationId: string) {
    setView({ name: 'thread', conversationId })
  }

  const tabs = [
    { id: 'home' as const, label: 'Home', icon: House, badge: 0 },
    { id: 'list' as const, label: 'Conversation', icon: MessageSquareText, badge: unread },
  ]

  return (
    <Tooltip.Provider delayDuration={300}>
      <div
        ref={(el) => {
          panelRef.current = el
          setPanel(el)
        }}
        tabIndex={-1}
        role="dialog"
        aria-label="BakeStreet support chat"
        className={cn(
          'support-panel-in fixed z-50 flex flex-col overflow-hidden bg-surface outline-none',
          // Mobile: full-screen view. md+: floating panel above the close button.
          'inset-0 pt-[env(safe-area-inset-top)]',
          'md:inset-auto md:left-2.5 md:w-[351px] md:rounded-2xl md:pt-0 md:shadow-2xl',
          // Tablet keeps the app's bottom tab bar (4rem), so sit above it; desktop has no tab bar.
          'md:bottom-[calc(9rem+env(safe-area-inset-bottom))] md:h-[min(630px,calc(100dvh-14rem))] lg:bottom-[5rem] lg:h-[min(630px,calc(100dvh-6rem))]',
        )}
      >
        {view.name === 'thread' ? (
          <SupportThreadView
            key={view.conversationId}
            conversationId={view.conversationId}
            onBack={() => setView({ name: tab })}
            onClose={onClose}
            panel={panel}
          />
        ) : (
          <>
            {view.name === 'home' ? (
              <SupportHomeView onOpenThread={openThread} onClose={onClose} />
            ) : (
              <SupportListView onOpenThread={openThread} onClose={onClose} />
            )}
            <nav
              aria-label="Support chat"
              className="flex shrink-0 border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgb(0_0_0/0.04)]"
            >
              {tabs.map((t) => {
                const active = view.name === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => showTab(t.id)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={t.badge > 0 ? `${t.label}, ${t.badge} unread` : undefined}
                    className={cn(
                      'relative flex h-[70px] flex-1 flex-col items-center justify-center gap-1 text-sm transition-colors duration-150 active:bg-black/5',
                      active ? 'text-accent' : 'text-text-muted lg:hover:text-text',
                    )}
                  >
                    <span className="relative">
                      <t.icon size={22} strokeWidth={1.75} className={cn(active && 'fill-accent/15')} />
                      {t.badge > 0 ? (
                        <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-medium text-white tabular" aria-hidden>
                          {t.badge}
                        </span>
                      ) : null}
                    </span>
                    {t.label}
                    {active ? <span className="absolute bottom-0 h-0.5 w-5 rounded-full bg-accent" aria-hidden /> : null}
                  </button>
                )
              })}
            </nav>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close chat"
        className="support-panel-in fixed bottom-[calc(4.625rem+env(safe-area-inset-bottom))] left-2.5 z-50 hidden size-14 lg:bottom-2.5 items-center justify-center rounded-full bg-accent text-white shadow-lg transition-colors duration-150 hover:bg-accent-hover active:bg-accent-hover md:flex"
      >
        <X size={24} />
      </button>
    </Tooltip.Provider>
  )
}
