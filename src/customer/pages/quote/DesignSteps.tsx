import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Chip } from '@/customer/components/quote/Chip'
import { PhotoStack } from '@/customer/components/quote/PhotoStack'
import { QuotePaper } from '@/customer/components/quote/QuotePaper'
import { QuoteTile } from '@/customer/components/quote/QuoteTile'
import { ThemeSearch } from '@/customer/components/quote/ThemeSearch'
import { useQuoteFlow } from '@/customer/components/quote/quoteFlow'
import { usePhotoPicker } from '@/customer/components/quote/usePhotoPicker'
import { LIFESTAGES, OCCASIONS, OTHER_OCCASIONS, searchPath, THEME_CHIPS, UPLOAD_MAX } from '@/customer/lib/quote'
import { CustomizeStep } from '@/customer/pages/quote/CustomizeStep'

/** /get-quote — "Let's pick a design": SEARCH (by occasion) or UPLOAD (their own photos, straight to Customize). */
export function DesignStart() {
  const navigate = useNavigate()
  const { update } = useQuoteFlow()
  const picker = usePhotoPicker(UPLOAD_MAX, (pics) => {
    update({ pics, keyword: '', occasion: '', lifestage: '' })
    navigate('/get-quote/customize')
  })
  return (
    <QuotePaper title="Let's pick a design" subtitle="Search through 1000s of popular designs or upload your own design">
      <QuoteTile title="Search" icon="search.svg" onClick={() => navigate('/get-quote/occasion')} />
      <QuoteTile title="Upload" icon="upload.svg" onClick={picker.open} disabled={picker.busy} />
      {picker.input}
      {picker.problem ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {picker.problem}
        </p>
      ) : null}
    </QuotePaper>
  )
}

/** /get-quote/occasion — "What are you celebrating?", then "Search by Theme" with a few themes to try. */
export function OccasionStep() {
  const navigate = useNavigate()
  const { update } = useQuoteFlow()
  function pick(occasion: string) {
    update({ occasion, lifestage: '' })
    navigate(occasion === 'birthday' ? '/get-quote/occasion/birthday' : searchPath(occasion, occasion))
  }
  return (
    <>
      <QuotePaper title="What are you celebrating?" subtitle="Search designs by occasion">
        <div className="my-4">
          {OCCASIONS.map((o) => (
            <QuoteTile key={o.title} title={o.title} icon={o.icon} onClick={() => pick(o.title)} />
          ))}
        </div>
        <div>
          {OTHER_OCCASIONS.map((o) => (
            <Chip key={o} tone="primary" onClick={() => pick(o)}>
              {o}
            </Chip>
          ))}
        </div>
      </QuotePaper>
      <div className="mx-auto my-8 flow-root px-4 text-center sm:w-2/3">
        <ThemeSearch onSubmit={(text) => navigate(searchPath(text))} />
        <div className="my-2">
          {THEME_CHIPS.map((t) => (
            <Chip key={t} to={searchPath(t)}>
              {t}
            </Chip>
          ))}
        </div>
      </div>
    </>
  )
}

/** /get-quote/occasion/birthday — "Who's birthday is it?" */
export function LifestageStep() {
  const navigate = useNavigate()
  const { draft, update } = useQuoteFlow()
  return (
    <QuotePaper title="Who's birthday is it?">
      <div className="my-4">
        {LIFESTAGES.map((l) => (
          <QuoteTile
            key={l.title}
            title={l.title}
            icon={l.icon}
            onClick={() => {
              update({ lifestage: l.title })
              navigate(searchPath(l.title, draft.occasion || 'birthday', l.title))
            }}
          />
        ))}
      </div>
    </QuotePaper>
  )
}

/** /get-quote/upload — "Upload Inspiration Design": add up to 5 photos, then CONTINUE. */
export function UploadStep() {
  const navigate = useNavigate()
  const { update } = useQuoteFlow()
  const [pics, setPics] = useState<string[]>([])
  return (
    <QuotePaper>
      <h2 className="mb-[0.35em] text-[18.4px] leading-[1.235] font-bold tracking-[0.13524px] text-ink">Upload Inspiration Design</h2>
      <p className="mb-[5.6px] text-base tracking-[0.15px] text-muted">Click below to add upto {UPLOAD_MAX} photos</p>
      <div className="mx-auto w-1/2 py-6 sm:w-1/3">
        <PhotoStack pics={pics} onChange={setPics} max={UPLOAD_MAX} />
        <button
          type="button"
          disabled={pics.length === 0}
          onClick={() => {
            update({ pics, keyword: '' })
            navigate('/get-quote/customize')
          }}
          className="my-4 h-9 w-full rounded-[4px] bg-brand text-sm font-medium tracking-[0.4px] text-white uppercase shadow-raised transition-colors duration-150 hover:enabled:bg-brand-hover disabled:bg-black/12 disabled:text-black/26 disabled:shadow-none"
        >
          Continue
        </button>
      </div>
    </QuotePaper>
  )
}

/** /get-quote/photo?pic=… — a design picked on the Gallery page: straight to Customize with it. */
export function PhotoStep() {
  const [params] = useSearchParams()
  const pic = params.get('pic')
  // Only a photo address (the site's own or https), never anything else from the link.
  if (!pic || !(pic.startsWith('/images/') || pic.startsWith('https://'))) return <Navigate to="/get-quote" replace />
  return <CustomizeStep initialPics={[pic]} />
}
