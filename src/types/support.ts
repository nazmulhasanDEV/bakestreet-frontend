export type SupportAuthor = 'support' | 'user'

/** 'text' = a normal message; 'ended' = the "Your chat session has ended" notice. */
export type SupportMessageKind = 'text' | 'ended'

export type SupportConversationStatus = 'open' | 'ended'

export const SUPPORT_ATTACHMENT_MAX_BYTES = 1024 * 1024
export const SUPPORT_ATTACHMENT_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'] as const
export const SUPPORT_MESSAGE_MAX_LENGTH = 2000

export interface SupportAttachment {
  name: string
  type: string
  size: number
  /** data: URL of the file contents. */
  url: string
}

export interface SupportMessage {
  id: string
  conversationId: string
  kind: SupportMessageKind
  author: SupportAuthor
  /** Display label, e.g. "BakeStreet" or "The Bakery House : George Ibrahim". */
  authorName: string
  body: string
  attachment: SupportAttachment | null
  createdAt: string
}

export interface SupportConversation {
  id: string
  status: SupportConversationStatus
  unreadCount: number
  lastMessage: SupportMessage | null
  createdAt: string
  updatedAt: string
}

export interface SupportPreferences {
  /** Silences the send and new-reply sounds. */
  muted: boolean
}

// GET /api/support/conversations
export interface GetSupportConversationsResponse {
  /** Most recently updated first. At most one has status 'open'. */
  conversations: SupportConversation[]
  unreadCount: number
}

// POST /api/support/conversations → 201
export interface CreateSupportConversationResponse {
  conversation: SupportConversation
}

// GET /api/support/conversations/:id/messages
export interface GetSupportMessagesResponse {
  conversation: SupportConversation
  messages: SupportMessage[]
  /** First support message the user has not read yet, for the "New messages" divider. */
  firstUnreadId: string | null
}

// POST /api/support/conversations/:id/messages → 201
export interface SendSupportMessageRequest {
  body: string
  attachment: SupportAttachment | null
}

export interface SendSupportMessageResponse {
  message: SupportMessage
}

// POST /api/support/conversations/:id/end → 200
export interface EndSupportConversationResponse {
  conversation: SupportConversation
}

// POST /api/support/conversations/:id/reopen → 200
export interface ReopenSupportConversationRequest {
  body: string
}

export interface ReopenSupportConversationResponse {
  conversation: SupportConversation
  message: SupportMessage
}

// POST /api/support/conversations/:id/read → 204, no body

// GET /api/support/preferences, PATCH /api/support/preferences
export type GetSupportPreferencesResponse = SupportPreferences
export type UpdateSupportPreferencesRequest = SupportPreferences
