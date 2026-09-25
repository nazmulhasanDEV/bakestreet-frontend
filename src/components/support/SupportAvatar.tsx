import { cn } from '@/lib/cn'

const images = {
  /** Small round avatar: conversation rows, thread header. */
  icon: { src: '/cake-icon.png', className: '' },
  /** BakeStreet's organization logo on the Home tab. The PNG has a white margin, so zoom past it. */
  org: { src: '/serviceorg-medium.png', className: 'scale-[1.3]' },
} as const

interface SupportAvatarProps {
  variant?: keyof typeof images
  className?: string
}

export function SupportAvatar({ variant = 'icon', className }: SupportAvatarProps) {
  const image = images[variant]
  return (
    <span
      className={cn('flex size-10 shrink-0 overflow-hidden rounded-full border border-border-subtle bg-surface', className)}
      aria-hidden
    >
      <img src={image.src} alt="" draggable={false} className={cn('size-full object-cover', image.className)} />
    </span>
  )
}
