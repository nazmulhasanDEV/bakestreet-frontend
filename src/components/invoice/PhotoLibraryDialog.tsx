import { useEffect, useId, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, ListFilter, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { shrinkImage } from '@/lib/image'
import { ApiError } from '@/services/http'
import { photoService } from '@/services/photoService'
import { PHOTO_MAX_BYTES, PHOTO_TYPES, type LibraryPhoto } from '@/types/photos'

const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return debounced
}

interface PhotoLibraryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** How many photos can still be attached. */
  max: number
  onAttach: (photos: LibraryPhoto[]) => void
}

/** "Select or Upload Photos": pick from the bakery's photo library or add a new one. Full-screen. */
export function PhotoLibraryDialog({ open, onOpenChange, max, onAttach }: PhotoLibraryDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[60] flex flex-col bg-surface pt-[env(safe-area-inset-top)] outline-none"
        >
          {/* Mounted only while open, so each visit starts with a fresh filter and selection. */}
          <LibraryBody max={max} onAttach={onAttach} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function LibraryBody({ max, onAttach }: Pick<PhotoLibraryDialogProps, 'max' | 'onAttach'>) {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('')
  const tag = useDebounced(filter.trim())
  const [selected, setSelected] = useState<LibraryPhoto[]>([])
  const [uploadError, setUploadError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()

  const photos = useInfiniteQuery({
    queryKey: ['photos', tag],
    queryFn: ({ pageParam }) => photoService.list({ tag, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    placeholderData: (prev) => prev,
  })

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const { dataUrl, type } = await shrinkImage(file)
      return photoService.upload({ name: file.name, type, dataUrl })
    },
    onSuccess: ({ photo }) => {
      void queryClient.invalidateQueries({ queryKey: ['photos'] })
      // Show it (it's the newest) and pick it.
      setFilter('')
      toggle(photo)
    },
    onError: (e) => setUploadError(e instanceof ApiError ? e.message : "Couldn't read that photo. Try another one."),
  })

  function pickFile(file: File | undefined) {
    if (!file) return
    setUploadError(null)
    if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return setUploadError('Use a JPEG or PNG photo.')
    if (file.size > PHOTO_MAX_BYTES) return setUploadError('That photo is too large. Use one under 10 MB.')
    upload.mutate(file)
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

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-6 md:px-6">
        <div className="relative">
          <ListFilter size={20} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" aria-hidden />
          <label htmlFor={`${inputId}-filter`} className="sr-only">
            Filter by Tag
          </label>
          <input
            id={`${inputId}-filter`}
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by Tag"
            autoComplete="off"
            className="block h-14 w-full rounded border border-border bg-surface pr-11 pl-11 text-base text-text outline-none transition-colors duration-150 placeholder:text-text-muted focus:border-accent md:text-[15px] lg:hover:border-text-faint [&::-webkit-search-cancel-button]:hidden"
          />
          {filter ? (
            <button
              type="button"
              onClick={() => setFilter('')}
              aria-label="Clear filter"
              className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5"
            >
              <X size={18} />
            </button>
          ) : null}
        </div>

        {uploadError ? (
          <p role="alert" className="mt-4 rounded bg-danger-tint px-4 py-2 text-sm text-danger">
            {uploadError}
          </p>
        ) : null}

        <div className={cn(grid, 'mt-4')} aria-busy={photos.isPending}>
          {/* Upload is always the first tile. */}
          <input
            ref={inputRef}
            id={`${inputId}-file`}
            type="file"
            accept={PHOTO_TYPES.join(',')}
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              pickFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <label
            htmlFor={`${inputId}-file`}
            aria-disabled={upload.isPending}
            className={cn(
              'flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded bg-text-faint/50 text-sm font-medium tracking-wide text-text-muted uppercase shadow-md transition-colors duration-150 active:bg-text-faint/70 lg:hover:bg-text-faint/60',
              '[input:focus-visible+&]:outline-2 [input:focus-visible+&]:outline-offset-2 [input:focus-visible+&]:outline-accent',
              upload.isPending && 'cursor-progress',
            )}
          >
            {upload.isPending ? (
              <>
                <Loader2 size={22} className="animate-spin" aria-hidden />
                <span role="status">Uploading…</span>
              </>
            ) : (
              'Upload Photo'
            )}
          </label>

          {photos.isPending
            ? Array.from({ length: 11 }, (_, i) => <Skeleton key={i} className="aspect-square rounded" />)
            : list.map((photo) => {
                const isSelected = selected.some((p) => p.id === photo.id)
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => toggle(photo)}
                    aria-pressed={isSelected}
                    disabled={full && !isSelected}
                    className={cn(
                      'group relative aspect-square overflow-hidden rounded bg-border-subtle outline-offset-2 transition-opacity duration-150 disabled:cursor-not-allowed disabled:opacity-50',
                      !isSelected && 'lg:hover:opacity-90',
                    )}
                  >
                    <img src={photo.url} alt={photo.name} loading="lazy" className="size-full object-cover" />
                    {isSelected ? <span className="pointer-events-none absolute inset-0 rounded border-4 border-accent" aria-hidden /> : null}
                    {isSelected ? (
                      <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-accent text-white shadow" aria-hidden>
                        <Check size={16} strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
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
          <p className="mt-6 text-center text-sm text-text-muted">
            {tag ? `No photos tagged “${tag}”. Try another tag, or upload a new photo.` : 'No photos yet. Upload the first one.'}
          </p>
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
          disabled={selected.length === 0}
          onClick={() => onAttach(selected)}
          className="flex h-11 w-full items-center justify-center rounded bg-accent text-sm font-medium tracking-wide text-white uppercase shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:bg-border disabled:text-text-muted disabled:shadow-none lg:hover:enabled:bg-accent-hover"
        >
          Attach{selected.length > 1 ? ` ${selected.length} photos` : ''}
        </button>
      </div>
    </>
  )
}
