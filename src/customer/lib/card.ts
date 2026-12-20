// CARD DETAILS. On the live site this is Stripe's card form; until payments are connected the page uses a stand-in with
// the same look and checks. The full card number never leaves the page — only its brand and last 4 digits.

export interface CardInput {
  number: string
  expiry: string
  cvc: string
  country: string
}

export const EMPTY_CARD: CardInput = { number: '', expiry: '', cvc: '', country: 'US' }

export const COUNTRIES = [
  ['US', 'United States'],
  ['CA', 'Canada'],
  ['GB', 'United Kingdom'],
  ['AU', 'Australia'],
  ['KR', 'South Korea'],
  ['IN', 'India'],
  ['BD', 'Bangladesh'],
] as const

export function cardBrand(number: string): string {
  const d = number.replace(/\D/g, '')
  if (/^4/.test(d)) return 'Visa'
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'
  if (/^3[47]/.test(d)) return 'American Express'
  if (/^62/.test(d)) return 'UnionPay'
  return 'Card'
}

function luhn(digits: string): boolean {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) n = n * 2 > 9 ? n * 2 - 9 : n * 2
    sum += n
  }
  return sum % 10 === 0
}

/** Stripe's messages, per field. */
export function cardProblems(card: CardInput, now = new Date()): Partial<Record<'number' | 'expiry' | 'cvc', string>> {
  const out: Partial<Record<'number' | 'expiry' | 'cvc', string>> = {}
  const digits = card.number.replace(/\D/g, '')
  const amex = cardBrand(digits) === 'American Express'
  if (digits.length < (amex ? 15 : 16)) out.number = 'Your card number is incomplete.'
  else if (!luhn(digits)) out.number = 'Your card number is invalid.'
  const [mm, yy] = card.expiry.split('/').map((s) => s.trim())
  if (!mm || !yy || yy.length < 2) out.expiry = "Your card's expiration date is incomplete."
  else if (Number(mm) < 1 || Number(mm) > 12) out.expiry = "Your card's expiration date is invalid."
  else {
    const end = new Date(2000 + Number(yy), Number(mm), 1)
    if (end <= now) out.expiry = "Your card's expiration year is in the past."
  }
  if (card.cvc.replace(/\D/g, '').length < (amex ? 4 : 3)) out.cvc = "Your card's security code is incomplete."
  return out
}

