import { Crown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/initials'
import type { StaffMember } from '@/types/staff'

/** Their photo, else a crown for the signed-in owner, else initials in a dark circle (`square`: the big one on Edit Staff). */
export function StaffAvatar({ member, photoUrl = member.photoUrl, square }: { member: StaffMember; photoUrl?: string | null; square?: boolean }) {
  const name = `${member.firstName} ${member.lastName}`.trim()
  if (photoUrl) {
    return <img src={photoUrl} alt={square ? `Photo of ${name}` : ''} className={cn('shrink-0 object-cover', square ? 'aspect-square w-full' : 'size-10 rounded-full')} />
  }
  const crown = member.isSelf && member.role === 'owner'
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center font-medium',
        square ? 'aspect-square w-full text-7xl' : 'size-10 rounded-full text-sm',
        crown ? (square ? 'bg-surface' : 'bg-border-subtle') : 'bg-text text-white',
      )}
    >
      {crown ? <Crown size={square ? 120 : 22} strokeWidth={square ? 1.25 : 1.75} className="fill-gold text-gold" /> : initials(name)}
    </span>
  )
}
