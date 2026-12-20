import { contentHandlers } from '@/customer/mocks/handlers/content'
import { orderHandlers } from '@/customer/mocks/handlers/orders'
import { quoteHandlers } from '@/customer/mocks/handlers/quote'
import { storefrontHandlers } from '@/customer/mocks/handlers/storefront'

export const handlers = [...storefrontHandlers, ...orderHandlers, ...quoteHandlers, ...contentHandlers]
