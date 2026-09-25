import { FileText } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/time'
import type { SupportAttachment, SupportMessage } from '@/types/support'

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function Attachment({ attachment }: { attachment: SupportAttachment }) {
  if (attachment.type.startsWith('image/')) {
    return (
      <a href={attachment.url} download={attachment.name} className="block overflow-hidden rounded-md">
        <img src={attachment.url} alt={attachment.name} className="max-h-48 w-auto max-w-full object-contain" />
      </a>
    )
  }
  return (
    <a
      href={attachment.url}
      download={attachment.name}
      className="flex items-center gap-2 rounded-md bg-surface/70 px-3 py-2 text-sm text-text transition-colors duration-150 active:bg-surface lg:hover:bg-surface"
    >
      <FileText size={18} className="shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{attachment.name}</span>
      <span className="shrink-0 text-xs text-text-muted">{formatSize(attachment.size)}</span>
    </a>
  )
}

export function MessageBubble({ message }: { message: SupportMessage }) {
  const mine = message.author === 'user'
  const time = (
    <time dateTime={message.createdAt} className="shrink-0 text-[11px] text-text-muted tabular">
      {formatClock(message.createdAt)}
    </time>
  )

  return (
    <div className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
      <p className="mb-2 text-xs text-text">{message.authorName}</p>
      <div
        className={cn(
          'max-w-[88%] space-y-2 rounded-lg px-3.5 py-3 text-[15px] leading-6 text-text',
          mine ? 'bg-accent-tint' : 'bg-bg',
        )}
      >
        {message.attachment ? <Attachment attachment={message.attachment} /> : null}
        {message.kind === 'ended' ? (
          <>
            <p className="italic">{message.body}</p>
            <div className="text-right">{time}</div>
          </>
        ) : mine ? (
          <div className="flex flex-wrap items-end justify-end gap-x-3">
            {message.body ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : null}
            {time}
          </div>
        ) : (
          <>
            {message.body ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : null}
            <div className="text-right">{time}</div>
          </>
        )}
      </div>
    </div>
  )
}
