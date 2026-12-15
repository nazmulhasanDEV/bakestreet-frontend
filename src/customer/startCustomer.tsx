import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App'
import { ApiError } from '@/services/http'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 4xx answers won't change on retry; only retry network/server errors.
      retry: (failureCount, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
    },
  },
})

async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return
  const { REAL_AREAS } = await import('@/mocks/realApi')
  if (REAL_AREAS.has('storefront')) return
  const { worker } = await import('@/customer/mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
}

/** Starts the customer website (everything outside /admin). */
export async function startCustomer(root: HTMLElement) {
  await enableMocks()
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
}
