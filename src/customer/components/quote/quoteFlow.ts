import { createContext, useContext } from 'react'
import type { EventLocation } from '@/customer/lib/quote'

/** What the customer has told us so far. Kept only while they're on Get Quote (as on the site: a reload starts over). */
export interface QuoteDraft {
  occasion: string
  lifestage: string
  keyword: string
  pics: string[]
  tweak: 'no' | 'yes' | ''
  details: string
  dietary: string
  location: EventLocation | null
  date: string | null
  servings: string
  budget: string
}

export const EMPTY_DRAFT: QuoteDraft = { occasion: '', lifestage: '', keyword: '', pics: [], tweak: '', details: '', dietary: '', location: null, date: null, servings: '', budget: '' }

export const QuoteFlowContext = createContext<{ draft: QuoteDraft; update: (patch: Partial<QuoteDraft>) => void } | null>(null)

export function useQuoteFlow() {
  const flow = useContext(QuoteFlowContext)
  if (!flow) throw new Error('useQuoteFlow must be used inside Get Quote')
  return flow
}

/** Where each address sits in the flow: the step shown after "Get Quote |" and how full the bar is. */
export function stepOf(pathname: string): { step: 'design' | 'customize' | 'event' | 'contact'; progress: number } | null {
  switch (pathname.replace(/\/+$/, '')) {
    case '/get-quote':
    case '/get-quote/design':
    case '/get-quote/occasion':
    case '/get-quote/upload':
      return { step: 'design', progress: 10 }
    case '/get-quote/occasion/birthday':
      return { step: 'design', progress: 20 }
    case '/get-quote/search':
      return { step: 'design', progress: 35 }
    case '/get-quote/photo':
    case '/get-quote/customize':
      return { step: 'customize', progress: 50 }
    case '/get-quote/event':
      return { step: 'event', progress: 75 }
    case '/get-quote/contact':
      return { step: 'contact', progress: 95 }
    default:
      return null
  }
}

/** Later steps need the earlier answers; without them (a reload, a typed address) the flow starts over. */
export function missingEarlierSteps(pathname: string, d: QuoteDraft): boolean {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/get-quote/customize' || path === '/get-quote/event') return d.pics.length === 0
  if (path === '/get-quote/contact') return d.pics.length === 0 || !d.servings || !d.location
  return false
}
