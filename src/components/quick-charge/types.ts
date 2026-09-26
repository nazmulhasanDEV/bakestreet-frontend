import { AsYouType, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

// Shared shapes for the Quick Charge checkout (kept out of component files for fast refresh).

export type CheckoutFulfillment = 'pickup' | 'delivery' | 'to-go'

export interface PickupChoice {
  storeId: string | null
  /** YYYY-MM-DD */
  date: string | null
}

export interface DeliveryChoice {
  address: string
  unit: string
  instructions: string
  /** YYYY-MM-DD */
  date: string | null
  /** Dollars as typed, e.g. "12.50". */
  fee: string
}

export const EMPTY_DELIVERY: DeliveryChoice = { address: '', unit: '', instructions: '', date: null, fee: '' }

export const MAX_DELIVERY_FEE = 50_000 // cents, same limit as Edit Order

/** "12.5" → 1250; null if it isn't a money amount. */
export function parseFee(value: string): number | null {
  const v = value.trim()
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return null
  return Math.round(Number(v) * 100)
}

export type CheckoutStep = 'fulfillment' | 'customer' | 'payment'

export interface CustomerChoice {
  /** ISO 3166 country for the phone number, e.g. "US", "GB". */
  country: CountryCode
  /** The number as typed after the dial code, digits only (a leading trunk 0 is allowed). */
  phone: string
  firstName: string
  lastName: string
  email: string
}

export const EMPTY_CUSTOMER: CustomerChoice = { country: 'US', phone: '', firstName: '', lastName: '', email: '' }

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (country: CountryCode) => regionNames.of(country) ?? country

/** Flag emoji from the two regional-indicator letters. */
export const countryFlag = (country: CountryCode) =>
  String.fromCodePoint(...[...country].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))

/** Formats as typed, e.g. US "6105550123" → "(610) 555-0123", GB "7911123456" → "7911 123456". */
export function formatPhoneAsTyped(digits: string, country: CountryCode): string {
  if (!digits) return ''
  // With a trunk 0 people are typing the national form; otherwise it follows the +code shown beside it.
  const code = getCountryCallingCode(country)
  // +1 countries (US, Canada…) read best nationally: (610) 555-0123. There's no trunk 0 to confuse.
  if (digits.startsWith('0') || code === '1') return new AsYouType(country).input(digits)
  return new AsYouType().input(`+${code}${digits}`).replace(`+${code}`, '').trim()
}

/** "+447911123456", or null when there's no valid number. */
export function phoneE164(c: Pick<CustomerChoice, 'phone' | 'country'>): string | null {
  if (!c.phone) return null
  const parsed = parsePhoneNumberFromString(c.phone, c.country)
  return parsed?.isValid() ? parsed.number : null
}

/** "+44 7911 123456" for display. */
export function phoneDisplay(c: Pick<CustomerChoice, 'phone' | 'country'>): string {
  const parsed = c.phone ? parsePhoneNumberFromString(c.phone, c.country) : undefined
  return parsed?.isValid() ? parsed.formatInternational() : `+${getCountryCallingCode(c.country)} ${c.phone}`
}

/** All customer fields are optional (walk-ins), but what's entered must be valid. */
export function customerErrors(c: CustomerChoice): Record<string, string> {
  const errors: Record<string, string> = {}
  if (c.phone && !phoneE164(c)) errors.phone = `Enter a valid phone number for ${countryName(c.country)}.`
  if (c.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) errors.email = 'Enter a valid email address.'
  if (c.firstName.length > 60) errors.firstName = 'First name can be at most 60 characters.'
  if (c.lastName.length > 60) errors.lastName = 'Last name can be at most 60 characters.'
  return errors
}
