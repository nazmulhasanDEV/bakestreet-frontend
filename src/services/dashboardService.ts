import { apiRequest } from '@/services/http'
import type { DashboardSummary } from '@/types/dashboard'

export const dashboardService = {
  getSummary: () => apiRequest<DashboardSummary>('/dashboard/summary'),
}
