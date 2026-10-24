import type { CardBrand } from '@/types/quickCharge'

/** Card number, expiry and CVC helpers for the Virtual Terminal field. */

export function cardBrand(digits: string): CardBrand {
  if (/^4/.test(digits)) return 'visa'
  if (/^3[47]/.test(digits)) return 'amex'
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'mastercard'
  if (/^(6011|65|64[4-9])/.test(digits)) return 'discover'
  return 'unknown'
}

export const cardLength = (brand: CardBrand) => (brand === 'amex' ? 15 : 16)
export const cvcLength = (brand: CardBrand) => (brand === 'amex' ? 4 : 3)

/** "4242424242424242" → "4242 4242 4242 4242" (Amex: 4-6-5). */
export function formatCardNumber(digits: string): string {
  const groups = cardBrand(digits) === 'amex' ? [4, 6, 5] : [4, 4, 4, 4]
  const parts: string[] = []
  let i = 0
  for (const size of groups) {
    if (i >= digits.length) break
    parts.push(digits.slice(i, i + size))
    i += size
  }
  return parts.join(' ')
}

/** Luhn checksum. */
export function luhnValid(digits: string): boolean {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return digits.length > 0 && sum % 10 === 0
}

/** "0428" → "04 / 28" as it's typed. */
export function formatExpiry(digits: string): string {
  return digits.length <= 2 ? digits : `${digits.slice(0, 2)} / ${digits.slice(2, 4)}`
}

/** Error message for the card, or null when it's complete and valid. */
export function cardError(number: string, expiry: string, cvc: string, now = new Date()): string | null {
  const brand = cardBrand(number)
  if (number.length < cardLength(brand) || !luhnValid(number)) return 'Your card number is incomplete or invalid.'
  const month = Number(expiry.slice(0, 2))
  const year = 2000 + Number(expiry.slice(2, 4))
  if (expiry.length !== 4 || month < 1 || month > 12) return "Your card's expiration date is incomplete."
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) return "Your card's expiration date is in the past."
  if (cvc.length !== cvcLength(brand)) return "Your card's security code is incomplete."
  return null
}
