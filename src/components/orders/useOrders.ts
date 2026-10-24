import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'
import { orderService } from '@/services/orderService'
import type {
  ListOrdersParams,
  ListOrdersResponse,
  Order,
  OrderDetailResponse,
  SendOrderMessageRequest,
  UpdateFulfillmentRequest,
  OrderFilters,
  OrdersView,
  PrintLayout,
  ReceiptChannel,
  RecentRange,
  RefundOrderRequest,
} from '@/types/orders'
import type { ChatMessage } from '@/types/orders'
import { quoteService } from '@/services/quoteService'

export const orderKeys = {
  all: ['orders'] as const,
  list: (params: ListOrdersParams) => ['orders', 'list', params] as const,
  filterOptions: ['orders', 'filter-options'] as const,
  upcomingDays: (filters: OrderFilters) => ['orders', 'upcoming-days', filters] as const,
  rangeDays: (from: string, to: string, filters: OrderFilters) => ['orders', 'range-days', from, to, filters] as const,
  printing: ['settings', 'printing'] as const,
  detail: (id: string) => ['orders', 'detail', id] as const,
  transfers: (id: string) => ['orders', 'transfers', id] as const,
  storePolicy: ['settings', 'store-policy'] as const,
}

export type OrdersLayout = 'cards' | 'list'

const VIEWS: OrdersView[] = ['recent', 'upcoming', 'canceled', 'range']
const RANGES: RecentRange[] = ['today', '1d', '2d', '3d']
export const FILTER_KEYS = ['type', 'fulfillment', 'store', 'status'] as const

/**
 * The Orders page state lives in the URL (?search=upcoming&store=…), so the back button,
 * refresh and shared links all keep the tab, filters and layout.
 */
export function useOrdersUrlState() {
  const [params, setParams] = useSearchParams()

  const state = useMemo(() => {
    const search = params.get('search')
    const range = params.get('range')
    const filters = Object.fromEntries(
      FILTER_KEYS.map((k) => [k, (params.get(k) ?? '').split(',').filter(Boolean)]),
    ) as unknown as OrderFilters
    return {
      view: (VIEWS.includes(search as OrdersView) ? search : 'recent') as OrdersView,
      layout: (params.get('layout') === 'list' ? 'list' : 'cards') as OrdersLayout,
      range: (RANGES.includes(range as RecentRange) ? range : 'today') as RecentRange,
      date: params.get('date') ?? undefined,
      from: params.get('from') ?? undefined,
      to: params.get('to') ?? undefined,
      filters,
    }
  }, [params])

  const update = useCallback(
    (changes: Record<string, string | string[] | null | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(changes)) {
            const str = Array.isArray(value) ? value.join(',') : value
            if (str) next.set(key, str)
            else next.delete(key)
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return { ...state, update }
}

export function useOrdersList(params: ListOrdersParams, enabled = true) {
  return useInfiniteQuery({
    queryKey: orderKeys.list(params),
    queryFn: ({ pageParam }) => orderService.list({ ...params, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    placeholderData: (previous) => previous,
  })
}

export function useOrderFilterOptions() {
  return useQuery({ queryKey: orderKeys.filterOptions, queryFn: orderService.filterOptions, staleTime: 5 * 60_000 })
}

export function useUpcomingDays(filters: OrderFilters) {
  return useQuery({ queryKey: orderKeys.upcomingDays(filters), queryFn: () => orderService.upcomingDays(filters) })
}

export function useRangeDays(from: string, to: string, filters: OrderFilters) {
  return useQuery({ queryKey: orderKeys.rangeDays(from, to, filters), queryFn: () => orderService.rangeDays(from, to, filters) })
}

export function usePrintingSettings() {
  return useQuery({ queryKey: orderKeys.printing, queryFn: orderService.printingSettings, staleTime: 5 * 60_000 })
}

/** Replaces an order everywhere it's cached (every tab / filter combination and its details page). */
function patchOrder(queryClient: QueryClient, id: string, patch: (order: Order) => Order) {
  queryClient.setQueryData<OrderDetailResponse>(orderKeys.detail(id), (data) =>
    data ? { ...data, order: patch(data.order) } : data,
  )
  queryClient.setQueriesData<InfiniteData<ListOrdersResponse>>({ queryKey: ['orders', 'list'] }, (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((o) => (o.id === id ? patch(o) : o)),
          })),
        }
      : data,
  )
}

export function useUpdateProgress(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (completedSteps: number) => orderService.updateProgress(orderId, completedSteps),
    onMutate: async (completedSteps) => {
      await queryClient.cancelQueries({ queryKey: ['orders', 'list'] })
      const snapshot = queryClient.getQueriesData<InfiniteData<ListOrdersResponse>>({ queryKey: ['orders', 'list'] })
      patchOrder(queryClient, orderId, (o) => ({ ...o, completedSteps }))
      return { snapshot }
    },
    onError: (_error, _steps, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSuccess: ({ order }) => {
      patchOrder(queryClient, orderId, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) })
    },
  })
}

export function useMarkPrinted() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, layout }: { orderId: string; layout: PrintLayout }) =>
      orderService.markPrinted(orderId, layout),
    onSuccess: ({ order }) => {
      patchOrder(queryClient, order.id, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) })
    },
  })
}

export function useOrder(id: string) {
  return useQuery({ queryKey: orderKeys.detail(id), queryFn: () => orderService.get(id) })
}

/** Fetched when the Transfers dialog opens. */
export function useOrderTransfers(id: string, enabled: boolean) {
  return useQuery({ queryKey: orderKeys.transfers(id), queryFn: () => orderService.transfers(id), enabled })
}

export function useStorePolicy(enabled: boolean) {
  return useQuery({ queryKey: orderKeys.storePolicy, queryFn: orderService.storePolicy, enabled, staleTime: Infinity })
}

/** The order's customer chat; polls while the chat is open. */
/** What a customer chat is about. */
export interface ChatThread {
  kind: 'order' | 'quote'
  id: string
}

const threadKey = (t: ChatThread) => [t.kind === 'order' ? 'orders' : 'quotes', 'messages', t.id] as const

/** The chat with the customer about an order or a quote; checks for new messages while open. */
export function useThreadMessages(thread: ChatThread, open: boolean) {
  return useQuery({
    queryKey: threadKey(thread),
    queryFn: (): Promise<{ messages: ChatMessage[] }> => (thread.kind === 'order' ? orderService.messages(thread.id) : quoteService.messages(thread.id)),
    enabled: open,
    refetchInterval: open ? 5000 : false,
  })
}

export function useSendThreadMessage(thread: ChatThread) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SendOrderMessageRequest): Promise<{ message: ChatMessage }> =>
      thread.kind === 'order' ? orderService.sendMessage(thread.id, input) : quoteService.sendMessage(thread.id, input),
    onSuccess: ({ message }) =>
      queryClient.setQueryData<{ messages: ChatMessage[] }>(threadKey(thread), (data) => (data ? { messages: [...data.messages, message] } : { messages: [message] })),
  })
}

export function usePaymentSettings() {
  return useQuery({ queryKey: ['settings', 'payments'], queryFn: orderService.paymentSettings, staleTime: 5 * 60_000 })
}

export function useMessagingSettings(enabled: boolean) {
  return useQuery({ queryKey: ['settings', 'messaging'], queryFn: orderService.messagingSettings, enabled, staleTime: 5 * 60_000 })
}

export function useSendReceipt(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (channel: ReceiptChannel) => orderService.sendReceipt(orderId, channel),
    // It shows up in History.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) }),
  })
}

export function useUpdateInstructions(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (instructions: string | null) => orderService.updateInstructions(orderId, instructions),
    onSuccess: ({ order }) => {
      patchOrder(queryClient, orderId, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) })
    },
  })
}

export function useStores() {
  return useQuery({ queryKey: ['stores'], queryFn: orderService.stores, staleTime: 5 * 60_000 })
}

/** Moving a pickup changes which day/tab the order is in, so refresh broadly. */
export function useUpdateFulfillment(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateFulfillmentRequest) => orderService.updateFulfillment(orderId, input),
    onSuccess: ({ order }) => {
      patchOrder(queryClient, orderId, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/** Canceling moves the order between tabs and changes today's numbers, so refresh broadly. */
export function useRefundOrder(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: RefundOrderRequest) => orderService.refund(orderId, body),
    onSuccess: ({ order }) => {
      patchOrder(queryClient, orderId, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useCancelOrder(orderId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => orderService.cancel(orderId),
    onSuccess: ({ order }) => {
      patchOrder(queryClient, orderId, () => order)
      void queryClient.invalidateQueries({ queryKey: orderKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
