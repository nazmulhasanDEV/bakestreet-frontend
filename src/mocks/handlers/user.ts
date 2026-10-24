import { http, HttpResponse } from 'msw'
import { isMockSignedIn, MOCK_LOGIN, setMockSignedIn } from '@/mocks/auth'
import { getDb } from '@/mocks/db'
import { errorResponse, simulateNetwork } from '@/mocks/utils'
import type { CurrentUser, GetCurrentUserResponse, LoginRequest } from '@/types/api'

/** The signed-in user (older saved demo data has no role yet: the owner). */
function currentUser(): CurrentUser {
  const user = getDb().user
  return { ...user, role: user.role ?? 'owner' }
}

export const userHandlers = [
  http.get('/api/me', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    if (!isMockSignedIn()) return errorResponse(401, 'Please log in to continue.')
    return HttpResponse.json<GetCurrentUserResponse>(currentUser())
  }),

  // Same checks and messages as the FastAPI backend (backend.app/app/modules/auth/service.py).
  http.post('/api/auth/login', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure
    let input: Partial<LoginRequest>
    try {
      input = (await request.json()) as Partial<LoginRequest>
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const email = String(input.email ?? '').trim().toLowerCase()
    const password = String(input.password ?? '')
    const fieldErrors: Record<string, string> = {}
    if (!email) fieldErrors.email = 'Enter your email.'
    if (!password) fieldErrors.password = 'Enter your password.'
    if (Object.keys(fieldErrors).length) return errorResponse(400, Object.values(fieldErrors)[0]!, fieldErrors)
    if (email !== MOCK_LOGIN.email || password !== MOCK_LOGIN.password) {
      return errorResponse(401, 'Incorrect email or password.')
    }
    setMockSignedIn(true)
    return HttpResponse.json<CurrentUser>(currentUser())
  }),

  http.post('/api/auth/logout', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    setMockSignedIn(false)
    return new HttpResponse(null, { status: 204 })
  }),
]
