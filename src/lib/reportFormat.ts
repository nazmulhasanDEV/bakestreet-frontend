import { bakeryClock, bakeryDay } from '@/lib/time'
import type { PaymentCardBrand } from '@/types/orders'

const longDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
/** "Dec 10, 2026" */
export const showDay = (day: string) => longDay.format(new Date(`${day}T00:00`))
/** "Dec 10, 2026 9:42 AM", on the bakery's clock. */
export const showMoment = (at: string) => `${showDay(bakeryDay(at))} ${bakeryClock(at)}`

export const CARD_NAMES: Record<PaymentCardBrand, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', unknown: 'Card' }
