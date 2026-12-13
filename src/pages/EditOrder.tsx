import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Loader2, MessageSquareMore, Pencil, Plus, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ActionButton, ComingSoonButton, Tip } from '@/components/ui/DetailSection'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { CustomerChatDialog } from '@/components/orders/CustomerChatDialog'
import { itemsSubtotal } from '@/components/orders/format'
import { OrderItemLine } from '@/components/orders/OrderItemLine'
import { useOrder, useStores, useUpdateFulfillment } from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { ApiError } from '@/services/http'
import { DELIVERY_FEE_MAX, DELIVERY_PROVIDERS, PICKUP_HOURS, type DeliveryProvider, type Fulfillment, type Order } from '@/types/orders'

// ───────────────────────── Form state ─────────────────────────

interface FulfillmentForm {
  type: Exclude<Fulfillment, 'to-go'>
  date: string
  startHour: number
  endHour: number
  storeId: string
  address: string
  unit: string
  instructions: string
  provider: DeliveryProvider
  /** Dollars as typed, e.g. "12.50". */
  fee: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function formFromOrder(order: Order): FulfillmentForm {
  const start = new Date(order.dueStart)
  const d = order.delivery
  return {
    type: order.delivery ? 'delivery' : 'pickup',
    date: localDay(start),
    startHour: start.getHours(),
    endHour: new Date(order.dueEnd).getHours(),
    storeId: order.store.id,
    address: d?.address ?? '',
    unit: d?.unit ?? '',
    instructions: d?.instructions ?? '',
    provider: d?.provider ?? 'in_house',
    fee: d ? (d.fee / 100).toFixed(2) : '',
  }
}

/** "12.5" → 1250 cents; null if it isn't a money amount. */
function parseFee(value: string): number | null {
  const v = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return null
  return Math.round(Number(v) * 100)
}

/** 9 → "9am", 12 → "12pm" */
function hourLabel(hour: number): string {
  return `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`
}

const startHours = Array.from({ length: PICKUP_HOURS.close - PICKUP_HOURS.open }, (_, i) => PICKUP_HOURS.open + i)

// ───────────────────────── Fields ─────────────────────────

/** Outlined field with the label sitting on the border (as in the design). */
function Outlined({
  id,
  label,
  error,
  hint,
  required = true,
  children,
  className,
}: {
  id: string
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <div className="relative">
        <label htmlFor={id} className="absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4 text-text-muted">
          {label} {required ? <span aria-hidden>*</span> : null}
        </label>
        {children}
      </div>
      {hint && !error ? <p className="mt-1 ml-3 text-xs text-text-muted">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

const control = (error?: string) =>
  cn(
    'block h-14 w-full rounded border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint',
    error ? 'border-danger' : 'border-border',
  )

function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-end justify-between pb-1">
      <h2 className="pb-1.5 text-xs tracking-widest text-text-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}

// ───────────────────────── Page ─────────────────────────

function EditForm({ order }: { order: Order }) {
  const navigate = useNavigate()
  const original = useMemo(() => formFromOrder(order), [order])
  const [form, setForm] = useState<FulfillmentForm>(original)
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({})
  const [discardOpen, setDiscardOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const { data: storesData } = useStores()
  const update = useUpdateFulfillment(order.id)

  const dirty = JSON.stringify(form) !== JSON.stringify(original)
  const serverErrors = update.error instanceof ApiError ? (update.error.fieldErrors ?? {}) : {}
  const errors = { ...serverErrors, ...clientErrors }
  const today = localDay(new Date())

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  function set<K extends keyof FulfillmentForm>(key: K, value: FulfillmentForm[K]) {
    setForm((f) => {
      const next = { ...f, [key]: value }
      // Keep the window at least an hour long.
      if (key === 'startHour' && next.endHour <= next.startHour) next.endHour = next.startHour + 1
      return next
    })
    setClientErrors((e) => ({ ...e, [key]: '' }))
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!form.date) next.date = 'Date is required.'
    else if (form.date < today) next.date = 'Pick today or a later date.'
    if (form.endHour <= form.startHour) next.endHour = 'End time must be after the start time.'
    if (!form.storeId) next.storeId = 'Pick a pickup location.'
    const fee = parseFee(form.fee)
    if (form.type === 'delivery') {
      if (form.address.trim().length < 5) next.address = 'Enter the delivery address.'
      if (fee === null) next.fee = 'Enter an amount, e.g. 12.50.'
      else if (fee > DELIVERY_FEE_MAX) next.fee = `Enter an amount up to $${DELIVERY_FEE_MAX / 100}.`
    }
    setClientErrors(next)
    if (Object.values(next).some(Boolean)) return
    update.mutate(
      {
        type: form.type,
        date: form.date,
        startHour: form.startHour,
        endHour: form.endHour,
        storeId: form.storeId,
        ...(form.type === 'delivery'
          ? {
              delivery: {
                address: form.address.trim(),
                unit: form.unit.trim() || null,
                instructions: form.instructions.trim() || null,
                provider: form.provider,
                fee: fee!,
              },
            }
          : {}),
      },
      { onSuccess: () => navigate(`/orders/${order.id}`) },
    )
  }

  function cancel() {
    if (dirty) setDiscardOpen(true)
    else navigate(`/orders/${order.id}`)
  }

  const subtotal = itemsSubtotal(order)
  const deliveryFee = form.type === 'delivery' ? (parseFee(form.fee) ?? 0) : 0
  const outlineButton =
    'flex h-11 items-center justify-center gap-2 rounded border border-accent/40 bg-surface text-sm font-medium tracking-wide text-accent uppercase aria-disabled:cursor-default lg:h-9'

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-4">
        <div>
          <SectionLabel action={<ActionButton label="Message the customer" icon={<MessageSquareMore size={18} />} onClick={() => setChatOpen(true)} />}>
            <span className="flex items-center gap-2 text-sm tracking-normal text-text normal-case">
              <UserRound size={16} className="text-text-muted" aria-hidden />
              {order.customer.name}
            </span>
          </SectionLabel>
          <ul className="rounded bg-surface py-1" aria-label="Items">
            {order.items.map((item) => (
              <OrderItemLine key={item.id} item={item} action={<ComingSoonButton label={`Edit ${item.name}`} icon={<Pencil size={16} className="text-accent" />} />} />
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Tip label="Add a custom item: coming soon">
            <button type="button" aria-disabled="true" className={outlineButton}>
              <Plus size={16} /> Custom item
            </button>
          </Tip>
          <Tip label="Add a standard item: coming soon">
            <button type="button" aria-disabled="true" className={outlineButton}>
              <Plus size={16} /> Standard item
            </button>
          </Tip>
        </div>
      </div>

      <div className="space-y-4">
        <section aria-labelledby="fulfillment-heading">
          <SectionLabel>
            <span id="fulfillment-heading">Fulfillment</span>
          </SectionLabel>
          <div className="space-y-6 rounded bg-surface px-4 pt-4 pb-5">
            <fieldset className="flex gap-6">
              <legend className="sr-only">Fulfillment type</legend>
              {(['pickup', 'delivery'] as const).map((type) => (
                <label key={type} className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-text capitalize lg:min-h-0">
                  <input
                    type="radio"
                    name="fulfillment"
                    value={type}
                    checked={form.type === type}
                    onChange={() => set('type', type)}
                    className="size-5 accent-accent"
                  />
                  {type}
                </label>
              ))}
            </fieldset>

            <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-[2fr_1fr_1fr]">
              <Outlined id="edit-date" label="Date" error={errors.date} className="col-span-2 sm:col-span-1">
                <input
                  id="edit-date"
                  type="date"
                  min={today}
                  value={form.date}
                  onChange={(e) => set('date', e.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  aria-describedby={errors.date ? 'edit-date-error' : undefined}
                  className={control(errors.date)}
                />
              </Outlined>
              <Outlined id="edit-from" label="From" error={errors.startHour}>
                <select id="edit-from" value={form.startHour} onChange={(e) => set('startHour', Number(e.target.value))} className={control(errors.startHour)}>
                  {startHours.map((h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </Outlined>
              <Outlined id="edit-to" label="To" error={errors.endHour}>
                <select
                  id="edit-to"
                  value={form.endHour}
                  onChange={(e) => set('endHour', Number(e.target.value))}
                  aria-invalid={Boolean(errors.endHour)}
                  aria-describedby={errors.endHour ? 'edit-to-error' : undefined}
                  className={control(errors.endHour)}
                >
                  {startHours
                    .map((h) => h + 1)
                    .filter((h) => h > form.startHour)
                    .map((h) => (
                      <option key={h} value={h}>
                        {hourLabel(h)}
                      </option>
                    ))}
                </select>
              </Outlined>
            </div>

            {form.type === 'pickup' ? (
              <Outlined id="edit-location" label="Pickup Location" error={errors.storeId}>
                <select id="edit-location" value={form.storeId} onChange={(e) => set('storeId', e.target.value)} className={control(errors.storeId)}>
                  {(storesData?.stores ?? [order.store]).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}, {s.city} {s.zip}
                    </option>
                  ))}
                </select>
              </Outlined>
            ) : (
              <>
                <Outlined id="edit-address" label="Address" error={errors.address}>
                  <input
                    id="edit-address"
                    value={form.address}
                    onChange={(e) => set('address', e.target.value)}
                    autoComplete="street-address"
                    maxLength={200}
                    aria-invalid={Boolean(errors.address)}
                    aria-describedby={errors.address ? 'edit-address-error' : undefined}
                    className={control(errors.address)}
                  />
                </Outlined>
                <Outlined id="edit-unit" label="Apt, suite or unit (optional)" required={false} error={errors.unit}>
                  <input id="edit-unit" value={form.unit} onChange={(e) => set('unit', e.target.value)} autoComplete="address-line2" maxLength={50} className={control(errors.unit)} />
                </Outlined>
                <Outlined
                  id="edit-instructions"
                  label="Delivery Instructions"
                  required={false}
                  error={errors.instructions}
                  hint="e.g. leave with concierge, call me when you arrive, etc."
                >
                  <input id="edit-instructions" value={form.instructions} onChange={(e) => set('instructions', e.target.value)} maxLength={300} className={control(errors.instructions)} />
                </Outlined>
                <div className="grid grid-cols-2 gap-3">
                  <Outlined id="edit-provider" label="Delivery Provider" error={errors.provider}>
                    <select id="edit-provider" value={form.provider} onChange={(e) => set('provider', e.target.value as DeliveryProvider)} className={control(errors.provider)}>
                      {DELIVERY_PROVIDERS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </Outlined>
                  <Outlined id="edit-fee" label="Amount" error={errors.fee}>
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-lg text-text-muted" aria-hidden>
                      $
                    </span>
                    <input
                      id="edit-fee"
                      inputMode="decimal"
                      value={form.fee}
                      onChange={(e) => set('fee', e.target.value)}
                      aria-invalid={Boolean(errors.fee)}
                      aria-describedby={errors.fee ? 'edit-fee-error' : undefined}
                      className={cn(control(errors.fee), 'pl-7')}
                    />
                  </Outlined>
                </div>
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="summary-heading">
          <SectionLabel>
            <span id="summary-heading">Payment Summary</span>
          </SectionLabel>
          <div className="space-y-3 rounded bg-surface px-4 py-4 text-xs">
            <Tip label="Sales tax: coming soon">
              <button type="button" aria-disabled="true" className="-mx-2 min-h-11 cursor-default px-2 font-medium tracking-widest text-accent uppercase lg:min-h-0 lg:py-1">
                Sales tax
              </button>
            </Tip>
            <dl className="space-y-1.5">
              {[
                ['Subtotal', subtotal],
                ...(form.type === 'delivery' ? [['Delivery', deliveryFee]] : []),
                ['Tip', order.tip],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between tracking-widest text-text-muted uppercase">
                  <dt>{label}</dt>
                  <dd className="tabular">{formatMoney(value as number)}</dd>
                </div>
              ))}
              <div className="flex justify-between tracking-widest text-text uppercase">
                <dt>Total</dt>
                <dd className="tabular">{formatMoney(subtotal + deliveryFee + order.tip)}</dd>
              </div>
            </dl>
          </div>
        </section>

        {update.isError && !Object.keys(serverErrors).length ? (
          <p role="alert" className="rounded bg-danger-tint px-4 py-2 text-sm text-danger">
            {update.error instanceof ApiError ? update.error.message : "Couldn't save your changes. Please try again."}
          </p>
        ) : null}

        {/* Sticky above the phone tab bar (main's bottom padding clears it); in the flow on desktop. */}
        <div className="sticky bottom-0 z-10 grid grid-cols-2 gap-3 rounded bg-edit py-2 lg:static lg:py-0">
          <button
            type="button"
            onClick={cancel}
            disabled={update.isPending}
            className="h-11 rounded bg-border text-sm font-medium tracking-wide text-text-muted uppercase shadow-sm transition-colors duration-150 active:bg-text-faint/40 disabled:opacity-50 lg:h-9 lg:hover:bg-text-faint/30"
          >
            Cancel changes
          </button>
          <button
            type="submit"
            disabled={update.isPending || !dirty}
            className="flex h-11 items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:opacity-50 lg:h-9 lg:hover:enabled:bg-accent-hover"
          >
            {update.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
            Save changes
          </button>
        </div>
      </div>

      <ResponsiveDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard changes?"
        footer={
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setDiscardOpen(false)} className="h-11">
              Keep editing
            </Button>
            <Button onClick={() => navigate(`/orders/${order.id}`)} className="h-11">
              Discard
            </Button>
          </div>
        }
      >
        <p className="px-6 py-6 text-[15px] text-text-muted">Your changes to this order haven't been saved.</p>
      </ResponsiveDialog>
      <CustomerChatDialog customer={order.customer} thread={{ kind: 'order', id: order.id }} open={chatOpen} onOpenChange={setChatOpen} />
    </form>
  )
}

export function EditOrder() {
  const { id = '' } = useParams()
  const { data, isPending, error, refetch, isRefetching } = useOrder(id)

  let content: ReactNode
  if (isPending) {
    content = (
      <div className="grid gap-6 xl:grid-cols-2" aria-busy="true" aria-label="Loading order">
        <Skeleton className="h-48 w-full rounded" />
        <Skeleton className="h-72 w-full rounded" />
      </div>
    )
  } else if (!data) {
    const missing = error instanceof ApiError && error.status === 404
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{missing ? 'Order not found' : "Couldn't load this order"}</p>
        <div className="mt-4 flex gap-2">
          {missing ? null : (
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          )}
          <Link to="/orders" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
            Back to orders
          </Link>
        </div>
      </div>
    )
  } else if (data.order.status === 'canceled' || data.order.fulfillment === 'to-go') {
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{data.order.status === 'canceled' ? 'Canceled' : 'Togo'} orders can't be edited</p>
        <Link to={`/orders/${data.order.id}`} className="mt-4 inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
          Back to order
        </Link>
      </div>
    )
  } else {
    // Keyed so a refetched order resets the form's starting values.
    content = <EditForm key={data.order.updatedAt} order={data.order} />
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      {/* Edit mode: tint the whole content area, edge to edge. */}
      <div className="-mx-[clamp(1rem,3vw,2.5rem)] -mt-[clamp(1.5rem,4vw,2.5rem)] min-h-full bg-edit px-[clamp(1rem,3vw,2.5rem)] pt-[clamp(1.5rem,4vw,2.5rem)] pb-10">
        <header className="mb-6">
          <h1 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] font-bold text-text">Edit Order</h1>
          <p className="mt-1 text-sm text-text-muted">Make your changes, then click the Save button to update this order</p>
        </header>
        {content}
      </div>
    </Tooltip.Provider>
  )
}
