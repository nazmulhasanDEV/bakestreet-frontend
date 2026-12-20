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

// GET /api/photos?tag=&cursor= → newest first (tag: exact, one of /api/photos/tags)
export interface PhotosResponse {
  photos: LibraryPhoto[]
  nextCursor: string | null
  total: number
}

// GET /api/photos/tags → every tag in the library, in the order they first appear
export interface PhotoTagsResponse {
  tags: string[]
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

// DELETE /api/photos/:id → 204 (removed from the library and storage); 404 "This photo was already removed."
// The image itself: GET /api/photos/:id/file (the `url` of a real-backend photo).
