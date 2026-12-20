import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleX, FileText, Loader2, MessageSquare, Paperclip, SendHorizontal, X } from 'lucide-react'
import { readPhotos } from '@/customer/lib/photo'
import { shortDate } from '@/customer/lib/shop'
import { storefrontService, type ChatSubject } from '@/customer/services/storefrontService'
import type { ChatMessage } from '@/customer/types/storefront'
import { cn } from '@/lib/cn'
import { bakeryClock, bakeryDay } from '@/lib/time'

const NAME = 'The Bakery House'
const MAX_LENGTH = 1000

/**
 * "SEND MESSAGE", floating at the bottom right: the chat with the bakery about an order or a quote (the same one staff
 * see). An address ending in #chat opens it straight away, as in the bakery's texts.
 */
export function Chat({ about, id }: { about: ChatSubject; id: string }) {
  const [open, setOpen] = useState(() => window.location.hash.includes('chat'))
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {open ? null : (
        <Dialog.Trigger className="fixed right-5 bottom-[calc(20px+env(safe-area-inset-bottom))] z-30 flex h-12 items-center gap-2 rounded-full bg-info-icon px-4 text-sm font-medium tracking-[0.4px] text-white shadow-[0_3px_5px_-1px_rgb(0_0_0/0.2),0_6px_10px_0_rgb(0_0_0/0.14),0_1px_18px_0_rgb(0_0_0/0.12)] transition-colors duration-150 hover:bg-info-ink">
          <MessageSquare size={22} aria-hidden />
          SEND MESSAGE
        </Dialog.Trigger>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 flex flex-col bg-surface outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[calc(100dvh-64px)] sm:w-[min(600px,calc(100vw-64px))] sm:-translate-1/2 sm:rounded sm:shadow-xl">
          <div className="flex shrink-0 items-center gap-2.5 border-b border-black/12 p-2.5 pt-[calc(10px+env(safe-area-inset-top))] sm:pt-2.5">
            <img src="/images/home/logo.webp" alt="" className="size-10 rounded-full" />
            <Dialog.Title className="flex-1 text-base text-ink">{NAME}</Dialog.Title>
            <Dialog.Close aria-label="Close chat" className="flex size-11 items-center justify-center rounded-full text-faint transition-colors duration-150 hover:bg-black/5">
              <X size={22} />
            </Dialog.Close>
          </div>
          <Conversation about={about} id={id} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Conversation({ about, id }: { about: ChatSubject; id: string }) {
  const queryClient = useQueryClient()
  const key = ['storefront', about, id, 'messages']
  const chat = useQuery({ queryKey: key, queryFn: () => storefrontService.messages(about, id), refetchInterval: 10_000 })
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const messages = chat.data?.messages ?? []

  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [messages.length])

  const send = useMutation({
    mutationFn: () => storefrontService.sendMessage(about, id, { body: text.trim(), ...(photo ? { attachment: { name: 'photo.jpg', type: 'image/jpeg', url: photo } } : {}) }),
    onSuccess: ({ message }) => {
      queryClient.setQueryData<{ messages: ChatMessage[] }>(key, (old) => ({ messages: [...(old?.messages ?? []).filter((m) => m.id !== message.id), message] }))
      setText('')
      setPhoto(null)
    },
  })
  const ready = Boolean(text.trim() || photo) && !send.isPending

  function submit(e?: FormEvent) {
    e?.preventDefault()
    if (ready) send.mutate()
  }

  function onKeyDown(e: KeyboardEvent) {
    // Enter makes a new line on a phone (there's a send button); on a computer Ctrl / ⌘ + Enter sends.
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
  }

  async function pick(files: FileList | null) {
    if (!files?.length) return
    const read = await readPhotos(files, 1)
    const first = read.photos[0]
    // A message takes up to 1 MB (as a data URL it's a third longer).
    if (first && first.length > 1_390_000) return setProblem('That photo is too large. Try a smaller one.')
    setProblem(read.problem)
    if (first) setPhoto(first)
  }

  return (
    <>
      <div className="min-h-[50vh] flex-1 overflow-y-auto overscroll-contain bg-page px-3 py-4" aria-live="polite">
        {chat.isPending ? <Loader2 className="mx-auto mt-10 animate-spin text-faint" aria-label="Loading messages" /> : null}
        {chat.isError && !chat.data ? (
          <p role="alert" className="mt-10 text-center text-sm text-danger">
            {chat.error.message}
          </p>
        ) : null}
        {chat.data && !messages.length ? <p className="my-10 text-center text-sm text-muted">No messages yet. Ask us anything about your {about === 'orders' ? 'order' : 'quote'}.</p> : null}
        {messages.map((m, n) => {
          const day = bakeryDay(m.createdAt)
          return (
            <Fragment key={m.id}>
              {n === 0 || bakeryDay(messages[n - 1]!.createdAt) !== day ? (
                <p className="mb-4 text-center">
                  <span className="rounded-full bg-black/8 px-2 py-0.5 text-[13px] text-ink uppercase">{shortDate(day)}</span>
                </p>
              ) : null}
              <Bubble message={m} />
            </Fragment>
          )
        })}
        <div className="text-center">
          <Dialog.Close className="relative h-8 rounded-full bg-brand px-3 text-[13px] text-white transition-colors duration-150 after:absolute after:-inset-1.5 hover:bg-brand-hover">VIEW {about === 'orders' ? 'ORDER' : 'QUOTE'}</Dialog.Close>
        </div>
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="shrink-0 border-t border-black/12 p-2 pb-[calc(8px+env(safe-area-inset-bottom))] sm:pb-2">
        {photo ? (
          <div className="relative mb-2 ml-11 size-14">
            <img src={photo} alt="Photo to send" className="size-full rounded border border-band object-cover" />
            <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo" className="absolute -top-3 -right-3 rounded-full bg-surface text-muted after:absolute after:-inset-2.5">
              <CircleX size={22} />
            </button>
          </div>
        ) : null}
        {problem || send.error ? (
          <p role="alert" className="mb-2 px-2 text-sm text-danger">
            {problem ?? send.error?.message}
          </p>
        ) : null}
        <div className="flex items-end">
          <input ref={file} type="file" accept="image/jpeg,image/png" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void pick(e.target.files).finally(() => file.current && (file.current.value = ''))} />
          <button type="button" onClick={() => file.current?.click()} aria-label="Attach photo" className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-black/5">
            <Paperclip size={22} />
          </button>
          <div className="flex min-w-0 flex-1 items-end rounded border border-black/23 transition-colors duration-150 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={MAX_LENGTH}
              aria-label="Message"
              placeholder="Type a message"
              className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-base text-ink outline-none"
            />
            <button type="submit" disabled={!ready} aria-label="Send message" className="flex size-11 shrink-0 items-center justify-center text-brand transition-colors duration-150 disabled:text-black/26">
              {send.isPending ? <Loader2 size={22} className="animate-spin" /> : <SendHorizontal size={22} />}
            </button>
          </div>
        </div>
      </form>
    </>
  )
}

function Bubble({ message: m }: { message: ChatMessage }) {
  const mine = m.author === 'customer'
  return (
    <div className={cn('mb-4 flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[min(85%,480px)] rounded px-2.5 pt-[7px] pb-[5px] text-sm text-ink', mine ? 'bg-bubble' : 'bg-band')}>
        <span className="sr-only">{mine ? 'You' : NAME}: </span>
        {m.attachment ? (
          <a href={m.attachment.url} target="_blank" rel="noreferrer" className="mb-1 block">
            {m.attachment.type.startsWith('image/') ? (
              <img src={m.attachment.url} alt={m.attachment.name} className="w-[120px] rounded-[5px]" />
            ) : (
              <span className="flex min-h-11 items-center gap-2 underline">
                <FileText size={18} aria-hidden /> {m.attachment.name}
              </span>
            )}
          </a>
        ) : null}
        <span className="break-words whitespace-pre-wrap">{m.body}</span>
        <time dateTime={m.createdAt} className="float-right mt-0.5 ml-8 text-xs leading-5 text-black/60">
          {bakeryClock(m.createdAt)}
        </time>
      </div>
    </div>
  )
}
