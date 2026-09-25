import { apiRequest } from '@/services/http'
import type { GetCurrentUserResponse } from '@/types/api'

export const userService = {
  getCurrentUser: () => apiRequest<GetCurrentUserResponse>('/me'),
}
