import type { Location, OpeningHours } from '@/customer/types/storefront'

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** "07:30" → "7.30AM", "18:00" → "6PM" (the site's style). */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  const hour = h % 12 || 12
  return `${hour}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'AM' : 'PM'}`
}

export const formatHours = (h: OpeningHours) => `${formatTime(h.opens)} - ${formatTime(h.closes)}`

/** "+16105254139" → "+1 (610) 525-4139" */
export function formatPhone(e164: string): string {
  const d = e164.replace(/\D/g, '')
  return d.length === 11 && d.startsWith('1') ? `+1 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}` : e164
}

export const directionsUrl = (l: Location) =>
  `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(`${l.street}, ${l.cityLine}`)}`
