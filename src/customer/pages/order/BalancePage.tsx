import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CardPayment, type PaidCard } from '@/customer/components/checkout/CardPayment'
import { ErrorAlert } from '@/customer/components/ui/ErrorAlert'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { ACTION, PageProblem } from '@/customer/components/ui/PageProblem'
import { formatPrice, longDate } from '@/customer/lib/shop'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { MessageCard } from '@/customer/pages/InfoPages'
import { storefrontService } from '@/customer/services/storefrontService'

/** /order/{id}/balance-payment: "Payment Due" — the rest of a deposit order, by card. */
export function BalancePage() {
  usePageTitle('Payment Due')
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const key = ['storefront', 'orders', id]
  const order = useQuery({ queryKey: key, queryFn: () => storefrontService.order(id) })
  const pay = useMutation({
    mutationFn: (card: PaidCard) => storefrontService.payBalance(id, { amount: order.data!.payment.due, card }),
    onSuccess: (paid) => {
      queryClient.setQueryData(key, paid)
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'my'] })
      navigate(`/order/${encodeURIComponent(id)}`)
    },
    // The amount may have changed meanwhile: show it as it is now.
    onError: () => void order.refetch(),
  })
  if (order.isPending) return <LoadingBar label="Loading the payment" />
  if (order.isError) return <PageProblem error={order.error} what="this payment" onRetry={() => order.refetch()} />
  const { due } = order.data.payment
  const orderUrl = `/order/${encodeURIComponent(id)}`
  if (!due && !pay.isSuccess)
    return (
      <MessageCard iconTone="ink" icon={<CircleCheck size={80} strokeWidth={1.25} aria-hidden />} title="Nothing to pay" message={order.data.status === 'canceled' ? 'This order has been canceled.' : 'This order is already paid in full.'}>
        <Link to={orderUrl} className={ACTION}>
          View order
        </Link>
      </MessageCard>
    )
  return (
    <div className="mx-auto max-w-[900px] px-4 py-10 sm:px-6">
      <h1 className="mb-[11px] text-[32px] leading-[1.167] font-bold tracking-[-0.5px] text-ink">Payment Due</h1>
      <p className="mb-4 text-base text-ink">
        For your{' '}
        <Link to={orderUrl} className="text-brand underline">
          {longDate(order.data.fulfillment.date).replace(/^\w+, /, '')}
        </Link>{' '}
        order
      </p>
      <div className="rounded bg-surface pt-4 shadow-[0_2px_1px_-1px_rgb(0_0_0/0.2),0_1px_1px_0_rgb(0_0_0/0.14),0_1px_3px_0_rgb(0_0_0/0.12)] sm:px-2">
        <div className="mx-4 my-4 flex justify-between gap-4 rounded bg-page p-4 text-base">
          <p className="text-muted">Amount Due</p>
          <p className="text-ink">{formatPrice(due)}</p>
        </div>
        {pay.error ? <ErrorAlert className="mx-4">{pay.error.message}</ErrorAlert> : null}
        <h2 className="mt-4 px-4 text-xs leading-6 tracking-[1px] text-muted uppercase">Card Details</h2>
        <CardPayment amount={due} busy={pay.isPending} onPay={(card) => card && pay.mutate(card)} />
      </div>
    </div>
  )
}
