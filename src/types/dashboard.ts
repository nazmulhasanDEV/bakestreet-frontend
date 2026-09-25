import type { Cents } from '@/types/domain'
import type { PaymentMethod, SalesChannel } from '@/types/orders'

export interface Breakdown<K extends string> {
  key: K
  amount: Cents
}

// GET /api/dashboard/summary — today's numbers
export interface DashboardSummary {
  totalSales: Cents
  orderCount: number
  tips: Cents
  collected: Cents
  paymentCount: number
  channels: Breakdown<SalesChannel>[]
  payments: Breakdown<PaymentMethod>[]
  toGo: { amount: Cents; orderCount: number }
  future: { amount: Cents; orderCount: number }
}
