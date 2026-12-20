import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { NoResults } from '@/components/ui/NoResults'
import { Skeleton } from '@/components/ui/Skeleton'
import { TagCombobox } from '@/components/invoice/TagCombobox'
import { UploadPhotosDialog } from '@/components/invoice/UploadPhotosDialog'
import { ResponsiveDialog } from '@/components/ui/ResponsiveDialog'
import { cn } from '@/lib/cn'
import { ApiError } from '@/services/http'
import { photoService } from '@/services/photoService'
import type { LibraryPhoto } from '@/types/photos'

const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

/** What the screen hands back for each picked photo. */
export type PickedPhoto = Pick<LibraryPhoto, 'id' | 'name' | 'url'>

interface PhotoLibraryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** How many photos can be picked (with `selected`: in all, the already-attached ones included). */
  max: number
  onAttach: (photos: PickedPhoto[]) => void
  /**
   * Photos already attached: they open checked, and Attach returns the full set as ticked (unticking one takes it
   * off; Attach with none ticked clears them). Without it the screen opens empty and returns only new picks.
   */
  selected?: PickedPhoto[]
}

/** "Select or Upload Photos": pick from the bakery's photo library or add a new one. Full-screen. */
export function PhotoLibraryDialog({ open, onOpenChange, max, onAttach, selected }: PhotoLibraryDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          // Escape closes an open tag list first, not the whole screen.
          onEscapeKeyDown={(e) => {
            if (document.activeElement?.getAttribute('aria-expanded') === 'true') e.preventDefault()
          }}
          className="fixed inset-0 z-[60] flex flex-col bg-surface pt-[env(safe-area-inset-top)] outline-none"
        >
          {/* Mounted only while open, so each visit starts with a fresh filter and selection. */}
          <LibraryBody max={max} onAttach={onAttach} initial={selected} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function LibraryBody({ max, onAttach, initial }: Pick<PhotoLibraryDialogProps, 'max' | 'onAttach'> & { initial?: PickedPhoto[] }) {
  const queryClient = useQueryClient()
  const [tag, setTag] = useState('')
  const tagsQuery = useQuery({ queryKey: ['photos', 'tags'], queryFn: photoService.tags, staleTime: 60_000 })
  const [selected, setSelected] = useState<PickedPhoto[]>(() => initial ?? [])
  const [uploadOpen, setUploadOpen] = useState(false)
  const [toDelete, setToDelete] = useState<LibraryPhoto | null>(null)

  const remove = useMutation({
    mutationFn: (photo: LibraryPhoto) => photoService.remove(photo.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['photos'] }),
    onSuccess: (_, photo) => {
      setSelected((current) => current.filter((p) => p.id !== photo.id))
      setToDelete(null)
    },
    onError: (error, photo) => {
      // Already gone (e.g. deleted on another device): nothing left to do.
      if (error instanceof ApiError && error.status === 404) {
        setSelected((current) => current.filter((p) => p.id !== photo.id))
        setToDelete(null)
      }
    },
  })

  const photos = useInfiniteQuery({
    queryKey: ['photos', tag],
    queryFn: ({ pageParam }) => photoService.list({ tag, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (prev) => prev,
  })

  function uploaded(added: LibraryPhoto[], allOk: boolean) {
    void queryClient.invalidateQueries({ queryKey: ['photos'] })
    // Show them (they're the newest) and pick them.
    setTag('')
    setSelected((current) => {
      if (max === 1) return [added[added.length - 1]!]
      const fresh = added.filter((p) => !current.some((c) => c.id === p.id))
      return [...current, ...fresh].slice(0, max)
    })
    if (allOk) setUploadOpen(false)
  }

  function toggle(photo: LibraryPhoto) {
    setSelected((current) => {
      if (current.some((p) => p.id === photo.id)) return current.filter((p) => p.id !== photo.id)
      // Room for one: picking another swaps it.
      if (max === 1) return [photo]
      return current.length < max ? [...current, photo] : current
    })
  }

  const list = photos.data?.pages.flatMap((p) => p.photos) ?? []
  const full = max > 1 && selected.length >= max

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-bg pr-2 pl-4 md:pl-6">
        <Dialog.Title className="text-base font-semibold text-text">Select or Upload Photos</Dialog.Title>
        <Dialog.Close
          aria-label="Close"
          className="flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:size-9 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <X size={20} />
        </Dialog.Close>
      </header>

      {/* Loading bar while new results come in (the previous photos stay visible meanwhile). */}
      <div className="relative h-1 shrink-0 overflow-hidden" aria-hidden>
        {photos.isFetching && !photos.isPending ? (
          <>
            <span className="absolute inset-0 bg-accent/25" />
            <span className="progress-slide absolute inset-y-0 left-0 w-2/5 bg-accent" />
          </>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-6 md:px-6" aria-busy={photos.isFetching}>
        <TagCombobox tags={tagsQuery.data?.tags ?? []} value={tag} onChange={setTag} loading={tagsQuery.isPending} />

        <div className={cn(grid, 'mt-4')} aria-busy={photos.isPending}>
          {/* Upload is always the first tile. */}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="flex aspect-square items-center justify-center rounded bg-text-faint/50 text-sm font-medium tracking-wide text-text-muted uppercase shadow-md transition-colors duration-150 active:bg-text-muted active:text-white lg:hover:bg-text-muted lg:hover:text-white"
          >
            Upload Photo
          </button>

          {photos.isPending
            ? Array.from({ length: 11 }, (_, i) => <Skeleton key={i} className="aspect-square rounded" />)
            : list.map((photo) => {
                const isSelected = selected.some((p) => p.id === photo.id)
                return (
                  <div key={photo.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => toggle(photo)}
                      aria-pressed={isSelected}
                      aria-label={photo.name}
                      disabled={full && !isSelected}
                      className="relative block aspect-square w-full overflow-hidden rounded bg-border-subtle outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {/* Selected: the photo steps back inside a gray frame. */}
                      <img
                        src={photo.url}
                        alt={photo.name}
                        loading="lazy"
                        className={cn('size-full object-cover transition-transform duration-200', isSelected ? 'scale-[0.93]' : 'lg:group-hover:opacity-90')}
                      />
                      {isSelected ? (
                        <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-accent text-white shadow-sm" aria-hidden>
                          <Check size={14} strokeWidth={3} />
                        </span>
                      ) : null}
                    </button>
                    {/* Always visible on touch screens; on desktop it shows on hover or keyboard focus. */}
                    <button
                      type="button"
                      onClick={() => {
                        remove.reset()
                        setToDelete(photo)
                      }}
                      aria-label={`Delete ${photo.name}`}
                      title="Delete photo"
                      className="absolute right-0 bottom-0 flex size-11 items-center justify-center rounded-full text-white transition-opacity duration-150 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                    >
                      <span className="flex size-8 items-center justify-center rounded-full bg-text/70 shadow-sm transition-colors duration-150 active:bg-danger lg:hover:bg-danger">
                        <Trash2 size={16} aria-hidden />
                      </span>
                    </button>
                  </div>
                )
              })}
        </div>

        {photos.isError && !photos.data ? (
          <div role="alert" className="mt-6 flex flex-col items-center text-center">
            <p className="text-sm font-medium text-text">Couldn't load photos</p>
            <p className="mt-1 text-sm text-text-muted">Check your connection and try again. You can still upload a new one.</p>
            <Button variant="secondary" className="mt-4" onClick={() => photos.refetch()}>
              Try again
            </Button>
          </div>
        ) : !photos.isPending && list.length === 0 ? (
          <NoResults
            compact
            className="mt-2"
            title="No photos found"
            hint={tag ? `No photos tagged “${tag}”. Try another tag, or upload a new photo.` : 'No photos yet. Upload the first one.'}
          />
        ) : null}

        {photos.hasNextPage ? (
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" className="h-11 min-w-40" onClick={() => photos.fetchNextPage()} disabled={photos.isFetchingNextPage}>
              {photos.isFetchingNextPage ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
              Load more
            </Button>
          </div>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-border-subtle bg-surface px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
        <button
          type="button"
          disabled={selected.length === 0 && !initial}
          onClick={() => onAttach(selected)}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:hover:enabled:bg-accent-hover"
        >
          Attach
        </button>
      </div>

      <UploadPhotosDialog open={uploadOpen} onOpenChange={setUploadOpen} onUploaded={uploaded} />

      <ResponsiveDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setToDelete(null)
        }}
        title="Delete photo?"
        footer={
          <div className="grid grid-cols-2 gap-4 px-3">
            <button
              type="button"
              onClick={() => setToDelete(null)}
              disabled={remove.isPending}
              className="h-11 rounded bg-border text-sm font-medium tracking-wide text-text-muted uppercase shadow-sm transition-colors duration-150 active:bg-text-faint/40 disabled:opacity-50 lg:h-9 lg:hover:enabled:bg-text-faint/30"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => toDelete && remove.mutate(toDelete)}
              disabled={remove.isPending}
              className="flex h-11 items-center justify-center gap-2 rounded bg-danger text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:opacity-90 disabled:opacity-60 lg:h-9 lg:hover:enabled:opacity-90"
            >
              {remove.isPending ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Trash2 size={16} aria-hidden />}
              Delete
            </button>
          </div>
        }
      >
        {toDelete ? (
          <div className="flex flex-col items-center px-6 pt-8 pb-10 text-center">
            <img src={toDelete.url} alt="" className="size-28 rounded object-cover" />
            <p className="mt-4 text-base font-semibold text-text">Delete “{toDelete.name}”?</p>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-text-muted">It will be removed from your photo library and its uploaded file deleted. This can't be undone.</p>
            {remove.isError && !(remove.error instanceof ApiError && remove.error.status === 404) ? (
              <p role="alert" className="mt-4 text-sm text-danger">
                {remove.error instanceof ApiError ? remove.error.message : "Couldn't delete the photo. Please try again."}
              </p>
            ) : null}
          </div>
        ) : null}
      </ResponsiveDialog>
    </>
  )
}
