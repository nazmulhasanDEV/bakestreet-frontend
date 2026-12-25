import { useMutation, useQueryClient } from '@tanstack/react-query'
import { itemizedOrderService } from '@/services/itemizedOrderService'
import type { CreateOrderRequest } from '@/types/itemizedOrders'

/** Charges and records an itemized order; it then shows up everywhere orders do. */
export function useCreateOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateOrderRequest) => itemizedOrderService.create(input),
    onSuccess: () => {
      for (const key of [['orders'], ['dashboard'], ['notifications'], ['customers'], ['quotes']]) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
