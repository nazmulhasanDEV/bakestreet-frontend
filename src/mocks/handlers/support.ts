import { http, HttpResponse } from 'msw'
import { getDb, save, StorageFullError } from '@/mocks/db'
import {
  AUTO_REPLY_BODY,
  ENDED_BODY,
  greetingMessage,
  SUPPORT_NAME,
  type DbSupportConversation,
  type DbSupportMessage,
} from '@/mocks/data/seed'
import { errorResponse, isEmptyDataForced, simulateNetwork } from '@/mocks/utils'
import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_TYPES,
  SUPPORT_MESSAGE_MAX_LENGTH,
  type CreateSupportConversationResponse,
  type EndSupportConversationResponse,
  type GetSupportConversationsResponse,
  type GetSupportMessagesResponse,
  type GetSupportPreferencesResponse,
  type ReopenSupportConversationRequest,
  type ReopenSupportConversationResponse,
  type SendSupportMessageRequest,
  type SendSupportMessageResponse,
  type SupportAttachment,
  type SupportConversation,
  type SupportMessage,
} from '@/types/support'

const AUTO_REPLY_DELAY_MS = 1500
const AUTO_REPLY_COOLDOWN_MS = 30 * 60_000

function toApiMessage({ autoReply: _autoReply, ...message }: DbSupportMessage): SupportMessage {
  return message
}

/** Messages that have "arrived" — a scheduled auto-reply stays hidden until its time. */
function delivered(conversation: DbSupportConversation, now = Date.now()): DbSupportMessage[] {
  return conversation.messages.filter((m) => new Date(m.createdAt).getTime() <= now)
}

function unread(conversation: DbSupportConversation, messages: DbSupportMessage[]): DbSupportMessage[] {
  const { lastReadAt } = conversation
  return messages.filter((m) => m.author === 'support' && (!lastReadAt || m.createdAt > lastReadAt))
}

function toApiConversation(conversation: DbSupportConversation): SupportConversation {
  const messages = delivered(conversation)
  const last = messages.at(-1) ?? null
  return {
    id: conversation.id,
    status: conversation.status,
    unreadCount: unread(conversation, messages).length,
    lastMessage: last ? toApiMessage(last) : null,
    createdAt: conversation.createdAt,
    updatedAt: last?.createdAt ?? conversation.createdAt,
  }
}

function visibleConversations(): DbSupportConversation[] {
  return isEmptyDataForced() ? [] : getDb().support.conversations
}

function findConversation(id: unknown): DbSupportConversation | undefined {
  return visibleConversations().find((c) => c.id === id)
}

const notFound = () => errorResponse(404, 'This conversation no longer exists.')

function validateBody(raw: unknown, attachment: SupportAttachment | null): Response | string {
  const body = typeof raw === 'string' ? raw.trim() : ''
  if (!body && !attachment) {
    return errorResponse(400, 'Type a message or attach a file.', { body: 'Type a message or attach a file.' })
  }
  if (body.length > SUPPORT_MESSAGE_MAX_LENGTH) {
    const message = `Messages can be at most ${SUPPORT_MESSAGE_MAX_LENGTH} characters.`
    return errorResponse(400, message, { body: message })
  }
  return body
}

function userMessage(conversationId: string, body: string, attachment: SupportAttachment | null, at: number): DbSupportMessage {
  const { user } = getDb()
  return {
    id: `msg_${crypto.randomUUID()}`,
    conversationId,
    kind: 'text',
    author: 'user',
    authorName: `${user.businessName} : ${user.name}`,
    body,
    attachment,
    createdAt: new Date(at).toISOString(),
  }
}

/** The canned after-hours reply, if one hasn't gone out recently. */
function maybeAutoReply(conversationId: string, now: number): DbSupportMessage | null {
  const lastAutoReply = getDb()
    .support.conversations.flatMap((c) => c.messages)
    .filter((m) => m.autoReply)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1)
  if (lastAutoReply && now - new Date(lastAutoReply.createdAt).getTime() < AUTO_REPLY_COOLDOWN_MS) return null
  return {
    id: `msg_${crypto.randomUUID()}`,
    conversationId,
    kind: 'text',
    author: 'support',
    authorName: SUPPORT_NAME,
    body: AUTO_REPLY_BODY,
    attachment: null,
    createdAt: new Date(now + AUTO_REPLY_DELAY_MS).toISOString(),
    autoReply: true,
  }
}

/** Saves the db; on failure runs `rollback` and returns the error response. */
function commit(rollback: () => void): Response | null {
  try {
    save()
    return null
  } catch (error) {
    rollback()
    if (error instanceof StorageFullError) {
      return errorResponse(507, 'Demo storage is full. Reset the demo data from the dev panel.')
    }
    throw error
  }
}

export const supportHandlers = [
  http.get('/api/support/conversations', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversations = visibleConversations()
      .map(toApiConversation)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    return HttpResponse.json<GetSupportConversationsResponse>({
      conversations,
      unreadCount: conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    })
  }),

  http.post('/api/support/conversations', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const db = getDb()
    if (visibleConversations().some((c) => c.status === 'open')) {
      return errorResponse(409, 'You already have an open chat. End it before starting a new one.')
    }
    const now = new Date().toISOString()
    const id = `conv_${crypto.randomUUID()}`
    const conversation: DbSupportConversation = {
      id,
      status: 'open',
      createdAt: now,
      lastReadAt: now,
      messages: [greetingMessage(id, now)],
    }
    db.support.conversations.push(conversation)
    const storageError = commit(() => db.support.conversations.pop())
    if (storageError) return storageError

    return HttpResponse.json<CreateSupportConversationResponse>({ conversation: toApiConversation(conversation) }, { status: 201 })
  }),

  http.get('/api/support/conversations/:id/messages', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversation = findConversation(params.id)
    if (!conversation) return notFound()
    const messages = delivered(conversation)
    return HttpResponse.json<GetSupportMessagesResponse>({
      conversation: toApiConversation(conversation),
      messages: messages.map(toApiMessage),
      firstUnreadId: unread(conversation, messages)[0]?.id ?? null,
    })
  }),

  http.post('/api/support/conversations/:id/messages', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversation = findConversation(params.id)
    if (!conversation) return notFound()
    if (conversation.status === 'ended') {
      return errorResponse(409, 'This chat has ended. Reopen it to send a message.')
    }

    let input: SendSupportMessageRequest
    try {
      input = (await request.json()) as SendSupportMessageRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }

    const attachment = input.attachment ?? null
    if (attachment) {
      if (!(SUPPORT_ATTACHMENT_TYPES as readonly string[]).includes(attachment.type) || !attachment.url?.startsWith('data:')) {
        return errorResponse(415, 'Only images (PNG, JPG, GIF, WebP) and PDF files can be attached.')
      }
      if (attachment.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
        return errorResponse(413, 'Files must be 1 MB or smaller.')
      }
    }
    const body = validateBody(input.body, attachment)
    if (body instanceof Response) return body

    const now = Date.now()
    const message = userMessage(conversation.id, body, attachment, now)
    const added = [message, maybeAutoReply(conversation.id, now)].filter((m): m is DbSupportMessage => m !== null)
    conversation.messages.push(...added)
    const storageError = commit(() => conversation.messages.splice(-added.length, added.length))
    if (storageError) return storageError

    return HttpResponse.json<SendSupportMessageResponse>({ message: toApiMessage(message) }, { status: 201 })
  }),

  http.post('/api/support/conversations/:id/end', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversation = findConversation(params.id)
    if (!conversation) return notFound()
    if (conversation.status === 'ended') return errorResponse(409, 'This chat has already ended.')

    const now = Date.now()
    const before = { messages: conversation.messages, lastReadAt: conversation.lastReadAt }
    // Drop a scheduled auto-reply that hasn't "arrived" yet: nobody replies to an ended chat.
    conversation.messages = delivered(conversation, now)
    conversation.messages.push({
      id: `msg_${crypto.randomUUID()}`,
      conversationId: conversation.id,
      kind: 'ended',
      author: 'support',
      authorName: SUPPORT_NAME,
      body: ENDED_BODY,
      attachment: null,
      createdAt: new Date(now).toISOString(),
    })
    conversation.status = 'ended'
    conversation.lastReadAt = new Date(now).toISOString()
    const storageError = commit(() => Object.assign(conversation, before, { status: 'open' }))
    if (storageError) return storageError

    return HttpResponse.json<EndSupportConversationResponse>({ conversation: toApiConversation(conversation) })
  }),

  http.post('/api/support/conversations/:id/reopen', async ({ params, request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversation = findConversation(params.id)
    if (!conversation) return notFound()
    if (conversation.status === 'open') return errorResponse(409, 'This chat is already open.')
    if (visibleConversations().some((c) => c.status === 'open')) {
      return errorResponse(409, 'You already have an open chat. End it before reopening this one.')
    }

    let input: ReopenSupportConversationRequest
    try {
      input = (await request.json()) as ReopenSupportConversationRequest
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const body = validateBody(input.body, null)
    if (body instanceof Response) return body

    const now = Date.now()
    const message = userMessage(conversation.id, body, null, now)
    const added = [message, maybeAutoReply(conversation.id, now)].filter((m): m is DbSupportMessage => m !== null)
    conversation.messages.push(...added)
    conversation.status = 'open'
    const storageError = commit(() => {
      conversation.messages.splice(-added.length, added.length)
      conversation.status = 'ended'
    })
    if (storageError) return storageError

    return HttpResponse.json<ReopenSupportConversationResponse>({
      conversation: toApiConversation(conversation),
      message: toApiMessage(message),
    })
  }),

  http.post('/api/support/conversations/:id/read', async ({ params }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    const conversation = findConversation(params.id)
    if (!conversation) return notFound()
    conversation.lastReadAt = new Date().toISOString()
    save()
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('/api/support/preferences', async () => {
    const failure = await simulateNetwork()
    if (failure) return failure
    return HttpResponse.json<GetSupportPreferencesResponse>(getDb().support.preferences)
  }),

  http.patch('/api/support/preferences', async ({ request }) => {
    const failure = await simulateNetwork()
    if (failure) return failure

    let input: unknown
    try {
      input = await request.json()
    } catch {
      return errorResponse(400, 'Request body must be JSON.')
    }
    const muted = (input as { muted?: unknown } | null)?.muted
    if (typeof muted !== 'boolean') {
      return errorResponse(400, '"muted" must be true or false.', { muted: 'Must be true or false.' })
    }
    const prefs = getDb().support.preferences
    const previous = prefs.muted
    prefs.muted = muted
    const storageError = commit(() => (prefs.muted = previous))
    if (storageError) return storageError
    return HttpResponse.json<GetSupportPreferencesResponse>(prefs)
  }),
]
