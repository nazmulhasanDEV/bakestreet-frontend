import { delay } from 'msw'
import type { ApiErrorBody } from '@/types/api'

export function errorResponse(status: number, message: string): Response {
  const body: ApiErrorBody = { message }
  return Response.json(body, { status })
}

/** A realistic network delay, so loading states show. */
export async function simulateNetwork() {
  await delay(300 + Math.random() * 500)
}
