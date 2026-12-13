import { contentHandlers } from '@/customer/mocks/handlers/content'
import { quoteHandlers } from '@/customer/mocks/handlers/quote'
import { storefrontHandlers } from '@/customer/mocks/handlers/storefront'

export const handlers = [...storefrontHandlers, ...quoteHandlers, ...contentHandlers]
