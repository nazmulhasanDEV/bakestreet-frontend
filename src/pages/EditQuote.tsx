import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CalendarClock, Loader2, MessageSquareMore, Pencil, Plus, UserRound } from 'lucide-react'
import { CustomItemScreen } from '@/components/invoice/CustomItemScreen'
import { CUSTOM_ITEM_ID, EMPTY_NOTES, newLineId, type InvoiceLine } from '@/components/invoice/draft'
import { ItemOptions } from '@/components/invoice/ItemOptions'
import { ItemPicker } from '@/components/invoice/ItemPicker'
import { asOrderItem, lineOf } from '@/components/invoice/lineItem'
import { useItemTypes } from '@/components/invoice/useCatalog'
import { CustomerChatDialog } from '@/components/orders/CustomerChatDialog'
import { OrderItemLine } from '@/components/orders/OrderItemLine'
import { useQuoteSaved } from '@/components/quotes/useQuotes'
import { Button } from '@/components/ui/Button'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { DateField } from '@/components/ui/DateField'
import { SelectField } from '@/components/ui/SelectField'
import { Skeleton } from '@/components/ui/Skeleton'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/cn'
import { bakeryDay } from '@/lib/time'
import { ApiError } from '@/services/http'
import { quoteService } from '@/services/quoteService'
import { needsOptions, type CatalogItem } from '@/types/catalog'
import type { QuotedItem, QuoteRequest, UpdateQuoteRequest } from '@/types/quotes'

/** An item on the page: as quoted (`item`), or added / changed here (`line`, priced by the server on Send). */
interface Row {
  key: string
  item?: QuotedItem
  line?: InvoiceLine
}

type Screen = { kind: 'picker'; categoryId: string | null } | { kind: 'options'; itemId: string } | { kind: 'custom' } | { kind: 'edit'; key: string }

const pad = (n: number) => String(n).padStart(2, '0')
/** "2026-12-26T09:21" in this browser's time, for <input type="datetime-local">. */
function localInput(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** A row as PATCH /api/quotes/:id takes it. */
function requestLine(row: Row): NonNullable<UpdateQuoteRequest['lines']>[number] {
  const id = row.item ? { quoteItemId: row.item.id } : {}
  if (!row.line) return { quoteItemId: row.item!.id, keep: true, quantity: row.item!.quantity }
  const l = row.line
  return {
    ...id,
    itemId: l.itemId,
    quantity: l.quantity,
    options: l.options.map((o) => ({ groupId: o.groupId, groupName: o.groupName, part: o.part, choiceId: o.choiceId, name: o.name, price: o.price })),
    notes: l.notes,
    photoIds: l.photos.map((p) => p.id),
    photos: l.photos,
    photoSurcharge: l.photoSurcharge,
    taxable: l.taxable,
    ...(l.custom ? { custom: { name: l.name, price: l.custom.price, tags: l.custom.tags, variants: l.options.map((o) => ({ name: o.groupName, value: o.name, amount: o.price })) } } : {}),
  }
}

function SectionLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-end justify-between pb-1">
      <h2 className="pb-1.5 text-xs tracking-widest text-text-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}

/** Outlined field with its label on the border. */
function Outlined({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <div className="relative">
        <label htmlFor={id} className={cn('absolute -top-2 left-2.5 z-10 bg-surface px-1 text-[11px] leading-4', error ? 'text-danger' : 'text-text-muted')}>
          {label} <span aria-hidden>*</span>
        </label>
        {children}
      </div>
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
    'block h-14 w-full rounded border bg-surface pr-11 pl-3.5 text-base text-text outline-none transition-colors duration-150 focus:border-accent lg:hover:border-text-faint [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-11 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0',
    error ? 'border-danger' : 'border-border',
  )

function EditForm({ quote }: { quote: QuoteRequest }) {
  const sent = quote.quote!
  const navigate = useNavigate()
  const saved = useQuoteSaved(quote.id)
  const types = useItemTypes()
  const [rows, setRows] = useState<Row[]>(() => sent.items.map((item) => ({ key: item.id, item })))
  const [date, setDate] = useState(() => bakeryDay(quote.eventDate))
  const [delivery, setDelivery] = useState(sent.delivery)
  const [collectTax, setCollectTax] = useState(sent.collectTax ?? false)
  const [expires, setExpires] = useState(() => localInput(sent.expiresAt))
  const [screen, setScreen] = useState<Screen | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const send = useMutation({
    mutationFn: (body: UpdateQuoteRequest) => quoteService.update(quote.id, body),
    onSuccess: (r) => {
      saved(r)
      navigate(`/quotes/${quote.id}`)
    },
  })

  const today = bakeryDay()
  const errors = {
    items: rows.length ? undefined : 'Add at least one item.',
    date: !date ? 'Choose a date.' : date < today ? 'Pick today or a later date.' : undefined,
    expires: !expires ? 'Choose when the quote expires.' : new Date(expires) <= new Date() ? 'Pick a time in the future.' : undefined,
  }
  const shown: Partial<typeof errors> = touched ? errors : {}
  const editing = screen?.kind === 'edit' ? rows.find((r) => r.key === screen.key) : undefined
  const editLine = editing ? (editing.line ?? lineOf(editing.item!, types.data?.types ?? [])) : undefined

  function addLine(line: Omit<InvoiceLine, 'id'>) {
    setRows((all) => [...all, { key: newLineId(), line: { ...line, id: newLineId() } }])
    setScreen(null)
  }

  function pick(item: CatalogItem) {
    if (needsOptions(item)) return setScreen({ kind: 'options', itemId: item.id })
    const options = item.optionGroups.map((g) => {
      const c = g.choices[0]!
      return { groupId: g.id, groupName: g.name, choiceId: c.id, name: c.name, price: c.price }
    })
    addLine({ itemId: item.id, name: item.name, imageUrl: item.imageUrl, quantity: 1, options, notes: EMPTY_NOTES, photos: [], taxable: item.taxable })
  }

  function replace(changed: Omit<InvoiceLine, 'id'>) {
    // Without a photo of its own the item keeps the picture it was quoted with (the server does the same).
    const imageUrl = changed.imageUrl ?? editing?.item?.imageUrl ?? null
    setRows((all) => all.map((r) => (r.key === editing?.key ? { ...r, line: { ...changed, imageUrl, id: editLine!.id } } : r)))
    setScreen(null)
  }

  function remove() {
    setRows((all) => all.filter((r) => r.key !== editing?.key))
    setScreen(null)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (errors.items || errors.date || errors.expires) return
    send.mutate({ lines: rows.map(requestLine), eventDate: date, delivery, collectTax, expiresAt: new Date(expires).toISOString() })
  }

  const outlineButton =
    'flex h-11 items-center justify-center gap-2 rounded border border-accent/40 bg-surface text-sm font-medium tracking-wide text-accent uppercase transition-colors duration-150 active:bg-accent-tint lg:h-9 lg:hover:bg-accent-tint'

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-6 xl:grid-cols-2">
      <div className="space-y-4">
        <div>
          <SectionLabel
            action={
              <Tip label="Chat with customer">
                <button type="button" onClick={() => setChatOpen(true)} aria-label={`Chat with ${quote.customer.name}`} className={iconButton}>
                  <MessageSquareMore size={20} />
                </button>
              </Tip>
            }
          >
            <span className="flex items-center gap-2 text-sm tracking-normal text-text normal-case">
              <UserRound size={18} className="text-text-muted" aria-hidden />
              {quote.customer.name}
            </span>
          </SectionLabel>
          {rows.length ? (
            <ul className="rounded bg-surface py-1" aria-label="Quoted items">
              {rows.map((row) => (
                <OrderItemLine
                  key={row.key}
                  item={row.line ? asOrderItem(row.line) : row.item!}
                  action={
                    <button
                      type="button"
                      onClick={() => setScreen({ kind: 'edit', key: row.key })}
                      disabled={!row.line && !row.item?.line && types.isPending}
                      aria-label={`Edit ${row.line?.name ?? row.item!.name}`}
                      className={cn(iconButton, '-my-2 text-accent disabled:opacity-50 lg:-my-1 lg:text-accent')}
                    >
                      <Pencil size={18} />
                    </button>
                  }
                />
              ))}
            </ul>
          ) : (
            <p role={shown.items ? 'alert' : undefined} className={cn('rounded bg-surface px-4 py-6 text-center text-sm', shown.items ? 'text-danger' : 'text-text-muted')}>
              Add at least one item.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setScreen({ kind: 'custom' })} disabled={rows.length >= 20} className={outlineButton}>
            <Plus size={16} /> Custom item
          </button>
          <button type="button" onClick={() => setScreen({ kind: 'picker', categoryId: null })} disabled={rows.length >= 20} className={outlineButton}>
            <Plus size={16} /> Standard item
          </button>
        </div>
      </div>

      <div className="space-y-6">
        <section aria-labelledby="eq-fulfillment">
          <SectionLabel>
            <span id="eq-fulfillment">Fulfillment</span>
          </SectionLabel>
          <div className="grid gap-x-6 gap-y-5 rounded bg-surface px-4 pt-6 pb-5 sm:grid-cols-2">
            <DateField id="eq-date" label="Date" required value={date} onChange={setDate} min={today} error={shown.date} clearable={false} />
            <SelectField
              id="eq-delivery"
              label="Delivery"
              required
              value={delivery ? 'yes' : 'no'}
              onChange={(v) => setDelivery(v === 'yes')}
              options={[
                { value: 'no', label: 'Not Available' },
                { value: 'yes', label: 'Available' },
              ]}
            />
          </div>
        </section>

        <div className="rounded bg-surface px-4 py-3">
          <Switch checked={collectTax} onChange={setCollectTax}>
            Collect Sales Tax
          </Switch>
          <p className="mt-1 text-sm text-text-muted">Turn off for wholesale or tax-exempt quotes. When on, sales tax applies only to items marked taxable in the catalog.</p>
        </div>

        <Outlined id="eq-expires" label="Expiration" error={shown.expires}>
          <input
            id="eq-expires"
            type="datetime-local"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            aria-invalid={Boolean(shown.expires)}
            aria-describedby={shown.expires ? 'eq-expires-error' : undefined}
            className={control(shown.expires)}
          />
          <CalendarClock size={20} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-text-muted" aria-hidden />
        </Outlined>

        {send.error ? (
          <p role="alert" className="rounded bg-danger-tint px-4 py-2 text-sm text-danger">
            {send.error instanceof ApiError ? send.error.message : "Couldn't send the quote. Check your connection and try again."}
          </p>
        ) : null}

        {/* Sticky above the phone tab bar; in the flow on desktop. */}
        <div className="sticky bottom-0 z-10 bg-edit py-2 lg:static lg:py-0">
          <button
            type="submit"
            disabled={send.isPending}
            className="flex h-11 w-full items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:h-10 lg:hover:enabled:bg-accent-hover"
          >
            {send.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            Send quote
          </button>
        </div>
      </div>

      {screen?.kind === 'picker' ? (
        <ItemPicker categoryId={screen.categoryId} onCategoryChange={(categoryId) => setScreen({ kind: 'picker', categoryId })} onClose={() => setScreen(null)} onPick={pick} />
      ) : null}
      {screen?.kind === 'options' ? <ItemOptions key={screen.itemId} itemId={screen.itemId} onClose={() => setScreen({ kind: 'picker', categoryId: null })} onSave={addLine} /> : null}
      {screen?.kind === 'custom' ? <CustomItemScreen onClose={() => setScreen(null)} onSave={addLine} /> : null}
      {editLine?.itemId === CUSTOM_ITEM_ID ? (
        <CustomItemScreen key={editLine.id} line={editLine} onClose={() => setScreen(null)} onSave={replace} onRemove={remove} />
      ) : editLine ? (
        <ItemOptions key={editLine.id} itemId={editLine.itemId} line={editLine} onClose={() => setScreen(null)} onSave={replace} onRemove={remove} />
      ) : null}
      <CustomerChatDialog customer={quote.customer} thread={{ kind: 'quote', id: quote.id }} open={chatOpen} onOpenChange={setChatOpen} />
    </form>
  )
}

/** /quotes/:id/edit — change a sent quote and send it to the customer again. */
export function EditQuote() {
  const { id = '' } = useParams()
  const { data, isPending, error, refetch, isRefetching } = useQuery({ queryKey: ['quotes', 'detail', id], queryFn: () => quoteService.get(id) })
  const quote = data?.quote

  let content: ReactNode
  if (isPending) {
    content = (
      <div className="grid gap-6 xl:grid-cols-2" aria-busy="true" aria-label="Loading quote">
        <Skeleton className="h-48 w-full rounded" />
        <Skeleton className="h-72 w-full rounded" />
      </div>
    )
  } else if (!quote) {
    const missing = error instanceof ApiError && error.status === 404
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{missing ? 'Quote not found' : "Couldn't load this quote"}</p>
        <div className="mt-4 flex gap-2">
          {missing ? null : (
            <Button variant="secondary" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          )}
          <Link to="/quotes" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
            Back to quotes
          </Link>
        </div>
      </div>
    )
  } else if (quote.status !== 'sent' || !quote.quote || quote.order) {
    content = (
      <div role="alert" className="flex flex-col items-center rounded bg-surface px-6 py-14 text-center">
        <p className="text-base font-medium text-text">{quote.order ? 'This quote has already been ordered' : 'Only active quotes can be edited'}</p>
        <Link to={`/quotes/${quote.id}`} className="mt-4 inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white lg:hover:bg-accent-hover">
          Back to quote
        </Link>
      </div>
    )
  } else {
    // Keyed so a quote sent again meanwhile starts the form over.
    content = <EditForm key={quote.quote.sentAt} quote={quote} />
  }

  return (
    <Tooltip.Provider delayDuration={300}>
      {/* Edit mode: tint the whole content area, edge to edge (as on Edit Order). */}
      <div className="-mx-[clamp(1rem,3vw,2.5rem)] -mt-[clamp(1.5rem,4vw,2.5rem)] min-h-full bg-edit px-[clamp(1rem,3vw,2.5rem)] pt-[clamp(1.5rem,4vw,2.5rem)] pb-10">
        <header className="mb-6">
          <h1 className="text-[clamp(1.375rem,1.2rem+0.8vw,1.75rem)] font-bold text-text">Edit Quote</h1>
          <p className="mt-1 text-sm text-text-muted">Complete all your changes. Then tap the Send Quote button to save changes &amp; notify the customer</p>
        </header>
        {content}
      </div>
    </Tooltip.Provider>
  )
}
