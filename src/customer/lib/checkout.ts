import { availableOn, weekday } from '@/customer/lib/shop'
import type { CartLine, Location } from '@/customer/types/storefront'
import { bakeryDay } from '@/lib/time'

// The checkout's rules (thebakeryhouse.net /cart/{id}). Shared by the page and the mock API.

/** The first day the whole cart can be ready: the longest notice among its items (at least tomorrow). */
export function earliestDay(lines: CartLine[], now: Date): string {
  const hours = Math.max(24, ...lines.map((l) => l.availability.leadTimeHours))
  return bakeryDay(new Date(now.getTime() + hours * 3_600_000))
}

/** A day can be picked only when every item in the cart can be made for it. */
export const cartAvailableOn = (lines: CartLine[], day: string, now: Date) => lines.every((l) => availableOn(l.availability, day, now))

/** "8am", "Noon", "1pm", "Midnight". */
function hourLabel(h: number): string {
  if (h === 0 || h === 24) return 'Midnight'
  if (h === 12) return 'Noon'
  return h < 12 ? `${h}am` : `${h - 12}pm`
}

/** "10:00-11:00" → "10am - 11am", "18:30-20:00" → "6:30pm - 8pm"; a single time when both are the same. */
export function slotLabel(slot: string): string {
  const [start, end] = slot.split('-').map((t) => {
    const [h, m] = t.split(':').map(Number) as [number, number]
    return m ? `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}` : hourLabel(h)
  })
  return start === end ? start! : `${start} - ${end}`
}

export interface TimeSlot {
  /** "08:00-09:00" */
  value: string
  /** "8am - 9am" */
  label: string
}

/** Hour-long pickup slots inside the store's hours that day, from the first full hour (7:30–7pm → 8am – 7pm). */
export function timeSlots(store: Location | undefined, day: string | null): TimeSlot[] {
  if (!store || !day) return []
  const hours = store.hours.find((h) => h.day === weekday(day))
  if (!hours) return []
  const [oh, om] = hours.opens.split(':').map(Number) as [number, number]
  const [ch] = hours.closes.split(':').map(Number) as [number, number]
  const slots: TimeSlot[] = []
  for (let h = om > 0 ? oh + 1 : oh; h + 1 <= ch; h++) {
    const pad = (n: number) => String(n).padStart(2, '0')
    slots.push({ value: `${pad(h)}:00-${pad(h + 1)}:00`, label: `${hourLabel(h)} - ${hourLabel(h + 1)}` })
  }
  return slots
}

/** "Pay Deposit (only for orders due in more than 7 days)". */
export function depositAllowed(day: string | null, today: string): boolean {
  if (!day) return false
  const [y1, m1, d1] = today.split('-').map(Number) as [number, number, number]
  const [y2, m2, d2] = day.split('-').map(Number) as [number, number, number]
  const days = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
  return days > 7
}

/** Share paid now with "Pay Deposit". Placeholder until the bakery's own deposit setting is known. */
export const DEPOSIT_RATE = 0.5

export const cartTotal = (lines: CartLine[]) => lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)

export interface ContactForm {
  date: string | null
  time: string
  firstName: string
  lastName: string
  phone: string
  email: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** US numbers, as the site's phone box (+1): "+1 (610) 525-4139" → "+16105254139"; null if incomplete. */
export function phoneE164(text: string): string | null {
  let digits = text.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) digits = digits.slice(1)
  return digits.length === 10 ? `+1${digits}` : null
}

/** "+1 (610) 525-4139" as it's typed. */
export function formatPhoneInput(text: string): string {
  let digits = text.replace(/\D/g, '')
  if (digits.startsWith('1')) digits = digits.slice(1)
  digits = digits.slice(0, 10)
  if (!digits) return '+1 '
  if (digits.length <= 3) return `+1 (${digits}`
  if (digits.length <= 6) return `+1 (${digits.slice(0, 3)}) ${digits.slice(3)}`
  return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

/** The red box under the summary: "Date is missing. Time is missing. …", in the site's order. */
export function contactProblems(f: ContactForm): string[] {
  const out: string[] = []
  if (!f.date) out.push('Date is missing.')
  if (!f.time) out.push('Time is missing.')
  if (!f.firstName.trim()) out.push('First Name is missing.')
  if (!f.lastName.trim()) out.push('Last Name is missing.')
  const digits = f.phone.replace(/\D/g, '')
  if (digits.length <= 1) out.push('Phone is missing.')
  else if (!phoneE164(f.phone)) out.push('Phone is invalid.')
  if (!f.email.trim()) out.push('Email is missing.')
  else if (!EMAIL.test(f.email.trim())) out.push('Email is invalid.')
  return out
}
