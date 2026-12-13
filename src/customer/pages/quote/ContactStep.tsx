import { useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PhoneField } from '@/customer/components/checkout/PhoneField'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { QuotePaper } from '@/customer/components/quote/QuotePaper'
import { useQuoteFlow } from '@/customer/components/quote/quoteFlow'
import { ErrorAlert } from '@/customer/components/ui/ErrorAlert'
import { phoneE164 } from '@/customer/lib/checkout'
import { contactErrors } from '@/customer/lib/quote'
import { ApiError } from '@/services/http'
import { storefrontService } from '@/customer/services/storefrontService'

/** /get-quote/contact — "Final Step!": name, email, mobile and consent, then GET QUOTES (→ enter the texted code). */
export function ContactStep() {
  const id = useId()
  const navigate = useNavigate()
  const { draft } = useQuoteFlow()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  const send = useMutation({
    mutationFn: () =>
      storefrontService.requestQuote({
        occasion: draft.occasion,
        lifestage: draft.lifestage,
        keyword: draft.keyword,
        pics: draft.pics,
        tweak: draft.tweak === 'yes' ? 'yes' : 'no',
        // As the site sends it: the dietary choices, then the changes, joined with " • ".
        details: [draft.dietary, draft.details].filter(Boolean).join(' • '),
        dietary: draft.dietary,
        location: draft.location!,
        date: draft.date!,
        servings: Number(draft.servings),
        budget: Number(draft.budget),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phoneE164(phone) ?? '',
        consent: true,
      }),
    onSuccess: (res) => navigate(`/verify/${encodeURIComponent(res.phone)}/${encodeURIComponent(res.id)}`),
    onError: (e) => setErrors([e instanceof ApiError && e.message ? e.message : 'Please check the data & try again']),
  })

  return (
    <QuotePaper title="Final Step!" subtitle="We will review your details & send you a quote within a few hours" className="[&_h2+p]:text-[17.6px] [&_h2+p]:leading-[1.75]" headerClass="mx-auto mt-6 max-w-[548px] sm:mt-0">
      <form
        className="mx-auto grid max-w-[548px] gap-6 text-left sm:grid-cols-2 [&>[data-help-slot]]:pb-[3px]"
        onSubmit={(e) => {
          e.preventDefault()
          const digits = phone.replace(/\D/g, '').replace(/^1/, '')
          const problems = contactErrors(digits, email)
          setErrors(problems)
          if (!problems.length) send.mutate()
        }}
      >
        <div data-help-slot>
          <OutlinedText label="First Name" name="firstName" value={firstName} onChange={setFirstName} required maxLength={60} autoComplete="given-name" />
        </div>
        <div data-help-slot>
          <OutlinedText label="Last Name" name="lastName" value={lastName} onChange={setLastName} required maxLength={60} autoComplete="family-name" />
        </div>
        <div className="sm:col-span-2">
          <OutlinedText label="Email" name="email" value={email} onChange={setEmail} required maxLength={120} autoComplete="email" inputMode="email" />
        </div>
        <div className="sm:col-span-2">
          <PhoneField id={`${id}-mobile`} label="Mobile" value={phone} onChange={setPhone} placeholder="1 (702) 123-4567" />
        </div>
        <label className="mr-4 -ml-[11px] flex cursor-pointer items-center sm:col-span-2">
          <span className="flex size-[42px] shrink-0 items-center justify-center">
            <input type="checkbox" name="consent" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="size-[18px] cursor-pointer accent-brand" />
          </span>
          {/* A 12px line inside a 16px/24px block, as on the site: every line takes 24px. */}
          <span className="block">
            <span className="text-xs leading-[18px] tracking-[0.11px] text-[#444]">I consent to receiving phone calls and SMS messages from The Bakery House regarding this quote request.</span>
          </span>
        </label>
        {errors.length ? <ErrorAlert className="sm:col-span-2">{errors.join('. ')}</ErrorAlert> : null}
        <button
          type="submit"
          disabled={send.isPending}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-[4px] bg-brand text-sm font-medium tracking-[0.4px] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:opacity-70 sm:col-span-2"
        >
          {send.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
          Get Quotes
        </button>
      </form>
    </QuotePaper>
  )
}
