import { apiRequest } from '@/services/http'
import type { CreateOrderRequest, CreateOrderResponse } from '@/types/itemizedOrders'

export const itemizedOrderService = {
  create: (input: CreateOrderRequest) => apiRequest<CreateOrderResponse>('/orders', { method: 'POST', body: JSON.stringify(input) }),
}
