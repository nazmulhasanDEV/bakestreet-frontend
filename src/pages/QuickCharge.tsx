import { useCallback, useEffect, useState } from 'react'
import { Delete } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'

/** Amounts are typed as cents, like a card terminal: 7, 8 → $0.78. */
const MAX_DIGITS = 7 // $99,999.99

type Key = { label: string; value: string; aria?: string }
const KEYS: Key[] = [
  ...['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => ({ label: d, value: d })),
  { label: '⌫', value: 'back', aria: 'Delete last digit' },
  { label: '0', value: '0' },
  { label: '00', value: '00', aria: 'Double zero' },
]

export function QuickCharge() {
  const [digits, setDigits] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const cents = Number(digits || '0')

  const press = useCallback((value: string) => {
    setNotice(null)
    setDigits((d) => {
      if (value === 'back') return d.slice(0, -1)
      const next = (d + value).replace(/^0+/, '')
      return next.length > MAX_DIGITS ? d : next
    })
  }, [])

  // Physical keyboard: digits and Backspace.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('back')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [press])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(id)
  }, [notice])

  const key =
    'flex h-16 items-center justify-center rounded bg-border-subtle text-[28px] font-semibold text-text shadow-[0_2px_3px_rgb(0_0_0/0.18)] transition-colors duration-150 select-none active:bg-border sm:h-20 lg:hover:bg-border'

  return (
    <div className="mx-auto flex w-full max-w-[600px] flex-col">
      <h1 className="sr-only">Quick Charge</h1>
      <output
        aria-live="polite"
        aria-label={`Amount ${formatMoney(cents)}`}
        className="block border-b border-border pb-2 text-center text-[clamp(2.25rem,2rem+1vw,2.75rem)] text-text tabular"
      >
        {formatMoney(cents)}
      </output>

      <div className="mt-4 grid grid-cols-3 gap-4" role="group" aria-label="Keypad">
        {KEYS.map((k) => (
          <button key={k.value} type="button" aria-label={k.aria} onClick={() => press(k.value)} className={key}>
            {k.value === 'back' ? <Delete size={34} strokeWidth={2} aria-hidden /> : k.label}
          </button>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3">
        {(['future', 'to-go'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            disabled={cents === 0}
            onClick={() =>
              setNotice(
                `${kind === 'future' ? 'Future' : 'To-go'} checkout for ${formatMoney(cents)} is coming soon: the payment screen hasn't been designed yet.`,
              )
            }
            className={cn(
              'h-16 rounded text-2xl font-medium tracking-wide uppercase shadow-md transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 sm:h-[4.75rem]',
              kind === 'future'
                ? 'bg-text-faint/60 text-text-muted enabled:active:bg-text-faint lg:enabled:hover:bg-text-faint/80'
                : 'bg-accent text-white enabled:active:bg-accent-hover lg:enabled:hover:bg-accent-hover',
            )}
          >
            {kind === 'future' ? 'Future' : 'To-go'}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 min-h-5 text-center text-sm text-accent">
        {notice ?? (cents === 0 ? 'Enter an amount to continue.' : '')}
      </p>
    </div>
  )
}
