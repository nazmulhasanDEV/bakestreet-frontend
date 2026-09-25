import { X } from 'lucide-react'
import { ConversationRow } from '@/components/support/ConversationRow'
import { ConversationsState } from '@/components/support/ConversationsState'
import { NewConversationButton } from '@/components/support/NewConversationButton'
import { SupportAvatar } from '@/components/support/SupportAvatar'

interface SupportHomeViewProps {
  onOpenThread: (conversationId: string) => void
  onClose: () => void
}

export function SupportHomeView({ onOpenThread, onClose }: SupportHomeViewProps) {
  const cardClass = 'rounded-lg bg-surface shadow-lg'

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div className="flex flex-1 flex-col bg-accent px-5 pt-5 pb-20 text-white">
        <div className="flex items-start justify-between">
          <SupportAvatar variant="org" className="size-10 border-2 border-white" />
          <button type="button" onClick={onClose} aria-label="Close chat" className="-mt-1.5 -mr-2 flex size-11 items-center justify-center rounded-full transition-colors duration-150 active:bg-white/20 md:hidden">
            <X size={22} />
          </button>
        </div>
        <div className="flex-1" />
        <h2 className="mt-10 text-3xl font-bold tracking-tight">BakeStreet</h2>
        <p className="mt-2 text-sm font-semibold">We are here to help you!</p>
      </div>
      <div className="-mt-12 px-5 pb-10">
        <ConversationsState className={cardClass}>
          {({ conversations }) =>
            conversations[0] ? (
              <ConversationRow conversation={conversations[0]} onOpen={() => onOpenThread(conversations[0]!.id)} className={cardClass} />
            ) : (
              <div className={`${cardClass} px-5 py-5 text-center`}>
                <p className="mb-3 text-sm text-text-muted">No conversations yet.</p>
                <NewConversationButton onCreated={onOpenThread} />
              </div>
            )
          }
        </ConversationsState>
      </div>
    </div>
  )
}
