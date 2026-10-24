import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Crown, LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useLogout } from '@/components/auth/useAuth'
import { useCurrentUser } from '@/components/support/useSupport'

const ROLE_LABELS = { owner: 'Owner', manager: 'Manager', staff: 'Staff' } as const

/** The crown at the top right: who's signed in, and Logout. */
export function AccountMenu({ buttonClassName }: { buttonClassName: string }) {
  const navigate = useNavigate()
  const { data: user } = useCurrentUser()
  const logout = useLogout()

  function signOut() {
    logout.mutate(undefined, {
      // Replace, so Back doesn't return into the app.
      onSettled: () => navigate('/login', { replace: true }),
    })
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={user ? `Account: ${user.name}` : 'Account'} className={buttonClassName}>
        <Crown size={24} strokeWidth={1.75} className="fill-gold text-gold" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-[60] w-[min(330px,calc(100vw-1rem))] overflow-hidden rounded bg-surface py-2 shadow-lg"
        >
          <DropdownMenu.Label className="flex items-center gap-4 bg-bg px-4 py-5">
            <Crown size={48} strokeWidth={1.5} className="shrink-0 fill-gold text-gold" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-lg font-semibold text-text">{user?.name ?? '…'}</span>
              <span className="mt-0.5 block text-sm text-text-muted">{user ? ROLE_LABELS[user.role] : ''}</span>
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="my-2 h-px bg-border-subtle" />
          <DropdownMenu.Item
            onSelect={signOut}
            disabled={logout.isPending}
            className="flex min-h-11 cursor-pointer items-center gap-3 px-4 text-base text-text outline-none data-[disabled]:opacity-60 data-[highlighted]:bg-black/5"
          >
            <LogOut size={20} className="text-text-muted" aria-hidden />
            Logout
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
