import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { useQueryClient } from '@tanstack/react-query'
import { resetDb } from '@/mocks/db'
import { getDevSettings, setDevSettings, type DevSettings } from '@/mocks/devSettings'

const toggles: { key: keyof DevSettings; label: string; hint: string }[] = [
  { key: 'slowNetwork', label: 'Slow network', hint: '2.5–4s per request' },
  { key: 'serverError', label: 'Server error', hint: 'Every request returns 500' },
  { key: 'emptyData', label: 'Empty data', hint: 'Lists come back empty' },
  { key: 'showVariants', label: 'Show page variants', hint: 'Badge items by item-screen type (for backend work)' },
]

/** Development-only controls for the mock backend. Not rendered in production builds. */
export default function DevPanel() {
  const queryClient = useQueryClient()
  const [settings, setSettings] = useState(getDevSettings)
  const [resetDone, setResetDone] = useState(false)

  function update(key: keyof DevSettings, value: boolean) {
    const next = { ...settings, [key]: value }
    setSettings(next)
    setDevSettings(next)
    void queryClient.invalidateQueries()
  }

  function reset() {
    resetDb()
    void queryClient.invalidateQueries()
    setResetDone(true)
    window.setTimeout(() => setResetDone(false), 2000)
  }

  const anyForced = Object.values(settings).some(Boolean)

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Open dev panel"
          className="fixed top-1/2 right-0 z-[60] flex h-16 w-6 -translate-y-1/2 items-center justify-center rounded-l-md bg-text text-[10px] font-bold tracking-widest text-white opacity-70 transition-opacity duration-150 [writing-mode:vertical-rl] hover:opacity-100 focus-visible:opacity-100"
        >
          DEV{anyForced ? ' •' : ''}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="left"
          sideOffset={6}
          collisionPadding={12}
          className="z-[70] w-64 rounded-lg border border-border-subtle bg-surface p-4 text-sm shadow-xl"
        >
          <p className="text-xs font-medium tracking-widest text-text-muted uppercase">Mock backend</p>
          <div className="mt-3 space-y-1">
            {toggles.map((t) => (
              <label key={t.key} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={settings[t.key]}
                  onChange={(e) => update(t.key, e.target.checked)}
                  className="size-4 accent-accent"
                />
                <span>
                  <span className="block text-text">{t.label}</span>
                  <span className="block text-xs text-text-muted">{t.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={reset}
            className="mt-3 h-10 w-full rounded-lg border border-border text-sm font-medium text-text transition-colors duration-150 hover:bg-bg active:bg-black/5"
          >
            {resetDone ? 'Demo data reset ✓' : 'Reset demo data'}
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
