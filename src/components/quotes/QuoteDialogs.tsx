import { useEffect, useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Check, Copy, Plus, Trash2 } from 'lucide-react'
import { useQuoteSaved } from '@/components/quotes/useQuotes'
import { parseFee } from '@/components/quick-charge/types'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/money'
import { dayKeyOf } from '@/lib/time'
import { ApiError } from '@/services/http'
import { quoteService } from '@/services/quoteService'
import type { QuoteRequest, SentQuote } from '@/types/quotes'

const primaryButton =
  'flex h-11 w-full items-center justify-center gap-2 rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 enabled:active:bg-accent-hover disabled:opacity-60 lg:h-10 lg:enabled:hover:bg-accent-hover'

/** Share Link: the quote's page on the bakery's website, with a copy button. */
export function ShareLinkDialog({ url, open, onOpenChange }: { url: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state !== 'copied') return
    const id = window.setTimeout(() => setState('idle'), 2000)
    return () => window.clearTimeout(id)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      setState('failed')
    }
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setState('idle')
        onOpenChange(o)
      }}
      title="Share Link"
      className="md:max-w-[660px]"
      footer={
        <button type="button" onClick={copy} className={primaryButton}>
          {state === 'copied' ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {state === 'copied' ? 'Link copied' : 'Copy link'}
        </button>
      }
    >
      <div className="space-y-4 px-6 py-6">
        <p className="text-base text-text-muted">Click the button below to copy the link (url) to the quote on your website</p>
        {/* Selectable, so it can be copied by hand if the clipboard isn't available. */}
        <p className="rounded bg-bg px-4 py-6 text-base break-all text-text select-all">{url}</p>
        <p role="status" aria-live="polite" className={cn('text-sm', state === 'failed' ? 'text-danger' : 'sr-only')}>
          {state === 'failed' ? "Couldn't copy automatically. Select the link above and copy it." : state === 'copied' ? 'Link copied to the clipboard.' : ''}
        </p>
      </div>
    </ResponsiveDialog>
  )
}

interface Row {
  key: string
  id?: string
  name: string
  quantity: string
  price: string
}

const key = () => Math.random().toString(36).slice(2, 9)
const field =
  'h-11 w-full rounded border bg-surface px-3 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent lg:hover:border-text-faint'

/** Edit a sent quote: its items (name, quantity, price), the day, and pickup / delivery. */
export function EditQuoteDialog({ quote, sent, open, onOpenChange }: { quote: QuoteRequest; sent: SentQuote; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="Edit Quote" className="md:max-w-[720px]">
      {open ? <EditQuoteForm quote={quote} sent={sent} onDone={() => onOpenChange(false)} /> : null}
    </ResponsiveDialog>
  )
}

function EditQuoteForm({ quote, sent, onDone }: { quote: QuoteRequest; sent: SentQuote; onDone: () => void }) {
  const id = useId()
  const saved = useQuoteSaved(quote.id)
  const [rows, setRows] = useState<Row[]>(() => sent.items.map((it) => ({ key: key(), id: it.id, name: it.name, quantity: String(it.quantity), price: (it.unitPrice / 100).toFixed(2) })))
  const [date, setDate] = useState(() => dayKeyOf(new Date(quote.eventDate)))
  const [pickup, setPickup] = useState(sent.pickup)
  const [delivery, setDelivery] = useState(sent.delivery)
  const [touched, setTouched] = useState(false)
  const save = useMutation({ mutationFn: (body: Parameters<typeof quoteService.update>[1]) => quoteService.update(quote.id, body), onSuccess: (r) => (saved(r), onDone()) })

  const today = dayKeyOf(new Date())
  const parsed = rows.map((r) => ({ ...r, qty: /^\d+$/.test(r.quantity) ? Number(r.quantity) : NaN, cents: parseFee(r.price) }))
  const rowError = (r: (typeof parsed)[number]) =>
    !r.name.trim() ? 'Name the item.' : !(r.qty >= 1 && r.qty <= 99) ? 'Quantity 1–99.' : r.cents === null || r.cents < 1 || r.cents > 1_000_000 ? 'Price $0.01–$10,000.' : null
  const problems = [
    ...parsed.map(rowError).filter(Boolean),
    !date || date < today ? 'Pick today or a later date.' : null,
    !pickup && !delivery ? 'Offer store pickup, delivery, or both.' : null,
  ].filter(Boolean) as string[]
  const total = parsed.reduce((sum, r) => sum + (Number.isNaN(r.qty) || r.cents === null ? 0 : r.qty * r.cents), 0)

  function submit() {
    setTouched(true)
    if (problems.length) return
    save.mutate({ items: parsed.map((r) => ({ id: r.id, name: r.name.trim(), quantity: r.qty, unitPrice: r.cents! })), eventDate: date, pickup, delivery })
  }

  const update = (k: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === k ? { ...r, ...patch } : r)))

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="space-y-6 px-6 py-5">
        <fieldset>
          <legend className="text-xs tracking-widest text-text-muted uppercase">Items</legend>
          <ul className="mt-3 space-y-3">
            {parsed.map((r, n) => {
              const err = touched ? rowError(r) : null
              return (
                <li key={r.key}>
                  <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.75rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_2.75rem]">
                    <label className="sr-only" htmlFor={`${id}-name-${n}`}>
                      Item {n + 1} name
                    </label>
                    <input id={`${id}-name-${n}`} value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} maxLength={60} placeholder="Item" className={cn(field, 'col-span-3 sm:col-span-1', err && !r.name.trim() ? 'border-danger' : 'border-border')} />
                    <label className="sr-only" htmlFor={`${id}-qty-${n}`}>
                      Item {n + 1} quantity
                    </label>
                    <input id={`${id}-qty-${n}`} inputMode="numeric" value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value.replace(/\D/g, '').slice(0, 2) })} className={cn(field, 'text-center', 'border-border')} />
                    <label className="sr-only" htmlFor={`${id}-price-${n}`}>
                      Item {n + 1} price
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" aria-hidden>
                        $
                      </span>
                      <input id={`${id}-price-${n}`} inputMode="decimal" value={r.price} onChange={(e) => update(r.key, { price: e.target.value })} placeholder="0.00" className={cn(field, 'pl-6 tabular', 'border-border')} />
                    </div>
                    <button
                      type="button"
                      onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
                      disabled={rows.length === 1}
                      aria-label={`Remove ${r.name.trim() || `item ${n + 1}`}`}
                      className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 enabled:active:bg-black/10 disabled:opacity-40 lg:enabled:hover:bg-black/5 lg:enabled:hover:text-text"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                  {err ? <p className="mt-1 text-xs text-danger">{err}</p> : null}
                </li>
              )
            })}
          </ul>
          <button
            type="button"
            onClick={() => setRows((all) => [...all, { key: key(), name: '', quantity: '1', price: '' }])}
            disabled={rows.length >= 20}
            className="mt-3 flex h-11 items-center gap-2 rounded px-2 text-sm font-medium tracking-wide text-accent uppercase transition-colors duration-150 enabled:active:bg-accent/10 disabled:opacity-50 lg:h-9 lg:enabled:hover:bg-accent/5"
          >
            <Plus size={18} aria-hidden /> Add item
          </button>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-date`} className="text-xs tracking-widest text-text-muted uppercase">
              Date
            </label>
            <input id={`${id}-date`} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={cn(field, 'mt-2', touched && (!date || date < today) ? 'border-danger' : 'border-border')} />
          </div>
          <fieldset>
            <legend className="text-xs tracking-widest text-text-muted uppercase">Fulfillment</legend>
            <div className="mt-2 space-y-1">
              {(
                [
                  ['Store Pickup', pickup, setPickup],
                  ['Delivery', delivery, setDelivery],
                ] as const
              ).map(([label, on, set]) => (
                <label key={label} className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-text lg:min-h-9">
                  <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="size-5 cursor-pointer accent-accent" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {touched && problems.length ? (
          <p role="alert" className="text-sm text-danger">
            {problems[0]}
          </p>
        ) : save.error ? (
          <p role="alert" className="text-sm text-danger">
            {save.error instanceof ApiError ? save.error.message : "Couldn't save the quote. Try again."}
          </p>
        ) : null}
      </div>
      <div className="border-t border-border-subtle p-3">
        <button type="submit" disabled={save.isPending} className={primaryButton}>
          {save.isPending ? 'Saving…' : `Save quote · ${formatMoney(total)}`}
        </button>
      </div>
    </form>
  )
}
