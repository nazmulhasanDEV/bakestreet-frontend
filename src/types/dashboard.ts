import type { Cents } from '@/types/domain'
import type { PaymentMethod, SalesChannel, Station } from '@/types/orders'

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
  /** In-store sales per station, highest first; stations with no sales today are left out. */
  stations: StationSummary[]
}

export interface StationSummary extends Station {
  amount: Cents
  orderCount: number
  /** Only methods that were used. */
  byMethod: Breakdown<PaymentMethod>[]
}
