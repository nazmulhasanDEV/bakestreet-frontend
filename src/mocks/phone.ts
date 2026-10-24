import { parsePhoneNumberFromString } from 'libphonenumber-js'

/**
 * How customer phones are stored: US numbers keep the existing "+1 (610) 555-0123" style,
 * everything else is international ("+44 7911 123456"). Returns null if it isn't a valid number.
 */
export function storedPhone(raw: string): string | null {
  const parsed = parsePhoneNumberFromString(raw, 'US')
  if (!parsed?.isValid()) return null
  if (parsed.country === 'US') return `+1 ${parsed.formatNational()}`
  return parsed.formatInternational()
}

/** Comparable form of any stored or typed phone ("+16105550123"), or null. */
export function phoneKey(raw: string): string | null {
  const parsed = parsePhoneNumberFromString(raw, 'US')
  return parsed?.isValid() ? parsed.number : null
}
