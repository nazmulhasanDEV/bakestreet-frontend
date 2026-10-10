import { useState, type ReactNode } from 'react'
import { Banknote, CreditCard, Delete, Grip, Loader2, Nfc, ReceiptText, SquareArrowOutUpRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { usePaymentSettings } from '@/components/orders/useOrders'
import { cardBrand, cardError, cardLength, cvcLength, formatCardNumber, formatExpiry } from '@/components/quick-charge/cards'
import { useSubmitQuickCharge } from '@/components/quick-charge/useQuickCharge'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { openSupportChat } from '@/lib/supportChat'
import { ApiError } from '@/services/http'
import type { QuickChargeRequest, QuickChargeResponse } from '@/types/quickCharge'

type Method = 'card-reader' | 'virtual-terminal' | 'cash' | 'invoice' | 'other'
type OtherType = 'check' | 'gift_card' | 'standalone_terminal'

const METHODS: { id: Method; label: string; icon: ReactNode }[] = [
  { id: 'card-reader', label: 'Card Reader', icon: <Nfc size={20} strokeWidth={1.75} /> },
  { id: 'virtual-terminal', label: 'Virtual Terminal', icon: <Grip size={20} strokeWidth={1.75} /> },
  { id: 'cash', label: 'Cash', icon: <Banknote size={20} strokeWidth={1.75} /> },
  { id: 'invoice', label: 'Invoice', icon: <ReceiptText size={20} strokeWidth={1.75} /> },
  { id: 'other', label: 'Other', icon: <SquareArrowOutUpRight size={18} strokeWidth={1.75} /> },
]

const OTHER_TYPES: { id: OtherType; label: string }[] = [
  { id: 'check', label: 'Check' },
  { id: 'gift_card', label: 'Gift Card' },
  { id: 'standalone_terminal', label: 'Standalone Terminal' },
]

/** The big "$942.21 | CHARGE CARD" button. */
function PayButton({ amount, action, disabled, unavailable, pending, onClick, describedBy }: {
  amount?: number
  action: string
  disabled?: boolean
  /** Marked unavailable but keeps its color (the card reader, as designed). */
  unavailable?: boolean
  pending?: boolean
  onClick?: () => void
  describedBy?: string
}) {
  return (
    <button
      type="button"
      onClick={unavailable ? undefined : onClick}
      disabled={disabled || pending}
      aria-disabled={unavailable || undefined}
      aria-describedby={describedBy}
      className="flex h-[5.5rem] w-full items-center justify-center gap-2 rounded bg-accent text-[clamp(1.125rem,1rem+0.6vw,1.5rem)] font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 enabled:active:bg-accent-hover disabled:bg-border disabled:text-text-faint disabled:shadow-none aria-disabled:cursor-not-allowed lg:enabled:hover:bg-accent-hover lg:aria-disabled:hover:bg-accent"
    >
      {pending ? <Loader2 size={24} className="animate-spin" aria-hidden /> : null}
      {amount !== undefined ? (
        <>
          <span className="tabular">{formatMoney(amount)}</span>
          <span aria-hidden>|</span>
        </>
      ) : null}
      {action}
    </button>
  )
}

function ServerError({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="text-center text-[15px] text-danger">
      {error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'}
    </p>
  )
}

// ───────────────────────── Virtual terminal ─────────────────────────

function VirtualTerminal({ amount, submit, pending, error }: PanelProps) {
  const [number, setNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [invalid, setInvalid] = useState<string | null>(null)
  const brand = cardBrand(number)

  function charge() {
    const problem = cardError(number, expiry, cvc)
    setInvalid(problem)
    if (problem) return
    // Only a summary leaves the browser; see CardSummary.
    submit({ method: 'card', card: { brand, last4: number.slice(-4), expMonth: Number(expiry.slice(0, 2)), expYear: 2000 + Number(expiry.slice(2, 4)) } })
  }

  const input = 'h-full min-w-0 bg-transparent text-lg text-text outline-none placeholder:text-text-faint'
  return (
    <div className="space-y-0">
      <div
        className={cn(
          'flex h-14 items-center gap-3 rounded-t border bg-surface px-4 transition-colors duration-150 focus-within:border-accent',
          invalid ? 'border-danger' : 'border-border',
        )}
      >
        <CreditCard size={24} className="shrink-0 text-text-faint" aria-hidden />
        <label htmlFor="vt-number" className="sr-only">
          Card number
        </label>
        <input
          id="vt-number"
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="Card number"
          value={formatCardNumber(number)}
          onChange={(e) => {
            setNumber(e.target.value.replace(/\D/g, '').slice(0, 19).slice(0, cardLength(cardBrand(e.target.value.replace(/\D/g, '')))))
            setInvalid(null)
          }}
          aria-invalid={Boolean(invalid)}
          aria-describedby={invalid ? 'vt-error' : 'vt-help'}
          className={cn(input, 'flex-1')}
        />
        <label htmlFor="vt-expiry" className="sr-only">
          Expiration date (MM / YY)
        </label>
        <input
          id="vt-expiry"
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM / YY"
          value={formatExpiry(expiry)}
          onChange={(e) => {
            setExpiry(e.target.value.replace(/\D/g, '').slice(0, 4))
            setInvalid(null)
          }}
          className={cn(input, 'w-20 text-right sm:w-24')}
        />
        <label htmlFor="vt-cvc" className="sr-only">
          Security code (CVC)
        </label>
        <input
          id="vt-cvc"
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="CVC"
          value={cvc}
          onChange={(e) => {
            setCvc(e.target.value.replace(/\D/g, '').slice(0, cvcLength(brand)))
            setInvalid(null)
          }}
          className={cn(input, 'w-12 sm:w-14')}
        />
      </div>
      <PayButton amount={amount} action="Charge card" pending={pending} onClick={charge} />
      <div className="space-y-2 pt-4">
        {invalid ? (
          <p id="vt-error" role="alert" className="text-center text-[15px] text-danger">
            {invalid}
          </p>
        ) : null}
        <ServerError error={error} />
        <p id="vt-help" className="text-center text-[15px] leading-6 text-text-muted">
          Virtual Terminal turns your device into a credit card terminal. Collect payments over phone or in-person by entering the
          customer's card details below.
        </p>
      </div>
    </div>
  )
}

// ───────────────────────── Cash ─────────────────────────

function quickAmounts(due: number): number[] {
  const up = (step: number) => Math.ceil(due / step) * step
  const candidates = [due, up(100), up(500), up(1000), up(2000), up(5000)]
  return [...new Set(candidates)].slice(0, 3)
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex-1 px-2 text-center">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-1 text-base text-text tabular">{formatMoney(value)}</p>
    </div>
  )
}

/** Cash tendered keypad with change due. Also used by Charge Now on Send Invoice / Create Order. */
export function CashPayment({ amount, submit, pending, error }: Omit<PanelProps, 'canInvoice'>) {
  const [digits, setDigits] = useState('')
  const tendered = Number(digits || '0')
  const change = Math.max(0, tendered - amount)
  const enough = tendered >= amount

  const press = (value: string) =>
    setDigits((d) => {
      if (value === 'back') return d.slice(0, -1)
      const next = (d + value).replace(/^0+/, '')
      return next.length > 8 ? d : next
    })

  const key =
    'flex h-16 items-center justify-center rounded bg-border-subtle text-[28px] font-semibold text-text shadow-[0_2px_3px_rgb(0_0_0/0.18)] transition-colors duration-150 select-none active:bg-border sm:h-20 lg:hover:bg-border'
  const amountKey = 'flex h-16 items-center justify-center rounded bg-border text-lg font-semibold text-text shadow-[0_2px_3px_rgb(0_0_0/0.18)] transition-colors duration-150 tabular active:bg-text-faint/50 sm:h-20 sm:text-xl lg:hover:bg-text-faint/40'
  const quick = quickAmounts(amount)

  return (
    <div className="space-y-4">
      <div className="mx-auto flex max-w-md divide-x divide-border" aria-live="polite">
        <Stat label="Due" value={amount} />
        <Stat label="Tendered" value={tendered} />
        <Stat label="Change" value={change} />
      </div>
      <div className="mx-auto grid max-w-md grid-cols-4 gap-3" role="group" aria-label="Cash tendered keypad">
        {[['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3']].map((row, r) => (
          <div key={r} className="contents">
            {row.map((d) => (
              <button key={d} type="button" onClick={() => press(d)} className={key}>
                {d}
              </button>
            ))}
            <button type="button" onClick={() => setDigits(String(quick[r] ?? amount))} aria-label={`Tendered ${formatMoney(quick[r] ?? amount)}`} className={amountKey}>
              {formatMoney(quick[r] ?? amount)}
            </button>
          </div>
        ))}
        <button type="button" aria-label="Delete last digit" onClick={() => press('back')} className={key}>
          <Delete size={30} aria-hidden />
        </button>
        <button type="button" onClick={() => press('0')} className={key}>
          0
        </button>
        <button type="button" aria-label="Double zero" onClick={() => press('00')} className={key}>
          00
        </button>
        <button type="button" aria-label="Clear tendered amount" onClick={() => setDigits('')} className={cn(amountKey, 'text-lg')}>
          C
        </button>
      </div>
      <PayButton amount={amount} action="Cash payment" disabled={!enough} pending={pending} onClick={() => submit({ method: 'cash', tendered })} />
      <ServerError error={error} />
    </div>
  )
}

// ───────────────────────── Invoice ─────────────────────────

function InvoicePayment({ submit, pending, error, canInvoice }: PanelProps) {
  return (
    <div className="space-y-2">
      <PayButton action="Send invoice" disabled={!canInvoice} pending={pending} onClick={() => submit({ method: 'invoice' })} describedBy={canInvoice ? undefined : 'invoice-needs-customer'} />
      {canInvoice ? null : (
        <p id="invoice-needs-customer" className="text-center text-sm text-danger">
          Customer details like name, phone are required to send an invoice.
        </p>
      )}
      <ServerError error={error} />
      <p className="pt-2 text-center text-[15px] text-text-muted">
        Customer will be notified via text &amp; email. The order will be confirmed when the customer pays for the order.
      </p>
    </div>
  )
}

// ───────────────────────── Other ─────────────────────────

function OtherPayment({ amount, submit, pending, error }: PanelProps) {
  const [type, setType] = useState<OtherType | null>(null)
  const [reference, setReference] = useState('')
  const label = OTHER_TYPES.find((t) => t.id === type)?.label

  return (
    <div className="space-y-4">
      <fieldset className="space-y-1 rounded bg-surface px-4 pt-4 pb-5">
        <legend className="float-left mb-2 w-full text-xs tracking-widest text-text-muted uppercase">Other payment type</legend>
        {OTHER_TYPES.map((t) => (
          <label key={t.id} className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-[15px] text-text">
            <input type="radio" name="other-type" checked={type === t.id} onChange={() => setType(t.id)} className="size-5 accent-accent" />
            {t.label}
          </label>
        ))}
        <div className="relative pt-4">
          <label htmlFor="other-reference" className="absolute top-2 left-2.5 z-10 bg-surface px-1 text-xs leading-4 text-text-muted">
            Reference ID (optional)
          </label>
          <input
            id="other-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={60}
            className="block h-14 w-full rounded border border-border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint"
          />
        </div>
      </fieldset>
      <PayButton
        amount={amount}
        action={label ?? 'Choose a payment type'}
        disabled={!type}
        pending={pending}
        onClick={() => type && submit({ method: type, referenceId: reference.trim() || null })}
      />
      <ServerError error={error} />
    </div>
  )
}

// ───────────────────────── Step ─────────────────────────

interface PanelProps {
  amount: number
  submit: (payment: QuickChargeRequest['payment']) => void
  pending: boolean
  error: unknown
  canInvoice: boolean
}

interface PaymentStepProps {
  /** Total due, as shown in the summary. */
  amount: number
  /** Everything except the payment, from the earlier steps. */
  buildRequest: (payment: QuickChargeRequest['payment']) => QuickChargeRequest
  /** The invoice needs a customer name and phone. */
  canInvoice: boolean
  onPaid: (result: QuickChargeResponse) => void
}

/** Quick Charge step 3: how the customer pays. */
export function PaymentStep({ amount, buildRequest, canInvoice, onPaid }: PaymentStepProps) {
  const [method, setMethod] = useState<Method>('card-reader')
  const { data: settings, isPending, isError, refetch } = usePaymentSettings()
  const charge = useSubmitQuickCharge()

  const panel: PanelProps = {
    amount,
    canInvoice,
    pending: charge.isPending,
    error: charge.error,
    submit: (payment) => charge.mutate(buildRequest(payment), { onSuccess: onPaid }),
  }

  return (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {METHODS.map((m) => {
          const selected = m.id === method
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={charge.isPending}
              onClick={() => {
                setMethod(m.id)
                charge.reset()
              }}
              className={cn(
                'flex h-16 min-w-0 items-center justify-center gap-2 rounded px-3 text-sm font-medium tracking-wide uppercase transition-colors duration-150 disabled:opacity-60 lg:h-[4.5rem] lg:text-base',
                selected ? 'border-2 border-accent bg-border-subtle text-accent' : 'bg-border-subtle text-text enabled:active:bg-border lg:enabled:hover:bg-border',
              )}
            >
              <span className="shrink-0 text-text-muted" aria-hidden>
                {m.icon}
              </span>
              <span className="truncate">{m.label}</span>
            </button>
          )
        })}
      </div>

      {method === 'card-reader' ? (
        isPending ? (
          <Skeleton className="h-[5.5rem] w-full rounded" aria-label="Checking card reader" />
        ) : isError && !settings ? (
          <p role="alert" className="text-sm text-text-muted">
            Couldn't check for a card reader.{' '}
            <button type="button" onClick={() => refetch()} className="min-h-11 text-accent underline underline-offset-2">
              Retry
            </button>
          </p>
        ) : (
          <>
            <PayButton
              amount={amount}
              action="Send to reader"
              unavailable={!settings.cardReaderConfigured}
              describedBy={settings.cardReaderConfigured ? undefined : 'no-reader-message'}
            />
            {settings.cardReaderConfigured ? null : (
              <p id="no-reader-message" role="alert" className="text-[15px] leading-6 text-danger">
                You do not have a Card Reader to accept in-store payment. Please contact BakeStreet using the{' '}
                <button type="button" onClick={openSupportChat} className="underline underline-offset-2 transition-colors duration-150 lg:hover:text-accent-hover">
                  Online Chat
                </button>{' '}
                to purchase a Card Reader.
              </p>
            )}
          </>
        )
      ) : method === 'virtual-terminal' ? (
        <VirtualTerminal {...panel} />
      ) : method === 'cash' ? (
        <CashPayment {...panel} />
      ) : method === 'invoice' ? (
        <InvoicePayment {...panel} />
      ) : (
        <OtherPayment {...panel} />
      )}
    </div>
  )
}
