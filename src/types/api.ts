/** Error body every endpoint returns on a non-2xx response. */
export interface ApiErrorBody {
  message: string
  /** Per-field messages for 400 validation errors. */
  fieldErrors?: Record<string, string>
}

export interface CurrentUser {
  id: string
  name: string
  businessName: string
}

export type GetCurrentUserResponse = CurrentUser
