import { apiRequest } from '@/services/http'
import type {
  CustomerDetailResponse,
  CustomerOrdersResponse,
  CustomerQuotesResponse,
  CustomerResponse,
  UpdateCustomerRequest,
} from '@/types/customers'

const path = (id: string) => `/customers/${encodeURIComponent(id)}`

export const customerService = {
  get: (id: string) => apiRequest<CustomerDetailResponse>(path(id)),

  update: (id: string, input: UpdateCustomerRequest) =>
    apiRequest<CustomerResponse>(path(id), { method: 'PATCH', body: JSON.stringify(input) }),

  orders: (id: string, cursor: string | null) =>
    apiRequest<CustomerOrdersResponse>(`${path(id)}/orders${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`),

  quotes: (id: string) => apiRequest<CustomerQuotesResponse>(`${path(id)}/quotes`),
}
