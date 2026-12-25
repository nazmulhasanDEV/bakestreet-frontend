import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { initials } from '@/lib/initials'


/** The owner's crown, drawn large: a lit left half, a shaded right half, and a darker band. */
function CrownArt() {
  return (
    <svg viewBox="0 0 100 80" className="w-3/4" aria-hidden>
      <polygon points="0,18 28,40 50,0 50,62 12,62" className="fill-gold" />
      <polygon points="50,0 72,40 100,18 88,62 50,62" className="fill-gold" />
      <polygon points="50,0 72,40 100,18 88,62 50,62" className="fill-black/10" />
      <circle cx="31" cy="34" r="7" className="fill-surface" />
      <circle cx="69" cy="34" r="7" className="fill-surface" />
      <rect x="12" y="62" width="76" height="14" className="fill-warning" />
      <polygon points="50,46 70,62 50,62" className="fill-warning" />
    </svg>
  )
}

/** Who sent a quote: their picture (the owner's crown, or initials) and role. */
export function UserDetailsDialog({ name, owner, open, onOpenChange }: { name: string; owner: boolean; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title="User Details" className="md:max-w-[660px]">
      <div className="grid gap-6 p-6 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] sm:gap-9">
        <div className="flex aspect-square w-full max-w-72 items-center justify-center border border-border bg-surface">
          {owner ? (
            <CrownArt />
          ) : (
            <span className="flex size-3/5 items-center justify-center rounded-full bg-text text-6xl font-medium text-white">{initials(name)}</span>
          )}
        </div>
        <div className="pt-1">
          <p className="text-xl font-semibold text-text">{name}</p>
          <span className="mt-2 inline-flex h-8 items-center rounded-full bg-border-subtle px-3 text-sm text-text">{owner ? 'Owner' : 'Staff'}</span>
        </div>
      </div>
    </ResponsiveDialog>
  )
}
