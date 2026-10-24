import { useQueryClient } from '@tanstack/react-query'
import type { QuoteResponse } from '@/types/quotes'

/** Keeps every view of a quote (page, lists) in step after a change. */
export function useQuoteSaved(id: string) {
  const queryClient = useQueryClient()
  return (response: QuoteResponse) => {
    queryClient.setQueryData<QuoteResponse>(['quotes', 'detail', id], response)
    void queryClient.invalidateQueries({ queryKey: ['quotes'], predicate: (q) => q.queryKey[1] !== 'detail' })
    void queryClient.invalidateQueries({ queryKey: ['customers'] })
  }
}
