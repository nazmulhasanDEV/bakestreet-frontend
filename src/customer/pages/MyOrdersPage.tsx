import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Image as ImageIcon, ReceiptText, ShoppingBag, Truck } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { ACTION } from '@/customer/components/ui/PageProblem'
import { formatPrice, longDate, shortDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { CustomerOrder, OrdersTab } from '@/customer/types/storefront'
import { ApiError } from '@/services/http'
import { cn } from '@/lib/cn'
import { bakeryDay } from '@/lib/time'

const TABS: { id: OrdersTab; label: string }[] = [
  { id: 'open', label: 'Open' },
  { id: 'completed', label: 'Completed' },
]

/** /my/orders?tab=open|completed: a signed-in customer's orders. */
export function MyOrdersPage() {
  usePageTitle('My orders')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const tab: OrdersTab = params.get('tab') === 'completed' ? 'completed' : 'open'
  const orders = useQuery({ queryKey: ['storefront', 'my', tab], queryFn: () => storefrontService.myOrders(tab), placeholderData: (old) => old })
  const signOut = useMutation({
    mutationFn: storefrontService.signOut,
    onSuccess: () => {
      queryClient.setQueryData(['storefront', 'account'], { customer: null })
      navigate('/login', { replace: true })
      queryClient.removeQueries({ queryKey: ['storefront', 'my'] })
    },
  })

  if (orders.error instanceof ApiError && orders.error.status === 401) return <Navigate to="/login" replace />
  if (orders.isPending) return <LoadingBar label="Loading your orders" />
  const loading = orders.isPlaceholderData
  return (
    <>
      {loading ? <LoadingBar label="Loading your orders" /> : null}
      <div className="mx-auto max-w-[600px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-8 flex items-start justify-between gap-4">
          <h1 className="min-w-0 text-[28px] leading-[1.167] font-bold tracking-[-0.5px] break-words text-ink sm:text-[32px]">👋 {orders.data?.customer.name ?? 'there'}</h1>
          <button type="button" onClick={() => signOut.mutate()} disabled={signOut.isPending} className="min-h-11 shrink-0 text-sm text-muted underline transition-colors duration-150 hover:text-ink">
            Sign out
          </button>
        </div>
        <div role="tablist" aria-label="Orders" className="mb-5 grid grid-cols-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab}
              onClick={() => setParams({ tab: t.id })}
              className={cn('min-h-11 border-b-[3px] py-2.5 text-base font-semibold tracking-[0.04em] uppercase transition-colors duration-150', t.id === tab ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink')}
            >
              {t.label}
            </button>
          ))}
        </div>
        {orders.isError ? (
          <div role="alert" className="text-center">
            <p className="mb-4 text-danger">We couldn't load your orders. Please try again.</p>
            <button type="button" onClick={() => orders.refetch()} className={ACTION}>
              Try again
            </button>
          </div>
        ) : loading ? null : orders.data.orders.length ? (
          orders.data.orders.map((o) => <OrderCard key={o.id} order={o} />)
        ) : (
          <p className="rounded-lg border border-dashed border-black/12 bg-[#fafafa] px-4 py-8 text-center text-muted">No orders in this tab.</p>
        )}
      </div>
    </>
  )
}

function OrderCard({ order }: { order: CustomerOrder }) {
  const { payment: p, fulfillment: f } = order
  const image = order.items.find((i) => i.imageUrl)?.imageUrl
  const pieces = order.items.reduce((n, i) => n + i.quantity, 0)
  const late = p.due > 0 && p.dueDate < bakeryDay()
  const row = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-relaxed tracking-[0.04em] text-nav uppercase'
  const Way = f.type === 'delivery' ? Truck : ShoppingBag
  const url = `/order/${encodeURIComponent(order.id)}`
  return (
    <article className="mb-3.5 rounded-lg border border-black/12 bg-surface p-[18px] sm:p-5">
      <div className="flex items-start gap-[18px]">
        <div className="size-20 shrink-0 overflow-hidden rounded bg-band sm:size-[88px]">
          {image ? (
            <img src={image} alt="" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-faint">
              <ImageIcon className="size-1/2" strokeWidth={1.25} aria-hidden />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <h2 className="text-[17px] leading-[1.35] font-semibold text-ink sm:text-lg">{longDate(f.date)}</h2>
          <p className={row}>
            <Way size={21} strokeWidth={1.5} aria-hidden />
            <span>{f.type}</span>
            <Dot />
            <span className="min-w-0 break-words">{f.type === 'delivery' ? 'In-House' : f.street}</span>
          </p>
          <p className={row}>
            <ReceiptText size={21} strokeWidth={1.5} aria-hidden />
            <span>
              {pieces} {pieces === 1 ? 'item' : 'items'}
            </span>
            <Dot />
            <span>
              {formatPrice(p.total)}
              {order.status === 'canceled' ? ' (Canceled)' : p.due > 0 ? <span className={late ? 'text-danger' : undefined}> (Due {shortDate(p.dueDate)}{late ? ' · Past due' : ''})</span> : ' (Paid in full)'}
            </span>
          </p>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
        {p.due > 0 ? (
          <Link to={`${url}/balance-payment`} className="inline-flex min-h-11 items-center justify-center rounded bg-brand px-4 text-[14.4px] font-medium text-white uppercase transition-colors duration-150 hover:bg-brand-hover">
            Pay now
          </Link>
        ) : null}
        <Link to={url} className="inline-flex min-h-11 items-center justify-center rounded bg-quote px-4 text-[14.4px] font-medium text-white uppercase transition-colors duration-150 hover:bg-quote-hover">
          View Details
        </Link>
      </div>
    </article>
  )
}

const Dot = () => (
  <span className="text-[10px] text-[#ccc]" aria-hidden>
    ●
  </span>
)
