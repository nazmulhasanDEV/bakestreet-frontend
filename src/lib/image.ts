/** Reads an image file and, when it's large, redraws it at most `maxSide` px wide/tall. Returns a data URL. */
export async function shrinkImage(file: File, maxSide = 1600): Promise<{ dataUrl: string; type: 'image/jpeg' | 'image/png' }> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // PNG keeps transparency; a big PNG photo goes out as a high-quality JPEG instead.
  if (file.type === 'image/png') {
    const png = canvas.toDataURL('image/png')
    if (png.length < 2_500_000) return { dataUrl: png, type: 'image/png' }
  }
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), type: 'image/jpeg' }
}
