import { PROGRESS_STEPS, type Fulfillment, type Order, type OrderItem } from '@/types/orders'
import { atBakery } from '@/lib/time'

const weekdayDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const shortTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

/** 9 → "9AM", 12 → "NOON", 13:30 → "1:30PM" */
function hourLabel(iso: string): string {
  const d = atBakery(iso)
  const h = d.getHours()
  const m = d.getMinutes()
  if (h === 12 && m === 0) return 'NOON'
  const h12 = h % 12 || 12
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'AM' : 'PM'}`
}

/** "SAT, SEP 26" */
export function formatDueDate(order: Pick<Order, 'dueStart'>): string {
  return weekdayDate.format(atBakery(order.dueStart)).toUpperCase()
}

/** "Sat, Sep 26" */
export function formatDueDay(order: Pick<Order, 'dueStart'>): string {
  return weekdayDate.format(atBakery(order.dueStart))
}

/** "9AM - 10AM", or just "9AM" for a to-go sale */
export function formatDueWindow(order: Pick<Order, 'dueStart' | 'dueEnd'>): string {
  if (order.dueStart === order.dueEnd) return hourLabel(order.dueStart)
  return `${hourLabel(order.dueStart)} - ${hourLabel(order.dueEnd)}`
}

/** "Thu, Sep 24, 2026 5:00 AM" */
export function formatLongDateTime(iso: string): string {
  const d = atBakery(iso)
  return `${longDate.format(d)} ${shortTime.format(d)}`
}

/** "just now", "5 minutes ago", "an hour ago", "a day ago", "14 days ago" */
export function formatAgo(iso: string, now = Date.now()): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return minutes === 1 ? 'a minute ago' : `${minutes} minutes ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return hours === 1 ? 'an hour ago' : `${hours} hours ago`
  const days = Math.round(hours / 24)
  if (days < 26) return days === 1 ? 'a day ago' : `${days} days ago`
  if (days < 46) return 'a month ago'
  const months = Math.round(days / 30.4)
  if (months < 11) return `${months} months ago`
  const years = Math.max(1, Math.round(days / 365))
  return years === 1 ? 'a year ago' : `${years} years ago`
}

/** "in 4 hours", "in 3 days" (a time still to come; "in a moment" when it's about now). */
export function formatIn(iso: string, now = Date.now()): string {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60_000)
  if (minutes < 1) return 'in a moment'
  if (minutes < 60) return minutes === 1 ? 'in a minute' : `in ${minutes} minutes`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return hours === 1 ? 'in an hour' : `in ${hours} hours`
  const days = Math.round(hours / 24)
  return days === 1 ? 'in a day' : `in ${days} days`
}

export type PrintState = 'never' | 'current' | 'stale'

/** Never printed, printed and up to date, or changed since the last print. */
export function printState(order: Pick<Order, 'lastPrintedAt' | 'updatedAt'>): PrintState {
  if (!order.lastPrintedAt) return 'never'
  return order.lastPrintedAt >= order.updatedAt ? 'current' : 'stale'
}

export function itemCount(order: Pick<Order, 'items'>): number {
  return order.items.reduce((sum, i) => sum + i.quantity, 0)
}

/** Every step done: the order shows a green check and no longer has progress to track. */
export const isCompleted = (order: Pick<Order, 'completedSteps' | 'status'>): boolean =>
  order.status !== 'canceled' && order.completedSteps >= PROGRESS_STEPS.length

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = { pickup: 'Pickup', delivery: 'Delivery', 'to-go': 'Togo' }

/** Distinct product photos for the card collage, at most 4. */
export function orderImages(order: Pick<Order, 'items'>): string[] {
  return [...new Set(order.items.map((i) => i.imageUrl).filter((u): u is string => u !== null))].slice(0, 4)
}

/** An item is finished when it's marked so, or when the whole order is completed. */
export const isItemComplete = (order: Pick<Order, 'completedSteps'>, item: OrderItem): boolean =>
  order.completedSteps >= PROGRESS_STEPS.length || Boolean(item.completed)

export const completedItems = (order: Pick<Order, 'completedSteps' | 'items'>): number =>
  order.items.filter((i) => isItemComplete(order, i)).length

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase())
    .slice(0, 2)
    .join('')
}

/** Where the order goes: the delivery address, or the pickup store. */
export function fulfillmentPlace(order: Pick<Order, 'fulfillment' | 'delivery' | 'store'>): { line1: string; line2: string } {
  if (order.fulfillment === 'delivery' && order.delivery) {
    return { line1: order.delivery.address, line2: order.delivery.unit ?? '' }
  }
  return { line1: order.store.name, line2: `${order.store.city} ${order.store.zip}` }
}

export function itemsSubtotal(order: Pick<Order, 'items'>): number {
  return order.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0)
}
