import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { OutlinedText } from '@/customer/components/item/OutlinedText'
import { PhotoStack } from '@/customer/components/quote/PhotoStack'
import { QuotePaper } from '@/customer/components/quote/QuotePaper'
import { useQuoteFlow } from '@/customer/components/quote/quoteFlow'
import { CUSTOMIZE_MAX } from '@/customer/lib/quote'

const CHOICES = [
  { value: 'no', label: 'No Customization', text: "We'll match the inspiration design to the best of our abilities" },
  { value: 'yes', label: 'Customize this design', text: "We'll change the inspiration design based on your instructions" },
] as const

/**
 * /get-quote/customize — "Customize your Order": the inspiration photo(s) (UPLOAD adds more), match it or change it
 * (then say how), optional dietary choices, CONTINUE.
 */
export function CustomizeStep({ initialPics }: { initialPics?: string[] }) {
  const id = useId()
  const navigate = useNavigate()
  const { draft, update } = useQuoteFlow()
  const [pics, setPics] = useState(initialPics ?? draft.pics)
  const [tweak, setTweak] = useState(draft.tweak)
  const [details, setDetails] = useState(draft.details)
  const [dietary, setDietary] = useState(draft.dietary)
  const [showDietary, setShowDietary] = useState(Boolean(draft.dietary))

  return (
    <QuotePaper title="Customize your Order" subtitle="This will be a custom-made order, so you can change pretty much anything" headerClass="mx-auto max-w-[746px]" roomy>
      <form
        className="mx-auto grid max-w-[746px] gap-6 text-left"
        onSubmit={(e) => {
          e.preventDefault()
          update({ pics, tweak, details: tweak === 'yes' ? details.trim() : '', dietary: dietary.trim() })
          navigate('/get-quote/event')
        }}
      >
        {/* Material's 4-of-12 / 8-of-12 columns with 24px spacing. */}
        <div className="grid grid-cols-[calc((100%+24px)/3-24px)_minmax(0,1fr)] items-center gap-6">
          <PhotoStack pics={pics} onChange={setPics} max={CUSTOMIZE_MAX} keepOne />
          <div role="radiogroup" aria-label="Customization">
            {CHOICES.map((c, i) => (
              <div key={c.value} className={i === 0 ? 'mb-4' : undefined}>
                <label className="mr-4 -ml-[11px] inline-flex cursor-pointer items-center">
                  <span className="flex size-[42px] items-center justify-center">
                    <input
                      type="radio"
                      name={`${id}-tweak`}
                      value={c.value}
                      required
                      checked={tweak === c.value}
                      onChange={() => {
                        setTweak(c.value)
                        if (c.value === 'no') setDetails('')
                      }}
                      className="size-5 cursor-pointer accent-brand"
                    />
                  </span>
                  <span className="text-base tracking-[0.15px] text-ink">
                    <span>{c.label}</span>
                    <span>&thinsp;*</span>
                  </span>
                </label>
                <p className="text-sm leading-[1.43] tracking-[0.15px] text-muted">{c.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Always there (empty unless changing the design), as on the site, so the spacing doesn't jump. */}
        <div>{tweak === 'yes' ? <div className="mt-4"><OutlinedText label="" placeholder="Change tiers, add/remove toppers, decals, toys, figurines, flowers, etc." value={details} onChange={setDetails} required multiline maxLength={2000} /></div> : null}</div>

        {showDietary ? (
          <OutlinedText label="Dietary choices" value={dietary} onChange={setDietary} helper="Nut-free, eggless, vegan, etc" maxLength={200} />
        ) : (
          <button type="button" onClick={() => setShowDietary(true)} className="h-9 w-full rounded-[4px] text-sm font-medium tracking-[0.4px] text-brand uppercase transition-colors duration-150 hover:bg-brand/4">
            Add dietary choices
          </button>
        )}

        <button type="submit" className="h-[42px] w-full rounded-[4px] bg-brand text-[15px] font-medium tracking-[0.43px] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
          Continue
        </button>
      </form>
    </QuotePaper>
  )
}
