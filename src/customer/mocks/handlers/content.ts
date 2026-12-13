import { http, HttpResponse } from 'msw'
import { FAQS, FLAVORS } from '@/customer/mocks/data/content'
import DESIGNS from '@/customer/mocks/data/designs.json'
import GALLERY from '@/customer/mocks/data/gallery.json'
import { errorResponse, simulateNetwork } from '@/customer/mocks/utils'
import type { Design, EventCard, Faq, FlavorsResponse, GalleryResponse, GalleryTagResponse } from '@/customer/types/storefront'

const byId = new Map((DESIGNS as { id: string; tags: string[] }[]).map((d) => [d.id, { ...d, imageUrl: `/images/designs/${d.id}.jpg` } satisfies Design]))
const photos = (ids: string[]) => ids.map((id) => byId.get(id)).filter((d): d is Design => Boolean(d))
const gallery = GALLERY as { title: string; description: string; tags: string[]; featured: string[]; tabs: Record<string, string[]> }

/**
 * A–Z the way the site does it: it sorts "name,…" strings, so a comma follows each name and "Vanilla" (comma 44) comes
 * after "Vanilla w/ …" (space 32).
 */
const aToZ = (list: { name: string; description: string }[]) => [...list].sort((a, b) => (`${a.name},` < `${b.name},` ? -1 : `${a.name},` > `${b.name},` ? 1 : 0))

export const contentHandlers = [
  http.get('/api/storefront/gallery', async () => {
    await simulateNetwork()
    // As on the site: 60 shown, one extra sent so the page can tell there are more.
    return HttpResponse.json<GalleryResponse>({ title: gallery.title, description: gallery.description, tags: gallery.tags, featured: photos(gallery.featured).slice(0, 61), limit: 60 })
  }),

  // A tab: up to `limit` photos (500 when not given), plus one when there are more.
  http.get('/api/storefront/gallery/:tag', async ({ params, request }) => {
    await simulateNetwork()
    const ids = gallery.tabs[String(params.tag)]
    if (!ids) return errorResponse(404, 'No photos for that category.')
    const limit = Number(new URL(request.url).searchParams.get('limit')) || 500
    return HttpResponse.json<GalleryTagResponse>({ photos: photos(ids).slice(0, limit + 1), limit })
  }),

  http.get('/api/storefront/flavors', async () => {
    await simulateNetwork()
    return HttpResponse.json<FlavorsResponse>({ flavors: aToZ(FLAVORS.flavors), fillings: aToZ(FLAVORS.fillings) })
  }),

  http.get('/api/storefront/faq', async () => {
    await simulateNetwork()
    return HttpResponse.json<Faq[]>(FAQS)
  }),

  // No upcoming events at the moment (the live page is empty too).
  http.get('/api/storefront/events', async () => {
    await simulateNetwork()
    return HttpResponse.json<EventCard[]>([])
  }),
]
