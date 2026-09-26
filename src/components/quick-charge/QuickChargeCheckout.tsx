import { useEffect, useId, useState, type ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ArrowLeft, Banknote, CalendarDays, ChevronDown, CircleCheck, Plus, UserRound } from 'lucide-react'
import { Tip } from '@/components/ui/DetailSection'
import { MonthCalendar } from '@/components/ui/MonthCalendar'
import { Skeleton } from '@/components/ui/Skeleton'
import { useStores } from '@/components/orders/useOrders'
import { CustomerForm } from '@/components/quick-charge/CustomerForm'
import { PaymentStep } from '@/components/quick-charge/PaymentStep'
import {
  customerErrors,
  phoneDisplay,
  phoneE164,
  MAX_DELIVERY_FEE,
  parseFee,
  type CheckoutFulfillment,
  type CheckoutStep,
  type CustomerChoice,
  type DeliveryChoice,
  type PickupChoice,
} from '@/components/quick-charge/types'
import { cn } from '@/lib/cn'
import { SALES_TAX_RATE, type QuickChargeRequest, type QuickChargeResponse } from '@/types/quickCharge'
import { formatMoney } from '@/lib/money'
import { dayKeyOf } from '@/lib/time'


const FULFILLMENT_LABELS: Record<CheckoutFulfillment, string> = { pickup: 'Pickup', delivery: 'Delivery', 'to-go': 'Togo' }

function SummaryRow({ label, value, link, strong }: { label: string; value?: string; link?: boolean; strong?: boolean }) {
  const text = link ? (
    <Tip label={`${label.replace('+ ', '')}: coming soon`}>
      <button type="button" aria-disabled="true" className="-mx-1 min-h-11 cursor-default px-1 text-left font-semibold tracking-widest text-accent uppercase lg:min-h-0">
        {label}
      </button>
    </Tip>
  ) : (
    <span className={cn(strong && 'text-text')}>{label}</span>
  )
  return (
    <div className="flex items-center justify-between gap-4 py-1 text-xs tracking-widest uppercase">
      {text}
      {value ? <span className={cn('tabular', strong ? 'text-text' : 'text-text-muted')}>{value}</span> : null}
    </div>
  )
}

const inputClass = (error?: string) =>
  cn(
    'block h-12 w-full rounded border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent md:text-sm lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

/** Input whose label reads as its placeholder (as in the design) but stays a real label for screen readers. */
function TextInput({
  id,
  label,
  value,
  onChange,
  required,
  error,
  hint,
  autoComplete,
  maxLength,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  error?: string
  hint?: string
  autoComplete?: string
  maxLength?: number
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={required ? `${label} *` : label}
        required={required}
        autoComplete={autoComplete}
        maxLength={maxLength}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={inputClass(error)}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 ml-3 text-[11px] text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

const STEPS: { id: 'fulfillment' | 'customer' | 'payment'; label: string; icon: ReactNode }[] = [
  { id: 'fulfillment', label: 'Fulfillment', icon: <CalendarDays size={20} /> },
  { id: 'customer', label: 'Customer', icon: <UserRound size={20} /> },
  { id: 'payment', label: 'Payment', icon: <Banknote size={20} /> },
]

interface QuickChargeCheckoutProps {
  cents: number
  fulfillment: CheckoutFulfillment
  onFulfillmentChange: (value: CheckoutFulfillment) => void
  pickup: PickupChoice
  onPickupChange: (pickup: PickupChoice) => void
  delivery: DeliveryChoice
  onDeliveryChange: (delivery: DeliveryChoice) => void
  step: CheckoutStep
  onStepChange: (step: CheckoutStep) => void
  customer: CustomerChoice
  onCustomerChange: (customer: CustomerChoice) => void
  /** Leave the checkout (back to the amount). */
  onBack: () => void
  onPaid: (result: QuickChargeResponse) => void
}

/** A white card whose title row collapses its body. */
function StepCard({
  title,
  children,
  open: controlledOpen,
  onOpenChange,
  summary,
}: {
  title: string
  children: ReactNode
  /** Controlled open state (optional). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Shown under the title while collapsed, e.g. the entered address. */
  summary?: string
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(true)
  const open = controlledOpen ?? uncontrolledOpen
  const setOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(open) : next
    if (onOpenChange) onOpenChange(value)
    else setUncontrolledOpen(value)
  }
  const id = useId()
  return (
    <section aria-labelledby={id} className="rounded bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between px-4 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
      >
        <span>
          <h3 id={id} className="text-[15px] font-semibold text-text">
            {title}
          </h3>
          {!open && summary ? <span className="block text-sm text-text-muted">{summary}</span> : null}
        </span>
        <ChevronDown size={18} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? <div className="px-4 pb-4">{children}</div> : null}
    </section>
  )
}

/** Quick Charge checkout, step 1 of 3. Full-screen: it replaces the app's sidebar and header. */
export function QuickChargeCheckout({
  cents,
  fulfillment,
  onFulfillmentChange,
  pickup,
  onPickupChange,
  delivery,
  onDeliveryChange,
  step,
  onStepChange,
  customer,
  onCustomerChange,
  onBack,
  onPaid,
}: QuickChargeCheckoutProps) {
  const [customerFieldErrors, setCustomerFieldErrors] = useState<Record<string, string>>({})
  const stores = useStores().data?.stores
  const customerName = [customer.firstName, customer.lastName].map((v) => v.trim()).filter(Boolean).join(' ')
  const [detailsOpen, setDetailsOpen] = useState(delivery.address.trim().length < 5)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // To-go needs nothing else, so its choices stay open; Pickup/Delivery collapse to make room for their details.
  const [open, setOpen] = useState(fulfillment === 'to-go')
  const { data: storesData, isPending: storesPending, isError: storesError, refetch: refetchStores } = useStores()
  const today = dayKeyOf(new Date())
  const [notice, setNotice] = useState<string | null>(null)
  const tax = Math.round(cents * SALES_TAX_RATE)
  // Delivery is charged on top; sales tax stays on the items only.
  const deliveryFee = fulfillment === 'delivery' ? (parseFee(delivery.fee) ?? 0) : 0
  const total = cents + tax + deliveryFee

  function setDelivery<K extends keyof DeliveryChoice>(key: K, value: DeliveryChoice[K]) {
    onDeliveryChange({ ...delivery, [key]: value })
    setFieldErrors((e) => ({ ...e, [key]: '' }))
    setNotice(null)
  }

  function deliveryErrors(): Record<string, string> {
    const errors: Record<string, string> = {}
    if (delivery.address.trim().length < 5) errors.address = 'Enter the delivery address.'
    if (!delivery.date) errors.date = 'Select a delivery date.'
    const fee = parseFee(delivery.fee)
    if (fee === null) errors.fee = 'Enter a delivery fee, e.g. 12.50.'
    else if (fee > MAX_DELIVERY_FEE) errors.fee = `Enter a fee up to $${MAX_DELIVERY_FEE / 100}.`
    return errors
  }

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 3500)
    return () => window.clearTimeout(id)
  }, [notice])

  function continueToCustomer() {
    if (fulfillment === 'pickup') {
      if (!pickup.storeId) return setNotice('Select a pickup location.')
      if (!pickup.date) return setNotice('Select a pickup date.')
    }
    if (fulfillment === 'delivery') {
      const errors = deliveryErrors()
      setFieldErrors(errors)
      const first = Object.values(errors)[0]
      if (first) {
        if (errors.address) setDetailsOpen(true)
        return setNotice(first)
      }
    }
    setNotice(null)
    onStepChange('customer')
  }

  function continueToPayment() {
    const errors = customerErrors(customer)
    setCustomerFieldErrors(errors)
    // Field messages sit under each field; the line under CONTINUE just points to them.
    if (Object.keys(errors).length > 0) return setNotice('Check the highlighted fields.')
    setNotice(null)
    onStepChange('payment')
  }

  const dateLabel = (day: string | null) =>
    day ? new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${day}T00:00`)) : ''
  const fulfillmentDetail =
    fulfillment === 'pickup'
      ? [stores?.find((st) => st.id === pickup.storeId)?.name, dateLabel(pickup.date)].filter(Boolean).join(' · ')
      : fulfillment === 'delivery'
        ? [[delivery.address, delivery.unit].filter((v) => v.trim()).join(', '), dateLabel(delivery.date)].filter(Boolean).join(' · ')
        : ''

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="fixed inset-0 z-40 flex flex-col bg-bg pt-[env(safe-area-inset-top)]" role="region" aria-label="Quick Charge checkout">
        <nav className="flex h-16 shrink-0 items-stretch gap-1 overflow-x-auto bg-border-subtle pr-2 md:h-[72px]" aria-label="Checkout steps">
          <button
            type="button"
            onClick={() => (step === 'payment' ? onStepChange('customer') : step === 'customer' ? onStepChange('fulfillment') : onBack())}
            aria-label={step === 'payment' ? 'Back to customer' : step === 'customer' ? 'Back to fulfillment' : 'Back to amount'}
            className="flex w-12 shrink-0 items-center justify-center text-text-muted transition-colors duration-150 active:bg-black/10 md:w-14 lg:hover:bg-black/5 lg:hover:text-text"
          >
            <ArrowLeft size={22} />
          </button>
          <ol className="flex">
            {STEPS.map((item, i) => {
              const currentIndex = STEPS.findIndex((st) => st.id === step)
              const current = i === currentIndex
              const done = i < currentIndex
              const label = (
                <span className="flex items-center gap-2.5 text-sm font-medium tracking-wide uppercase">
                  {item.icon}
                  <span className={cn(!current && 'hidden sm:inline')}>{item.label}</span>
                </span>
              )
              return (
                <li key={item.id} className="flex">
                  {current ? (
                    <span aria-current="step" className="relative flex items-center px-4 text-accent md:px-4">
                      {label}
                      <span className="absolute inset-x-0 bottom-0 h-0.5 bg-accent" aria-hidden />
                    </span>
                  ) : done ? (
                    // Completed steps can be revisited.
                    <button
                      type="button"
                      onClick={() => onStepChange(item.id as CheckoutStep)}
                      aria-label={`Go to ${item.label} step`}
                      className="flex min-w-11 items-center justify-center px-3 text-text-muted transition-colors duration-150 active:bg-black/10 md:px-4 lg:hover:bg-black/5 lg:hover:text-text"
                    >
                      {label}
                    </button>
                  ) : (
                    <Tip label={`${item.label}: ${item.id === 'payment' ? 'coming soon' : 'complete the current step first'}`}>
                      <span aria-disabled="true" aria-label={`${item.label} (not available yet)`} className="flex min-w-11 items-center justify-center px-3 text-text-muted md:px-4">
                        {label}
                      </span>
                    </Tip>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto px-[clamp(1rem,3vw,2.5rem)] pt-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:pt-5 md:pb-10">
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(18rem,2fr)_5fr] lg:gap-8">
            <div className="space-y-4">
            {step !== 'fulfillment' ? (
              <section aria-label="Fulfillment summary" className="rounded bg-surface px-3 py-3">
                <p className="text-base font-semibold text-text">{FULFILLMENT_LABELS[fulfillment]}</p>
                {fulfillmentDetail ? <p className="mt-0.5 text-sm text-text-muted">{fulfillmentDetail}</p> : null}
              </section>
            ) : null}
            {step === 'payment' ? (
              customerName || customer.phone ? (
                <button
                  type="button"
                  onClick={() => onStepChange('customer')}
                  aria-label={`Edit customer: ${customerName || phoneDisplay(customer)}`}
                  className="block w-full rounded bg-surface px-3 py-3 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
                >
                  <span className="block text-base font-semibold text-text">{customerName || 'Customer'}</span>
                  {customer.phone ? <span className="block text-sm text-text-muted">{phoneDisplay(customer)}</span> : null}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStepChange('customer')}
                  className="flex min-h-11 w-full items-center gap-2 rounded bg-surface px-3 py-2 text-sm font-semibold tracking-wide text-accent uppercase transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
                >
                  <Plus size={18} aria-hidden /> Customer
                </button>
              )
            ) : null}
            <section aria-label="Order summary" className="rounded bg-surface px-3 py-2 text-text-muted">
              <SummaryRow label="Subtotal" value={formatMoney(cents)} />
              <SummaryRow label="Discount" value={`(${formatMoney(0)})`} link />
              <SummaryRow label="Sales tax" value={formatMoney(tax)} link />
              {deliveryFee > 0 ? <SummaryRow label="Delivery" value={formatMoney(deliveryFee)} /> : null}
              <hr className="my-2 border-border-subtle" />
              <SummaryRow label="Total (USD)" value={formatMoney(total)} />
              <SummaryRow label="+ Deposit" link />
              <hr className="my-2 border-border-subtle" />
              <SummaryRow label="Payment due" value={formatMoney(total)} strong />
            </section>
            </div>

            <div className="space-y-4 lg:pt-4">
              {step === 'payment' ? (
                <PaymentStep
                  amount={total}
                  canInvoice={Boolean(customerName) && phoneE164(customer) !== null}
                  onPaid={onPaid}
                  buildRequest={(payment): QuickChargeRequest => ({
                    subtotal: cents,
                    fulfillment:
                      fulfillment === 'pickup'
                        ? { type: 'pickup', storeId: pickup.storeId ?? '', date: pickup.date ?? '' }
                        : fulfillment === 'delivery'
                          ? {
                              type: 'delivery',
                              date: delivery.date ?? '',
                              address: delivery.address.trim(),
                              unit: delivery.unit.trim() || null,
                              instructions: delivery.instructions.trim() || null,
                              fee: parseFee(delivery.fee) ?? 0,
                            }
                          : { type: 'to-go' },
                    customer:
                      customerName || customer.phone || customer.email.trim()
                        ? { phone: phoneE164(customer) ?? '', firstName: customer.firstName, lastName: customer.lastName, email: customer.email }
                        : null,
                    payment,
                  })}
                />
              ) : step === 'customer' ? (
                <CustomerForm
                  value={customer}
                  onChange={(next) => {
                    onCustomerChange(next)
                    setCustomerFieldErrors({})
                    setNotice(null)
                  }}
                  errors={customerFieldErrors}
                />
              ) : (
              <>
              <section aria-labelledby="checkout-fulfillment" className="rounded bg-surface">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpen((v) => !v)}
                  className="flex min-h-14 w-full items-center gap-2 px-4 text-left transition-colors duration-150 active:bg-black/5 lg:hover:bg-bg"
                >
                  <CircleCheck size={20} className="shrink-0 fill-success text-surface" aria-hidden />
                  <span id="checkout-fulfillment" className="text-xs tracking-widest text-text-muted uppercase">
                    Fulfillment
                  </span>
                  <span className="h-4 w-px bg-border" aria-hidden />
                  <span className="flex-1 text-base text-text">{FULFILLMENT_LABELS[fulfillment]}</span>
                  <ChevronDown size={18} className={cn('text-text-muted transition-transform duration-200', open && 'rotate-180')} aria-hidden />
                </button>
                {open ? (
                  <div role="radiogroup" aria-labelledby="checkout-fulfillment" className="grid grid-cols-3 gap-3 px-4 pb-4 sm:flex sm:gap-4">
                    {(['pickup', 'delivery', 'to-go'] as const).map((value) => {
                      const selected = fulfillment === value
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            onFulfillmentChange(value)
                            setNotice(null)
                            if (value !== 'to-go') setOpen(false)
                          }}
                          className={cn(
                            'flex h-16 items-center justify-center rounded text-sm font-medium tracking-wide uppercase transition-colors duration-150 sm:h-[4.75rem] sm:w-36 sm:text-base',
                            selected
                              ? 'border-2 border-accent bg-border-subtle text-accent'
                              : 'bg-border-subtle text-text active:bg-border lg:hover:bg-border',
                          )}
                        >
                          {value === 'to-go' ? 'To-go' : value}
                        </button>
                      )
                    })}
                  </div>
                ) : null}
              </section>

              {fulfillment === 'pickup' ? (
                <>
                  <StepCard title="Select Pickup Location">
                    {storesPending ? (
                      <div className="flex gap-4" aria-busy="true" aria-label="Loading locations">
                        <Skeleton className="h-[90px] w-32 rounded" />
                        <Skeleton className="h-[90px] w-32 rounded" />
                      </div>
                    ) : storesError && !storesData ? (
                      <p role="alert" className="text-sm text-text-muted">
                        Couldn't load pickup locations.{' '}
                        <button type="button" onClick={() => refetchStores()} className="min-h-11 text-accent underline underline-offset-2">
                          Retry
                        </button>
                      </p>
                    ) : (
                      <div role="radiogroup" aria-label="Pickup location" className="grid grid-cols-2 gap-3 sm:flex sm:gap-4">
                        {storesData.stores.map((store) => {
                          const selected = pickup.storeId === store.id
                          return (
                            <button
                              key={store.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => {
                                onPickupChange({ ...pickup, storeId: store.id })
                                setNotice(null)
                              }}
                              className={cn(
                                'flex min-h-[90px] flex-col items-center justify-center rounded px-2 py-2 text-center transition-colors duration-150 sm:w-36',
                                selected
                                  ? 'border-2 border-accent bg-border-subtle text-accent'
                                  : 'bg-border-subtle text-text active:bg-border lg:hover:bg-border',
                              )}
                            >
                              <span className="text-[15px] leading-6 uppercase">{store.name}</span>
                              <span className="mt-0.5 text-xs">{store.city}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </StepCard>
                  <StepCard title="Select Pickup Date">
                    <MonthCalendar
                      label="Pickup date"
                      value={pickup.date}
                      min={today}
                      onChange={(date) => {
                        onPickupChange({ ...pickup, date })
                        setNotice(null)
                      }}
                    />
                  </StepCard>
                </>
              ) : null}

              {fulfillment === 'delivery' ? (
                <>
                  <StepCard
                    title="Select Delivery Details"
                    open={detailsOpen}
                    onOpenChange={setDetailsOpen}
                    summary={[delivery.address, delivery.unit].filter((v) => v.trim()).join(', ')}
                  >
                    <div className="space-y-3">
                      <TextInput id="qc-address" label="Address" required value={delivery.address} onChange={(v) => setDelivery('address', v)} error={fieldErrors.address} autoComplete="street-address" maxLength={200} />
                      <TextInput id="qc-unit" label="Apt, suite or unit (optional)" value={delivery.unit} onChange={(v) => setDelivery('unit', v)} autoComplete="address-line2" maxLength={50} />
                      <TextInput
                        id="qc-instructions"
                        label="Instructions (optional)"
                        value={delivery.instructions}
                        onChange={(v) => setDelivery('instructions', v)}
                        hint="Instructions for delivery driver"
                        maxLength={300}
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            if (delivery.address.trim().length < 5) {
                              setFieldErrors((e) => ({ ...e, address: 'Enter the delivery address.' }))
                              return
                            }
                            setDetailsOpen(false)
                          }}
                          className="h-11 rounded bg-accent px-3 text-xs font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:h-8 lg:hover:bg-accent-hover"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  </StepCard>
                  <StepCard title="Select Delivery Date">
                    <MonthCalendar label="Delivery date" value={delivery.date} min={today} onChange={(date) => setDelivery('date', date)} />
                    {fieldErrors.date ? <p className="mt-1 text-xs text-danger">{fieldErrors.date}</p> : null}
                  </StepCard>
                  <StepCard title="Select Delivery Fee">
                    <div className="relative pt-2">
                      <label htmlFor="qc-fee" className="absolute top-0 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
                        Delivery fee <span aria-hidden>*</span>
                      </label>
                      <span className="pointer-events-none absolute top-1/2 left-3 mt-1 -translate-y-1/2 text-base text-text" aria-hidden>
                        $
                      </span>
                      <input
                        id="qc-fee"
                        inputMode="decimal"
                        value={delivery.fee}
                        onChange={(e) => setDelivery('fee', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.fee)}
                        aria-describedby={fieldErrors.fee ? 'qc-fee-error' : undefined}
                        className={cn(inputClass(fieldErrors.fee), 'pl-7')}
                      />
                    </div>
                    {fieldErrors.fee ? (
                      <p id="qc-fee-error" className="mt-1 text-xs text-danger">
                        {fieldErrors.fee}
                      </p>
                    ) : null}
                  </StepCard>
                </>
              ) : null}

              </>
              )}

              {step === 'payment' ? null : (
              <div className="fixed inset-x-0 bottom-0 bg-bg px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] md:static md:bg-transparent md:p-0">
                <button
                  type="button"
                  onClick={step === 'customer' ? continueToPayment : continueToCustomer}
                  className="h-12 w-full rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-md transition-colors duration-150 active:bg-accent-hover md:h-10 lg:hover:bg-accent-hover"
                >
                  Continue
                </button>
                <p role="status" className="min-h-5 pt-2 text-center text-sm text-danger">
                  {notice}
                </p>
              </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Tooltip.Provider>
  )
}
