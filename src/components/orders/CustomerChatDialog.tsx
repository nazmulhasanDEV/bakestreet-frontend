import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { FileText, Loader2, Paperclip, Phone, SendHorizontal, UserRound, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSendThreadMessage, useThreadMessages, type ChatThread } from '@/components/orders/useOrders'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/time'
import { ApiError } from '@/services/http'
import {
  ORDER_MESSAGE_ATTACHMENT_MAX_BYTES,
  ORDER_MESSAGE_ATTACHMENT_TYPES,
  ORDER_MESSAGE_MAX_LENGTH,
  type ChatMessage,
  type Order,
  type OrderMessageAttachment,
} from '@/types/orders'

const headerButton =
  'flex size-11 shrink-0 items-center justify-center rounded-full text-text transition-colors duration-150 active:bg-black/10 lg:size-10 lg:hover:bg-black/5'

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.author === 'staff'
  return (
    <li className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'max-w-[80%] space-y-1.5 rounded-lg px-3 py-2 text-[15px] leading-6 text-text shadow-sm',
          mine ? 'rounded-br-sm bg-accent-tint' : 'rounded-bl-sm bg-surface',
        )}
      >
        {message.attachment ? (
          message.attachment.type.startsWith('image/') ? (
            <a href={message.attachment.url} download={message.attachment.name} className="block overflow-hidden rounded">
              <img src={message.attachment.url} alt={message.attachment.name} className="max-h-48 w-auto max-w-full object-contain" />
            </a>
          ) : (
            <a
              href={message.attachment.url}
              download={message.attachment.name}
              className="flex items-center gap-2 rounded bg-bg px-2 py-1.5 text-sm lg:hover:underline"
            >
              <FileText size={16} className="shrink-0 text-accent" aria-hidden />
              <span className="truncate">{message.attachment.name}</span>
            </a>
          )
        ) : null}
        {message.body ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : null}
        <p className="text-right text-[11px] text-text-muted">
          <time dateTime={message.createdAt}>{formatClock(message.createdAt)}</time>
        </p>
      </div>
    </li>
  )
}

function Composer({ thread }: { thread: ChatThread }) {
  const [text, setText] = useState('')
  const [attachment, setAttachment] = useState<OrderMessageAttachment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const send = useSendThreadMessage(thread)
  const canSend = (text.trim() !== '' || attachment !== null) && !send.isPending

  function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!canSend) return
    setError(null)
    send.mutate(
      { body: text.trim(), attachment },
      {
        onSuccess: () => {
          setText('')
          setAttachment(null)
          inputRef.current?.focus()
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Message not sent. Please try again.'),
      },
    )
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  async function onFile(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    if (!(ORDER_MESSAGE_ATTACHMENT_TYPES as readonly string[]).includes(file.type)) {
      setError('Only images (PNG, JPG, GIF, WebP) and PDF files can be attached.')
      return
    }
    if (file.size > ORDER_MESSAGE_ATTACHMENT_MAX_BYTES) {
      setError('Files must be 1 MB or smaller.')
      return
    }
    try {
      setAttachment({ name: file.name, type: file.type, size: file.size, url: await readAsDataUrl(file) })
      setError(null)
    } catch {
      setError("Couldn't read that file. Please try another one.")
    }
  }

  return (
    <form onSubmit={submit} className="shrink-0 border-t border-border-subtle bg-surface px-2 py-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] md:px-4 md:py-3">
      {error ? (
        <p role="alert" className="px-2 pb-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
      {attachment ? (
        <div className="mb-2 flex items-center gap-2 rounded bg-bg py-1 pr-1 pl-3 text-sm md:ml-11">
          <Paperclip size={14} className="shrink-0 text-text-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
          <button type="button" onClick={() => setAttachment(null)} aria-label={`Remove ${attachment.name}`} className={headerButton}>
            <X size={16} />
          </button>
        </div>
      ) : null}
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach a photo or PDF" className={cn(headerButton, 'text-text-muted')}>
          <Paperclip size={20} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={ORDER_MESSAGE_ATTACHMENT_TYPES.join(',')}
          className="hidden"
          tabIndex={-1}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <div className="relative min-w-0 flex-1">
          <label htmlFor="order-chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="order-chat-input"
            ref={inputRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={ORDER_MESSAGE_MAX_LENGTH}
            placeholder="Type a message"
            className="block max-h-32 min-h-14 w-full resize-none rounded border border-border bg-surface py-4 pr-12 pl-3.5 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-faint focus:border-accent md:text-[15px]"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-faint transition-colors duration-150 enabled:text-accent enabled:active:bg-black/5 disabled:opacity-60 lg:enabled:hover:bg-black/5"
          >
            {send.isPending ? <Loader2 size={20} className="animate-spin" /> : <SendHorizontal size={22} />}
          </button>
        </div>
      </div>
    </form>
  )
}

interface CustomerChatDialogProps {
  customer: Pick<Order['customer'], 'name' | 'phone'>
  /** The order or quote the conversation is about. */
  thread: ChatThread
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Chat with the customer about an order or a quote. Full-screen on phones, a modal on md+. */
export function CustomerChatDialog({ customer, thread, open, onOpenChange }: CustomerChatDialogProps) {
  const { data, isPending, isError, refetch, isRefetching } = useThreadMessages(thread, open)
  const scrollRef = useRef<HTMLDivElement>(null)
  const count = data?.messages.length ?? 0

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count, open])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'support-panel-in fixed z-[60] flex flex-col overflow-clip bg-surface shadow-2xl outline-none',
            'inset-0 pt-[env(safe-area-inset-top)]',
            'md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(615px,calc(100dvh-4rem))] md:w-[min(600px,calc(100vw-2rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pt-0',
          )}
        >
          <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border-subtle bg-bg pr-2 pl-3">
            <span className="flex size-8 items-center justify-center rounded-full bg-text-faint text-surface" aria-hidden>
              <UserRound size={20} className="fill-surface" />
            </span>
            <Dialog.Title className="min-w-0 flex-1 truncate text-base font-semibold text-text">{customer.name}</Dialog.Title>
            <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`} aria-label={`Call ${customer.name}`} className={headerButton}>
              <Phone size={20} className="fill-text" />
            </a>
            <Dialog.Close aria-label="Close chat" className={headerButton}>
              <X size={22} />
            </Dialog.Close>
          </header>

          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto bg-bg bg-[radial-gradient(var(--color-border)_1.2px,transparent_1.3px)] bg-[length:14px_14px] px-4 py-4"
          >
            <div className="flex min-h-full flex-col justify-end gap-4">
              {isPending ? (
                <div className="space-y-3" aria-busy="true" aria-label="Loading messages">
                  <Skeleton className="h-12 w-2/3" />
                  <Skeleton className="ml-auto h-10 w-1/2" />
                </div>
              ) : isError && !data ? (
                <div role="alert" className="flex flex-col items-center rounded bg-surface px-4 py-6 text-center">
                  <p className="text-sm font-medium text-text">Couldn't load messages</p>
                  <Button variant="secondary" className="mt-3" onClick={() => refetch()} disabled={isRefetching}>
                    Try again
                  </Button>
                </div>
              ) : (
                <>
                  {/* Marks which order or quote this conversation is about. */}
                  <Link
                    to={`/${thread.kind === 'order' ? 'orders' : 'quotes'}/${thread.id}`}
                    onClick={() => onOpenChange(false)}
                    className="mx-auto flex h-11 items-center rounded-full bg-accent px-4 lg:h-9 text-xs font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover lg:hover:bg-accent-hover"
                  >
                    View {thread.kind}
                  </Link>
                  {data.messages.length > 0 ? (
                    <ol className="space-y-3" aria-label="Messages" aria-live="polite">
                      {data.messages.map((m) => (
                        <Bubble key={m.id} message={m} />
                      ))}
                    </ol>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <Composer thread={thread} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
