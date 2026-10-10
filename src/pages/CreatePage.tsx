import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import * as Tooltip from '@radix-ui/react-tooltip'
import { Pencil, Plus, ShoppingBag } from 'lucide-react'
import { ItemOptions } from '@/components/invoice/ItemOptions'
import { ItemPicker } from '@/components/invoice/ItemPicker'
import { CustomerSection, PaymentSummary, PaymentTabs, ShippingSection } from '@/components/invoice/InvoiceForm'
import { EMPTY_NOTES, newLineId, sameChoices, unitPrice, useCreateDraft, validateInvoice, type InvoiceLine } from '@/components/invoice/draft'
import { OrderItemLine } from '@/components/orders/OrderItemLine'
import { iconButton, Tip } from '@/components/ui/DetailSection'
import { cn } from '@/lib/cn'
import { needsOptions, type CatalogItem } from '@/types/catalog'
import type { OrderItem } from '@/types/orders'

const addButton =
  'flex h-11 items-center justify-center gap-2 rounded text-xs font-medium tracking-wide uppercase transition-colors duration-150 aria-disabled:cursor-default lg:h-9'
// Filled while the invoice is empty, outlined once it has items (as in the design).
const addFilled = cn(addButton, 'bg-accent text-sm text-white shadow-md not-aria-disabled:active:shadow-sm lg:not-aria-disabled:hover:bg-accent-hover')
const addOutlined = cn(addButton, 'border border-accent/50 bg-surface text-text not-aria-disabled:active:bg-accent-tint lg:not-aria-disabled:hover:bg-accent-tint')

const MODES = {
  invoice: {
    title: 'Send Invoice',
    subtitle:
      'Use this for quotes requested via phone, email, social media, or in-store. Includes automated follow-ups, balance payment, reviews and more!',
  },
  order: { title: 'Create Order', subtitle: 'Accept payment for in-store & phone orders' },
} as const

export type CreateMode = keyof typeof MODES

/** A cart line in the shape the order item row already renders. */
function asOrderItem(line: InvoiceLine): OrderItem {
  return {
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    unitPrice: unitPrice(line),
    imageUrl: line.imageUrl,
    options: [
      ...line.options.map((o) => ({ label: o.groupName, value: o.name, priceDelta: o.price })),
      ...(line.notes.specialRequest ? [{ label: 'Special Request', value: line.notes.specialRequest }] : []),
      ...(line.notes.inscription ? [{ label: 'Inscription', value: line.notes.inscription }] : []),
      ...(line.photos.length ? [{ label: line.photos[0]!.label, value: line.photos.map((ph) => ph.name).join(', ') }] : []),
    ],
  }
}

/** /create?type=invoice|order — same builder, different purpose. Plain /create is an invoice. */
export function CreatePage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const mode: CreateMode = params.get('type') === 'order' ? 'order' : 'invoice'
  const { title, subtitle } = MODES[mode]
  const [draft, update] = useCreateDraft(mode)
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Item screens live in the URL so Back steps out of them one at a time:
  // ?pick=standard (&cat=…) → &item=… (options for a new line) · ?line=… (editing a line).
  const pickerOpen = params.get('pick') === 'standard'
  const itemId = params.get('item')
  const editLine = draft.lines.find((l) => l.id === params.get('line'))
  const depth = (location.state as { pickerDepth?: number } | null)?.pickerDepth ?? 0

  function withParams(change: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params)
    change(next)
    return next
  }

  function push(change: (next: URLSearchParams) => void) {
    setParams(withParams(change), { state: { pickerDepth: depth + 1 } })
  }

  /** Back to the invoice, unwinding the item screens' history entries when we made them. */
  function closeAll() {
    if (depth > 0) navigate(-depth)
    else setParams(withParams((n) => ['pick', 'cat', 'item', 'line'].forEach((k) => n.delete(k))), { replace: true })
  }

  function changeCategory(categoryId: string | null) {
    if ((params.get('cat') ?? null) === categoryId) return
    push((n) => (categoryId ? n.set('cat', categoryId) : n.delete('cat')))
  }

  function addLine(line: Omit<InvoiceLine, 'id'>) {
    update((d) => {
      // The same item with the same choices again just adds to the quantity.
      const same = d.lines.find((l) => sameChoices(l, line))
      const lines = same
        ? d.lines.map((l) => (l === same ? { ...l, quantity: Math.min(999, l.quantity + line.quantity) } : l))
        : [...d.lines, { ...line, id: newLineId() }]
      return { ...d, lines }
    })
    closeAll()
  }

  function pick(item: CatalogItem) {
    if (needsOptions(item)) return push((n) => n.set('item', item.id))
    const options = item.optionGroups.map((g) => {
      const c = g.choices[0]!
      return { groupId: g.id, groupName: g.name, choiceId: c.id, name: c.name, price: c.price }
    })
    addLine({ itemId: item.id, name: item.name, imageUrl: item.imageUrl, quantity: 1, options, notes: EMPTY_NOTES, photos: [], taxable: item.taxable })
  }

  function closeOptions() {
    if (depth < 2) closeAll()
    else navigate(-1)
  }

  function onSend(): boolean {
    const next = validateInvoice(draft)
    setErrors(next)
    const valid = Object.keys(next).length === 0
    // Take the cashier to the first thing to fix.
    if (!valid) {
      requestAnimationFrame(() => {
        const first = next.contact ? document.getElementById('qc-phone') : document.querySelector<HTMLElement>('main [aria-invalid="true"]')
        first?.focus()
      })
    }
    return valid
  }

  const clearError = (key: string) => setErrors((e) => (e[key] ? { ...e, [key]: '' } : e))
  const formProps = { draft, update, errors, clearError }
  const hasItems = draft.lines.length > 0

  const addButtons = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Tip label="Add a custom item: coming soon">
        <button type="button" aria-disabled="true" className={hasItems ? addOutlined : addFilled}>
          <Plus size={hasItems ? 16 : 18} /> Custom item
        </button>
      </Tip>
      <button type="button" onClick={() => push((n) => n.set('pick', 'standard'))} className={hasItems ? addOutlined : addFilled}>
        <Plus size={hasItems ? 16 : 18} /> Standard item
      </button>
    </div>
  )

  return (
    <Tooltip.Provider delayDuration={300}>
      <div className="w-full space-y-4">
        <header>
          <h1 className="text-[clamp(1.5rem,1.3rem+0.8vw,2rem)] font-bold text-text">{title}</h1>
          <p className="mt-2 text-[15px] leading-6 text-text-muted">{subtitle}</p>
        </header>

        {hasItems ? (
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <div className="space-y-6">
              <div className="space-y-4">
                <ul aria-label={`${mode === 'order' ? 'Order' : 'Invoice'} items`} className="rounded bg-surface py-1">
                  {draft.lines.map((line) => (
                    <OrderItemLine
                      key={line.id}
                      item={asOrderItem(line)}
                      action={
                        <button
                          type="button"
                          onClick={() => push((n) => n.set('line', line.id))}
                          aria-label={`Edit ${line.name}`}
                          className={cn(iconButton, '-my-2 text-accent lg:-my-1 lg:text-accent')}
                        >
                          <Pencil size={16} />
                        </button>
                      }
                    />
                  ))}
                </ul>
                {addButtons}
              </div>
              <CustomerSection {...formProps} />
            </div>
            <div className="space-y-6">
              <ShippingSection {...formProps} />
              <PaymentSummary draft={draft} />
              <PaymentTabs draft={draft} update={update} onSend={onSend} />
            </div>
          </div>
        ) : (
          <>
            <section aria-label={`${mode === 'order' ? 'Order' : 'Invoice'} items`} className="flex flex-col items-center rounded bg-surface px-6 py-9 text-center">
              <ShoppingBag size={36} strokeWidth={1.5} className="text-text-muted" aria-hidden />
              <p className="mt-3 text-base font-semibold text-text">No items yet!</p>
              <p className="mt-1 text-[15px] text-text-muted">Click the button below to add items</p>
            </section>
            {/* The custom item form isn't designed yet (same as on Edit Order). */}
            {addButtons}
          </>
        )}
      </div>

      {pickerOpen && !itemId ? <ItemPicker categoryId={params.get('cat')} onCategoryChange={changeCategory} onClose={closeAll} onPick={pick} /> : null}
      {pickerOpen && itemId ? <ItemOptions key={itemId} itemId={itemId} onClose={closeOptions} onSave={addLine} /> : null}
      {editLine ? (
        <ItemOptions
          key={editLine.id}
          itemId={editLine.itemId}
          line={editLine}
          onClose={closeAll}
          onSave={(changed) => {
            update((d) => ({ ...d, lines: d.lines.map((l) => (l.id === editLine.id ? { ...changed, id: l.id } : l)) }))
            closeAll()
          }}
          onRemove={() => {
            update((d) => ({ ...d, lines: d.lines.filter((l) => l.id !== editLine.id) }))
            closeAll()
          }}
        />
      ) : null}
    </Tooltip.Provider>
  )
}
