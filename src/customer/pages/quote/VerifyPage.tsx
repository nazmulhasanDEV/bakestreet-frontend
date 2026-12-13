import { usePageTitle } from '@/customer/lib/usePageTitle'
import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Smartphone } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { ProgressBar } from '@/customer/components/quote/ProgressBar'
import { cn } from '@/lib/cn'
import { formatPhone } from '@/customer/lib/format'
import { storefrontService } from '@/customer/services/storefrontService'

/**
 * /verify/{phone}/{id} — after GET QUOTES: "Enter Verification Code". The 4-digit code texted to the customer is
 * checked as soon as it's typed; the right one opens the quote request.
 */
export function VerifyPage() {
  usePageTitle()
  const { phone = '', id = '' } = useParams()
  const navigate = useNavigate()
  const top = useRef<HTMLDivElement>(null)
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState(false)
  const verify = useMutation({
    mutationFn: (c: string) => storefrontService.verifyQuote(id, c),
    onSuccess: (res) => (res.status === 'verified' ? navigate(`/quote/${encodeURIComponent(id)}`) : setWrong(true)),
    onError: () => setWrong(true),
  })

  useEffect(() => {
    const t = window.setTimeout(() => top.current?.scrollIntoView(), 0)
    return () => window.clearTimeout(t)
  }, [])

  function change(value: string) {
    const digits = value.replace(/\D/g, '')
    setCode(digits)
    if (digits.length < 4) setWrong(false)
    else if (digits.length === 4) verify.mutate(digits)
    else setWrong(true)
  }

  return (
    <div ref={top} className="mx-auto my-14 max-w-[900px] px-4 sm:px-6">
      <ProgressBar value={98} />
      <section className="mb-20 rounded-[4px] bg-surface px-6 py-20 text-center shadow-[0_2px_1px_-1px_rgb(0_0_0/0.2),0_1px_1px_0_rgb(0_0_0/0.14),0_1px_3px_0_rgb(0_0_0/0.12)]">
        <Smartphone className="mx-auto size-20 text-ink" strokeWidth={1.75} aria-hidden />
        <h1 className="mb-[11px] text-[32px] leading-[1.167] font-bold tracking-[-0.5px] text-ink">Enter Verification Code</h1>
        <p className="text-lg tracking-[0.15px] text-muted">We sent a text message with a verification code to {formatPhone(phone)}</p>
        <div className="mt-20 inline-block">
          <input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Verification code"
            aria-invalid={wrong}
            aria-describedby={wrong ? 'code-help' : undefined}
            required
            value={code}
            onChange={(e) => change(e.target.value)}
            disabled={verify.isPending}
            className={cn(
              'w-64 rounded-t-[4px] border-b bg-black/6 px-3 pt-6 pb-2 text-center text-[4rem] leading-none tracking-[1rem] text-ink outline-none transition-colors duration-150 hover:bg-black/9 focus:bg-black/6',
              wrong ? 'border-b-2 border-danger' : 'border-black/42 focus:border-b-2 focus:border-brand',
            )}
          />
          {wrong ? (
            <p id="code-help" role="alert" className="mt-1 px-3.5 text-left text-xs text-danger">
              Incorrect code
            </p>
          ) : null}
        </div>
      </section>
    </div>
  )
}
