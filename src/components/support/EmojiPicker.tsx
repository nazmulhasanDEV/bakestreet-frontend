import * as Popover from '@radix-ui/react-popover'
import { Smile } from 'lucide-react'

const EMOJIS = ['😀', '😂', '😊', '😍', '🤔', '😅', '😢', '😮', '👍', '👎', '👏', '🙏', '👋', '🎉', '❤️', '🔥', '✅', '❌', '🎂', '🧁', '🍰', '🥐', '🍞', '☕']

export function EmojiPicker({ onPick, iconButtonClass }: { onPick: (emoji: string) => void; iconButtonClass: string }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" aria-label="Add emoji" className={iconButtonClass}>
          <Smile size={18} strokeWidth={1.75} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="end"
          sideOffset={8}
          className="z-[70] grid grid-cols-6 gap-1 rounded-lg border border-border-subtle bg-surface p-2 shadow-lg"
        >
          {EMOJIS.map((emoji) => (
            <Popover.Close asChild key={emoji}>
              <button
                type="button"
                onClick={() => onPick(emoji)}
                aria-label={`Insert ${emoji}`}
                className="flex size-11 items-center justify-center rounded-md text-xl transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5"
              >
                {emoji}
              </button>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
