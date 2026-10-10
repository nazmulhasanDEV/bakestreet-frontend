import { apiRequest } from '@/services/http'
import type { CatalogVariantsResponse } from '@/lib/itemVariants'

/** Development aids served by the mock API only. */
export const devService = {
  catalogVariants: () => apiRequest<CatalogVariantsResponse>('/dev/catalog-variants'),
}
