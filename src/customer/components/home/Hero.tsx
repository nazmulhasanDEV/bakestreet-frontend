import { Link } from 'react-router-dom'
import type { Business } from '@/customer/types/storefront'

const BUTTONS = [
  { cta: 'Order Now', title: 'Everyday Cakes & Desserts', to: '/shop', tone: 'bg-brand hover:bg-brand-hover' },
  { cta: 'Get Quote', title: 'Custom Cakes & Treats', to: '/get-quote', tone: 'bg-quote hover:bg-quote-hover' },
]

/**
 * 90% of the screen tall: the photo (darkened 30%), the name and tagline (sliding down into place), and the two
 * big buttons (sliding up), sized exactly as the site does (title 1rem + 3vw, tagline 0.8rem + 1vw).
 */
export function Hero({ business }: { business: Business }) {
  return (
    <section aria-label="Welcome" className="relative h-[90vh] overflow-hidden text-center">
      <img src={business.heroUrl} alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
      <div className="absolute inset-0 bg-black/30" aria-hidden />
      <div className="relative h-full">
        <div className="mx-auto flex h-full w-full max-w-[900px] items-center justify-center px-4 sm:px-6">
          <div className="text-white">
            <div className="animate-[hero-down_500ms_cubic-bezier(0,0,0.2,1)]">
              <h1 className="text-[calc(1rem+3vw)] leading-[1.167] font-bold tracking-[-0.01562em]">{business.name}</h1>
              <p className="text-[calc(0.8rem+1vw)] leading-[1.75] tracking-[0.00938em]">{business.tagline}</p>
            </div>
            <div className="my-12 flex flex-wrap justify-center gap-[15px]">
              {BUTTONS.map((b) => (
                <Link
                  key={b.to}
                  to={b.to}
                  aria-label={`${b.cta} - ${b.title}`}
                  className={`block w-[300px] animate-[hero-up_1000ms_cubic-bezier(0,0,0.2,1)] rounded-[4px] p-4 pb-3 text-center shadow-raised transition-colors duration-200 ${b.tone}`}
                >
                  <span className="mb-[3px] block text-[1.3rem] leading-[1.5] font-bold tracking-[0.00938em]" aria-hidden>
                    {b.cta.toUpperCase()}
                  </span>
                  <span className="block text-base leading-[1.5] tracking-[0.00938em] text-[#fefefe]" aria-hidden>
                    {b.title}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
