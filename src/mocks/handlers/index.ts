import { customerHandlers } from '@/mocks/handlers/customers'
import { dashboardHandlers } from '@/mocks/handlers/dashboard'
import { notificationHandlers } from '@/mocks/handlers/notifications'
import { orderHandlers } from '@/mocks/handlers/orders'
import { supportHandlers } from '@/mocks/handlers/support'
import { userHandlers } from '@/mocks/handlers/user'

export const handlers = [...userHandlers, ...supportHandlers, ...notificationHandlers, ...orderHandlers, ...customerHandlers, ...dashboardHandlers]
