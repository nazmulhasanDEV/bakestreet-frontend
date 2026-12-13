import type { Cents } from '@/types/domain'

/** Card processing: 2.7% + 10¢, kept back before the money goes to the bank. Matches every fee seen in the original app. */
export const cardFee = (amount: Cents): Cents => Math.round(amount * 0.027) + 10
