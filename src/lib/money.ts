import type { Cents } from '@/types/domain'

const formatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
})

export function formatMoney(cents: Cents): string {
  return formatter.format(cents / 100)
}
