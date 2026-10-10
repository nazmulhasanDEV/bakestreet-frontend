import { useQuery } from '@tanstack/react-query'
import { catalogService } from '@/services/catalogService'

export function useCatalogCategories(q: string) {
  return useQuery({
    queryKey: ['catalog', 'categories', q],
    queryFn: () => catalogService.categories(q),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  })
}

/** Items in a category, or matching a search (one of the two). */
export function useCatalogItems(params: { categoryId?: string; q?: string }) {
  return useQuery({
    queryKey: ['catalog', 'items', params.categoryId ?? null, params.q ?? ''],
    queryFn: () => catalogService.items(params),
    enabled: Boolean(params.categoryId || params.q),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  })
}

export function useCatalogItem(id: string) {
  return useQuery({ queryKey: ['catalog', 'item', id], queryFn: () => catalogService.item(id), staleTime: 5 * 60_000 })
}

export function useItemTypes() {
  return useQuery({ queryKey: ['catalog', 'item-types'], queryFn: catalogService.itemTypes, staleTime: 5 * 60_000 })
}

export function useCustomItemTags() {
  return useQuery({ queryKey: ['catalog', 'custom-item-tags'], queryFn: catalogService.customItemTags, staleTime: 5 * 60_000 })
}
