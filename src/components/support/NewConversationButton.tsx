import { Loader2, MessageSquareText } from 'lucide-react'
import { useCreateConversation } from '@/components/support/useSupport'
import { ApiError } from '@/services/http'

export function NewConversationButton({ onCreated }: { onCreated: (conversationId: string) => void }) {
  const create = useCreateConversation()

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => create.mutate(undefined, { onSuccess: ({ conversation }) => onCreated(conversation.id) })}
        disabled={create.isPending}
        className="flex h-11 items-center gap-2 rounded bg-accent px-4 text-[15px] text-white shadow-md transition-colors duration-150 active:bg-accent-hover disabled:opacity-60 lg:h-10 lg:hover:bg-accent-hover"
      >
        {create.isPending ? <Loader2 size={16} className="animate-spin" /> : <MessageSquareText size={16} />}
        New conversation
      </button>
      {create.isError ? (
        <p role="alert" className="text-center text-xs text-danger">
          {create.error instanceof ApiError ? create.error.message : "Couldn't start a conversation. Please try again."}
        </p>
      ) : null}
    </div>
  )
}
