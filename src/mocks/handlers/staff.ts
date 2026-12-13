import { http, HttpResponse } from 'msw'
import { STORES } from '@/mocks/data/orders'
import { createStaffSeed, type DbStaff } from '@/mocks/data/staff'
import { getDb, save, StorageFullError } from '@/mocks/db'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import { PHOTO_MAX_SENT_BYTES, PHOTO_TYPES } from '@/types/photos'
import { STAFF_ROLES, type StaffMember, type StaffResponse, type StaffRole, type UpdateStaffRequest } from '@/types/staff'

// Same checks and messages as the FastAPI backend (backend.app/app/modules/staff/service.py).

const GONE = 'This staff account is no longer active.'

function active(): DbStaff[] {
  const db = getDb()
  db.staff ??= createStaffSeed(db.user.id)
  return db.staff.filter((s) => s.active)
}

const nameOf = (s: DbStaff) => `${s.firstName} ${s.lastName}`.trim().toLowerCase()
const isSelf = (s: DbStaff) => s.userId === getDb().user.id

const toMember = ({ userId: _userId, storeIds, active: _active, ...s }: DbStaff, self: boolean): StaffMember => ({
  ...s,
  stores: STORES.filter((store) => storeIds.includes(store.id)).map(({ id, name }) => ({ id, name })),
  isSelf: self,
  canEdit: s.role !== 'owner' || self,
  canDeactivate: s.role !== 'owner',
})
const out = (s: DbStaff) => toMember(s, isSelf(s))

/** The forced states, then: owners only. */
async function gate() {
  const failure = await simulateNetwork()
  if (failure) return failure
  return (getDb().user.role ?? 'owner') === 'owner' ? null : errorResponse(403, "Only the bakery's owner can manage staff.")
}

export const staffHandlers = [
  http.get('/api/settings/staff', async ({ request }) => {
    const failure = await gate()
    if (failure) return failure
    const params = new URL(request.url).searchParams
    const role = params.get('role')
    const sort = params.get('sort') ?? 'name'
    if (role && !STAFF_ROLES.includes(role as StaffRole)) return errorResponse(400, 'Unknown role.')
    if (sort !== 'name' && sort !== '-name') return errorResponse(400, 'Unknown sort.')
    const everyone = isEmptyDataForced() ? [] : active().sort((a, b) => (nameOf(a) < nameOf(b) ? -1 : 1) * (sort === 'name' ? 1 : -1))
    const counts = { all: everyone.length } as StaffResponse['counts']
    for (const r of STAFF_ROLES) counts[r] = everyone.filter((s) => s.role === r).length
    return HttpResponse.json<StaffResponse>({ staff: everyone.filter((s) => !role || s.role === role).map(out), counts })
  }),

  http.get('/api/settings/staff/:id', async ({ params }) => {
    const failure = await gate()
    if (failure) return failure
    const member = active().find((s) => s.id === params.id)
    return member ? HttpResponse.json<StaffMember>(out(member)) : errorResponse(404, GONE)
  }),

  http.patch('/api/settings/staff/:id', async ({ params, request }) => {
    const failure = await gate()
    if (failure) return failure
    const body = (await request.json()) as UpdateStaffRequest
    const member = active().find((s) => s.id === params.id)
    if (!member) return errorResponse(404, GONE)
    if (!out(member).canEdit) return errorResponse(403, "Another owner's account can't be changed here.")

    const next: DbStaff = { ...member }
    if (body.accessCode !== undefined) {
      const code = body.accessCode || null
      const refuse = (status: number, message: string) => errorResponse(status, message, { accessCode: message })
      if (code && !/^[0-9]{4}$/.test(code)) return refuse(400, 'Enter exactly 4 digits.')
      if (code && active().some((s) => s.id !== member.id && s.accessCode === code)) return refuse(409, 'Another team member already uses this code.')
      next.accessCode = code
    }
    if (body.storeIds) {
      if (!body.storeIds.every((id) => STORES.some((s) => s.id === id))) {
        return errorResponse(400, 'Choose stores from the list.', { storeIds: 'Choose stores from the list.' })
      }
      next.storeIds = body.storeIds
    }
    if (body.photo) {
      const { type, dataUrl } = body.photo
      if (!PHOTO_TYPES.includes(type) || !dataUrl.startsWith(`data:${type};base64,`)) return errorResponse(415, 'Use a JPEG or PNG photo.')
      if (((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4 > PHOTO_MAX_SENT_BYTES) return errorResponse(413, 'That photo is too large. Use one under 10 MB.')
      next.photoUrl = dataUrl
    }
    const before = { ...member }
    Object.assign(member, next)
    try {
      save()
    } catch (error) {
      Object.assign(member, before)
      if (error instanceof StorageFullError) return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
      throw error
    }
    return HttpResponse.json<StaffMember>(out(member))
  }),

  http.post('/api/settings/staff/:id/deactivate', async ({ params }) => {
    const failure = await gate()
    if (failure) return failure
    const member = active().find((s) => s.id === params.id)
    if (!member) return errorResponse(404, GONE)
    if (member.role === 'owner') return errorResponse(403, "An owner's account can't be deactivated.")
    member.active = false
    save()
    return new HttpResponse(null, { status: 204 })
  }),
]
