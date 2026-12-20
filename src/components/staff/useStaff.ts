import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { staffService } from '@/services/staffService'
import type { StaffRole, StaffSort, UpdateStaffRequest } from '@/types/staff'

export function useStaffList(role: StaffRole | null, sort: StaffSort) {
  return useQuery({ queryKey: ['staff', 'list', role, sort], queryFn: () => staffService.list({ role, sort }), placeholderData: keepPreviousData })
}

export function useStaffMember(id: string) {
  return useQuery({ queryKey: ['staff', 'member', id], queryFn: () => staffService.get(id) })
}

export function useUpdateStaff(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateStaffRequest) => staffService.update(id, body),
    onSuccess: (member) => {
      queryClient.setQueryData(['staff', 'member', id], member)
      return queryClient.invalidateQueries({ queryKey: ['staff', 'list'] })
    },
  })
}

export function useDeactivateStaff(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => staffService.deactivate(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff', 'list'] }),
  })
}
