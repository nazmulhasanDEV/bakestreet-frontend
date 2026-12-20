import type { HttpHandler } from 'msw'
import { catalogHandlers } from '@/mocks/handlers/catalog'
import { catalogListHandlers } from '@/mocks/handlers/catalogList'
import { customerHandlers } from '@/mocks/handlers/customers'
import { dashboardHandlers } from '@/mocks/handlers/dashboard'
import { itemizedOrderHandlers } from '@/mocks/handlers/itemizedOrders'
import { notificationHandlers } from '@/mocks/handlers/notifications'
import { orderHandlers } from '@/mocks/handlers/orders'
import { photoHandlers } from '@/mocks/handlers/photos'
import { productionHandlers } from '@/mocks/handlers/production'
import { quickChargeHandlers } from '@/mocks/handlers/quickCharge'
import { quoteHandlers } from '@/mocks/handlers/quotes'
import { reportsHandlers } from '@/mocks/handlers/reports'
import { salesReportHandlers } from '@/mocks/handlers/salesReports'
import { staffHandlers } from '@/mocks/handlers/staff'
import { supportHandlers } from '@/mocks/handlers/support'
import { userHandlers } from '@/mocks/handlers/user'
import { areaOf, REAL_AREAS } from '@/mocks/realApi'

const allHandlers: HttpHandler[] = [...userHandlers, ...staffHandlers, ...supportHandlers, ...notificationHandlers, ...orderHandlers, ...quoteHandlers, ...customerHandlers, ...dashboardHandlers, ...productionHandlers, ...reportsHandlers, ...salesReportHandlers, ...quickChargeHandlers, ...catalogHandlers, ...catalogListHandlers, ...photoHandlers, ...itemizedOrderHandlers]

/** Mock handlers, minus the areas served by the real backend (VITE_REAL_API). */
export const handlers = allHandlers.filter((h) => {
  const area = areaOf(String(h.info.method), String(h.info.path))
  return area === null || !REAL_AREAS.has(area)
})
