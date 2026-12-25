import { useEffect, useState } from 'react'
import { customerErrors, EMPTY_CUSTOMER, parseFee, type CustomerChoice } from '@/components/quick-charge/types'
import { formatMoney } from '@/lib/money'
import type { Cents } from '@/types/domain'
import { DELIVERY_FEE_MAX, type DeliveryProvider } from '@/types/orders'
import { SALES_TAX_RATE } from '@/types/quickCharge'
import { bakeryDay } from '@/lib/time'

// The invoice being built on /create. Kept in sessionStorage so the item screens and a refresh don't lose it.

export interface InvoiceLine {
  id: string
  itemId: string
  name: string
  imageUrl: string | null
  quantity: number
  /** The choices (Size, Flavor…) in the item's order: one per option group, or one per layer (flavors of a double cake). */
  options: LineOption[]
  /** From the item's Notes tab; empty strings when not filled in. */
  notes: LineNotes
  /** Uploaded photos, e.g. the edible image (with the section's label). */
  photos: LinePhoto[]
  /** "Have Surcharge For Photo Upload": what the attached photos add (set by the item screen). */
  photoSurcharge?: Cents
  /** Set for "+ Custom item" lines: not in the catalog, priced by hand (itemId is CUSTOM_ITEM_ID). */
  custom?: { price: Cents; tags: string[] }
  /** The catalog setting, or this line's override. */
  taxable: boolean
}

export interface LineOption {
  groupId: string
  /** "Size", "Flavor" */
  groupName: string
  /** Which layer of the cake: "Layer-1", "Filling 2". */
  part?: string
  /** null for one typed in with "CUSTOM · Enter …". */
  choiceId: string | null
  name: string
  /** The base price (Size) or an upcharge (Flavor). */
  price: Cents
}

export interface LineNotes {
  specialRequest: string
  inscription: string
}

export interface LinePhoto {
  id: string
  name: string
  url: string
  /** "Edible Image" */
  label: string
}

export const EMPTY_NOTES: LineNotes = { specialRequest: '', inscription: '' }

export const CUSTOM_ITEM_ID = 'custom'

export const unitPrice = (line: Pick<InvoiceLine, 'options' | 'custom' | 'photoSurcharge'>) =>
  (line.custom?.price ?? 0) + (line.photoSurcharge ?? 0) + line.options.reduce((sum, o) => sum + o.price, 0)

/** Lines that are the same item with the same choices (they merge into one). */
export const sameChoices = (a: Omit<InvoiceLine, 'id'>, b: Omit<InvoiceLine, 'id'>) =>
  a.itemId === b.itemId &&
  // Custom items are each their own thing.
  a.itemId !== CUSTOM_ITEM_ID &&
  a.taxable === b.taxable &&
  // A line with photos is one cake to decorate; never fold another into it.
  a.photos.length === 0 &&
  b.photos.length === 0 &&
  a.notes.specialRequest === b.notes.specialRequest &&
  a.notes.inscription === b.notes.inscription &&
  a.options.length === b.options.length &&
  a.options.every((o, i) => o.choiceId !== null && o.choiceId === b.options[i]!.choiceId)

export interface ShippingForm {
  type: 'pickup' | 'delivery'
  /** YYYY-MM-DD, '' until picked */
  date: string
  startHour: number | null
  endHour: number | null
  storeId: string
  address: string
  unit: string
  instructions: string
  provider: DeliveryProvider
  /** Dollars as typed, e.g. "12.50". */
  fee: string
}

export type InvoiceTab = 'charge' | 'send'

export interface InvoiceDraft {
  lines: InvoiceLine[]
  customer: CustomerChoice
  /** null until "+ CC EMAIL" is pressed. */
  ccEmail: string | null
  shipping: ShippingForm
  tab: InvoiceTab
  /** Where the last Standard item was picked from, for "← Back to {category}". Optional for older drafts. */
  lastPick?: LastPick
  /** "Create order" on a quote: which quote's items were copied in (only once, so removing them sticks). */
  fromQuote?: string
}

/** A category, or search results (categoryId null + the search text). */
export interface LastPick {
  categoryId: string | null
  query: string
}

export const EMPTY_SHIPPING: ShippingForm = {
  type: 'pickup',
  date: '',
  startHour: null,
  endHour: null,
  storeId: '',
  address: '',
  unit: '',
  instructions: '',
  provider: 'in_house',
  fee: '',
}

export const emptyDraft = (tab: InvoiceTab): InvoiceDraft => ({ lines: [], customer: EMPTY_CUSTOMER, ccEmail: null, shipping: EMPTY_SHIPPING, tab })

const keyFor = (mode: string) => `bakestreet.createDraft.v4.${mode}`

function load(mode: string, tab: InvoiceTab): InvoiceDraft {
  try {
    const raw = sessionStorage.getItem(keyFor(mode))
    return raw ? { ...emptyDraft(tab), ...(JSON.parse(raw) as InvoiceDraft) } : emptyDraft(tab)
  } catch {
    return emptyDraft(tab)
  }
}

const STARTED_KEY = 'bakestreet.createDraft.started'

/**
 * Opening Invoice / Order from the Create menu starts a blank one. The menu sends a one-off token; it clears the
 * saved draft the first time it's seen and is remembered, so refreshing the page afterwards keeps the work.
 */
function startsFresh(mode: string, token: string | null): boolean {
  if (!token) return false
  try {
    // Remember recent tokens: Back to an earlier "new invoice" must not wipe what was added since.
    const seen = JSON.parse(sessionStorage.getItem(STARTED_KEY) ?? '[]') as string[]
    if (seen.includes(token)) return false
    sessionStorage.setItem(STARTED_KEY, JSON.stringify([...seen, token].slice(-30)))
    sessionStorage.removeItem(keyFor(mode))
  } catch {
    // Storage unavailable: nothing saved to clear.
  }
  return true
}

/** The draft for /create?type=… (invoice and order are kept apart). `newDraftToken` comes from the Create menu. */
export function useCreateDraft(mode: 'invoice' | 'order', newDraftToken: string | null, scope?: string) {
  const defaultTab: InvoiceTab = mode === 'order' ? 'charge' : 'send'
  // "Create order" from a quote keeps its own draft, apart from the plain Create Order one.
  const key = scope ? `${mode}.${scope}` : mode
  const open = () => (startsFresh(key, newDraftToken) ? emptyDraft(defaultTab) : load(key, defaultTab))
  const [state, setState] = useState(() => ({ mode: key, token: newDraftToken, draft: open() }))
  // Switching between Send Invoice and Create Order, or picking from the Create menu again, while the page stays mounted.
  let draft = state.draft
  if (state.mode !== key || state.token !== newDraftToken) {
    draft = open()
    setState({ mode: key, token: newDraftToken, draft })
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(keyFor(state.mode), JSON.stringify(state.draft))
    } catch {
      // Private mode: the draft just won't survive a refresh.
    }
  }, [state])

  const update = (fn: (d: InvoiceDraft) => InvoiceDraft) => setState((s) => ({ ...s, draft: fn(s.draft) }))
  return [draft, update] as const
}

export function newLineId(): string {
  return `ln_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function draftTotals(draft: Pick<InvoiceDraft, 'lines' | 'shipping'>) {
  const subtotal = draft.lines.reduce((sum, l) => sum + unitPrice(l) * l.quantity, 0)
  const taxableAmount = draft.lines.filter((l) => l.taxable).reduce((sum, l) => sum + unitPrice(l) * l.quantity, 0)
  const tax = Math.round(taxableAmount * SALES_TAX_RATE)
  const delivery = draft.shipping.type === 'delivery' ? (parseFee(draft.shipping.fee) ?? 0) : 0
  const total = subtotal + tax + delivery
  return { subtotal, tax, delivery, discount: 0, total }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Everything Send Invoice needs before it can go out. */
/** `forCharge`: charging now needs no contact details (walk-ins are fine); sending an invoice does. */
export function validateInvoice(draft: InvoiceDraft, { forCharge = false } = {}, today = bakeryDay()): Record<string, string> {
  const errors: Record<string, string> = { ...customerErrors(draft.customer) }
  const c = draft.customer
  if (!forCharge && !c.phone && !c.email.trim()) errors.contact = 'Add a phone number or email so the customer gets the invoice.'
  if (draft.ccEmail !== null && draft.ccEmail.trim() && !EMAIL.test(draft.ccEmail.trim())) errors.ccEmail = 'Enter a valid email address.'
  const s = draft.shipping
  if (!s.date) errors.date = 'Date is required.'
  else if (s.date < today) errors.date = 'Pick today or a later date.'
  if (s.startHour === null) errors.startHour = 'Required.'
  if (s.endHour === null) errors.endHour = 'Required.'
  else if (s.startHour !== null && s.endHour <= s.startHour) errors.endHour = 'Must be after From.'
  if (s.type === 'pickup') {
    if (!s.storeId) errors.storeId = 'Pick a pickup location.'
  } else {
    if (s.address.trim().length < 5) errors.address = 'Enter the delivery address.'
    const fee = parseFee(s.fee)
    if (fee === null) errors.fee = 'Enter an amount, e.g. 12.50.'
    else if (fee > DELIVERY_FEE_MAX) errors.fee = `Enter an amount up to ${formatMoney(DELIVERY_FEE_MAX)}.`
  }
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v))
}

