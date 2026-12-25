import { apiRequest } from '@/services/http'
import type { SendOrderMessageRequest } from '@/types/orders'
import type { CancelQuoteRequest, ListQuotesResponse, QuoteMessagesResponse, QuoteResponse, SendQuoteMessageResponse, SendQuoteRequest, UpdateQuoteRequest } from '@/types/quotes'

export const quoteService = {
  get: (id: string) => apiRequest<QuoteResponse>(`/quotes/${encodeURIComponent(id)}`),
  /** Requests waiting for a quote, soonest event first. */
  pending: () => apiRequest<ListQuotesResponse>('/quotes?view=pending'),
  /** Quotes sent that the customer can still accept, soonest event first. */
  active: () => apiRequest<ListQuotesResponse>('/quotes?view=active'),
  /** Every quote whose event is between the two days (YYYY-MM-DD). */
  range: (from: string, to: string) => apiRequest<ListQuotesResponse>(`/quotes?${new URLSearchParams({ view: 'range', from, to })}`),
  messages: (id: string) => apiRequest<QuoteMessagesResponse>(`/quotes/${encodeURIComponent(id)}/messages`),
  sendMessage: (id: string, input: SendOrderMessageRequest) =>
    apiRequest<SendQuoteMessageResponse>(`/quotes/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: UpdateQuoteRequest) => apiRequest<QuoteResponse>(`/quotes/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
  /** Rejects a pending request, or withdraws a sent quote. */
  cancel: (id: string, input: CancelQuoteRequest = {}) =>
    apiRequest<QuoteResponse>(`/quotes/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify(input) }),
  /** "Add Quote": prices a pending request and sends it to the customer. */
  send: (id: string, input: SendQuoteRequest) => apiRequest<QuoteResponse>(`/quotes/${encodeURIComponent(id)}/send`, { method: 'POST', body: JSON.stringify(input) }),
}
