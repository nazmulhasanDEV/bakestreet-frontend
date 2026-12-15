import type { Availability, ShopItem } from '@/customer/types/storefront'
import { bakeryDay } from '@/lib/time'

// The Online Shop's rules, as on thebakeryhouse.net.

/** "Pre-order (min 24 hour)" under 48 hours, "min 2 days notice" from 48 (days rounded, as on the site). */
export function leadTimeLabel(hours: number): string {
  return hours < 48 ? `min ${hours} hour` : `min ${Math.round(hours / 24)} days notice`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const parts = (key: string) => key.split('-').map(Number) as [number, number, number]

/** "2026-12-23" → "Dec 23" (no time-zone shift). */
export function shortDate(key: string): string {
  const [, m, d] = parts(key)
  return `${MONTHS[m - 1]} ${d}`
}

/** "2026-12-23" → "Wed, Dec 23, 2026" */
export function longDate(key: string): string {
  const [y, m, d] = parts(key)
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]}, ${MONTHS[m - 1]} ${d}, ${y}`
}

/** A local day as "YYYY-MM-DD". */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function weekday(key: string): number {
  const [y, m, d] = parts(key)
  return new Date(y, m - 1, d).getDay()
}

/** Closed days still ahead, in order. */
export const upcomingClosedDates = (item: Availability, today: string) => item.closedDates.filter((d) => d >= today).sort()

/**
 * The lines under an item's name in the shop, worded exactly as the site: "Available Dec 6 - Dec 31" / "… onwards" /
 * "Available until …", "Available Sat, Sun only", "Unavailable Dec 23, Dec 24, Dec 25 & 2 more", "GF options".
 */
export function itemLines(item: ShopItem, today: string) {
  const { availableFrom: from, availableUntil: until } = item
  const dateRange = from && until ? `Available ${shortDate(from)} - ${shortDate(until)}` : from ? `Available ${shortDate(from)} onwards` : until ? `Available until ${shortDate(until)}` : ''
  const open = WEEKDAYS.filter((_, n) => !item.excludedWeekdays.includes(n))
  const daysOfWeek = open.length < 7 ? `Available ${open.join(', ')} only` : ''
  const closed = upcomingClosedDates(item, today)
  const unavailableDates = closed.length ? `Unavailable ${closed.slice(0, 3).map(shortDate).join(', ')}${closed.length > 3 ? ` & ${closed.length - 3} more` : ''}` : ''
  const dietary = item.dietary.length ? `${item.dietary.join(', ')} options` : ''
  return { dateRange, daysOfWeek, unavailableDates, dietary }
}

/** Whether the item can be ordered for that day: enough notice, within its dates, not an excluded weekday or closed day. */
export function availableOn(item: Availability, day: string, now: Date): boolean {
  if (day < bakeryDay(new Date(now.getTime() + item.leadTimeHours * 3_600_000))) return false
  if (item.availableFrom && day < item.availableFrom) return false
  if (item.availableUntil && day > item.availableUntil) return false
  if (item.excludedWeekdays.includes(weekday(day))) return false
  return !item.closedDates.includes(day)
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/** The search: a word of the name or of one of its categories starts with what was typed ("pie" finds Pies). */
export function matchesSearch(item: ShopItem, q: string): boolean {
  const typed = words(q)
  if (!typed.length) return true
  const startsWith = (text: string) => {
    const w = words(text)
    // Several typed words must follow each other; all but the last are whole words.
    return w.some((_, i) => typed.every((t, k) => (k === typed.length - 1 ? w[i + k]?.startsWith(t) : w[i + k] === t)))
  }
  return startsWith(item.name) || item.categoryNames.some(startsWith)
}

/** Higher rank first, then by name compared character by character (the site's order inside a category). */
export const byRank = (a: ShopItem, b: ShopItem) => b.rank - a.rank || (a.name > b.name ? 1 : -1)

export const formatPrice = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const DATE_KEY = 'cart.date'

/** The picked day is remembered for this visit (the browser tab's session), under the site's own key. */
export function savedDate(): string | null {
  try {
    return sessionStorage.getItem(DATE_KEY)
  } catch {
    return null
  }
}

export function saveDate(day: string | null) {
  try {
    if (day) sessionStorage.setItem(DATE_KEY, day)
    else sessionStorage.removeItem(DATE_KEY)
  } catch {
    // Private mode / blocked storage: the date just isn't remembered.
  }
}
