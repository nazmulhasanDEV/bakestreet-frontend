import type { Cents } from '@/types/domain'

const formatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export function formatMoney(cents: Cents): string {
  return formatter.format(cents / 100)
}

const dollarsFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** Whole dollars, for summaries: "$9,330" */
export function formatDollars(cents: Cents): string {
  return dollarsFormatter.format(cents / 100)
}

/** A part of a total as a whole percentage (0 when the total is 0). */
export function percentOf(amount: Cents, total: Cents): number {
  return total > 0 ? Math.round((amount / total) * 100) : 0
}

/** With its sign: "+$65.00", "+$0.00", "−$4.50" */
export function formatSignedMoney(cents: Cents): string {
  return `${cents < 0 ? '−' : '+'}${formatMoney(Math.abs(cents))}`
}
