import { apiRequest } from '@/services/http'
import type { QuickChargeRequest, QuickChargeResponse } from '@/types/quickCharge'

export const quickChargeService = {
  submit: (input: QuickChargeRequest) =>
    apiRequest<QuickChargeResponse>('/quick-charges', { method: 'POST', body: JSON.stringify(input) }),
}
