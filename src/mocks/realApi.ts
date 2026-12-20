/**
 * Moving to the real backend one area at a time.
 *
 * `VITE_REAL_API` lists the areas the FastAPI backend serves, e.g. `VITE_REAL_API=picker,quotes`.
 * Mock handlers for those areas are switched off, so their requests pass through to `/api`, which the
 * Vite dev server proxies to the backend (`VITE_API_PROXY_TARGET`, default http://localhost:8000).
 * Everything else stays mocked. Empty = all mocked.
 */

/** `storefront`: the customer website. `picker`: "+ Standard item" / "+ Custom item" on Create. `catalog`: the Catalog page (list, filters, export, Add / Edit item). */
export const AREAS = ['auth', 'settings', 'customers', 'picker', 'catalog', 'photos', 'orders', 'create', 'quotes', 'dashboard', 'notifications', 'support', 'storefront'] as const
export type Area = (typeof AREAS)[number]

const listed = (import.meta.env.VITE_REAL_API ?? '')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter((s): s is Area => (AREAS as readonly string[]).includes(s))

/**
 * Areas on the real backend. Login (`auth`) joins automatically whenever any area is real: FastAPI only
 * answers signed-in requests, so the session cookie must come from FastAPI's own login.
 */
export const REAL_AREAS: ReadonlySet<Area> = new Set(listed.length ? (['auth', ...listed] as Area[]) : [])

/** Which area an endpoint belongs to; null for ones that always stay mocked. */
export function areaOf(method: string, path: string): Area | null {
  const m = method.toUpperCase()
  if (path.startsWith('/api/auth/') || path === '/api/me') return 'auth'
  if (path === '/api/stores' || path.startsWith('/api/settings/')) return 'settings'
  if (/^\/api\/customers\/[^/]+\/orders/.test(path)) return 'orders'
  if (/^\/api\/customers\/[^/]+\/quotes/.test(path)) return 'quotes'
  if (path.startsWith('/api/customers')) return 'customers'
  if (path === '/api/dev/catalog-variants') return 'picker'
  if (path.startsWith('/api/catalog/list') || path === '/api/catalog/export' || path === '/api/catalog/sizes' || path.endsWith('/edit')) return 'catalog'
  // Changes (Add / Edit item, new category) come from the Catalog page.
  if (path.startsWith('/api/catalog') && m !== 'GET') return 'catalog'
  if (path.startsWith('/api/catalog')) return 'picker'
  if (path.startsWith('/api/photos')) return 'photos'
  if ((m === 'POST' && path === '/api/orders') || path.startsWith('/api/quick-charges')) return 'create'
  if (path.startsWith('/api/orders') || path.startsWith('/api/production') || path.startsWith('/api/reports')) return 'orders'
  if (path.startsWith('/api/quotes')) return 'quotes'
  if (path.startsWith('/api/dashboard')) return 'dashboard'
  if (path.startsWith('/api/notifications')) return 'notifications'
  if (path.startsWith('/api/support')) return 'support'
  if (path.startsWith('/api/storefront')) return 'storefront'
  return null
}

export const usesRealApi = REAL_AREAS.size > 0
