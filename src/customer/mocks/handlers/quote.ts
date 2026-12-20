import { http, HttpResponse } from 'msw'
import { phoneE164 } from '@/customer/lib/checkout'
import { contactErrors, designMatches, itemMatches, locationOf, normalTag, rankThenShuffle, searchTerms } from '@/customer/lib/quote'
import { dayKey } from '@/customer/lib/shop'
import DESIGNS from '@/customer/mocks/data/designs.json'
import TAGS from '@/customer/mocks/data/design-tags.json'
import THEMES from '@/customer/mocks/data/design-themes.json'
import TRENDING from '@/customer/mocks/data/design-trending.json'
import SHOP from '@/customer/mocks/data/shop.json'
import { errorResponse, simulateNetwork } from '@/customer/mocks/utils'
import type { Design, DesignSearchResponse, QuoteRequest, QuoteResponse, ShopResponse, VerifyCodeResponse } from '@/customer/types/storefront'

const shop = SHOP as ShopResponse
const themes = THEMES as Record<string, string[]>
const designs: Design[] = (DESIGNS as { id: string; tags: string[] }[]).map((d) => ({ ...d, imageUrl: `/images/designs/${d.id}.jpg` }))

// Quote requests live in this browser until the backend has them.
const QUOTES_KEY = 'bakeryhouse.quotes'
/** No text messages in the mock: this is the code every request is "sent". */
export const MOCK_VERIFY_CODE = '1234'

interface StoredQuote extends Omit<QuoteRequest, 'pics'> {
  id: string
  createdAt: string
  status: 'unverified' | 'verified'
  /** Gallery photos keep their address; the customer's own photos are only counted here (too big for the browser). */
  pics: string[]
}

function loadQuotes(): StoredQuote[] {
  try {
    return JSON.parse(localStorage.getItem(QUOTES_KEY) || '[]') as StoredQuote[]
  } catch {
    return []
  }
}

function saveQuotes(all: StoredQuote[]): boolean {
  try {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(all))
    return true
  } catch {
    return false
  }
}

const newId = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-6)
const positiveNumber = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0

function problemsOf(b: Partial<QuoteRequest>, today: string): string[] {
  const out: string[] = []
  if (!Array.isArray(b.pics) || !b.pics.length) out.push('Pick a design or upload a photo')
  else if (b.pics.length > 10) out.push('Up to 10 photos can be added')
  if (b.tweak !== 'no' && b.tweak !== 'yes') out.push('Choose whether to customize the design')
  if (b.tweak === 'yes' && !String(b.details ?? '').trim()) out.push('Describe the changes')
  if (!locationOf(String(b.location?.zip ?? ''))) out.push('Location is missing')
  if (!b.date || !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) out.push('Date is missing')
  else if (b.date < today) out.push('Pick a date from today on')
  if (!positiveNumber(b.servings)) out.push('Servings are missing')
  if (!positiveNumber(b.budget)) out.push('Budget is missing')
  if (!String(b.firstName ?? '').trim()) out.push('First Name is missing')
  if (!String(b.lastName ?? '').trim()) out.push('Last Name is missing')
  const digits = String(b.phone ?? '').replace(/\D/g, '').replace(/^1/, '')
  out.push(...contactErrors(digits, String(b.email ?? '')))
  if (b.consent !== true) out.push('Please agree to be contacted about this quote')
  return out
}

export const quoteHandlers = [
  http.get('/api/storefront/design-tags', async () => {
    await simulateNetwork()
    return HttpResponse.json({ tags: TAGS as string[] })
  }),

  // Same results as the site: gallery designs whose tag is the theme (or a related one), and shop items named after it.
  http.get('/api/storefront/designs', async ({ request }) => {
    await simulateNetwork()
    const q = new URL(request.url).searchParams.get('q') ?? ''
    if (!normalTag(q)) return HttpResponse.json<DesignSearchResponse>({ express: [], designs: [], related: [], trending: [] })
    const { terms, related } = searchTerms(q, themes)
    const express = rankThenShuffle(shop.items.filter((i) => itemMatches(i, terms)), (i) => i.rank)
    const found = rankThenShuffle(designs.filter((d) => designMatches(d.tags, terms)))
    // Web results the site gets from Google for this theme (captured from the live site; the backend will ask Google).
    const trendingFor = TRENDING as Record<string, string[]>
    const key = q.trim().toLowerCase()
    const web = (trendingFor[key] ?? trendingFor[key.replace(/\s+/g, '-')] ?? []).map((url) => ({ id: url, imageUrl: url, tags: [] }))
    return HttpResponse.json<DesignSearchResponse>({ express, designs: found, related, trending: rankThenShuffle(web) })
  }),

  http.post('/api/storefront/quotes', async ({ request }) => {
    await simulateNetwork()
    const body = ((await request.json().catch(() => null)) ?? {}) as Partial<QuoteRequest>
    const problems = problemsOf(body, dayKey(new Date()))
    if (problems.length) return errorResponse(400, problems.join('. '))
    const phone = phoneE164(body.phone!)!
    const quote: StoredQuote = {
      ...(body as QuoteRequest),
      id: newId(),
      createdAt: new Date().toISOString(),
      status: 'unverified',
      phone,
      firstName: body.firstName!.trim(),
      lastName: body.lastName!.trim(),
      email: body.email!.trim(),
      pics: body.pics!.map((p) => (p.startsWith('data:') ? '(customer photo)' : p)),
    }
    if (!saveQuotes([...loadQuotes(), quote])) return errorResponse(507, 'Your browser storage is full.')
    console.info(`[mock] Quote ${quote.id}: the verification code is ${MOCK_VERIFY_CODE}`)
    return HttpResponse.json<QuoteResponse>({ id: quote.id, phone }, { status: 201 })
  }),

  http.put('/api/storefront/quotes/:id/verify-code', async ({ params, request }) => {
    await simulateNetwork()
    const all = loadQuotes()
    const quote = all.find((q) => q.id === params.id)
    if (!quote) return errorResponse(404, 'This quote request was not found.')
    const { code } = ((await request.json().catch(() => null)) ?? {}) as { code?: string }
    if (String(code ?? '') !== MOCK_VERIFY_CODE) return HttpResponse.json<VerifyCodeResponse>({ status: 'invalid' })
    quote.status = 'verified'
    saveQuotes(all)
    return HttpResponse.json<VerifyCodeResponse>({ status: 'verified' })
  }),
]
