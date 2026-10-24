import { useId, useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from 'lucide-react'
import { useRefundOrder } from '@/components/orders/useOrders'
import { parseFee } from '@/components/quick-charge/types'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import { REFUND_REASONS, refundableAmount, type Order, type RefundReason } from '@/types/orders'

const box = (focused: boolean, error: boolean) =>
  cn(
    'relative flex h-14 w-full items-center rounded border bg-surface transition-colors duration-150',
    error ? 'border-danger' : focused ? 'border-accent ring-1 ring-accent' : 'border-border lg:hover:border-text-faint',
  )
const floatLabel = (focused: boolean, error: boolean) =>
  cn('pointer-events-none absolute -top-2 left-2.5 bg-surface px-1 text-[11px] leading-4', error ? 'text-danger' : focused ? 'text-accent' : 'text-text-muted')

/** Payment Details → refund icon (completed orders): give back part or all of what was paid. */
export function RefundDialog({ order, open, onOpenChange, onRefunded }: { order: Order; open: boolean; onOpenChange: (open: boolean) => void; onRefunded: (amount: number) => void }) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Refund Payment" className="md:max-w-[660px]">
      {/* Remounted on every open, so it starts clean. */}
      {open ? <RefundForm order={order} onClose={() => onOpenChange(false)} onRefunded={onRefunded} /> : null}
    </ResponsiveDialog>
  )
}

function RefundForm({ order, onClose, onRefunded }: { order: Order; onClose: () => void; onRefunded: (amount: number) => void }) {
  const id = useId()
  const refund = useRefundOrder(order.id)
  const left = refundableAmount(order)
  const [kind, setKind] = useState<'partial' | 'full'>('partial')
  const [amountText, setAmountText] = useState('')
  const [reason, setReason] = useState<RefundReason | null>(null)
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)
  const [focus, setFocus] = useState<'amount' | 'note' | null>(null)
  const [reasonOpen, setReasonOpen] = useState(false)

  const cents = kind === 'full' ? left : parseFee(amountText)
  const amountError =
    kind === 'full'
      ? null
      : !amountText.trim()
        ? 'Enter an amount to refund.'
        : cents === null || cents === 0
          ? 'Enter an amount, e.g. 5.00.'
          : cents > left
            ? `You can refund up to ${formatMoney(left)}.`
            : null
  const reasonError = reason ? null : 'Choose a refund reason.'
  const serverError = refund.error instanceof ApiError ? refund.error.message : refund.error ? "Couldn't refund. Try again." : null

  if (left <= 0) {
    return <p className="px-6 py-8 text-[15px] text-text-muted">This order has been fully refunded.</p>
  }

  function submit() {
    setTouched(true)
    if (amountError || reasonError || cents === null) return
    refund.mutate(
      { amount: cents, reason: reason!, note: note.trim() },
      {
        onSuccess: () => {
          onRefunded(cents)
          onClose()
        },
      },
    )
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="space-y-7 px-6 pt-5 pb-6">
        <fieldset>
          <legend className="sr-only">Refund type</legend>
          <div className="flex flex-wrap gap-x-5">
            {(
              [
                ['partial', 'Partial Refund'],
                ['full', 'Full Refund'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base text-text">
                <input
                  type="radio"
                  name={`${id}-kind`}
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                  className="size-5 cursor-pointer accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-x-7 gap-y-6 sm:grid-cols-[minmax(0,11.5rem)_minmax(0,1fr)]">
          <div>
            <div className={box(focus === 'amount', touched && Boolean(amountError))}>
              <span className={cn('pl-3.5 text-xl', kind === 'full' ? 'text-text-faint' : 'text-text-muted')} aria-hidden>
                $
              </span>
              <input
                id={`${id}-amount`}
                inputMode="decimal"
                value={kind === 'full' ? (left / 100).toFixed(2) : amountText}
                readOnly={kind === 'full'}
                aria-readonly={kind === 'full'}
                aria-invalid={touched && Boolean(amountError)}
                aria-describedby={touched && amountError ? `${id}-amount-error` : `${id}-amount-hint`}
                onChange={(e) => setAmountText(e.target.value)}
                onFocus={() => setFocus('amount')}
                onBlur={() => setFocus(null)}
                className={cn('h-full min-w-0 flex-1 bg-transparent px-2.5 text-base outline-none tabular', kind === 'full' ? 'text-text-faint' : 'text-text')}
              />
              <label htmlFor={`${id}-amount`} className={floatLabel(focus === 'amount', touched && Boolean(amountError))}>
                Amount *
              </label>
            </div>
            {touched && amountError ? (
              <p id={`${id}-amount-error`} className="mt-1 px-3.5 text-xs text-danger">
                {amountError}
              </p>
            ) : (
              <p id={`${id}-amount-hint`} className="mt-1 px-3.5 text-xs text-text-muted">
                Up to {formatMoney(left)}
              </p>
            )}
          </div>

          <div>
            <DropdownMenu.Root open={reasonOpen} onOpenChange={setReasonOpen}>
              <DropdownMenu.Trigger
                id={`${id}-reason`}
                aria-label={`Refund reason${reason ? `: ${REFUND_REASONS.find((r) => r.value === reason)!.label}` : ''}`}
                aria-invalid={touched && Boolean(reasonError)}
                className={cn(box(reasonOpen, touched && Boolean(reasonError)), 'px-3.5 text-left outline-none focus-visible:border-accent')}
              >
                {reason ? (
                  <>
                    <span className="min-w-0 flex-1 truncate text-base text-text">{REFUND_REASONS.find((r) => r.value === reason)!.label}</span>
                    <span className={floatLabel(reasonOpen, touched && Boolean(reasonError))} aria-hidden>
                      Refund Reason *
                    </span>
                  </>
                ) : reasonOpen ? (
                  <>
                    <span className="flex-1" />
                    <span className={floatLabel(true, false)} aria-hidden>
                      Refund Reason *
                    </span>
                  </>
                ) : (
                  <span className={cn('flex-1 text-base', touched && reasonError ? 'text-danger' : 'text-text-muted')}>Refund Reason *</span>
                )}
                <ChevronDown size={18} className={cn('shrink-0 text-text-muted transition-transform duration-200', reasonOpen && 'rotate-180')} aria-hidden />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={4}
                  collisionPadding={8}
                  className="z-[70] w-[var(--radix-dropdown-menu-trigger-width)] rounded bg-surface py-2 shadow-lg"
                >
                  <DropdownMenu.RadioGroup value={reason ?? ''} onValueChange={(v) => setReason(v as RefundReason)}>
                    {REFUND_REASONS.map((r) => (
                      <DropdownMenu.RadioItem
                        key={r.value}
                        value={r.value}
                        className="flex min-h-11 cursor-pointer items-center px-4 text-base text-text outline-none data-[highlighted]:bg-black/5 data-[state=checked]:bg-accent-tint lg:min-h-10"
                      >
                        {r.label}
                      </DropdownMenu.RadioItem>
                    ))}
                  </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            {touched && reasonError ? <p className="mt-1 px-3.5 text-xs text-danger">{reasonError}</p> : null}
          </div>
        </div>

        <div className={cn(box(focus === 'note', false), 'h-auto items-start')}>
          <label htmlFor={`${id}-note`} className="sr-only">
            Note
          </label>
          <textarea
            id={`${id}-note`}
            rows={3}
            maxLength={500}
            placeholder="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onFocus={() => setFocus('note')}
            onBlur={() => setFocus(null)}
            className="block w-full resize-none bg-transparent px-3.5 py-3.5 text-base text-text outline-none placeholder:text-text-muted"
          />
        </div>

        {serverError ? (
          <p role="alert" className="text-sm text-danger">
            {serverError}
          </p>
        ) : null}
      </div>

      <div className="border-t border-border-subtle p-3">
        <button
          type="submit"
          disabled={refund.isPending}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 enabled:active:bg-accent-hover disabled:opacity-70 lg:enabled:hover:bg-accent-hover"
        >
          {refund.isPending ? 'Refunding…' : cents && !amountError ? `Refund ${formatMoney(cents)}` : 'Refund'}
        </button>
      </div>
    </form>
  )
}
