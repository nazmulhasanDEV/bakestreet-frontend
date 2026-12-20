import { apiRequest } from '@/services/http'
import type { Account, AddToCartRequest, Cart, ChatMessage, CheckoutRequest, CheckoutResponse, CustomerOrder, CustomerQuote, DesignSearchResponse, EventCard, Faq, FlavorsResponse, GalleryResponse, GalleryTagResponse, ItemDetail, MyOrdersResponse, OrdersTab, PayBalanceRequest, QuoteRequest, QuoteResponse, SendMessageRequest, ShopResponse, StorefrontHome, VerifyCodeResponse } from '@/customer/types/storefront'

export type ChatSubject = 'orders' | 'quotes'

export const storefrontService = {
  home: () => apiRequest<StorefrontHome>('/storefront/home'),
  shop: () => apiRequest<ShopResponse>('/storefront/shop'),
  item: (id: string) => apiRequest<ItemDetail>(`/storefront/items/${encodeURIComponent(id)}`),
  cart: () => apiRequest<Cart>('/storefront/cart'),
  /** Start over with an empty cart (picking a different date does this on the site). */
  newCart: () => apiRequest<Cart>('/storefront/cart', { method: 'DELETE' }),
  addToCart: (body: AddToCartRequest) => apiRequest<Cart>('/storefront/cart/lines', { method: 'POST', body: JSON.stringify(body) }),
  /** The cart at /cart/{id}. */
  cartById: (id: string) => apiRequest<Cart>(`/storefront/carts/${encodeURIComponent(id)}`),
  setQuantity: (cartId: string, lineId: string, quantity: number) =>
    apiRequest<Cart>(`/storefront/carts/${encodeURIComponent(cartId)}/lines/${encodeURIComponent(lineId)}`, { method: 'PATCH', body: JSON.stringify({ quantity }) }),
  removeLine: (cartId: string, lineId: string) => apiRequest<Cart>(`/storefront/carts/${encodeURIComponent(cartId)}/lines/${encodeURIComponent(lineId)}`, { method: 'DELETE' }),
  checkout: (body: CheckoutRequest) => apiRequest<CheckoutResponse>('/storefront/checkout', { method: 'POST', body: JSON.stringify(body) }),
  /** Every theme a design can be searched by (the "Search by Theme" suggestions). */
  designTags: () => apiRequest<{ tags: string[] }>('/storefront/design-tags'),
  searchDesigns: (q: string, occasion: string) => apiRequest<DesignSearchResponse>(`/storefront/designs?${new URLSearchParams({ q, occasion }).toString()}`),
  requestQuote: (body: QuoteRequest) => apiRequest<QuoteResponse>('/storefront/quotes', { method: 'POST', body: JSON.stringify(body) }),
  verifyQuote: (id: string, code: string) => apiRequest<VerifyCodeResponse>(`/storefront/quotes/${encodeURIComponent(id)}/verify-code`, { method: 'PUT', body: JSON.stringify({ code }) }),
  gallery: () => apiRequest<GalleryResponse>('/storefront/gallery'),
  galleryTag: (tag: string, limit?: number) => apiRequest<GalleryTagResponse>(`/storefront/gallery/${encodeURIComponent(tag)}${limit ? `?limit=${limit}` : ''}`),
  flavors: () => apiRequest<FlavorsResponse>('/storefront/flavors'),
  faq: () => apiRequest<Faq[]>('/storefront/faq'),
  events: () => apiRequest<EventCard[]>('/storefront/events'),
  /** How a card payment ended after the bank's extra check (Stripe's payment intent on the site). */
  paymentIntent: (clientSecret: string) => apiRequest<{ status: string }>(`/storefront/payment-intents/${encodeURIComponent(clientSecret)}`),
  /** The order made from a paid cart, once it exists. */
  paymentStatus: (orderId: string, cartId: string) => apiRequest<{ orderId: string | null }>(`/storefront/payment-status?${new URLSearchParams({ orderId, cartId }).toString()}`),
  order: (id: string) => apiRequest<CustomerOrder>(`/storefront/orders/${encodeURIComponent(id)}`),
  payBalance: (id: string, body: PayBalanceRequest) => apiRequest<CustomerOrder>(`/storefront/orders/${encodeURIComponent(id)}/payment`, { method: 'POST', body: JSON.stringify(body) }),
  quote: (id: string) => apiRequest<CustomerQuote>(`/storefront/quotes/${encodeURIComponent(id)}`),
  /** PROCEED TO CHECKOUT: a cart with the quoted items. */
  acceptQuote: (id: string) => apiRequest<{ cartId: string }>(`/storefront/quotes/${encodeURIComponent(id)}/cart`, { method: 'POST' }),
  messages: (about: ChatSubject, id: string) => apiRequest<{ messages: ChatMessage[] }>(`/storefront/${about}/${encodeURIComponent(id)}/messages`),
  sendMessage: (about: ChatSubject, id: string, body: SendMessageRequest) => apiRequest<{ message: ChatMessage }>(`/storefront/${about}/${encodeURIComponent(id)}/messages`, { method: 'POST', body: JSON.stringify(body) }),
  /** `link` is only sent while trying things out, when no email goes out. */
  requestSignIn: (email: string) => apiRequest<{ link?: string }>('/storefront/sign-in', { method: 'POST', body: JSON.stringify({ email }) }),
  completeSignIn: (token: string) => apiRequest<{ customer: Account }>('/storefront/sign-in/complete', { method: 'POST', body: JSON.stringify({ token }) }),
  signOut: () => apiRequest<{ customer: null }>('/storefront/sign-out', { method: 'POST' }),
  account: () => apiRequest<{ customer: Account | null }>('/storefront/account'),
  myOrders: (tab: OrdersTab) => apiRequest<MyOrdersResponse>(`/storefront/my/orders?tab=${tab}`),
}
