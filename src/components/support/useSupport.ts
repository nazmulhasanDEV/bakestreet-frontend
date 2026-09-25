import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { playReceiveSound, playSendSound } from '@/lib/sounds'
import { supportService } from '@/services/supportService'
import { userService } from '@/services/userService'
import type {
  GetSupportMessagesResponse,
  GetSupportPreferencesResponse,
  SendSupportMessageRequest,
} from '@/types/support'

export const supportKeys = {
  all: ['support'] as const,
  conversations: ['support', 'conversations'] as const,
  messages: (id: string) => ['support', 'messages', id] as const,
  preferences: ['support', 'preferences'] as const,
}

function isMuted(queryClient: QueryClient): boolean {
  return queryClient.getQueryData<GetSupportPreferencesResponse>(supportKeys.preferences)?.muted ?? false
}

/** Polls faster while the chat is open so replies show up quickly. */
export function useSupportConversations(chatOpen: boolean) {
  return useQuery({
    queryKey: supportKeys.conversations,
    queryFn: supportService.getConversations,
    refetchInterval: chatOpen ? 4000 : 10_000,
  })
}

export function useSupportMessages(conversationId: string) {
  return useQuery({
    queryKey: supportKeys.messages(conversationId),
    queryFn: () => supportService.getMessages(conversationId),
    refetchInterval: 3000,
  })
}

export function useSupportPreferences() {
  return useQuery({ queryKey: supportKeys.preferences, queryFn: supportService.getPreferences, staleTime: Infinity })
}

export function useCurrentUser() {
  return useQuery({ queryKey: ['me'], queryFn: userService.getCurrentUser, staleTime: Infinity })
}

export function useCreateConversation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: supportService.createConversation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supportKeys.conversations }),
  })
}

export function useSendSupportMessage(conversationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SendSupportMessageRequest) => supportService.sendMessage(conversationId, input),
    onSuccess: ({ message }) => {
      if (!isMuted(queryClient)) playSendSound()
      queryClient.setQueryData<GetSupportMessagesResponse>(supportKeys.messages(conversationId), (prev) =>
        prev ? { ...prev, messages: [...prev.messages, message] } : prev,
      )
      void queryClient.invalidateQueries({ queryKey: supportKeys.conversations })
    },
  })
}

export function useMarkSupportRead(conversationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => supportService.markRead(conversationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supportKeys.conversations }),
  })
}

export function useEndConversation(conversationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => supportService.endConversation(conversationId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: supportKeys.messages(conversationId) }),
        queryClient.invalidateQueries({ queryKey: supportKeys.conversations }),
      ]),
  })
}

export function useReopenConversation(conversationId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => supportService.reopenConversation(conversationId, body),
    onSuccess: () => {
      if (!isMuted(queryClient)) playSendSound()
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: supportKeys.messages(conversationId) }),
        queryClient.invalidateQueries({ queryKey: supportKeys.conversations }),
      ])
    },
  })
}

/** Optimistic: the menu label flips immediately and rolls back if the save fails. */
export function useUpdateSupportPreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: supportService.updatePreferences,
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: supportKeys.preferences })
      const previous = queryClient.getQueryData<GetSupportPreferencesResponse>(supportKeys.preferences)
      queryClient.setQueryData(supportKeys.preferences, next)
      return { previous }
    },
    onError: (_error, _next, context) => {
      if (context?.previous) queryClient.setQueryData(supportKeys.preferences, context.previous)
    },
    onSuccess: (saved) => queryClient.setQueryData(supportKeys.preferences, saved),
  })
}

/**
 * Plays the chime when a new support reply shows up in any conversation, open or not.
 * Mount once, at the app shell.
 */
export function useSupportReplySound(chatOpen: boolean) {
  const queryClient = useQueryClient()
  const { data } = useSupportConversations(chatOpen)
  useSupportPreferences()
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!data) return
    const latestReplies = data.conversations
      .filter((c) => {
        const m = c.lastMessage
        // A new conversation's greeting is created with the conversation; it isn't a reply.
        return m && m.author === 'support' && m.kind === 'text' && m.createdAt !== c.createdAt
      })
      .map((c) => c.lastMessage!.id)

    if (seen.current === null) {
      // First load: everything already there is old news.
      seen.current = new Set(latestReplies)
      return
    }
    const fresh = latestReplies.filter((id) => !seen.current!.has(id))
    fresh.forEach((id) => seen.current!.add(id))
    if (fresh.length > 0 && !isMuted(queryClient)) playReceiveSound()
  }, [data, queryClient])
}
