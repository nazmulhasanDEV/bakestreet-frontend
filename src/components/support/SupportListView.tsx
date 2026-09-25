import { MessageSquareText, X } from 'lucide-react'
import { ConversationRow } from '@/components/support/ConversationRow'
import { ConversationsState } from '@/components/support/ConversationsState'
import { NewConversationButton } from '@/components/support/NewConversationButton'

interface SupportListViewProps {
  onOpenThread: (conversationId: string) => void
  onClose: () => void
}

export function SupportListView({ onOpenThread, onClose }: SupportListViewProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-15 shrink-0 items-center justify-between bg-accent px-5 text-white">
        <h2 className="text-base font-semibold">Conversation</h2>
        <button type="button" onClick={onClose} aria-label="Close chat" className="-mr-2 flex size-11 items-center justify-center rounded-full transition-colors duration-150 active:bg-white/20 md:hidden">
          <X size={22} />
        </button>
      </header>
      <ConversationsState>
        {({ conversations }) => (
          <>
            <ul className="min-h-0 flex-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <li className="flex flex-col items-center px-6 py-12 text-center">
                  <MessageSquareText size={28} strokeWidth={1.5} className="text-text-faint" aria-hidden />
                  <p className="mt-3 text-sm font-medium text-text">No conversations yet</p>
                  <p className="mt-1 text-sm text-text-muted">Start one and we'll get back to you.</p>
                </li>
              ) : (
                conversations.map((c) => (
                  <li key={c.id}>
                    <ConversationRow conversation={c} onOpen={() => onOpenThread(c.id)} className="border-b border-border-subtle" />
                  </li>
                ))
              )}
            </ul>
            {conversations.some((c) => c.status === 'open') ? null : (
              <div className="shrink-0 px-5 pt-3 pb-8">
                <NewConversationButton onCreated={onOpenThread} />
              </div>
            )}
          </>
        )}
      </ConversationsState>
    </div>
  )
}
