import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App'
import { ApiError } from '@/services/http'

/** A 401 anywhere means the session ended (logged out elsewhere, or the 1-day limit): re-check who's
 * signed in, which sends the app to the login page (see RequireAuth). */
function onApiError(error: unknown, key?: readonly unknown[]) {
  if (error instanceof ApiError && error.status === 401 && key?.[0] !== 'me') {
    void queryClient.invalidateQueries({ queryKey: ['me'] })
  }
}

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error, query) => onApiError(error, query.queryKey) }),
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      // A wrong password on the login form is a 401 too, but it isn't an ended session.
      if (mutation.options.mutationKey?.[0] !== 'login') onApiError(error)
    },
  }),
  defaultOptions: {
    queries: {
      // 4xx answers (not found, bad request) won't change on retry; only retry network/server errors.
      retry: (failureCount, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
      refetchOnWindowFocus: true,
    },
  },
})

async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCKS !== 'true') return
  const { worker } = await import('@/mocks/browser')
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
}

/** Starts the staff admin (everything under /admin). */
export async function startAdmin(root: HTMLElement) {
  document.title = 'BakeStreet — Admin'
  const icon = document.querySelector<HTMLLinkElement>('link[rel=icon]')
  if (icon) Object.assign(icon, { type: 'image/svg+xml', href: '/favicon.svg' })
  document.querySelector('meta[name=theme-color]')?.remove()
  // Staff pages stay out of search engines.
  document.head.append(Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }))
  await enableMocks()
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
}
