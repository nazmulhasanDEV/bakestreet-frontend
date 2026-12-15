import { useId, useState, type ReactNode } from 'react'
import { CalendarDays, Plus, X } from 'lucide-react'
import { Tip } from '@/components/ui/DetailSection'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { useStores } from '@/components/orders/useOrders'
import { CustomerForm } from '@/components/quick-charge/CustomerForm'
import { draftTotals, type InvoiceDraft, type InvoiceTab, type ShippingForm } from '@/components/invoice/draft'
import { ChargeNow } from '@/components/invoice/ChargeNow'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import type { CreateOrderRequest } from '@/types/itemizedOrders'
import { DELIVERY_PROVIDERS, PICKUP_HOURS, type DeliveryProvider } from '@/types/orders'
import { bakeryDay } from '@/lib/time'

const hourLabel = (hour: number) => `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`
const startHours = Array.from({ length: PICKUP_HOURS.close - PICKUP_HOURS.open }, (_, i) => PICKUP_HOURS.open + i)

export function SectionLabel({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="pb-2 text-[11px] tracking-widest text-text-muted uppercase">
      {children}
    </h2>
  )
}

const control = (error?: string) =>
  cn(
    'peer block h-14 w-full rounded border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 focus:border-accent md:text-sm lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

/** Outlined field whose label sits inside while empty and moves onto the border once filled or focused. */
function FloatField({
  id,
  label,
  required,
  filled,
  error,
  hint,
  children,
}: {
  id: string
  label: string
  required?: boolean
  filled: boolean
  error?: string
  hint?: string
  /** The control; it must carry the `peer` class (see `control`). */
  children: ReactNode
}) {
  return (
    <div>
      <div className="relative">
        {children}
        <label
          htmlFor={id}
          className={cn(
            'pointer-events-none absolute left-2.5 z-10 bg-surface px-1 transition-all duration-150',
            filled
              ? '-top-2 text-[11px] leading-4 text-text-muted'
              : 'top-1/2 -translate-y-1/2 text-sm text-text-muted peer-focus:-top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:leading-4',
            error && 'text-danger',
          )}
        >
          {label}
          {required ? ' *' : ''}
        </label>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 ml-3 text-xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

const describe = (id: string, error?: string) => ({ 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })

interface InvoiceFormProps {
  draft: InvoiceDraft
  update: (fn: (d: InvoiceDraft) => InvoiceDraft) => void
  /** Shown after a submit attempt; cleared field by field as they're fixed. */
  errors: Record<string, string>
  clearError: (key: string) => void
}

export function CustomerSection({ draft, update, errors, clearError }: InvoiceFormProps) {
  const ccId = useId()
  return (
    <section aria-labelledby="customer-heading">
      <SectionLabel id="customer-heading">Customer</SectionLabel>
      <CustomerForm
        value={draft.customer}
        onChange={(customer) => {
          for (const key of Object.keys(customer) as (keyof typeof customer)[]) {
            if (customer[key] !== draft.customer[key]) clearError(key === 'country' ? 'phone' : key)
          }
          clearError('contact')
          update((d) => ({ ...d, customer }))
        }}
        errors={errors}
      />
      {errors.contact ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {errors.contact}
        </p>
      ) : null}
      {draft.ccEmail === null ? (
        <button
          type="button"
          onClick={() => update((d) => ({ ...d, ccEmail: '' }))}
          className="mt-1 flex min-h-11 items-center gap-2 rounded px-1 text-[11px] font-medium tracking-widest text-text-muted uppercase transition-colors duration-150 active:text-text lg:min-h-9 lg:hover:text-text"
        >
          <Plus size={14} /> CC Email
        </button>
      ) : (
        <div className="mt-4 flex items-start gap-2">
          <div className="flex-1">
            <FloatField id={ccId} label="CC Email" filled={Boolean(draft.ccEmail)} error={errors.ccEmail}>
              <input
                id={ccId}
                type="email"
                autoComplete="email"
                autoFocus={!draft.ccEmail}
                value={draft.ccEmail}
                onChange={(e) => {
                  clearError('ccEmail')
                  update((d) => ({ ...d, ccEmail: e.target.value }))
                }}
                {...describe(ccId, errors.ccEmail)}
                className={control(errors.ccEmail)}
              />
            </FloatField>
          </div>
          <button
            type="button"
            onClick={() => {
              clearError('ccEmail')
              update((d) => ({ ...d, ccEmail: null }))
            }}
            aria-label="Remove CC email"
            className="mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
          >
            <X size={18} />
          </button>
        </div>
      )}
    </section>
  )
}

export function ShippingSection({ draft, update, errors, clearError }: InvoiceFormProps) {
  const { data: storesData, isPending: storesPending } = useStores()
  const s = draft.shipping
  const today = bakeryDay()

  function set<K extends keyof ShippingForm>(key: K, value: ShippingForm[K]) {
    clearError(key)
    update((d) => {
      const next = { ...d.shipping, [key]: value }
      // Keep the window at least an hour long.
      if (key === 'startHour' && next.startHour !== null && next.endHour !== null && next.endHour <= next.startHour) next.endHour = null
      return { ...d, shipping: next }
    })
  }

  return (
    <section aria-labelledby="shipping-heading">
      <SectionLabel id="shipping-heading">Shipping</SectionLabel>
      <div className="space-y-6 rounded bg-surface px-4 pt-4 pb-5">
        <fieldset className="flex gap-6">
          <legend className="sr-only">Shipping method</legend>
          {(['pickup', 'delivery'] as const).map((type) => (
            <label key={type} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-text capitalize lg:min-h-9">
              <input type="radio" name="shipping" value={type} checked={s.type === type} onChange={() => set('type', type)} className="size-5 accent-accent" />
              {type}
            </label>
          ))}
        </fieldset>

        <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-1">
            <FloatField id="inv-date" label="Date" required filled={Boolean(s.date)} error={errors.date}>
              <input
                id="inv-date"
                type="date"
                min={today}
                value={s.date}
                onChange={(e) => set('date', e.target.value)}
                {...describe('inv-date', errors.date)}
                className={cn(
                  control(errors.date),
                  'pr-11 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-11 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0',
                  !s.date && 'text-transparent focus:text-text',
                )}
              />
              <CalendarDays size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-text-muted" aria-hidden />
            </FloatField>
          </div>
          <FloatField id="inv-from" label="From" required filled={s.startHour !== null} error={errors.startHour}>
            <select
              id="inv-from"
              value={s.startHour ?? ''}
              onChange={(e) => set('startHour', e.target.value === '' ? null : Number(e.target.value))}
              {...describe('inv-from', errors.startHour)}
              className={control(errors.startHour)}
            >
              <option value="" disabled hidden />
              {startHours.map((h) => (
                <option key={h} value={h}>
                  {hourLabel(h)}
                </option>
              ))}
            </select>
          </FloatField>
          <FloatField id="inv-to" label="To" required filled={s.endHour !== null} error={errors.endHour}>
            <select
              id="inv-to"
              value={s.endHour ?? ''}
              onChange={(e) => set('endHour', e.target.value === '' ? null : Number(e.target.value))}
              {...describe('inv-to', errors.endHour)}
              className={control(errors.endHour)}
            >
              <option value="" disabled hidden />
              {startHours
                .map((h) => h + 1)
                .filter((h) => s.startHour === null || h > s.startHour)
                .map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
            </select>
          </FloatField>
        </div>

        {s.type === 'pickup' ? (
          <FloatField id="inv-location" label="Pickup Location" required filled={Boolean(s.storeId)} error={errors.storeId}>
            <select
              id="inv-location"
              value={s.storeId}
              onChange={(e) => set('storeId', e.target.value)}
              disabled={storesPending && !storesData}
              {...describe('inv-location', errors.storeId)}
              className={cn(control(errors.storeId), 'disabled:opacity-60')}
            >
              <option value="" disabled hidden />
              {(storesData?.stores ?? []).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}, {st.city} {st.zip}
                </option>
              ))}
            </select>
          </FloatField>
        ) : (
          <>
            <FloatField id="inv-address" label="Address" required filled={Boolean(s.address)} error={errors.address}>
              <input
                id="inv-address"
                value={s.address}
                onChange={(e) => set('address', e.target.value)}
                autoComplete="street-address"
                maxLength={200}
                {...describe('inv-address', errors.address)}
                className={control(errors.address)}
              />
            </FloatField>
            <FloatField id="inv-unit" label="Apt, suite or unit (optional)" filled={Boolean(s.unit)}>
              <input id="inv-unit" value={s.unit} onChange={(e) => set('unit', e.target.value)} autoComplete="address-line2" maxLength={50} className={control()} />
            </FloatField>
            <FloatField
              id="inv-instructions"
              label="Delivery Instructions"
              filled={Boolean(s.instructions)}
              hint="e.g. leave with concierge, call me when you arrive, etc."
            >
              <input id="inv-instructions" value={s.instructions} onChange={(e) => set('instructions', e.target.value)} maxLength={300} className={control()} />
            </FloatField>
            <div className="grid grid-cols-2 gap-3">
              <FloatField id="inv-provider" label="Delivery Provider" required filled>
                <select id="inv-provider" value={s.provider} onChange={(e) => set('provider', e.target.value as DeliveryProvider)} className={control()}>
                  {DELIVERY_PROVIDERS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </FloatField>
              <FloatField id="inv-fee" label="Amount" required filled error={errors.fee}>
                <input
                  id="inv-fee"
                  inputMode="decimal"
                  value={s.fee}
                  onChange={(e) => set('fee', e.target.value)}
                  placeholder="0.00"
                  {...describe('inv-fee', errors.fee)}
                  className={cn(control(errors.fee), 'pl-7 placeholder:text-text-faint')}
                />
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base text-text-muted" aria-hidden>
                  $
                </span>
              </FloatField>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

function SummaryRow({ label, value, link, strong }: { label: string; value: string; link?: boolean; strong?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between gap-4 text-[11px] tracking-widest uppercase', strong ? 'text-text' : 'text-text-muted')}>
      {link ? (
        <Tip label={`${label}: coming soon`}>
          <button type="button" aria-disabled="true" className="-mx-1 min-h-11 cursor-default px-1 text-left font-semibold text-accent uppercase lg:min-h-7">
            {label}
          </button>
        </Tip>
      ) : (
        <span className="py-1">{label}</span>
      )}
      <span className="tabular">{value}</span>
    </div>
  )
}

export function PaymentSummary({ draft }: { draft: InvoiceDraft }) {
  const t = draftTotals(draft)
  return (
    <section aria-labelledby="summary-heading">
      <SectionLabel id="summary-heading">Payment Summary</SectionLabel>
      <div className="rounded bg-surface px-4 py-3">
        <SummaryRow label="Subtotal" value={formatMoney(t.subtotal)} />
        <SummaryRow label="Discount" value={`(${formatMoney(t.discount)})`} link />
        <SummaryRow label="Sales Tax" value={formatMoney(t.tax)} link />
        {draft.shipping.type === 'delivery' ? <SummaryRow label="Delivery" value={formatMoney(t.delivery)} /> : null}
        <hr className="my-2 border-border-subtle" />
        <SummaryRow label="Total (USD)" value={formatMoney(t.total)} />
        <hr className="my-2 border-border-subtle" />
        <SummaryRow label="Payment Due" value={formatMoney(t.total)} strong />
      </div>
    </section>
  )
}

const TABS: { value: InvoiceTab; label: string }[] = [
  { value: 'charge', label: 'Charge Now' },
  { value: 'send', label: 'Send Invoice' },
]

/** `onSend` validates the whole form and returns whether it's ready to go. */
export function PaymentTabs({
  draft,
  update,
  onSend,
  charge,
}: {
  draft: InvoiceDraft
  update: InvoiceFormProps['update']
  onSend: () => boolean
  /** Charge Now tab: what's due and how to take it. */
  charge: { amount: number; pending: boolean; error: unknown; onCharge: (payment: CreateOrderRequest['payment']) => void }
}) {
  const [notice, setNotice] = useState<string | null>(null)
  const panelId = useId()
  const send = draft.tab === 'send'
  const actionButton = 'flex h-11 items-center justify-center rounded text-xs font-medium tracking-wide uppercase shadow-sm transition-colors duration-150 lg:h-9'

  return (
    <section aria-label="Payment" className="space-y-4">
      <UnderlineTabs tabs={TABS} value={draft.tab} onChange={(tab) => update((d) => ({ ...d, tab }))} label="Payment options" />
      <div id={panelId} role="tabpanel">
        {send ? (
          <div className="rounded bg-surface px-4 py-4">
            <h3 className="text-sm font-semibold text-text">How it works?</h3>
            <p className="mt-2 text-sm text-text-muted">Customer will be notified via text &amp; email. The order will be confirmed when the customer pays for the order.</p>
          </div>
        ) : (
          <ChargeNow {...charge} />
        )}
      </div>

      {send ? (
        <>
          {notice ? (
            <p role="status" className="rounded bg-info-tint px-4 py-2 text-sm text-text">
              {notice}
            </p>
          ) : null}
          {/* Sticky above the phone tab bar (main's bottom padding clears it); in the flow on desktop. */}
          <div className="sticky bottom-0 z-10 grid grid-cols-2 gap-3 bg-bg py-2 lg:static lg:py-0">
            <Tip label="Save draft: coming soon">
              <button type="button" aria-disabled="true" className={cn(actionButton, 'cursor-default bg-border text-text-muted')}>
                Save Draft
              </button>
            </Tip>
            <button
              type="button"
              onClick={() => {
                setNotice(null)
                if (onSend()) setNotice('Everything is filled in. Sending the invoice is coming soon.')
              }}
              className={cn(actionButton, 'bg-accent text-white active:bg-accent-hover lg:hover:bg-accent-hover')}
            >
              Send Invoice
            </button>
          </div>
        </>
      ) : null}
    </section>
  )
}
