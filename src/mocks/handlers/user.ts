import { http, HttpResponse } from 'msw'
import { getDb } from '@/mocks/db'
import { simulateNetwork } from '@/mocks/utils'
import type { GetCurrentUserResponse } from '@/types/api'

export const userHandlers = [
  http.get('/api/me', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<GetCurrentUserResponse>(getDb().user)
  }),
]
