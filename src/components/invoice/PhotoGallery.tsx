import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, Printer, X } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface GalleryImage {
  id: string
  url: string
  name: string
  /** Attached photos can be removed; the product photo can't. */
  removable: boolean
}

interface PhotoGalleryProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  images: GalleryImage[]
  onRemove?: (id: string) => void
  /** null when no more photos can be added. */
  onAddPhotos?: (() => void) | null
  /** Shows a print button in the header (quote photos). */
  onPrint?: () => void
  /** "download / remove" under each photo (off for a customer's quote photos). */
  showLinks?: boolean
}

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/svg+xml': 'svg', 'image/webp': 'webp' }

/** "Pink Monster Cake" + data:image/png → "pink-monster-cake.png" */
function fileName(image: GalleryImage): string {
  const type = /^data:([^;,]+)/.exec(image.url)?.[1]
  const fromPath = /\.([a-z0-9]{2,4})(?:[?#].*)?$/i.exec(image.url)?.[1]
  const ext = (type && EXTENSIONS[type]) ?? fromPath ?? 'jpg'
  const base = image.name.replace(/\.[a-z0-9]{2,4}$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'photo'
  return `${base}.${ext}`
}

const link = 'rounded px-1 text-sm text-white underline underline-offset-2 transition-colors duration-150 active:text-white/70 lg:hover:text-white/80'
const iconButton = 'flex size-11 items-center justify-center rounded-full text-white transition-colors duration-150 active:bg-white/20 lg:hover:bg-white/10'

/** Full-screen, dark photo viewer for a cart line: every picture, or one at a time. */
export function PhotoGallery({ open, onOpenChange, images, onRemove, onAddPhotos = null, onPrint, showLinks = true }: PhotoGalleryProps) {
  // Which photo is open on its own; null shows them all.
  const [focused, setFocused] = useState<number | null>(null)
  const current = focused === null ? null : images[focused]

  // Removing the photo being viewed (or the list shrinking) drops back to the grid.
  if (focused !== null && !current) setFocused(null)

  useEffect(() => {
    if (!open || focused === null) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowRight') setFocused((i) => (i === null ? i : (i + 1) % images.length))
      if (e.key === 'ArrowLeft') setFocused((i) => (i === null ? i : (i - 1 + images.length) % images.length))
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, focused, images.length])

  const actions = (image: GalleryImage) =>
    showLinks ? (
      <div className="mt-2 flex justify-center gap-4">
        <a href={image.url} download={fileName(image)} className={link}>
          download
        </a>
        {image.removable && onRemove ? (
          <button type="button" onClick={() => onRemove(image.id)} className={link}>
            remove
          </button>
        ) : null}
      </div>
    ) : null

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setFocused(null)
        onOpenChange(next)
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          // Escape steps out of a single photo first.
          onEscapeKeyDown={(e) => {
            if (focused !== null) {
              e.preventDefault()
              setFocused(null)
            }
          }}
          className="fixed inset-0 z-[60] flex flex-col bg-black pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white outline-none"
        >
          <header className={cn('grid h-16 shrink-0 items-center gap-2 px-2 md:px-3', onPrint ? 'grid-cols-[5.5rem_1fr_5.5rem]' : 'grid-cols-[2.75rem_1fr_2.75rem]')}>
            <button
              type="button"
              onClick={() => (focused === null ? onOpenChange(false) : setFocused(null))}
              aria-label={focused === null ? 'Back' : 'Back to all photos'}
              className={iconButton}
            >
              <ChevronLeft size={26} />
            </button>
            <div className="flex min-w-0 items-center justify-center gap-3">
              <Dialog.Title className="truncate text-base font-semibold">
                {current ? `${(focused ?? 0) + 1} of ${images.length}` : `${images.length} ${images.length === 1 ? 'photo' : 'photos'}`}
              </Dialog.Title>
              {onAddPhotos ? (
                <button
                  type="button"
                  onClick={onAddPhotos}
                  className="h-11 shrink-0 rounded border border-white px-3 text-xs font-semibold tracking-wide uppercase transition-colors duration-150 active:bg-white/20 lg:h-8 lg:hover:bg-white/10"
                >
                  Add Photos
                </button>
              ) : null}
            </div>
            <div className="flex justify-end">
              {onPrint ? (
                <button type="button" onClick={onPrint} aria-label="Print photos" className={iconButton}>
                  <Printer size={24} />
                </button>
              ) : null}
              <Dialog.Close aria-label="Close" className={iconButton}>
                <X size={24} />
              </Dialog.Close>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pt-3 pb-6">
            {current ? (
              <div className="flex h-full min-h-72 flex-col">
                <div className="relative flex min-h-0 flex-1 items-center justify-center">
                  <img src={current.url} alt={current.name} className="max-h-full max-w-full rounded-sm object-contain" />
                  {images.length > 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setFocused((i) => ((i ?? 0) - 1 + images.length) % images.length)}
                        aria-label="Previous photo"
                        className={cn(iconButton, 'absolute left-0 bg-black/40')}
                      >
                        <ChevronLeft size={26} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFocused((i) => ((i ?? 0) + 1) % images.length)}
                        aria-label="Next photo"
                        className={cn(iconButton, 'absolute right-0 bg-black/40')}
                      >
                        <ChevronRight size={26} />
                      </button>
                    </>
                  ) : null}
                </div>
                <p className="mt-3 truncate text-center text-sm text-white/80">{current.name}</p>
                {actions(current)}
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-6 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" aria-label="Photos">
                {images.map((image, i) => (
                  <li key={image.id}>
                    <button
                      type="button"
                      onClick={() => setFocused(i)}
                      aria-label={`View ${image.name}`}
                      className="block w-full overflow-hidden rounded-sm transition-opacity duration-150 active:opacity-80 lg:hover:opacity-90"
                    >
                      <img src={image.url} alt="" className="aspect-square w-full object-cover" />
                    </button>
                    {actions(image)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
