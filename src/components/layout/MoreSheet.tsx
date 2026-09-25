import { Fragment } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { NavRow } from '@/components/layout/NavRow'
import { APP_VERSION, type NavItem } from '@/lib/nav'

interface MoreSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: NavItem[][]
}

export function MoreSheet({ open, onOpenChange, groups }: MoreSheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-surface px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] shadow-xl"
          aria-describedby={undefined}
        >
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border" />
          <Dialog.Title className="sr-only">More</Dialog.Title>
          <nav aria-label="More">
            {groups.map((group, i) => (
              <Fragment key={i}>
                {i > 0 ? <hr className="mx-3 my-1 border-border-subtle" /> : null}
                {group.map((item) => (
                  <NavRow key={item.label} item={item} onNavigate={() => onOpenChange(false)} />
                ))}
              </Fragment>
            ))}
          </nav>
          <p className="pt-3 pb-2 text-center text-xs text-text-muted">App Version {APP_VERSION}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
