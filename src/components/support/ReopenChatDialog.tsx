import { useState, type FormEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Loader2 } from 'lucide-react'
import { useReopenConversation } from '@/components/support/useSupport'
import { ApiError } from '@/services/http'
import { SUPPORT_MESSAGE_MAX_LENGTH } from '@/types/support'

interface ReopenChatDialogProps {
  conversationId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Renders inside the chat panel so the dim overlay covers only the chat. */
  container: HTMLElement | null
}

export function ReopenChatDialog({ conversationId, open, onOpenChange, container }: ReopenChatDialogProps) {
  const [text, setText] = useState('')
  const reopen = useReopenConversation(conversationId)
  const canSubmit = text.trim().length > 0 && !reopen.isPending

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    reopen.mutate(text.trim(), {
      onSuccess: () => {
        setText('')
        onOpenChange(false)
      },
    })
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) reopen.reset()
        onOpenChange(next)
      }}
    >
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="absolute inset-0 z-10 bg-black/40" />
        <Dialog.Content
          data-support-overlay
          aria-describedby={undefined}
          className="support-panel-in absolute inset-x-0 bottom-0 z-10 rounded-t-2xl bg-surface px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-xl md:inset-x-2.5 md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-xl md:pb-5"
        >
          <Dialog.Title className="text-[15px] text-text-muted">Reopen Chat</Dialog.Title>
          <form onSubmit={onSubmit} className="mt-6">
            <label htmlFor="reopen-message" className="sr-only">
              Message
            </label>
            <textarea
              id="reopen-message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) onSubmit(e)
              }}
              maxLength={SUPPORT_MESSAGE_MAX_LENGTH}
              rows={3}
              placeholder="Enter your message here"
              className="block w-full resize-none border-b border-text-muted bg-transparent pb-2 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent md:text-sm"
            />
            {reopen.isError ? (
              <p role="alert" className="mt-2 text-xs text-danger">
                {reopen.error instanceof ApiError ? reopen.error.message : "Couldn't reopen the chat. Please try again."}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={!canSubmit}
              className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-accent text-sm text-white transition-colors duration-150 active:bg-accent-hover disabled:bg-accent/35 lg:hover:enabled:bg-accent-hover"
            >
              {reopen.isPending ? <Loader2 size={16} className="animate-spin" /> : null}
              Reopen
            </button>
            <Dialog.Close asChild>
              <button
                type="button"
                className="mt-2 flex h-11 w-full items-center justify-center rounded-md text-sm text-text transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
              >
                Cancel
              </button>
            </Dialog.Close>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
