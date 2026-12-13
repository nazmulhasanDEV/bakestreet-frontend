import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DateField } from '@/customer/components/checkout/DateField'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { QuotePaper } from '@/customer/components/quote/QuotePaper'
import { useQuoteFlow } from '@/customer/components/quote/quoteFlow'
import { ErrorAlert } from '@/customer/components/ui/ErrorAlert'
import { eventErrors, locationOf } from '@/customer/lib/quote'
import { dayKey } from '@/customer/lib/shop'

/** /get-quote/event — "Tell us about your event": zip code, date (today on), servings and budget. */
export function EventStep() {
  const navigate = useNavigate()
  const { draft, update } = useQuoteFlow()
  const [today] = useState(() => dayKey(new Date()))
  const [zip, setZip] = useState(draft.location?.zip ?? '')
  const [date, setDate] = useState<string | null>(draft.date)
  const [servings, setServings] = useState(draft.servings)
  const [budget, setBudget] = useState(draft.budget)
  const [errors, setErrors] = useState<string[]>([])
  const location = locationOf(zip)

  return (
    <QuotePaper title="Tell us about your event" subtitle="This helps us provide you with an accurate quote" headerClass="mx-auto max-w-[560px]" roomy className="pb-20!">
      <form
        className="mx-auto grid max-w-[560px] gap-6 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          const problems = eventErrors({ zip, date, servings, budget })
          setErrors(problems)
          if (problems.length) return
          update({ location, date, servings, budget })
          navigate('/get-quote/contact')
        }}
      >
        <OutlinedText label="Zip Code" name="zip" value={zip} onChange={(v) => setZip(v.replace(/\D/g, '').slice(0, 5))} required inputMode="numeric" pattern="[0-9]*" maxLength={5} autoComplete="postal-code" helperFlush helper={location?.city ? location.description : 'Where is your event?'} />
        <DateField label="Event Date" helper="When is your event?" today={today} earliest={today} value={date} onChange={setDate} isOff={() => false} />
        <OutlinedText label="Servings" name="servings" type="number" value={servings} onChange={setServings} required inputMode="numeric" helper="How many guests do you plan to serve?" />
        <OutlinedText label="Your Budget" name="budget" type="number" value={budget} onChange={setBudget} required inputMode="decimal" helper="Helps us suggest alternatives within your budget" />
        <div>
          {errors.length ? <ErrorAlert className="mb-4">{errors.join('. ')}</ErrorAlert> : null}
          <button type="submit" className="h-[42px] w-full rounded-[4px] bg-brand text-[15px] font-medium tracking-[0.43px] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
            Continue
          </button>
        </div>
      </form>
    </QuotePaper>
  )
}
