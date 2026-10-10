import { useEffect, useState } from 'react'
import { customerErrors, EMPTY_CUSTOMER, parseFee, type CustomerChoice } from '@/components/quick-charge/types'
import { formatMoney } from '@/lib/money'
import type { Cents } from '@/types/domain'
import { DELIVERY_FEE_MAX, type DeliveryProvider } from '@/types/orders'
import { SALES_TAX_RATE } from '@/types/quickCharge'

// The invoice being built on /create. Kept in sessionStorage so the item screens and a refresh don't lose it.

export interface InvoiceLine {
  id: string
  itemId: string
  name: string
  imageUrl: string | null
  quantity: number
  /** One choice per option group (Size, Flavor…), in the item's order. */
  options: LineOption[]
  /** From the item's Notes tab; empty strings when not filled in. */
  notes: LineNotes
  /** Uploaded photos, e.g. the edible image (with the section's label). */
  photos: LinePhoto[]
  /** The catalog setting, or this line's override. */
  taxable: boolean
}

export interface LineOption {
  groupId: string
  /** "Size", "Flavor" */
  groupName: string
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

export const unitPrice = (line: Pick<InvoiceLine, 'options'>) => line.options.reduce((sum, o) => sum + o.price, 0)

/** Lines that are the same item with the same choices (they merge into one). */
export const sameChoices = (a: Omit<InvoiceLine, 'id'>, b: Omit<InvoiceLine, 'id'>) =>
  a.itemId === b.itemId &&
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

const emptyDraft = (tab: InvoiceTab): InvoiceDraft => ({ lines: [], customer: EMPTY_CUSTOMER, ccEmail: null, shipping: EMPTY_SHIPPING, tab })

const keyFor = (mode: string) => `bakestreet.createDraft.v4.${mode}`

function load(mode: string, tab: InvoiceTab): InvoiceDraft {
  try {
    const raw = sessionStorage.getItem(keyFor(mode))
    return raw ? { ...emptyDraft(tab), ...(JSON.parse(raw) as InvoiceDraft) } : emptyDraft(tab)
  } catch {
    return emptyDraft(tab)
  }
}

/** The draft for /create?type=… (invoice and order are kept apart). */
export function useCreateDraft(mode: 'invoice' | 'order') {
  const defaultTab: InvoiceTab = mode === 'order' ? 'charge' : 'send'
  const [state, setState] = useState(() => ({ mode, draft: load(mode, defaultTab) }))
  // Switching between Send Invoice and Create Order swaps drafts (the page stays mounted).
  const draft = state.mode === mode ? state.draft : load(mode, defaultTab)
  if (state.mode !== mode) setState({ mode, draft })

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

const pad = (n: number) => String(n).padStart(2, '0')
export const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Everything Send Invoice needs before it can go out. */
export function validateInvoice(draft: InvoiceDraft, today = localDay(new Date())): Record<string, string> {
  const errors: Record<string, string> = { ...customerErrors(draft.customer) }
  const c = draft.customer
  if (!c.phone && !c.email.trim()) errors.contact = 'Add a phone number or email so the customer gets the invoice.'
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

