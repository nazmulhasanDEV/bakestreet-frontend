import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Chip } from '@/customer/components/quote/Chip'
import { ThemeSearch } from '@/customer/components/quote/ThemeSearch'
import { useQuoteFlow } from '@/customer/components/quote/quoteFlow'
import { usePhotoPicker } from '@/customer/components/quote/usePhotoPicker'
import { ItemCard } from '@/customer/components/shop/ItemCard'
import { keywordFromParam, searchPath, UPLOAD_MAX } from '@/customer/lib/quote'
import { dayKey } from '@/customer/lib/shop'
import { storefrontService } from '@/customer/services/storefrontService'
import type { Design } from '@/customer/types/storefront'

/**
 * /get-quote/search?keyword=…&occasion=…&lifestage=… — the theme box (with UPLOAD PHOTO(S)), related themes,
 * "Express Options" from the shop, and "Our Custom Designs" from the gallery to SELECT & CUSTOMIZE.
 */
export function SearchStep() {
  const navigate = useNavigate()
  const { update } = useQuoteFlow()
  const [params] = useSearchParams()
  const keyword = keywordFromParam(params.get('keyword')).trim()
  const occasion = params.get('occasion') ?? ''
  const lifestage = params.get('lifestage') ?? ''
  const [today] = useState(() => dayKey(new Date()))
  const results = useQuery({
    queryKey: ['storefront', 'designs', keyword, occasion],
    queryFn: () => storefrontService.searchDesigns(keyword, occasion),
    enabled: Boolean(keyword),
    // A fresh shuffle each time the search is opened, as on the site.
    gcTime: 0,
  })

  const choose = (pics: string[]) => {
    update({ pics, keyword, occasion, lifestage })
    navigate('/get-quote/customize')
  }
  const picker = usePhotoPicker(UPLOAD_MAX, choose)
  const goSearch = (text: string) => navigate(searchPath(text, occasion, lifestage))

  if (!keyword) return <Navigate to="/get-quote" replace />
  if (results.isPending) return <LoadingBar />
  if (results.isError)
    return (
      <p role="alert" className="mt-10 rounded-[4px] border border-black/12 bg-surface px-4 py-10 text-center text-muted">
        {results.error.message}{' '}
        <button type="button" onClick={() => void results.refetch()} className="text-brand underline">
          Try again
        </button>
      </p>
    )

  const { express, designs, related, trending } = results.data
  const chips = related.length ? (
    <div className="my-2">
      {related.map((t) => (
        <Chip key={t} size="small" to={searchPath(t, occasion, lifestage)}>
          {t}
        </Chip>
      ))}
    </div>
  ) : null
  const search = <ThemeSearch key={keyword} initial={keyword} onSubmit={goSearch} />

  if (!express.length && !designs.length && !trending.length)
    return (
      <div className="mt-10 rounded-[4px] border border-black/12 bg-surface px-4 pt-12 pb-20 text-center">
        <div className="mb-8">
          <h2 className="mb-[9px] text-xl leading-[1.167] font-semibold text-ink">Uh oh, nothing found!</h2>
          <p className="text-base tracking-[0.15px] text-muted">Try searching for a different theme</p>
          <p className="text-base tracking-[0.15px] text-muted">
            or{' '}
            <Link to="/get-quote/upload" className="text-brand underline">
              upload your design
            </Link>
          </p>
        </div>
        {chips}
        <div className="mx-auto sm:w-1/3">{search}</div>
      </div>
    )

  return (
    <div className="pb-20">
      <div className="py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-stretch">
          <div className="min-w-0 flex-1">{search}</div>
          <button
            type="button"
            onClick={picker.open}
            disabled={picker.busy}
            aria-label="attach photo"
            className="min-h-14 w-full rounded-[4px] border border-[#818181]/50 px-[15px] py-[5px] text-sm font-medium tracking-[0.4px] text-[#818181] uppercase transition-colors duration-150 hover:enabled:border-[#818181] hover:enabled:bg-[#818181]/4 disabled:opacity-60 sm:w-auto"
          >
            Upload Photo(s)
          </button>
        </div>
        {picker.input}
        {picker.problem ? (
          <p role="alert" className="mt-2 text-sm text-danger">
            {picker.problem}
          </p>
        ) : null}
        <div className="text-center">{chips}</div>
      </div>

      {express.length ? (
        <section className="py-8">
          <SectionHeading title="Express Options" text="Standard designs with light customizations. Budget friendly & available on a short notice." />
          <ul className="grid gap-4 sm:grid-cols-2">
            {express.map((item) => (
              <li key={item.id}>
                <ItemCard item={item} today={today} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {designs.length ? (
        <section className="py-8">
          <SectionHeading title="Our Custom Designs" text="Custom designs from our gallery. Customize size, tiers, decor, color or pretty much anything." />
          <ul className="grid gap-8 sm:grid-cols-3">
            {designs.map((d) => (
              <li key={d.id}>
                <DesignCard design={d} onSelect={() => choose([d.imageUrl])} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {trending.length ? (
        <section className="py-8">
          <SectionHeading title="Trending Designs" text="Popular inspiration designs across the web (powered by Google). Customize size, tiers, decor, color or pretty much anything." />
          <ul className="grid gap-8 sm:grid-cols-3">
            {trending.map((d) => (
              <li key={d.id}>
                <DesignCard design={d} onSelect={() => choose([d.imageUrl])} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function SectionHeading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-4">
      <h2 className="mb-[9px] text-[25.6px] leading-[1.2] font-semibold tracking-[-0.21px] text-ink">{title}</h2>
      <p className="text-base tracking-[0.15px] text-muted">{text}</p>
    </div>
  )
}

/** A gallery photo on a light grey card with SELECT & CUSTOMIZE under it. */
function DesignCard({ design, onSelect }: { design: Design; onSelect: () => void }) {
  return (
    <div className="mb-2.5 rounded-[4px] bg-[#eee] p-[5px] shadow-[0_3px_3px_-2px_rgb(0_0_0/0.2),0_3px_4px_0_rgb(0_0_0/0.14),0_1px_8px_0_rgb(0_0_0/0.12)]">
      <div className="relative aspect-square overflow-hidden bg-band">
        <img src={design.imageUrl} alt={design.tags.slice(0, 4).join(', ')} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      </div>
      <button type="button" onClick={onSelect} className="h-[42px] w-full rounded-[4px] bg-brand text-[15px] font-medium tracking-[0.43px] text-white uppercase transition-colors duration-150 hover:bg-brand-hover">
        Select &amp; Customize
      </button>
    </div>
  )
}

/** The thin moving bar while designs load. */
function LoadingBar() {
  return (
    <div role="progressbar" aria-label="Loading designs" className="mt-8 h-1 overflow-hidden bg-[#daa2a9]">
      <div className="h-full w-2/5 animate-[indeterminate_1.4s_ease-in-out_infinite] bg-brand" />
    </div>
  )
}
