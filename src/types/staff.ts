// Settings → Staff. For the bakery's owner only: everyone else gets 403 (the list shows access codes).

export const STAFF_ROLES = ['owner', 'manager', 'clerk', 'kitchen', 'kitchen_leader'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export const ROLE_NAMES: Record<StaffRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  clerk: 'Clerk',
  kitchen: 'Kitchen',
  kitchen_leader: 'Kitchen Leader',
}

export interface StaffMember {
  id: string
  firstName: string
  lastName: string
  email: string
  role: StaffRole
  /** 4 digits for the register (POS) and kitchen display (KDS). */
  accessCode: string | null
  stores: { id: string; name: string }[]
  photoUrl: string | null
  /** The signed-in user. */
  isSelf: boolean
  /** False for another owner: owners only edit themselves and the rest of the team. */
  canEdit: boolean
  /** Never for an owner. */
  canDeactivate: boolean
}

export type StaffSort = 'name' | '-name'

// GET /api/settings/staff?role=&sort=name|-name → active staff; `counts` covers every role, whichever was asked for
export interface StaffResponse {
  staff: StaffMember[]
  counts: Record<'all' | StaffRole, number>
}

// GET /api/settings/staff/:id → StaffMember · 404 "This staff account is no longer active."

// PATCH /api/settings/staff/:id → StaffMember   (only the fields sent change; name, email and role can't)
//   400 "Enter exactly 4 digits." · 400 "Choose stores from the list." · 409 code already used by someone active
//   403 another owner · 415 / 413 wrong or too large photo
export interface UpdateStaffRequest {
  /** "" removes the code. */
  accessCode?: string
  storeIds?: string[]
  photo?: { type: 'image/jpeg' | 'image/png'; dataUrl: string }
}

// POST /api/settings/staff/:id/deactivate → 204: logged out at once, off the list, the code is free again · 403 for an owner
