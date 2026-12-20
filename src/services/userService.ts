import { apiRequest } from '@/services/http'
import type { CurrentUser, GetCurrentUserResponse, LoginRequest } from '@/types/api'

export const userService = {
  getCurrentUser: () => apiRequest<GetCurrentUserResponse>('/me'),

  login: (input: LoginRequest) => apiRequest<CurrentUser>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),

  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
}
