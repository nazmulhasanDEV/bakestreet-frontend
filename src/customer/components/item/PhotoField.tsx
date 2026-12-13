import { useId, useRef, useState } from 'react'
import { Image as ImageIcon, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { MAX_PHOTO_BYTES, toDataUrl } from '@/customer/lib/photo'

const HINT = 'For best results, use high-resolution photos in JPEG or PNG format. We will crop the image to achieve the best possible fit, but we will not alter the design of the uploaded photos.'

interface PhotoFieldProps {
  name: string
  required?: boolean
  /** How many photos can be attached. */
  max: number
  value: string[]
  onChange: (photos: string[]) => void
  error?: string | null
}

/** "Edible Image": photos to attach (thumbnail with UPLOAD, then each photo added), with the site's hint. */
export function PhotoField({ name, required, max, value, onChange, error }: PhotoFieldProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const room = max - value.length

  async function pick(files: FileList | null) {
    if (!files?.length) return
    setProblem(null)
    const chosen = [...files].slice(0, room)
    if (chosen.some((f) => !['image/jpeg', 'image/png'].includes(f.type))) return setProblem('Use a JPEG or PNG photo.')
    if (chosen.some((f) => f.size > MAX_PHOTO_BYTES)) return setProblem('That photo is too large. Use one under 10 MB.')
    setBusy(true)
    try {
      onChange([...value, ...(await Promise.all(chosen.map(toDataUrl)))])
      if (files.length > room) setProblem(`Only ${max} ${max === 1 ? 'photo' : 'photos'} can be attached.`)
    } catch {
      setProblem("That photo couldn't be read. Try another one.")
    } finally {
      setBusy(false)
    }
  }

  const message = problem ?? error
  const upload = (
    <button
      type="button"
      onClick={() => input.current?.click()}
      disabled={busy || room <= 0}
      aria-describedby={`${id}-hint`}
      className="absolute inset-0 flex items-center justify-center gap-2 bg-[#666] text-sm font-medium tracking-[0.02857em] text-white uppercase transition-colors duration-150 hover:enabled:bg-[#555] disabled:opacity-60"
    >
      {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      Upload
    </button>
  )
  return (
    <div data-photo className={cn('rounded border', message ? 'border-danger' : 'border-[#ccc]')}>
      <div className="grid grid-cols-[142px_minmax(0,1fr)] items-start">
        <div className="p-2">
          {/* The photo, with UPLOAD across the bottom (as on the site). */}
          <div className="w-[126px] overflow-hidden rounded-lg bg-band">
            <div className="relative aspect-square">
              {value[0] ? <img src={value[0]} alt={`${name} 1`} className="size-full object-cover" /> : <ImageIcon className="absolute inset-0 m-auto size-1/2 text-[#999]" strokeWidth={1.25} aria-hidden />}
              {value[0] ? <RemoveButton name={`${name} 1`} onClick={() => onChange(value.slice(1))} /> : null}
            </div>
            <div className="relative h-[37px]">{upload}</div>
          </div>
        </div>
        <div className="p-2">
          <p className="mb-[5.6px] text-base leading-6 text-ink">
            {name}
            {required ? ' *' : ''}
          </p>
          <div className="text-base leading-6">
            <span id={`${id}-hint`} className="text-xs leading-[1.66] tracking-[0.03333em] text-muted">
              {HINT}
            </span>
          </div>
        </div>
      </div>
      {value.length > 0 && max > 1 ? (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2" aria-label={`${name} photos`}>
          {value.slice(1).map((src, i) => (
            <li key={i} className="relative aspect-square overflow-hidden rounded bg-[#ddd]">
              <img src={src} alt={`${name} ${i + 2}`} className="size-full object-cover" />
              <RemoveButton name={`${name} ${i + 2}`} onClick={() => onChange(value.filter((_, n) => n !== i + 1))} />
            </li>
          ))}
          {room > 0 ? (
            <li className="relative aspect-square overflow-hidden rounded bg-[#ddd]">
              <ImageIcon className="absolute inset-0 m-auto size-1/2 text-[#999]" strokeWidth={1.25} aria-hidden />
              {upload}
            </li>
          ) : null}
        </ul>
      ) : null}
      <input ref={input} type="file" accept="image/jpeg,image/png" multiple={max > 1} className="sr-only" tabIndex={-1} onChange={(e) => void pick(e.target.files).finally(() => (e.target.value = ''))} />
      {message ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {message}
        </p>
      ) : max > 1 ? (
        <p className="mt-2 text-xs text-muted">
          {value.length} of {max} photos
        </p>
      ) : null}
    </div>
  )
}

function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Remove ${name}`} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/55 text-white transition-colors duration-150 hover:bg-black/70">
      <X size={18} />
    </button>
  )
}
