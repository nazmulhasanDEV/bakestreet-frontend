import { useId, useRef, useState, type ReactNode } from 'react'
import { CreditCard, Loader2 } from 'lucide-react'
import { CashPayment } from '@/components/quick-charge/PaymentStep'
import { cardBrand, cardError, cardLength, cvcLength, formatCardNumber, formatExpiry } from '@/components/quick-charge/cards'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import type { CreateOrderRequest } from '@/types/itemizedOrders'

type Method = 'keyed' | 'cash'

/** Select with its label on the border (as in the design). */
function OutlinedSelect({ id, label, children, value, onChange }: { id: string; label: string; children: ReactNode; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block h-14 w-full rounded border border-border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 focus:border-accent md:text-[15px] lg:hover:border-text-faint"
      >
        {children}
      </select>
    </div>
  )
}

function ServerError({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded bg-danger-tint px-4 py-2 text-sm text-danger">
      {error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'}
    </p>
  )
}

/**
 * One-line card field: number, MM / YY, CVC. Only brand, last 4 and expiry leave the browser;
 * the real backend must swap this for the processor's hosted fields (e.g. Stripe Elements).
 */
function KeyedCard({ amount, pending, error, onCharge }: { amount: number; pending: boolean; error: unknown; onCharge: (payment: CreateOrderRequest['payment']) => void }) {
  const id = useId()
  const [number, setNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [shown, setShown] = useState<string | null>(null)
  const expRef = useRef<HTMLInputElement>(null)
  const cvcRef = useRef<HTMLInputElement>(null)
  const brand = cardBrand(number)
  const problem = cardError(number, expiry, cvc)

  function charge() {
    setShown(problem)
    if (problem) return
    onCharge({
      method: 'card',
      card: { brand, last4: number.slice(-4), expMonth: Number(expiry.slice(0, 2)), expYear: 2000 + Number(expiry.slice(2, 4)) },
    })
  }

  const part = 'h-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-text-faint'
  return (
    <div className="space-y-0">
      <p id={`${id}-hint`} className="mb-1.5 text-sm text-text-muted">
        Enter the customer&apos;s card details below to confirm this order
      </p>
      <div
        className={cn(
          'flex h-14 items-center gap-3 rounded-t border bg-surface px-3 transition-colors duration-150 focus-within:border-accent',
          shown ? 'border-danger' : 'border-border',
        )}
      >
        <CreditCard size={22} className="shrink-0 text-text-faint" aria-hidden />
        <label htmlFor={`${id}-number`} className="sr-only">
          Card number
        </label>
        <input
          id={`${id}-number`}
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="Card number"
          value={formatCardNumber(number)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, cardLength(cardBrand(e.target.value.replace(/\D/g, ''))))
            setNumber(digits)
            setShown(null)
            if (digits.length === cardLength(cardBrand(digits))) expRef.current?.focus()
          }}
          aria-invalid={Boolean(shown)}
          aria-describedby={shown ? `${id}-error` : `${id}-hint`}
          className={cn(part, 'flex-1')}
        />
        <label htmlFor={`${id}-exp`} className="sr-only">
          Expiry (MM / YY)
        </label>
        <input
          ref={expRef}
          id={`${id}-exp`}
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM / YY"
          value={formatExpiry(expiry)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 4)
            setExpiry(digits)
            setShown(null)
            if (digits.length === 4) cvcRef.current?.focus()
          }}
          className={cn(part, 'w-[4.5rem] text-right')}
        />
        <label htmlFor={`${id}-cvc`} className="sr-only">
          Security code (CVC)
        </label>
        <input
          ref={cvcRef}
          id={`${id}-cvc`}
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="CVC"
          value={cvc}
          onChange={(e) => {
            setCvc(e.target.value.replace(/\D/g, '').slice(0, cvcLength(brand)))
            setShown(null)
          }}
          className={cn(part, 'w-10 text-right')}
        />
      </div>
      <button
        type="button"
        onClick={charge}
        disabled={pending}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-b bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover disabled:opacity-70 lg:h-10 lg:hover:enabled:bg-accent-hover"
      >
        {pending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
        <span className="tabular">{formatMoney(amount)}</span>
        <span aria-hidden>|</span> Charge card
      </button>
      {shown ? (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {shown}
        </p>
      ) : null}
      {error ? (
        <div className="mt-2">
          <ServerError error={error} />
        </div>
      ) : null}
    </div>
  )
}

interface ChargeNowProps {
  /** What's due now (the summary's Payment Due). */
  amount: number
  pending: boolean
  error: unknown
  onCharge: (payment: CreateOrderRequest['payment']) => void
}

/** CHARGE NOW tab on Send Invoice / Create Order. */
export function ChargeNow({ amount, pending, error, onCharge }: ChargeNowProps) {
  const id = useId()
  const [method, setMethod] = useState<Method>('keyed')

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded bg-surface px-4 pt-6 pb-4 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
        <OutlinedSelect id={`${id}-method`} label="Payment Method" value={method} onChange={(v) => setMethod(v as Method)}>
          <option value="keyed">Keyed (manually enter card)</option>
          <option value="cash">Cash</option>
        </OutlinedSelect>
        <OutlinedSelect id={`${id}-type`} label="Payment Type" value="full" onChange={() => {}}>
          <option value="full">Charge in Full</option>
          {/* Shown greyed out, as in the bakery's app; deposits aren't set up yet. */}
          <option value="deposit" disabled>
            Charge a Deposit
          </option>
        </OutlinedSelect>
      </div>

      {method === 'keyed' ? (
        <KeyedCard amount={amount} pending={pending} error={error} onCharge={onCharge} />
      ) : (
        <div className="rounded bg-surface px-4 py-5">
          <CashPayment amount={amount} pending={pending} error={error} submit={(payment) => payment.method === 'cash' && onCharge(payment)} />
        </div>
      )}
    </div>
  )
}
