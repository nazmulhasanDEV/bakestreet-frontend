import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, Loader2 } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { ErrorAlert } from '@/customer/components/ui/ErrorAlert'
import { LoadingBar } from '@/customer/components/ui/LoadingBar'
import { Notice } from '@/customer/components/ui/Notice'
import { ACTION } from '@/customer/components/ui/PageProblem'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { MessageCard } from '@/customer/pages/InfoPages'
import { storefrontService } from '@/customer/services/storefrontService'

/** /login: customers sign in with a link sent to their email. (Staff sign in at /admin/login.) */
export function LoginPage() {
  usePageTitle('Sign in')
  const account = useQuery({ queryKey: ['storefront', 'account'], queryFn: storefrontService.account, staleTime: 0 })
  const [email, setEmail] = useState('')
  const send = useMutation({ mutationFn: () => storefrontService.requestSignIn(email.trim().toLowerCase()) })
  if (account.isPending) return <LoadingBar label="Loading" />
  if (account.data?.customer) return <Navigate to="/my/orders" replace />

  function submit(e: FormEvent) {
    e.preventDefault()
    send.mutate()
  }

  return (
    <div className="mx-auto max-w-[600px] px-4 py-10 sm:px-6">
      <h1 className="mb-[11px] text-[28px] leading-[1.167] font-bold tracking-[-0.5px] text-ink sm:text-[32px]">Sign in to your account</h1>
      <p className="mb-2 text-base leading-[1.75] text-muted">View orders and pay balances for The Bakery House. Use the email address on your customer account with this bakery.</p>
      {send.isSuccess ? (
        <div className="rounded bg-surface px-6 py-8">
          <Notice tone="success" className="mb-4">
            Check your email
          </Notice>
          <p className="text-base break-words text-ink">
            We sent a sign-in link to <strong>{email.trim().toLowerCase()}</strong>. Open it on this device to continue.
          </p>
          {send.data.link ? (
            <div className="mt-6 rounded border border-dashed border-black/23 p-4 text-sm text-muted">
              <p className="mb-2">Test mode: no email is sent yet. Use this link instead.</p>
              <Link to={send.data.link} className="inline-flex min-h-11 items-center text-brand underline">
                Open the sign-in link
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={submit} className="rounded bg-surface px-6 py-8">
          {send.error ? <ErrorAlert className="mb-4">{send.error.message}</ErrorAlert> : null}
          <OutlinedText label="Email" type="email" name="email" inputMode="email" autoComplete="email" required maxLength={254} value={email} onChange={(v) => setEmail(v.replace(/\s/g, ''))} />
          <button type="submit" disabled={!email || send.isPending} className={`${ACTION} mt-6 w-full gap-2`}>
            {send.isPending ? <Loader2 size={18} className="animate-spin" aria-hidden /> : null}
            Email me a sign-in link
          </button>
        </form>
      )}
    </div>
  )
}

/** /my/sign-in#{token}: the emailed link. It works once; then My orders opens. */
export function SignInLinkPage() {
  usePageTitle('Sign in')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const started = useRef(false)
  const { mutate, error } = useMutation({
    mutationFn: storefrontService.completeSignIn,
    onSuccess: (res) => {
      queryClient.removeQueries({ queryKey: ['storefront', 'my'] })
      queryClient.setQueryData(['storefront', 'account'], res)
      navigate('/my/orders', { replace: true })
    },
  })
  useEffect(() => {
    if (started.current) return
    started.current = true
    mutate(window.location.hash.slice(1))
  }, [mutate])
  if (!error) return <LoadingBar label="Signing you in" />
  return (
    <MessageCard icon={<CircleAlert size={80} strokeWidth={1.25} aria-hidden />} title="We couldn't sign you in" message={error.message}>
      <Link to="/login" className={ACTION}>
        Get a new link
      </Link>
    </MessageCard>
  )
}
