import { useCallback, useEffect, useState } from 'react'
import { Delete } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { QuickChargeCheckout } from '@/components/quick-charge/QuickChargeCheckout'
import { QuickChargeDone } from '@/components/quick-charge/QuickChargeDone'
import type { QuickChargeResponse } from '@/types/quickCharge'
import {
  EMPTY_CUSTOMER,
  EMPTY_DELIVERY,
  type CheckoutFulfillment,
  type CustomerChoice,
  type DeliveryChoice,
  type PickupChoice,
} from '@/components/quick-charge/types'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'

/** Amounts are typed as cents, like a card terminal: 7, 8 → $0.78. */
const MAX_DIGITS = 7 // $99,999.99

type Kind = 'future' | 'to-go'

/**
 * A checkout that was started (Future / To-Go picked) and not finished. Kept for this tab only,
 * so coming back to Quick Charge offers CONTINUE with the same amount.
 */
interface Draft {
  digits: string
  kind: Kind
  fulfillment: CheckoutFulfillment
  pickup?: PickupChoice
  delivery?: DeliveryChoice
  customer?: CustomerChoice
}
const DRAFT_KEY = 'bakestreet.quickChargeDraft'

function loadDraft(): Draft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY)
    return raw ? (JSON.parse(raw) as Draft) : null
  } catch {
    return null
  }
}

function saveDraft(draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Storage unavailable: the draft just won't survive leaving the page.
  }
}

const kindLabel = (kind: Kind) => (kind === 'future' ? 'Future' : 'To-go')

type Key = { label: string; value: string; aria?: string }
const KEYS: Key[] = [
  ...['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => ({ label: d, value: d })),
  { label: '⌫', value: 'back', aria: 'Delete last digit' },
  { label: '0', value: '0' },
  { label: '00', value: '00', aria: 'Double zero' },
]

export function QuickCharge() {
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState<Draft | null>(loadDraft)
  const [completed, setCompleted] = useState<QuickChargeResponse | null>(null)
  const [digits, setDigits] = useState(() => draft?.digits ?? '')
  const cents = Number(digits || '0')

  // Once a checkout is started the amount is locked; Start over unlocks it.
  const locked = draft !== null

  const press = useCallback(
    (value: string) => {
      if (locked) return
      setDigits((d) => {
        if (value === 'back') return d.slice(0, -1)
        const next = (d + value).replace(/^0+/, '')
        return next.length > MAX_DIGITS ? d : next
      })
    },
    [locked],
  )

  function startOver() {
    saveDraft(null)
    setDraft(null)
    setDigits('')
  }

  /** Start (or resume) the checkout. ?step=checkout keeps the browser Back button working. */
  function proceed(kind: Kind) {
    const next: Draft = draft ?? { digits, kind, fulfillment: kind === 'to-go' ? 'to-go' : 'pickup' }
    setDraft(next)
    saveDraft(next)
    setParams({ step: 'checkout' })
  }

  function changeFulfillment(fulfillment: CheckoutFulfillment) {
    if (!draft) return
    const next = { ...draft, fulfillment }
    setDraft(next)
    saveDraft(next)
  }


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

  if (completed) {
    return (
      <QuickChargeDone
        result={completed}
        onNewSale={() => {
          setCompleted(null)
          startOver()
        }}
      />
    )
  }

  const checkoutStep = params.get('step')
  if ((checkoutStep === 'checkout' || checkoutStep === 'customer' || checkoutStep === 'payment') && draft) {
    return (
      <QuickChargeCheckout
        cents={cents}
        fulfillment={draft.fulfillment ?? (draft.kind === 'to-go' ? 'to-go' : 'pickup')}
        onFulfillmentChange={changeFulfillment}
        pickup={draft.pickup ?? { storeId: null, date: null }}
        onPickupChange={(pickup) => {
          const next = { ...draft, pickup }
          setDraft(next)
          saveDraft(next)
        }}
        step={checkoutStep === 'customer' || checkoutStep === 'payment' ? checkoutStep : 'fulfillment'}
        onStepChange={(next) => setParams({ step: next === 'fulfillment' ? 'checkout' : next })}
        customer={{ ...EMPTY_CUSTOMER, ...draft.customer }}
        onCustomerChange={(customer) => {
          const next = { ...draft, customer }
          setDraft(next)
          saveDraft(next)
        }}
        delivery={draft.delivery ?? EMPTY_DELIVERY}
        onDeliveryChange={(delivery) => {
          const next = { ...draft, delivery }
          setDraft(next)
          saveDraft(next)
        }}
        onBack={() => setParams({})}
        onPaid={(result) => {
          // The sale is recorded: drop the draft so the keypad starts fresh.
          saveDraft(null)
          setDraft(null)
          setDigits('')
          setParams({}, { replace: true })
          setCompleted(result)
        }}
      />
    )
  }

  const key =
    'flex h-16 items-center justify-center rounded bg-border-subtle text-[28px] font-semibold text-text shadow-[0_2px_3px_rgb(0_0_0/0.18)] transition-colors duration-150 select-none enabled:active:bg-border disabled:opacity-50 disabled:shadow-none sm:h-20 lg:enabled:hover:bg-border'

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

      <div className="mt-4 grid grid-cols-3 gap-4" role="group" aria-label={locked ? 'Keypad (locked while checking out)' : 'Keypad'}>
        {KEYS.map((k) => (
          <button key={k.value} type="button" aria-label={k.aria} disabled={locked} onClick={() => press(k.value)} className={key}>
            {k.value === 'back' ? <Delete size={34} strokeWidth={2} aria-hidden /> : k.label}
          </button>
        ))}
      </div>

      {draft ? (
        <>
          <button
            type="button"
            onClick={() => proceed(draft.kind)}
            className="mt-8 h-16 w-full rounded bg-accent-hover text-2xl font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent sm:h-[4.75rem] lg:hover:bg-accent"
          >
            Continue
          </button>
          <button
            type="button"
            onClick={startOver}
            className="mx-auto mt-2 min-h-11 px-3 text-sm text-text-muted underline underline-offset-4 transition-colors duration-150 active:text-text lg:hover:text-text"
          >
            Start over
          </button>
        </>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3">
          {(['future', 'to-go'] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              disabled={cents === 0}
              onClick={() => proceed(kind)}
              className={cn(
                'h-16 rounded text-2xl font-medium tracking-wide uppercase shadow-md transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 sm:h-[4.75rem]',
                kind === 'future'
                  ? 'bg-text-faint/60 text-text-muted enabled:active:bg-text-faint lg:enabled:hover:bg-text-faint/80'
                  : 'bg-accent text-white enabled:active:bg-accent-hover lg:enabled:hover:bg-accent-hover',
              )}
            >
              {kindLabel(kind)}
            </button>
          ))}
        </div>
      )}
      <p role="status" className="mt-3 min-h-5 text-center text-sm text-accent">
        {cents === 0 ? 'Enter an amount to continue.' : ''}
      </p>
    </div>
  )
}
