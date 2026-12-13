import { apiRequest } from '@/services/http'
import type { AddToCartRequest, Cart, CheckoutRequest, CheckoutResponse, DesignSearchResponse, EventCard, Faq, FlavorsResponse, GalleryResponse, GalleryTagResponse, ItemDetail, QuoteRequest, QuoteResponse, ShopResponse, StorefrontHome, VerifyCodeResponse } from '@/customer/types/storefront'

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
}
