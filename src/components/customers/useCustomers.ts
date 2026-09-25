import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { customerService } from '@/services/customerService'
import type { CustomerDetailResponse, UpdateCustomerRequest } from '@/types/customers'

export const customerKeys = {
  detail: (id: string) => ['customers', id] as const,
  orders: (id: string) => ['customers', id, 'orders'] as const,
  quotes: (id: string) => ['customers', id, 'quotes'] as const,
}

export function useCustomer(id: string) {
  return useQuery({ queryKey: customerKeys.detail(id), queryFn: () => customerService.get(id) })
}

export function useCustomerOrders(id: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: customerKeys.orders(id),
    queryFn: ({ pageParam }) => customerService.orders(id, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  })
}

export function useCustomerQuotes(id: string, enabled: boolean) {
  return useQuery({ queryKey: customerKeys.quotes(id), queryFn: () => customerService.quotes(id), enabled })
}

export function useUpdateCustomer(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateCustomerRequest) => customerService.update(id, input),
    onSuccess: ({ customer }) => {
      queryClient.setQueryData<CustomerDetailResponse>(customerKeys.detail(id), (data) => (data ? { ...data, customer } : data))
      // Orders show the customer's name and contact details.
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: customerKeys.orders(id) })
    },
  })
}
