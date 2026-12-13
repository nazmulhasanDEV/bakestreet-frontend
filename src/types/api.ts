import type { StaffRole } from '@/types/staff'

/** Error body every endpoint returns on a non-2xx response. */
export interface ApiErrorBody {
  message: string
  /** Per-field messages for 400 validation errors. */
  fieldErrors?: Record<string, string>
}

export type UserRole = StaffRole

// GET /api/me → the signed-in user (401 when logged out)
export interface CurrentUser {
  id: string
  name: string
  /** The signed-in bakery's name, e.g. "Bakestreet". */
  businessName: string
  /** The bakery's logo, printed on order slips. Missing or null: a default is used. */
  logoUrl?: string | null
  role: UserRole
}

export type GetCurrentUserResponse = CurrentUser

// POST /api/auth/login → CurrentUser, and sets the session cookie (lasts 1 day)
//   400 blank fields · 401 "Incorrect email or password." · 403 no active bakery · 429 too many attempts
// POST /api/auth/logout → 204
export interface LoginRequest {
  email: string
  password: string
}
