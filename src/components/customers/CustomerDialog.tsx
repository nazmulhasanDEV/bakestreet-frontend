import { useState } from 'react'
import { Link } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { CustomerOrders, CustomerQuotes } from '@/components/customers/CustomerLists'
import { useCustomer } from '@/components/customers/useCustomers'
import { Skeleton } from '@/components/ui/Skeleton'
import { UnderlineTabs } from '@/components/ui/UnderlineTabs'
import { formatMoney } from '@/lib/money'
import { initials } from '@/lib/initials'

type Tab = 'orders' | 'quotes'
const TABS: { value: Tab; label: string }[] = [
  { value: 'orders', label: 'Orders' },
  { value: 'quotes', label: 'Quotes' },
]


/** A customer at a glance (from a quote): orders, spend, phone, and their orders and quotes, without leaving the page. */
export function CustomerDialog({ customerId, name, open, onOpenChange }: { customerId: string; name: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [tab, setTab] = useState<Tab>('orders')
  const { data, isPending, isError, refetch, isRefetching } = useCustomer(customerId)

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="support-panel-in fixed inset-0 z-[60] flex flex-col overflow-clip bg-bg shadow-2xl outline-none pt-[env(safe-area-inset-top)] md:inset-auto md:top-1/2 md:left-1/2 md:h-[calc(100dvh-4rem)] md:w-[calc(100vw-2rem)] md:max-w-[660px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pt-0"
        >
          <header className="flex shrink-0 items-start gap-4 bg-bg px-4 pt-4 pb-5 md:px-6 md:pt-5">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-text text-xl font-medium text-white" aria-hidden>
              {initials(name)}
            </span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-lg font-semibold text-text">{data?.customer.name ?? name}</Dialog.Title>
              {isPending ? (
                <div className="mt-2 space-y-2" aria-label="Loading customer">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-3 w-32" />
                </div>
              ) : isError && !data ? (
                <p role="alert" className="mt-1 text-sm text-text-muted">
                  Couldn't load this customer.{' '}
                  <button type="button" onClick={() => refetch()} disabled={isRefetching} className="font-medium text-accent underline underline-offset-4">
                    Retry
                  </button>
                </p>
              ) : (
                <>
                  <p className="mt-1 text-xs tracking-widest text-text-muted uppercase">
                    {data.stats.orderCount} orders • {formatMoney(data.stats.totalSpend).replace(/\.\d\d$/, '')} spend
                  </p>
                  <a href={`tel:${data.customer.phone.replace(/[^\d+]/g, '')}`} className="mt-1 block text-xs tracking-widest text-text-muted lg:hover:underline">
                    {data.customer.phone}
                  </a>
                </>
              )}
              <Link
                to={`/customers/${customerId}`}
                className="mt-3 inline-flex h-11 items-center rounded border border-border bg-surface px-3 text-sm font-medium tracking-wide text-text-muted uppercase transition-colors duration-150 active:bg-black/10 lg:h-9 lg:hover:bg-bg lg:hover:text-text"
              >
                View profile
              </Link>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
            >
              <X size={22} />
            </Dialog.Close>
          </header>
          <div className="scroll-soft min-h-0 flex-1 bg-border-subtle/60 px-4 pt-3 pb-6 md:px-6">
            <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} label="Customer history" />
            <div className="mt-4">{tab === 'orders' ? <CustomerOrders id={customerId} /> : <CustomerQuotes id={customerId} />}</div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
