import { apiRequest } from '@/services/http'
import type {
  CreateSupportConversationResponse,
  EndSupportConversationResponse,
  GetSupportConversationsResponse,
  GetSupportMessagesResponse,
  GetSupportPreferencesResponse,
  ReopenSupportConversationResponse,
  SendSupportMessageRequest,
  SendSupportMessageResponse,
  UpdateSupportPreferencesRequest,
} from '@/types/support'

const base = '/support/conversations'

export const supportService = {
  getConversations: () => apiRequest<GetSupportConversationsResponse>(base),

  createConversation: () => apiRequest<CreateSupportConversationResponse>(base, { method: 'POST' }),

  getMessages: (conversationId: string) =>
    apiRequest<GetSupportMessagesResponse>(`${base}/${encodeURIComponent(conversationId)}/messages`),

  sendMessage: (conversationId: string, input: SendSupportMessageRequest) =>
    apiRequest<SendSupportMessageResponse>(`${base}/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  markRead: (conversationId: string) =>
    apiRequest<void>(`${base}/${encodeURIComponent(conversationId)}/read`, { method: 'POST' }),

  endConversation: (conversationId: string) =>
    apiRequest<EndSupportConversationResponse>(`${base}/${encodeURIComponent(conversationId)}/end`, { method: 'POST' }),

  reopenConversation: (conversationId: string, body: string) =>
    apiRequest<ReopenSupportConversationResponse>(`${base}/${encodeURIComponent(conversationId)}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),

  getPreferences: () => apiRequest<GetSupportPreferencesResponse>('/support/preferences'),

  updatePreferences: (input: UpdateSupportPreferencesRequest) =>
    apiRequest<GetSupportPreferencesResponse>('/support/preferences', {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
}
