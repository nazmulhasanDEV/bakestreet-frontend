import { Link } from 'react-router-dom'
import { Slider } from '@/customer/components/ui/Slider'
import type { GalleryPhoto } from '@/customer/types/storefront'

const TEXT_BUTTON = 'inline-flex min-w-16 items-center justify-center rounded-[4px] px-2 py-1.5 text-sm leading-[1.75] font-medium tracking-[0.02857em] text-brand uppercase transition-colors duration-150 hover:bg-brand/4'

/** The photo slider (every 3s, loops) beside "Custom Cakes & Treats", PHOTOS | FLAVORS and GET QUOTE; stacked on phones. */
export function CustomCakes({ gallery, title, text }: { gallery: GalleryPhoto[]; title: string; text: string }) {
  return (
    <section aria-labelledby="custom-cakes" className="py-20">
      <div id="gallery" className="px-4">
        <div className="grid items-center gap-8 sm:grid-cols-2">
          <Slider
            label="Custom cake photos"
            autoplayMs={3000}
            className="w-full"
            slides={gallery.map((g) => (
              <img key={g.url} src={g.url} alt={g.alt} loading="lazy" draggable={false} className="aspect-square w-full object-cover select-none" />
            ))}
          />
          <div className="text-center">
            <div className="my-8">
              <h2 id="custom-cakes" className="mb-[0.35em] text-[calc(1rem+2.2vw)] leading-[1.2] font-semibold tracking-[-0.00833em] text-ink">
                {title}
              </h2>
              <p className="text-[calc(0.75rem+0.75vw)] leading-[1.75] tracking-[0.00938em] text-muted">{text}</p>
            </div>
            <div className="text-base text-ink">
              <Link to="/gallery" className={TEXT_BUTTON}>
                Photos
              </Link>{' '}
              |
              <Link to="/flavors" className={TEXT_BUTTON}>
                Flavors
              </Link>
            </div>
            <div className="mt-4">
              <Link to="/get-quote" className="inline-flex items-center justify-center rounded-[4px] bg-brand px-[22px] py-2 text-2xl leading-[1.75] font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-200 hover:bg-brand-hover">
                Get Quote
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
