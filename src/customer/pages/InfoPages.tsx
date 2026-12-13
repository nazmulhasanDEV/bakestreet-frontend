import { useId, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Home } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useHome } from '@/customer/components/home/useHome'
import { cn } from '@/lib/cn'
import { formatPhone } from '@/customer/lib/format'
import { STORE_POLICY, STORE_POLICY_INTRO } from '@/customer/lib/storePolicy'
import { usePageTitle } from '@/customer/lib/usePageTitle'
import { storefrontService } from '@/customer/services/storefrontService'
import type { FlavorEntry } from '@/customer/types/storefront'

const H1 = 'mb-[11px] text-[32px] leading-[1.167] font-bold tracking-[-0.5px] text-ink'
/** Material UI's Container sizes: lg = 1200px wide, md = 900px, with 16px / 24px side padding. */
const LG = 'mx-auto max-w-[1200px] px-4 sm:px-6'
const MD = 'mx-auto max-w-[900px] px-4 sm:px-6'

function Loading({ label }: { label: string }) {
  return (
    <div role="progressbar" aria-label={label} className="h-1 overflow-hidden bg-[#daa2a9]">
      <div className="h-full w-2/5 animate-[indeterminate_1.4s_ease-in-out_infinite] bg-brand" />
    </div>
  )
}

/** /flavors — "Cake Flavors" and "Cake Fillings" side by side (stacked on phones), A–Z. */
export function FlavorsPage() {
  usePageTitle('Flavors')
  const flavors = useQuery({ queryKey: ['storefront', 'flavors'], queryFn: storefrontService.flavors, staleTime: 5 * 60_000 })
  if (flavors.isPending) return <Loading label="Loading flavors" />
  return (
    <div className={cn(LG, 'py-12')}>
      <div className="mb-8">
        <h1 className={H1}>Flavors</h1>
        <p className="text-[17.6px] leading-[1.75] tracking-[0.165px] text-muted">We offer an electic mix of flavor options</p>
      </div>
      {flavors.isError ? (
        <p role="alert" className="text-muted">
          {flavors.error.message}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {flavors.data.fillings.length ? null : <div className="hidden sm:block" />}
          <FlavorList title="Cake Flavors" list={flavors.data.flavors} />
          {flavors.data.fillings.length ? <FlavorList title="Cake Fillings" list={flavors.data.fillings} /> : null}
        </div>
      )}
    </div>
  )
}

function FlavorList({ title, list }: { title: string; list: FlavorEntry[] }) {
  return (
    <section className="h-full rounded-[4px] bg-surface p-4">
      <div className="pt-4">
        <h2 className="mb-[6px] text-[18.4px] leading-[1.235] font-bold tracking-[0.135px] text-ink">{title}</h2>
        <div className="py-4">
          <hr className="border-black/12" />
        </div>
      </div>
      <ul>
        {list.map((f) => (
          <li key={f.name} className="my-4">
            <p className="text-[17.6px] leading-[1.75] tracking-[0.165px] [overflow-wrap:anywhere] text-ink">{f.name}</p>
            {f.description ? <p className="text-sm text-muted">{f.description}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** /store-policy — the policies every order is under. */
export function StorePolicyPage() {
  usePageTitle('Store Policy')
  return (
    <div className="pt-8 pb-24">
      <div className={MD}>
        <h1 className={H1}>Store Policy</h1>
        <p className="mb-[5.6px] text-base tracking-[0.15px] text-ink">{STORE_POLICY_INTRO}</p>
        <div className="pt-4">
        {STORE_POLICY.map((p) => (
          <section key={p.title}>
            <h2 className="my-[19.92px] text-2xl leading-9 font-bold tracking-[0.15px] text-ink">{p.title}</h2>
            <p className="text-base tracking-[0.15px] text-ink">{p.text}</p>
          </section>
        ))}
        </div>
      </div>
    </div>
  )
}

/** /accessibility — how to get help, with the bakery's phone and email. */
export function AccessibilityPage() {
  usePageTitle('Accessibility')
  const home = useHome()
  const business = home.data?.business
  const phone = business?.contact.phone
  const email = business?.contact.email
  const link = 'text-[#0000ee] underline'
  return (
    <div className="pt-12 pb-20">
      <div className={MD}>
        <div className="mb-8">
          <h1 className={H1}>Accessibility</h1>
        </div>
        <p className="mb-4 text-base tracking-[0.15px] text-ink">{business?.name ?? 'The Bakery House'} is committed to making our website&apos;s content accessible and user friendly to everyone.</p>
        <p className="mb-4 text-base tracking-[0.15px] text-ink">
          If you are having difficulty viewing or navigating the content on this website, or notice any content, feature, or functionality that you believe is not fully accessible to people with disabilities, please call our Customer Service team
          {phone ? (
            <>
              {' '}
              at{' '}
              <a href={`tel:${phone}`} className={link}>
                {formatPhone(phone)}
              </a>
            </>
          ) : null}
          {email ? (
            <>
              {' '}
              or email our team at{' '}
              <a href={`mailto:${email}`} className={link}>
                {email}
              </a>
            </>
          ) : null}{' '}
          with “Disabled Access” in the subject line and provide a description of the specific feature you feel is not fully accessible or a suggestion for improvement.
        </p>
        <p className="mb-4 text-base tracking-[0.15px] text-ink">
          We take your feedback seriously and will consider it as we evaluate ways to accommodate all of our customers and our overall accessibility policies. Additionally, while we do not control such vendors, we strongly encourage vendors of third-party digital content to provide content that is accessible and user friendly.
        </p>
      </div>
    </div>
  )
}

/** /faq — questions that open to show their answer (not linked from the menu on the site, but live). */
export function FaqPage() {
  usePageTitle('FAQs')
  const faqs = useQuery({ queryKey: ['storefront', 'faq'], queryFn: storefrontService.faq, staleTime: 5 * 60_000 })
  return (
    <div className={MD}>
      <div className="mt-12 mb-4">
        <h1 className={H1}>FAQs</h1>
      </div>
      {faqs.isPending ? (
        <Loading label="Loading questions" />
      ) : faqs.isError ? (
        <p role="alert" className="text-muted">
          {faqs.error.message}
        </p>
      ) : (
        <div className="pb-4">
          {faqs.data.map((f) => (
            <FaqItem key={f.question} question={f.question} answer={f.answer} />
          ))}
        </div>
      )}
    </div>
  )
}

function FaqItem({ question, answer }: { question: string; answer: ReactNode }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  return (
    <div
      className={cn(
        // Rows are split by a 1px line drawn over the top edge (it takes no space), hidden around an open one.
        'relative bg-surface transition-[margin] duration-150 first:rounded-t-[4px] last:rounded-b-[4px]',
        open ? 'my-4 rounded-[4px] first:mt-0 last:mb-0' : 'before:absolute before:inset-x-0 before:-top-px before:h-px before:bg-black/12 first:before:hidden [.my-4+&]:before:hidden',
      )}
    >
      <h2>
        <button type="button" aria-expanded={open} aria-controls={`${id}-a`} onClick={() => setOpen((o) => !o)} className={cn('flex w-full items-center gap-4 px-4 text-left transition-[min-height] duration-150', open ? 'min-h-16' : 'min-h-12')}>
          <span className={cn('text-[15.2px] leading-[1.5] font-semibold tracking-[1px] text-ink uppercase', open ? 'my-5' : 'my-3')}>{question}</span>
          <ChevronDown size={24} className={cn('ml-auto shrink-0 text-black/55 transition-transform duration-150', open && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      {open ? (
        <div id={`${id}-a`} role="region" className="px-4 pt-2 pb-4">
          <p className="text-base tracking-[0.15px] text-muted">{answer}</p>
        </div>
      ) : null}
    </div>
  )
}

/** /events — upcoming events and classes (none at the moment, like the site). */
export function EventsPage() {
  usePageTitle('Events')
  const events = useQuery({ queryKey: ['storefront', 'events'], queryFn: storefrontService.events, staleTime: 5 * 60_000 })
  if (events.isPending) return <Loading label="Loading events" />
  return (
    <div className={LG}>
      <div className="py-12">
        <div className="mb-8">
          <h1 className={H1}>Events</h1>
          <p className="text-base tracking-[0.15px] text-muted">Check out our upcoming events!</p>
        </div>
        {events.isError ? (
          <p role="alert" className="text-muted">
            {events.error.message}
          </p>
        ) : (
          <ul className="grid gap-8 sm:grid-cols-3">
            {events.data.map((e) => (
              <li key={e.id} className="rounded-[4px] bg-surface p-4">
                <div className="relative aspect-square overflow-hidden rounded-[4px] bg-band">{e.imageUrl ? <img src={e.imageUrl} alt={e.title} className="absolute inset-0 size-full object-cover" /> : null}</div>
                <div className="py-4">
                  <h2 className="text-base font-semibold text-ink">{e.title}</h2>
                  <p className="line-clamp-1 text-sm text-muted">{e.description}</p>
                </div>
                <Link to={e.path} className="flex h-9 w-full items-center justify-center rounded-[4px] bg-brand text-sm font-medium tracking-[0.4px] text-white uppercase shadow-raised hover:bg-brand-hover">
                  View Details
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** The site's message card (Page not found, payment results, …): big grey icon, title, text, then any buttons. */
export function MessageCard({ icon, title, message, children, iconTone = 'muted' }: { icon: ReactNode; title: string; message: string; children?: ReactNode; iconTone?: 'muted' | 'ink' }) {
  return (
    <div className="px-8 py-12 sm:px-10">
      <div className="mx-auto max-w-[520px] rounded-[4px] bg-surface px-6 py-12 text-center">
        {/* The icon sits on a text line, as on the site (which leaves a little space under it). */}
        <div className={cn('text-base leading-6 [&>svg]:inline-block [&>svg]:align-baseline', iconTone === 'muted' ? 'text-muted' : 'text-ink')}>{icon}</div>
        <h1 className="mb-[7px] text-[20.8px] leading-[1.167] font-semibold text-ink">{title}</h1>
        <p className="text-[17.6px] leading-[1.75] tracking-[0.165px] text-muted">{message}</p>
        {children ? <div className="flex flex-wrap justify-center gap-4 pt-6">{children}</div> : null}
      </div>
    </div>
  )
}

/** Material's "search off" icon (magnifier with an × beside it), as on the site. */
function SearchOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="mb-2 size-20 fill-current" aria-hidden>
      <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3 6.08 3 3.28 5.64 3.03 9h2.02C5.3 6.75 7.18 5 9.5 5 11.99 5 14 7.01 14 9.5S11.99 14 9.5 14c-.17 0-.33-.03-.5-.05v2.02c.17.02.33.03.5.03 1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19z" />
      <path d="M6.47 10.82 4 13.29l-2.47-2.47-.71.71L3.29 14 .82 16.47l.71.71L4 14.71l2.47 2.47.71-.71L4.71 14l2.47-2.47z" />
    </svg>
  )
}

/** Any address the site doesn't have. */
export function NotFoundPage() {
  usePageTitle()
  return (
    <MessageCard icon={<SearchOffIcon />} title="Page not found" message="We couldn't find this page. The link may be out of date, or the page may have been moved.">
      <Link to="/" className="inline-flex h-[42px] items-center gap-2 rounded-[4px] bg-brand px-[22px] text-[15px] font-medium tracking-[0.43px] text-white uppercase shadow-raised transition-colors duration-150 hover:bg-brand-hover">
        <Home size={20} aria-hidden />
        Go to homepage
      </Link>
    </MessageCard>
  )
}
