import { http, HttpResponse } from 'msw'
import { getDb, save, StorageFullError } from '@/mocks/db'
import { createPhotoLibrarySeed } from '@/mocks/data/photos'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import { PHOTO_MAX_SENT_BYTES, PHOTO_TYPES, PHOTOS_PAGE_SIZE, type LibraryPhoto, type PhotosResponse, type PhotoTagsResponse, type PhotoUploadRequest, type PhotoUploadResponse } from '@/types/photos'

const SAMPLES = createPhotoLibrarySeed()

function uploads(): LibraryPhoto[] {
  const db = getDb()
  db.photoUploads ??= []
  return db.photoUploads
}

/** Newest first: uploads, then the sample library. */
const library = () => [...uploads(), ...SAMPLES]

export const findLibraryPhoto = (id: string) => library().find((p) => p.id === id)

export const photoHandlers = [
  http.get('/api/photos/tags', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const tags = isEmptyDataForced() ? [] : [...new Set(library().flatMap((p) => p.tags))]
    return HttpResponse.json<PhotoTagsResponse>({ tags })
  }),

  http.get('/api/photos', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const url = new URL(request.url)
    const q = (url.searchParams.get('tag') ?? '').trim().toLowerCase()
    const offset = Number(url.searchParams.get('cursor') ?? 0)
    if (!Number.isInteger(offset) || offset < 0) return errorResponse(400, 'Invalid cursor.')
    const all = isEmptyDataForced() ? [] : library().filter((p) => !q || p.tags.includes(q))
    const page = all.slice(offset, offset + PHOTOS_PAGE_SIZE)
    const next = offset + PHOTOS_PAGE_SIZE < all.length ? String(offset + PHOTOS_PAGE_SIZE) : null
    return HttpResponse.json<PhotosResponse>({ photos: page, nextCursor: next, total: all.length })
  }),

  http.post('/api/photos', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    const body = (await request.json()) as Partial<PhotoUploadRequest>
    if (!body.dataUrl || !body.name || !body.type) return errorResponse(400, 'Choose a photo to upload.')
    if (!PHOTO_TYPES.includes(body.type) || !body.dataUrl.startsWith(`data:${body.type};base64,`)) {
      return errorResponse(415, 'Use a JPEG or PNG photo.')
    }
    // base64 is 4 characters per 3 bytes
    const bytes = Math.floor(((body.dataUrl.length - body.dataUrl.indexOf(',') - 1) * 3) / 4)
    if (bytes > PHOTO_MAX_SENT_BYTES) return errorResponse(413, 'That photo is too large. Use one under 10 MB.')

    const photo: LibraryPhoto = {
      id: `pho_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      name: body.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 120) || 'Uploaded photo',
      url: body.dataUrl,
      tags: ['uploaded'],
      createdAt: new Date().toISOString(),
    }
    const photos = uploads()
    photos.unshift(photo)
    try {
      save()
    } catch (error) {
      photos.shift()
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<PhotoUploadResponse>({ photo }, { status: 201 })
  }),
]
