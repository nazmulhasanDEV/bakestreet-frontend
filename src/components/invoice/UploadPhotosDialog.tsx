import { useEffect, useRef, useState, type DragEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Camera, CircleAlert, CircleCheck, CloudUpload, Laptop, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { shrinkImage } from '@/lib/image'
import { ApiError } from '@/services/http'
import { photoService } from '@/services/photoService'
import { PHOTO_MAX_BYTES, PHOTO_TYPES, type LibraryPhoto } from '@/types/photos'

/** Files taken in one go (drop or Browse). */
const MAX_FILES = 10

type Tab = 'files' | 'camera'

interface UploadItem {
  key: string
  name: string
  status: 'uploading' | 'done' | 'error'
  error?: string
}

interface UploadPhotosDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Called once a batch has finished, with the photos that uploaded. `allOk` is false when some failed;
   * the picker then stays open so the errors can be read.
   */
  onUploaded: (photos: LibraryPhoto[], allOk: boolean) => void
}

function fileError(file: File): string | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'Use a JPEG or PNG photo.'
  if (file.size > PHOTO_MAX_BYTES) return 'Too large. Use one under 10 MB.'
  return null
}

async function uploadFile(file: File): Promise<LibraryPhoto> {
  const { dataUrl, type } = await shrinkImage(file)
  const { photo } = await photoService.upload({ name: file.name, type, dataUrl })
  return photo
}

/** "My Files / Camera" picker for adding photos to the library. A centered modal on md+, full screen on phones. */
export function UploadPhotosDialog({ open, onOpenChange, onUploaded }: UploadPhotosDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-text/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'support-panel-in fixed z-[70] flex flex-col overflow-hidden bg-surface shadow-2xl outline-none',
            'inset-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]',
            'md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(38rem,calc(100dvh-4rem))] md:w-[min(48rem,calc(100vw-4rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded md:pt-0 md:pb-0',
          )}
        >
          <Dialog.Title className="sr-only">Upload photos</Dialog.Title>
          <UploadBody onUploaded={onUploaded} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function UploadBody({ onUploaded }: Pick<UploadPhotosDialogProps, 'onUploaded'>) {
  const [tab, setTab] = useState<Tab>('files')
  const [items, setItems] = useState<UploadItem[]>([])
  const busy = items.some((i) => i.status === 'uploading')

  async function upload(files: File[]) {
    if (busy || files.length === 0) return
    const batch = files.slice(0, MAX_FILES).map((file, n) => ({ file, key: `${Date.now()}-${n}`, error: fileError(file) }))
    const skipped = files.length - batch.length
    setItems([
      ...batch.map(({ key, file, error }) => ({ key, name: file.name, status: error ? ('error' as const) : ('uploading' as const), error: error ?? undefined })),
      ...(skipped > 0 ? [{ key: 'skipped', name: `${skipped} more`, status: 'error' as const, error: `Up to ${MAX_FILES} photos at a time.` }] : []),
    ])
    const results = await Promise.all(
      batch.map(async ({ file, key, error }) => {
        if (error) return null
        try {
          const photo = await uploadFile(file)
          setItems((all) => all.map((i) => (i.key === key ? { ...i, status: 'done' } : i)))
          return photo
        } catch (e) {
          const message = e instanceof ApiError ? e.message : "Couldn't read this photo."
          setItems((all) => all.map((i) => (i.key === key ? { ...i, status: 'error', error: message } : i)))
          return null
        }
      }),
    )
    const uploaded = results.filter((p): p is LibraryPhoto => p !== null)
    if (uploaded.length > 0) onUploaded(uploaded, uploaded.length === batch.length && skipped === 0)
  }

  return (
    <>
      <header className="flex shrink-0 items-stretch justify-between border-b border-border px-2 md:px-3">
        <div role="tablist" aria-label="Upload from" className="flex">
          {(
            [
              ['files', 'My Files', Laptop],
              ['camera', 'Camera', Camera],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              disabled={busy}
              onClick={() => setTab(value)}
              className={cn(
                'relative flex min-w-24 flex-col items-center justify-center gap-1 px-5 pt-3 pb-2.5 text-xs transition-colors duration-150 active:bg-black/5 disabled:opacity-50 lg:hover:bg-bg',
                tab === value ? 'text-text' : 'text-text-muted',
              )}
            >
              <Icon size={22} strokeWidth={1.75} aria-hidden />
              {label}
              {tab === value ? <span className="absolute inset-x-2 bottom-0 h-0.5 bg-accent" aria-hidden /> : null}
            </button>
          ))}
        </div>
        <Dialog.Close
          aria-label="Close"
          className="my-auto flex size-11 items-center justify-center rounded-full text-text-muted transition-colors duration-150 active:bg-black/10 lg:hover:bg-black/5 lg:hover:text-text"
        >
          <X size={22} />
        </Dialog.Close>
      </header>

      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-4">
        {tab === 'files' ? <FilesPanel busy={busy} onFiles={upload} /> : <CameraPanel busy={busy} onPhoto={(file) => upload([file])} />}
      </div>

      {/* Progress per photo. */}
      <footer className="min-h-[4.5rem] shrink-0 border-t border-border px-4 py-3" aria-live="polite">
        {items.length > 0 ? (
          <ul className="max-h-32 space-y-1.5 overflow-y-auto text-sm">
            {items.map((i) => (
              <li key={i.key} className="flex items-center gap-2">
                {i.status === 'uploading' ? (
                  <Loader2 size={16} className="shrink-0 animate-spin text-text-muted" aria-hidden />
                ) : i.status === 'done' ? (
                  <CircleCheck size={16} className="shrink-0 text-success" aria-hidden />
                ) : (
                  <CircleAlert size={16} className="shrink-0 text-danger" aria-hidden />
                )}
                <span className="min-w-0 truncate text-text">{i.name}</span>
                <span className={cn('ml-auto shrink-0 text-xs', i.status === 'error' ? 'text-danger' : 'text-text-muted')}>
                  {i.status === 'uploading' ? 'Uploading…' : i.status === 'done' ? 'Uploaded' : i.error}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </footer>
    </>
  )
}

function FilesPanel({ busy, onFiles }: { busy: boolean; onFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)

  function drop(e: DragEvent) {
    e.preventDefault()
    setOver(false)
    if (!busy) onFiles([...e.dataTransfer.files])
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        if (!over) setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={drop}
      className={cn(
        'flex h-full min-h-72 flex-col items-center justify-center rounded border-2 border-dashed px-4 py-10 text-center transition-colors duration-150',
        over ? 'border-accent bg-accent-tint' : 'border-text-faint bg-bg',
      )}
    >
      <CloudUpload size={72} strokeWidth={1.5} className={cn('transition-colors duration-150', over ? 'text-accent' : 'text-text-faint')} aria-hidden />
      <p className="mt-3 text-lg text-text-muted">Drag &amp; Drop Photos</p>
      <p className="mt-3 text-base text-text">Or</p>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={PHOTO_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="mt-3 flex h-11 min-w-24 items-center justify-center gap-2 rounded bg-accent px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-150 active:bg-accent-hover disabled:opacity-50 lg:h-10 lg:hover:enabled:bg-accent-hover"
      >
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
        Browse
      </button>
      <p className="mt-4 text-xs text-text-muted">JPEG or PNG, up to 10 MB each.</p>
    </div>
  )
}

type CameraState = { kind: 'starting' } | { kind: 'live' } | { kind: 'captured'; url: string; file: File } | { kind: 'error'; message: string }

function CameraPanel({ busy, onPhoto }: { busy: boolean; onPhoto: (file: File) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [state, setState] = useState<CameraState>({ kind: 'starting' })
  const [attempt, setAttempt] = useState(0)

  // Start the camera; stop it when leaving the tab or closing.
  useEffect(() => {
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setState({ kind: 'error', message: "This browser can't use the camera. Use My Files instead." }))
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1600 } }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop())
        streamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
        setState({ kind: 'live' })
      })
      .catch((e: unknown) => {
        if (cancelled) return
        const name = e instanceof DOMException ? e.name : ''
        setState({
          kind: 'error',
          message:
            name === 'NotAllowedError'
              ? 'Camera access was blocked. Allow it in your browser settings, or use My Files.'
              : name === 'NotFoundError'
                ? 'No camera found on this device. Use My Files instead.'
                : "Couldn't start the camera. Try again, or use My Files.",
        })
      })
    return () => {
      cancelled = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [attempt])

  // Free the captured preview.
  useEffect(() => () => (state.kind === 'captured' ? URL.revokeObjectURL(state.url) : undefined), [state])

  function capture() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
        const file = new File([blob], `camera-${stamp}.jpg`, { type: 'image/jpeg' })
        setState({ kind: 'captured', url: URL.createObjectURL(blob), file })
      },
      'image/jpeg',
      0.92,
    )
  }

  const button =
    'flex h-11 min-w-28 items-center justify-center gap-2 rounded px-4 text-sm font-semibold transition-colors duration-150 disabled:opacity-50 lg:h-10'

  if (state.kind === 'error') {
    return (
      <div role="alert" className="flex h-full min-h-72 flex-col items-center justify-center rounded bg-bg px-6 text-center">
        <Camera size={48} strokeWidth={1.5} className="text-text-faint" aria-hidden />
        <p className="mt-3 max-w-sm text-sm text-text">{state.message}</p>
        <button
          type="button"
          onClick={() => {
            setState({ kind: 'starting' })
            setAttempt((n) => n + 1)
          }}
          className={cn(button, 'mt-4 border border-border bg-surface text-text active:bg-black/5 lg:hover:bg-bg')}
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-72 flex-col gap-3">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded bg-text">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Camera preview"
          className={cn('size-full object-contain', state.kind === 'captured' && 'invisible')}
        />
        {state.kind === 'captured' ? <img src={state.url} alt="Captured photo" className="absolute inset-0 size-full object-contain" /> : null}
        {state.kind === 'starting' ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white" role="status">
            <Loader2 size={20} className="mr-2 animate-spin" aria-hidden /> Starting camera…
          </div>
        ) : null}
      </div>
      <div className="flex shrink-0 justify-center gap-3">
        {state.kind === 'captured' ? (
          <>
            <button type="button" disabled={busy} onClick={() => setState({ kind: 'live' })} className={cn(button, 'border border-border bg-surface text-text active:bg-black/5 lg:hover:enabled:bg-bg')}>
              Retake
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPhoto(state.file)}
              className={cn(button, 'bg-accent text-white active:bg-accent-hover lg:hover:enabled:bg-accent-hover')}
            >
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
              Use photo
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={state.kind !== 'live'}
            onClick={capture}
            className={cn(button, 'bg-accent text-white active:bg-accent-hover lg:hover:enabled:bg-accent-hover')}
          >
            <Camera size={18} aria-hidden /> Take photo
          </button>
        )}
      </div>
    </div>
  )
}
