import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'

const ACTIONS = [
  { id: 'invoice', title: 'Invoice', description: 'Send an itemized invoice that customers can pay online.', to: '/create?type=invoice' },
  { id: 'order', title: 'Order', description: 'Accept payment in-store or over phone & create an itemized order.', to: '/create?type=order' },
  { id: 'quick-charge', title: 'Quick Charge', description: 'Simply enter an amount & accept a payment.', to: '/quick-charge' },
] as const

/** Invoice and Order always open blank from here (see useCreateDraft); a refresh keeps the work. */
const go = (navigate: ReturnType<typeof useNavigate>, to: string) => navigate(to, { state: { newDraft: `${Date.now()}` } })

function ItemText({ title, description }: { title: string; description: string }) {
  return (
    <>
      <span className="block text-base text-text">{title}</span>
      <span className="block text-sm text-text-muted">{description}</span>
    </>
  )
}

/** Sidebar "+ Create": a dropdown under the button. */
export function CreateDropdown({ children }: { children: ReactElement }) {
  const navigate = useNavigate()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="support-panel-in z-[60] w-[450px] max-w-[calc(100vw-1rem)] rounded bg-surface py-3 shadow-xl"
        >
          {ACTIONS.map((a) => (
            <DropdownMenu.Item
              key={a.id}
              onSelect={() => go(navigate, a.to)}
              className="cursor-pointer px-4 py-2 outline-none data-[highlighted]:bg-bg"
            >
              <ItemText {...a} />
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/** Phone "+": the same choices as a bottom sheet. */
export function CreateSheet({ children }: { children: ReactElement }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="support-panel-in fixed inset-x-0 bottom-0 z-[60] rounded-t-2xl bg-surface px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-xl"
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border" aria-hidden />
          <Dialog.Title className="px-3 pb-1 text-xs font-medium tracking-widest text-text-muted uppercase">Create</Dialog.Title>
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setOpen(false)
                go(navigate, a.to)
              }}
              className="block min-h-11 w-full rounded-lg px-3 py-2.5 text-left transition-colors duration-150 active:bg-black/5"
            >
              <ItemText {...a} />
            </button>
          ))}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
