import { apiRequest } from '@/services/http'
import type { StaffMember, StaffResponse, StaffRole, StaffSort, UpdateStaffRequest } from '@/types/staff'

const path = (id: string) => `/settings/staff/${encodeURIComponent(id)}`

export const staffService = {
  list: ({ role, sort }: { role: StaffRole | null; sort: StaffSort }) =>
    apiRequest<StaffResponse>(`/settings/staff?${new URLSearchParams({ ...(role ? { role } : {}), sort })}`),

  get: (id: string) => apiRequest<StaffMember>(path(id)),

  update: (id: string, body: UpdateStaffRequest) => apiRequest<StaffMember>(path(id), { method: 'PATCH', body: JSON.stringify(body) }),

  deactivate: (id: string) => apiRequest<void>(`${path(id)}/deactivate`, { method: 'POST' }),
}
