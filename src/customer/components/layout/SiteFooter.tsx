import { Link } from 'react-router-dom'
import { DAY_LABELS, directionsUrl, formatHours, formatPhone } from '@/customer/lib/format'
import type { Location } from '@/customer/types/storefront'

const YEAR = new Date().getFullYear()
const HOURS = 'text-xs leading-[2] tracking-[0.08333em] uppercase'

const LINKS = [
  { label: 'Store Policy', href: '/store-policy', external: false },
  { label: 'Terms of Use', href: 'https://bakestreet.co/terms-of-service', external: true },
  { label: 'Privacy Policy', href: 'https://bakestreet.co/privacy-policy', external: true },
  { label: 'Accessibility', href: '/accessibility', external: false },
]

/**
 * The navy footer, laid out as on the site: the store cards (two across from 600px, centred, at most 900px wide), then a
 * grey rule with the policy links on the left (they wrap onto their own lines on phones) and "Powered by BakeStreet".
 */
export function SiteFooter({ locations }: { locations: Location[] }) {
  return (
    <footer className="bg-navy pt-20 text-white">
      <div className="mx-auto w-full px-4 sm:px-6 md:max-w-[900px]">
        {locations.length ? (
          <ul className="mb-4 flex flex-wrap justify-center gap-4">
            {locations.map((l) => (
              <li key={l.id} className="w-full sm:w-[calc(50%-8px)]">
                <StoreCard location={l} />
              </li>
            ))}
          </ul>
        ) : null}
        <div className="py-4" />
      </div>
      <div className="mt-12 px-8">
        <div className="flex items-center justify-between gap-8 border-t border-[#999] py-8">
          <ul className="flex grow flex-wrap items-center gap-8">
            {LINKS.map((l) => (
              <li key={l.href}>
                {l.external ? (
                  <a href={l.href} target="_blank" rel="noreferrer" className="block text-base">
                    {l.label}
                  </a>
                ) : (
                  <Link to={l.href} className="block text-base">
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 flex-col items-center">
            <a href="https://bakestreet.co" target="_blank" rel="noreferrer" aria-label="BakeStreet's website">
              <img src="/images/home/powered-by-bakestreet.png" alt="Powered by BakeStreet" className="inline h-[25px] w-auto align-baseline" />
            </a>
            <span className="block text-center text-xs leading-[1.66] tracking-[0.03333em] whitespace-nowrap">© {YEAR} BakeStreet Inc.</span>
            <div className="text-base leading-6">
              <span className="text-xs leading-[1.66] tracking-[0.03333em]">2.2.39</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

/** A store: name, address, phone, Directions • Call on the left; the week's hours on the right. */
function StoreCard({ location: l }: { location: Location }) {
  return (
    <section aria-label={l.name} className="flex items-center gap-2 rounded-[4px] bg-page p-4 text-[#333]">
      <div className="w-[calc(50%-4px)] min-w-0">
        <h3 className="mb-2 text-base font-bold tracking-[0.00938em]">{l.name}</h3>
        <address className="mb-2 text-base tracking-[0.00938em] not-italic">
          <p>{l.street}</p>
          <p>{l.cityLine}</p>
        </address>
        <p className="mb-2 text-sm leading-[1.43] tracking-[0.01071em] text-muted">{formatPhone(l.phone)}</p>
        <p className="text-base">
          <a href={directionsUrl(l)} target="_blank" rel="noreferrer" className="underline">
            Directions
          </a>
          {' • '}
          <a href={`tel:${l.phone}`} className="underline">
            Call
          </a>
        </p>
      </div>
      <div className="flex w-[calc(50%-4px)] justify-end">
        {/* Small caps on a normal 16px line, as on the site (each row ends up 25px tall). */}
        <dl aria-label="Opening hours">
          {l.hours.map((h) => (
            <div key={h.day} className="flex">
              <dt className="w-10 shrink-0">
                <span className={HOURS}>{DAY_LABELS[h.day]}:</span>
              </dt>
              <dd className="flex-1">
                <span className={HOURS}>{formatHours(h)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
