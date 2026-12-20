import { Link } from 'react-router-dom'
import type { BestsellerItem } from '@/customer/types/storefront'

/** "Bestsellers": a sideways-scrolling row of 300px item cards (photo + name), then VIEW ALL ITEMS. */
export function Bestsellers({ items }: { items: BestsellerItem[] }) {
  if (!items.length) return null
  return (
    <section aria-labelledby="bestsellers" className="bg-band py-20">
      <div className="px-4 pb-12 text-center">
        <div className="mb-8">
          <h2 id="bestsellers" className="mb-[0.35em] text-[calc(1rem+2.2vw)] leading-[1.2] font-semibold tracking-[-0.00833em] text-ink">
            Bestsellers
          </h2>
          <p className="text-[calc(0.75rem+0.75vw)] leading-[1.75] tracking-[0.00938em] text-muted">Our most loved treats, hand-picked by you.</p>
        </div>
        <div className="my-12">
          <ul className="flex gap-8 overflow-x-auto pb-5" aria-label="Bestsellers">
            {items.map((i) => (
              <li key={i.id}>
                <Link to={i.path} aria-label={i.name} className="block rounded-[4px] bg-surface text-inherit">
                  <span className="relative block aspect-square w-[300px] bg-band">
                    {i.imageUrl ? <img src={i.imageUrl} alt={i.name} loading="lazy" className="absolute inset-0 size-full object-cover" /> : null}
                  </span>
                  <span className="block p-2 text-center">
                    <span className="line-clamp-1 text-base leading-[1.5] tracking-[0.00938em] text-ink">{i.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <Link to="/shop" className="inline-flex min-w-[300px] items-center justify-center rounded-[4px] bg-brand px-4 py-1.5 text-2xl leading-[1.75] font-medium tracking-[0.02857em] text-white uppercase shadow-raised transition-colors duration-200 hover:bg-brand-hover">
            View All Items
          </Link>
        </div>
      </div>
    </section>
  )
}
