import { usePageTitle } from '@/customer/lib/usePageTitle'
import { About } from '@/customer/components/home/About'
import { Bestsellers } from '@/customer/components/home/Bestsellers'
import { CustomCakes } from '@/customer/components/home/CustomCakes'
import { Hero } from '@/customer/components/home/Hero'
import { Reviews } from '@/customer/components/home/Reviews'
import { useHome } from '@/customer/components/home/useHome'

export function HomePage() {
  usePageTitle()
  const home = useHome()
  if (home.isPending) return <HomeSkeleton />
  if (home.isError) {
    return (
      <div role="alert" className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-lg text-ink">We couldn&apos;t load this page.</p>
        <p className="text-muted">{home.error.message}</p>
        <button type="button" onClick={() => home.refetch()} className="h-10 rounded bg-brand px-5 text-sm font-medium tracking-wider text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
          Try again
        </button>
      </div>
    )
  }
  const h = home.data
  return (
    <>
      <Hero business={h.business} />
      <CustomCakes gallery={h.gallery} title={h.customCakes.title} text={h.customCakes.text} />
      <Bestsellers items={h.bestsellers} />
      {h.reviews.length ? <Reviews reviews={h.reviews} /> : null}
      <About imageUrl={h.about.imageUrl} paragraphs={h.about.paragraphs} />
    </>
  )
}

function HomeSkeleton() {
  const block = 'animate-pulse rounded bg-black/8'
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-[810px] animate-pulse bg-black/12" />
      <div className="grid gap-8 px-4 py-20 sm:grid-cols-2">
        <div className={`${block} aspect-square w-full max-w-[688px]`} />
        <div className="flex flex-col items-center justify-center gap-4">
          <div className={`${block} h-12 w-3/4`} />
          <div className={`${block} h-6 w-5/6`} />
          <div className={`${block} h-6 w-2/3`} />
        </div>
      </div>
    </div>
  )
}
