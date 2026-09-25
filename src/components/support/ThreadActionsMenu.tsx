import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Tooltip from '@radix-ui/react-tooltip'
import { EllipsisVertical, Power, Volume2, VolumeX } from 'lucide-react'
import { useMediaQuery } from '@/lib/useMediaQuery'

interface ThreadActionsMenuProps {
  muted: boolean
  onToggleMute: () => void
  onEndChat: () => void
  triggerClassName: string
  /** Where the mobile sheet renders (inside the chat panel). */
  container: HTMLElement | null
}

interface Action {
  label: string
  icon: ReactNode
  onSelect: () => void
}

/** "More actions": a dropdown on md+, a bottom sheet on phones. */
export function ThreadActionsMenu({ muted, onToggleMute, onEndChat, triggerClassName, container }: ThreadActionsMenuProps) {
  const isPhone = !useMediaQuery('(min-width: 768px)')
  const [sheetOpen, setSheetOpen] = useState(false)

  const actions: Action[] = [
    {
      label: muted ? 'Unmute' : 'Mute',
      icon: muted ? <VolumeX size={16} strokeWidth={1.75} /> : <Volume2 size={16} strokeWidth={1.75} />,
      onSelect: onToggleMute,
    },
    { label: 'End chat', icon: <Power size={16} strokeWidth={1.75} />, onSelect: onEndChat },
  ]
  const trigger = (
    <button type="button" aria-label="More actions" className={triggerClassName}>
      <EllipsisVertical size={20} />
    </button>
  )

  if (isPhone) {
    return (
      <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
        <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
        <Dialog.Portal container={container}>
          <Dialog.Overlay className="absolute inset-0 z-10 bg-black/40" />
          <Dialog.Content
            data-support-overlay
            aria-describedby={undefined}
            className="support-panel-in absolute inset-x-0 bottom-0 z-10 rounded-t-2xl bg-surface px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-xl"
          >
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border" aria-hidden />
            <Dialog.Title className="sr-only">More actions</Dialog.Title>
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  setSheetOpen(false)
                  a.onSelect()
                }}
                className="flex h-12 w-full items-center gap-4 rounded-lg px-3 text-[15px] text-text transition-colors duration-150 active:bg-black/10"
              >
                <span className="text-text-muted">{a.icon}</span>
                {a.label}
              </button>
            ))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    )
  }

  return (
    <DropdownMenu.Root modal={false}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content side="left" sideOffset={4} className="z-[70] rounded bg-text px-2 py-1 text-xs text-white">
            More actions
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          data-support-overlay
          align="end"
          sideOffset={4}
          className="z-[70] min-w-32 rounded-md border border-border-subtle bg-surface py-1.5 shadow-lg"
        >
          {actions.map((a) => (
            <DropdownMenu.Item
              key={a.label}
              onSelect={a.onSelect}
              className="flex h-9 items-center gap-3 px-4 text-sm text-text outline-none data-[highlighted]:bg-black/5"
            >
              <span className="text-text-muted">{a.icon}</span>
              {a.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
