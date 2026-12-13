import { useRef, useState } from 'react'
import { Image as ImageIcon, Loader2, X } from 'lucide-react'
import { Slider } from '@/customer/components/ui/Slider'
import { PHOTO_TYPES, readPhotos } from '@/customer/lib/photo'

interface PhotoStackProps {
  pics: string[]
  onChange: (pics: string[]) => void
  max: number
  /** The last photo can't be taken away (Customize needs one to work from). */
  keepOne?: boolean
}

/**
 * The inspiration photo(s): a grey square showing the design (‹ › between several), a count when there are more
 * than one, and UPLOAD across the bottom to add the customer's own.
 */
export function PhotoStack({ pics, onChange, max, keepOne = false }: PhotoStackProps) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const room = max - pics.length
  const canRemove = pics.length > (keepOne ? 1 : 0)

  async function add(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    const { photos, problem } = await readPhotos(files, room, PHOTO_TYPES)
    setBusy(false)
    setProblem(problem)
    if (photos.length) onChange([...pics, ...photos])
  }

  const slide = (src: string, i: number) => (
    <div key={`${i}-${src.slice(-24)}`} className="relative aspect-square">
      <img src={src} alt={`Inspiration photo ${i + 1}`} className="absolute inset-0 size-full object-cover" />
      {canRemove ? (
        <button type="button" onClick={() => onChange(pics.filter((_, n) => n !== i))} aria-label={`Remove photo ${i + 1}`} className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/55 text-white transition-colors duration-150 hover:bg-black/70">
          <X size={18} />
        </button>
      ) : null}
    </div>
  )

  // The badge counts the customer's own photos (the site's upload widget count), hidden at 0.
  const own = pics.filter((p) => p.startsWith('data:')).length
  return (
    <div>
      <div className="relative">
        <div className="overflow-hidden rounded-lg bg-band">
          {pics.length > 1 ? (
            <Slider label="Inspiration photos" slides={pics.map(slide)} loop={false} />
          ) : pics.length === 1 ? (
            slide(pics[0]!, 0)
          ) : (
            <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label="upload images" className="flex aspect-square w-full items-center justify-center">
              <ImageIcon className="size-1/3 text-[#bbb]" strokeWidth={1.25} aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy || room <= 0}
            className="relative flex h-[37px] w-full items-center justify-center gap-2 bg-[#666] text-sm font-medium tracking-[0.02857em] text-white uppercase transition-colors duration-150 hover:enabled:bg-[#555] disabled:opacity-60"
          >
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
            Upload
          </button>
        </div>
        {own ? (
          <span className="absolute top-0 right-0 flex h-5 min-w-5 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[10px] bg-[#0288d1] px-1.5 text-xs leading-none font-medium text-white" aria-label={`${own} of your photos added`}>
            {own}
          </span>
        ) : null}
      </div>
      <input ref={input} type="file" accept={PHOTO_TYPES.join(',')} multiple className="sr-only" tabIndex={-1} aria-label="Choose photos" onChange={(e) => void add(e.target.files).finally(() => (e.target.value = ''))} />
      {problem ? (
        <p role="alert" className="mt-2 text-xs text-danger">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
