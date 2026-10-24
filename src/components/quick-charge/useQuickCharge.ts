import { useMutation, useQueryClient } from '@tanstack/react-query'
import { quickChargeService } from '@/services/quickChargeService'
import type { QuickChargeRequest } from '@/types/quickCharge'

/** Records the sale; the new order shows up everywhere orders do. */
export function useSubmitQuickCharge() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: QuickChargeRequest) => quickChargeService.submit(input),
    onSuccess: () => {
      for (const key of [['orders'], ['dashboard'], ['notifications'], ['customers']]) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
