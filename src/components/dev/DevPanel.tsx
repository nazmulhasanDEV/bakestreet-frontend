import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { useQueryClient } from '@tanstack/react-query'
import { resetDb } from '@/mocks/db'
import { getDevSettings, setDevSettings, type DevSettings } from '@/mocks/devSettings'
import { MOCK_LOGIN } from '@/mocks/auth'
import { AREAS, REAL_AREAS, usesRealApi } from '@/mocks/realApi'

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
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)

  function update(key: keyof DevSettings, value: boolean) {
    const next = { ...settings, [key]: value }
    setSettings(next)
    setDevSettings(next)
    void queryClient.invalidateQueries()
  }

  async function reset() {
    if (usesRealApi && !window.confirm('This empties the whole backend database (items, orders, quotes, customers, logins) and puts the demo data back. Continue?')) return
    resetDb()
    setResetError(null)
    // Areas on the real backend keep their data there; reset that too.
    if (usesRealApi) {
      setResetting(true)
      try {
        const response = await fetch('/api/dev/reset', { method: 'POST' })
        if (!response.ok) throw new Error(String(response.status))
      } catch {
        setResetError("Mock data reset, but the backend couldn't be reset. Is it running?")
      } finally {
        setResetting(false)
      }
    }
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
            disabled={resetting}
            className="mt-3 h-10 w-full rounded-lg border border-border text-sm font-medium text-text transition-colors duration-150 hover:bg-bg active:bg-black/5 disabled:opacity-60"
          >
            {resetting ? 'Resetting…' : resetDone ? 'Demo data reset ✓' : 'Reset demo data'}
          </button>
          {resetError ? (
            <p role="alert" className="mt-2 text-xs text-danger">
              {resetError}
            </p>
          ) : null}
          <p className="mt-4 text-xs font-medium tracking-widest text-text-muted uppercase">Login</p>
          <p className="mt-1 text-xs text-text-muted">
            {REAL_AREAS.has('auth') ? (
              <>A user from the backend (demo: owner@bakestreet.test, password = SEED_USER_PASSWORD in backend .env).</>
            ) : (
              <>
                Mock login: <span className="font-medium text-text select-all">{MOCK_LOGIN.email}</span> /{' '}
                <span className="font-medium text-text select-all">{MOCK_LOGIN.password}</span>
              </>
            )}
          </p>
          <p className="mt-4 text-xs font-medium tracking-widest text-text-muted uppercase">Real backend</p>
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Areas on the real backend">
            {AREAS.map((area) => (
              <li
                key={area}
                className={
                  REAL_AREAS.has(area)
                    ? 'rounded-full bg-success-tint px-2 py-0.5 text-xs font-medium text-success'
                    : 'rounded-full bg-border-subtle px-2 py-0.5 text-xs text-text-muted'
                }
              >
                {area}
                <span className="sr-only">{REAL_AREAS.has(area) ? ' (real)' : ' (mocked)'}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs text-text-muted">Set with VITE_REAL_API. Green areas use FastAPI; the toggles above only affect mocks.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
