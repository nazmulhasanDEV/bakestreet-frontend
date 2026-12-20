import { useQuery } from '@tanstack/react-query'
import { useOrderFilterOptions } from '@/components/orders/useOrders'
import { Button } from '@/components/ui/Button'
import { PrintPreviewModal, PrintWordmark } from '@/components/ui/PrintPreviewModal'
import { Skeleton } from '@/components/ui/Skeleton'
import { titleCase } from '@/lib/titleCase'
import { productionService } from '@/services/productionService'
import type { ProductionSummaryQuery } from '@/types/production'

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Planner → Production → printer icon: every row of the list, not just the page on screen, with its filters and sorting. */
export function ProductionPrintPreview({ query, onClose }: { query: Omit<ProductionSummaryQuery, 'page' | 'pageSize'>; onClose: () => void }) {
  const { data, isError, refetch, isRefetching } = useQuery({
    queryKey: ['orders', 'production', 'print', query],
    queryFn: () => productionService.fullSummary(query),
  })
  const { data: options } = useOrderFilterOptions()
  const stores = query.store.map((id) => options?.stores.find((s) => s.value === id)?.label ?? id)
  // A filtered plan must say so: on paper nothing else shows that items are missing.
  const filters = [...stores, ...(query.q ? [`Name contains “${query.q}”`] : [])].join(' • ')
  const dates = [query.from, query.to].map((d) => day.format(new Date(`${d}T00:00`))).join(' - ')

  return (
    <PrintPreviewModal title="Production Plan Summary" ready={Boolean(data && data.items.length > 0)} onClose={onClose}>
      <div className="pt-8 text-text sm:px-[18px] sm:pt-11 print:p-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-base font-bold sm:text-lg">Production Plan Summary</p>
            <p className="mt-1 text-sm text-text-muted sm:text-[15px]">{dates}</p>
            {filters ? <p className="mt-1 text-sm break-words text-text-muted sm:text-[15px]">{filters}</p> : null}
          </div>
          <div className="shrink-0">
            <PrintWordmark large />
          </div>
        </div>

        {data && data.items.length > 0 ? (
          // A real table, so the headings repeat on every printed page.
          <table className="mt-6 w-full text-left text-base sm:text-lg">
            <thead>
              <tr className="border-b-2 border-text text-xs tracking-wider uppercase sm:text-[13px]">
                <th className="w-24 px-2 py-3 font-medium">Quantity</th>
                <th className="px-2 py-3 font-medium">Item Name</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.key} className="border-b border-border align-top" style={{ breakInside: 'avoid' }}>
                  <td className="tabular px-2 py-2">{row.quantity}</td>
                  <td className="px-2 py-2 break-words">{titleCase(row.name)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : data ? (
          <p className="py-16 text-center text-base text-text-muted">No items are due in this range.</p>
        ) : isError ? (
          <div role="alert" className="flex flex-col items-center py-16 text-center">
            <p className="text-sm font-medium">Couldn't load the production plan</p>
            <Button variant="secondary" className="mt-4" onClick={() => refetch()} disabled={isRefetching}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="mt-6 space-y-2" aria-busy="true" aria-label="Loading items">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-9 rounded-none" />
            ))}
          </div>
        )}
      </div>
    </PrintPreviewModal>
  )
}
