import { catalogHandlers } from '@/mocks/handlers/catalog'
import { catalogListHandlers } from '@/mocks/handlers/catalogList'
import { customerHandlers } from '@/mocks/handlers/customers'
import { dashboardHandlers } from '@/mocks/handlers/dashboard'
import { itemizedOrderHandlers } from '@/mocks/handlers/itemizedOrders'
import { notificationHandlers } from '@/mocks/handlers/notifications'
import { orderHandlers } from '@/mocks/handlers/orders'
import { photoHandlers } from '@/mocks/handlers/photos'
import { quickChargeHandlers } from '@/mocks/handlers/quickCharge'
import { quoteHandlers } from '@/mocks/handlers/quotes'
import { supportHandlers } from '@/mocks/handlers/support'
import { userHandlers } from '@/mocks/handlers/user'

export const handlers = [...userHandlers, ...supportHandlers, ...notificationHandlers, ...orderHandlers, ...quoteHandlers, ...customerHandlers, ...dashboardHandlers, ...quickChargeHandlers, ...catalogHandlers, ...catalogListHandlers, ...photoHandlers, ...itemizedOrderHandlers]
