import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react'
import { MessageCard } from '@/customer/pages/InfoPages'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'

type Status = 'checking' | 'processing' | 'success' | 'timeout' | 'fail' | 'unknown'

/**
 * /payment-status?order_id=…&cart_id=…&payment_intent_client_secret=… — where the card company sends the customer
 * back after an extra check (3-D Secure). On the site it asks Stripe how the payment went, then checks every second
 * (up to 14 s) until the order exists. Without those details it just shows "Checking payment status...", as on the site.
 */
export function PaymentStatusPage() {
  usePageTitle()
  const params = new URLSearchParams(window.location.search)
  const orderId = params.get('order_id') ?? ''
  const cartId = params.get('cart_id') ?? ''
  const secret = params.get('payment_intent_client_secret') ?? ''
  const [status, setStatus] = useState<Status>('checking')
  const [confirmedId, setConfirmedId] = useState('')

  useEffect(() => {
    if (!secret) return
    let tries = 0
    let timer = 0
    let stopped = false
    storefrontService
      .paymentIntent(secret)
      .then(({ status: s }) => {
        if (stopped) return
        if (s === 'processing') return setStatus('timeout')
        if (s === 'requires_payment_method') return setStatus('fail')
        if (s !== 'succeeded' && s !== 'requires_capture') return setStatus('unknown')
        setStatus('processing')
        timer = window.setInterval(() => {
          if (++tries > 14) {
            window.clearInterval(timer)
            setStatus('timeout')
            return
          }
          storefrontService
            .paymentStatus(orderId, cartId)
            .then((r) => {
              if (r.orderId && !stopped) {
                window.clearInterval(timer)
                setConfirmedId(r.orderId)
                setStatus('success')
              }
            })
            .catch(() => {})
        }, 1000)
      })
      .catch(() => !stopped && setStatus('unknown'))
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [secret, orderId, cartId])

  if (status === 'checking' || status === 'processing')
    return (
      <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 text-white" role="status">
        <div className="grid justify-items-center gap-4 text-center">
          <Loader2 size={40} className="animate-spin" aria-hidden />
          <p className="text-base">{status === 'processing' ? 'Updating your order...' : 'Checking payment status...'}</p>
        </div>
      </div>
    )

  const big = { size: 112, strokeWidth: 1.25, 'aria-hidden': true }
  if (status === 'success') return <MessageCard iconTone="ink" icon={<CircleCheck {...big} />} title="Payment Successful!" message={`Your order has been confirmed. ${confirmedId ? `Order ID: ${confirmedId}` : ''} You will receive a confirmation email shortly.`} />
  if (status === 'timeout') return <MessageCard iconTone="ink" icon={<CircleCheck {...big} />} title="Waiting for confirmation" message="We're still processing your order. Once complete, we'll notify you via email & text. This may take a few minutes." />
  if (status === 'fail') return <MessageCard iconTone="ink" icon={<CircleAlert {...big} />} title="Payment Failed" message="Please try again. If your payment fails again, please use a different payment method or contact support." />
  return <MessageCard iconTone="ink" icon={<CircleAlert {...big} />} title="Unknown Status" message="We couldn't determine your payment status. Please check your email for confirmation or contact support." />
}
