// The bakery's photo library: past cakes to reuse as edible images, plus what customers send in.

export const PHOTO_TYPES = ['image/jpeg', 'image/png'] as const
/** Limit on the file as picked; the app shrinks large photos before sending them. */
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024
/** Limit on what's actually sent. */
export const PHOTO_MAX_SENT_BYTES = 3 * 1024 * 1024
export const PHOTOS_PAGE_SIZE = 24

export interface LibraryPhoto {
  id: string
  name: string
  url: string
  /** Lowercase, e.g. ["birthday", "floral"]. */
  tags: string[]
  createdAt: string
}

// GET /api/photos?tag=&cursor= → newest first
export interface PhotosResponse {
  photos: LibraryPhoto[]
  nextCursor: string | null
  total: number
}

// POST /api/photos → { photo }   (sent as a data URL, like chat attachments)
export interface PhotoUploadRequest {
  name: string
  type: (typeof PHOTO_TYPES)[number]
  dataUrl: string
}

export interface PhotoUploadResponse {
  photo: LibraryPhoto
}
