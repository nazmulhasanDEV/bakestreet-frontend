import { useRef, useState } from 'react'
import { PHOTO_TYPES, readPhotos } from '@/customer/lib/photo'

/**
 * The UPLOAD tile / "UPLOAD PHOTO(S)": opens the file picker straight away and hands back the photos
 * (up to `max`), like the site's upload widget. Render `input` once somewhere on the page.
 */
export function usePhotoPicker(max: number, onPicked: (pics: string[]) => void) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  async function read(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    const result = await readPhotos(files, max, PHOTO_TYPES)
    setBusy(false)
    setProblem(result.problem)
    if (result.photos.length) onPicked(result.photos)
  }

  const input = <input ref={ref} type="file" accept={PHOTO_TYPES.join(',')} multiple className="sr-only" tabIndex={-1} aria-label="Choose photos" onChange={(e) => void read(e.target.files).finally(() => (e.target.value = ''))} />
  return { open: () => ref.current?.click(), input, busy, problem }
}
