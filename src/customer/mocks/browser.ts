import { setupWorker } from 'msw/browser'
import { handlers } from '@/customer/mocks/handlers'

export const worker = setupWorker(...handlers)
