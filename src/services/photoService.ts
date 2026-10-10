import { apiRequest } from '@/services/http'
import type { PhotosResponse, PhotoTagsResponse, PhotoUploadRequest, PhotoUploadResponse } from '@/types/photos'

export const photoService = {
  list: (params: { tag?: string; cursor?: string | null }) => {
    const search = new URLSearchParams()
    if (params.tag) search.set('tag', params.tag)
    if (params.cursor) search.set('cursor', params.cursor)
    return apiRequest<PhotosResponse>(`/photos${search.size ? `?${search}` : ''}`)
  },

  tags: () => apiRequest<PhotoTagsResponse>('/photos/tags'),

  upload: (body: PhotoUploadRequest) => apiRequest<PhotoUploadResponse>('/photos', { method: 'POST', body: JSON.stringify(body) }),
}
