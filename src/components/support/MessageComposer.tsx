import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Loader2, Paperclip, SendHorizontal, X } from 'lucide-react'
import { EmojiPicker } from '@/components/support/EmojiPicker'
import { useSendSupportMessage } from '@/components/support/useSupport'
import { ApiError } from '@/services/http'
import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_TYPES,
  SUPPORT_MESSAGE_MAX_LENGTH,
  type SupportAttachment,
} from '@/types/support'

const iconButton =
  'flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 disabled:pointer-events-none disabled:opacity-50 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text'

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function MessageComposer({ conversationId }: { conversationId: string }) {
  const [text, setText] = useState('')
  const [attachment, setAttachment] = useState<SupportAttachment | null>(null)
  const [error, setError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const send = useSendSupportMessage(conversationId)

  const canSend = (text.trim().length > 0 || attachment !== null) && !send.isPending

  function submit() {
    if (!canSend) return
    setError(null)
    send.mutate(
      { body: text.trim(), attachment },
      {
        onSuccess: () => {
          setText('')
          setAttachment(null)
          // Put the cursor back for the next message, unless the user has already moved on
          // (e.g. opened the ⋮ menu while the send was finishing).
          const active = document.activeElement
          if (!active || active === document.body || formRef.current?.contains(active)) textareaRef.current?.focus()
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Message not sent. Please try again.'),
      },
    )
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    submit()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current
    const start = el?.selectionStart ?? text.length
    const end = el?.selectionEnd ?? text.length
    setText(text.slice(0, start) + emoji + text.slice(end))
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  async function onFileChosen(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    if (!(SUPPORT_ATTACHMENT_TYPES as readonly string[]).includes(file.type)) {
      setError('Only images (PNG, JPG, GIF, WebP) and PDF files can be attached.')
      return
    }
    if (file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
      setError('Files must be 1 MB or smaller.')
      return
    }
    try {
      setAttachment({ name: file.name, type: file.type, size: file.size, url: await readAsDataUrl(file) })
      setError(null)
      textareaRef.current?.focus()
    } catch {
      setError("Couldn't read that file. Please try another one.")
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="shrink-0 border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)]">
      {error ? (
        <p role="alert" className="px-4 pt-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
      {attachment ? (
        <div className="mx-4 mt-3 flex items-center gap-2 rounded-md bg-bg py-1 pr-1 pl-3 text-sm">
          <Paperclip size={14} className="shrink-0 text-text-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-text">{attachment.name}</span>
          <button type="button" onClick={() => setAttachment(null)} aria-label={`Remove ${attachment.name}`} className={iconButton}>
            <X size={16} />
          </button>
        </div>
      ) : null}
      <label htmlFor="support-message" className="sr-only">
        Message
      </label>
      <textarea
        id="support-message"
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
        rows={2}
        placeholder="We are here to help you"
        className="block w-full resize-none bg-transparent px-4 pt-4 text-base text-text outline-none placeholder:text-text-muted md:text-sm"
      />
      <div className="flex h-12 items-center justify-end gap-1 px-2 pb-1">
        {canSend || send.isPending ? (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="flex size-11 items-center justify-center rounded-full bg-accent text-white transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:size-8 lg:hover:bg-accent-hover"
          >
            {send.isPending ? <Loader2 size={16} className="animate-spin" /> : <SendHorizontal size={16} />}
          </button>
        ) : (
          <>
            <EmojiPicker onPick={insertEmoji} iconButtonClass={iconButton} />
            <button type="button" onClick={() => fileRef.current?.click()} aria-label="Attach a file" className={iconButton}>
              <Paperclip size={18} strokeWidth={1.75} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={SUPPORT_ATTACHMENT_TYPES.join(',')}
              className="hidden"
              tabIndex={-1}
              onChange={(e) => onFileChosen(e.target.files?.[0])}
            />
          </>
        )}
      </div>
    </form>
  )
}
