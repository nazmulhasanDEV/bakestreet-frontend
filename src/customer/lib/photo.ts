/** What Get Quote takes as inspiration photos. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Largest photo a customer can pick. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024

/** Shrink to at most 1600px wide/high as a JPEG data URL (keeps things small until uploads go to the backend). */
export async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const draw = canvas.getContext('2d')!
  // JPEGs have no transparency: see-through parts turn white, not black.
  draw.fillStyle = '#fff'
  draw.fillRect(0, 0, canvas.width, canvas.height)
  draw.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

/**
 * Reads the photos picked (at most `room` of them) into data URLs.
 * Returns them with a message when something was skipped or couldn't be read.
 */
export async function readPhotos(files: FileList | File[], room: number, types: string[] = ['image/jpeg', 'image/png']): Promise<{ photos: string[]; problem: string | null }> {
  const all = [...files]
  const chosen = all.slice(0, Math.max(0, room))
  if (chosen.some((f) => !types.includes(f.type))) return { photos: [], problem: types.length === 2 ? 'Use a JPEG or PNG photo.' : 'Use a JPEG, PNG or WebP photo.' }
  if (chosen.some((f) => f.size > MAX_PHOTO_BYTES)) return { photos: [], problem: 'That photo is too large. Use one under 10 MB.' }
  try {
    const photos = await Promise.all(chosen.map(toDataUrl))
    return { photos, problem: all.length > chosen.length ? `Only ${chosen.length === 0 ? 'the photos already added' : `${chosen.length} more`} could be added.` : null }
  } catch {
    return { photos: [], problem: "That photo couldn't be read. Try another one." }
  }
}
