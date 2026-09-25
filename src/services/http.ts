import type { ApiErrorBody } from '@/types/api'

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.status = status
    this.fieldErrors = body.fieldErrors
  }
}

const API_BASE = '/api'

/** fetch() against the API, throwing ApiError for non-2xx responses. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    })
  } catch {
    throw new ApiError(0, { message: "Can't reach the server. Check your connection and try again." })
  }

  if (!response.ok) {
    let body: ApiErrorBody = { message: 'Something went wrong. Please try again.' }
    try {
      body = (await response.json()) as ApiErrorBody
    } catch {
      // Keep the generic message.
    }
    throw new ApiError(response.status, body)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
