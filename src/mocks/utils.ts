import { delay } from 'msw'
import { getDevSettings } from '@/mocks/devSettings'
import type { ApiErrorBody } from '@/types/api'

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/** Plain Response so handlers can return it alongside their typed success responses. */
export function errorResponse(status: number, message: string, fieldErrors?: Record<string, string>): Response {
  const body: ApiErrorBody = { message, fieldErrors }
  return Response.json(body, { status })
}

/**
 * Network delay plus the dev panel's forced states. Returns an error response to send
 * instead of the real one, or null to continue.
 */
export async function simulateNetwork() {
  const settings = getDevSettings()
  await delay(settings.slowNetwork ? randomBetween(2500, 4000) : randomBetween(300, 800))
  if (settings.serverError) {
    return errorResponse(500, 'Something went wrong on our side. Please try again.')
  }
  return null
}

export function isEmptyDataForced(): boolean {
  return getDevSettings().emptyData
}
