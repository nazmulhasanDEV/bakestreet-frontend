import { apiRequest } from '@/services/http'
import type {
  ListOrdersParams,
  OrderDetailResponse,
  OrderTransfersResponse,
  RefundOrderRequest,
  MessagingSettings,
  PaymentSettings,
  OrderMessagesResponse,
  SendOrderMessageRequest,
  SendOrderMessageResponse,
  ReceiptChannel,
  SendReceiptResponse,
  StorePolicy,
  StoresResponse,
  UpdateFulfillmentRequest,
  ListOrdersResponse,
  OrderFilterOptions,
  OrderFilters,
  OrderResponse,
  PrintingSettings,
  PrintLayout,
  UpcomingDaysResponse,
} from '@/types/orders'

const PAGE_SIZE = 20

function filterParams(filters: Partial<OrderFilters>, params = new URLSearchParams()) {
  for (const key of ['type', 'fulfillment', 'store', 'status'] as const) {
    const values = filters[key]
    if (values && values.length > 0) params.set(key, values.join(','))
  }
  return params
}

export const orderService = {
  list: ({ view, range, date, from, to, limit = PAGE_SIZE, cursor, ...filters }: ListOrdersParams) => {
    const params = filterParams(filters, new URLSearchParams({ view, limit: String(limit) }))
    if (range) params.set('range', range)
    if (date) params.set('date', date)
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (cursor) params.set('cursor', cursor)
    return apiRequest<ListOrdersResponse>(`/orders?${params}`)
  },

  filterOptions: () => apiRequest<OrderFilterOptions>('/orders/filters'),

  upcomingDays: (filters: Partial<OrderFilters>) =>
    apiRequest<UpcomingDaysResponse>(`/orders/upcoming-days?${filterParams(filters)}`),

  rangeDays: (from: string, to: string, filters: Partial<OrderFilters>) =>
    apiRequest<UpcomingDaysResponse>(`/orders/range-days?${filterParams(filters, new URLSearchParams({ from, to }))}`),

  updateProgress: (id: string, completedSteps: number) =>
    apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}/progress`, {
      method: 'PUT',
      body: JSON.stringify({ completedSteps }),
    }),

  markPrinted: (id: string, layout: PrintLayout) =>
    apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}/printed`, {
      method: 'POST',
      body: JSON.stringify({ layout }),
    }),

  printingSettings: () => apiRequest<PrintingSettings>('/settings/printing'),

  get: (id: string) => apiRequest<OrderDetailResponse>(`/orders/${encodeURIComponent(id)}`),

  transfers: (id: string) => apiRequest<OrderTransfersResponse>(`/orders/${encodeURIComponent(id)}/transfers`),

  updateInstructions: (id: string, instructions: string | null) =>
    apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ instructions }),
    }),

  updateFulfillment: (id: string, input: UpdateFulfillmentRequest) =>
    apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}/fulfillment`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  stores: () => apiRequest<StoresResponse>('/stores'),

  refund: (id: string, body: RefundOrderRequest) =>
    apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}/refunds`, { method: 'POST', body: JSON.stringify(body) }),

  cancel: (id: string) => apiRequest<OrderResponse>(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),

  storePolicy: () => apiRequest<StorePolicy>('/settings/store-policy'),

  sendReceipt: (id: string, channel: ReceiptChannel) =>
    apiRequest<SendReceiptResponse>(`/orders/${encodeURIComponent(id)}/receipt`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),

  messagingSettings: () => apiRequest<MessagingSettings>('/settings/messaging'),

  paymentSettings: () => apiRequest<PaymentSettings>('/settings/payments'),

  messages: (id: string) => apiRequest<OrderMessagesResponse>(`/orders/${encodeURIComponent(id)}/messages`),

  sendMessage: (id: string, input: SendOrderMessageRequest) =>
    apiRequest<SendOrderMessageResponse>(`/orders/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
}
