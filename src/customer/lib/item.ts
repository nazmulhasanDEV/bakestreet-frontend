import { formatPrice } from '@/customer/lib/shop'
import type { AddToCartRequest, ItemDetail, ItemField, ItemOption, LineChoice } from '@/customer/types/storefront'

// An item's choices and price, as on thebakeryhouse.net. Shared by the item page (live total) and the mock API.

export const sizeField = (item: ItemDetail) => item.fields.find((f) => f.key === 'size') ?? null

export function sizeOption(item: ItemDetail, selections: Record<string, string[]>): ItemOption | null {
  const name = selections.size?.[0]
  return sizeField(item)?.options?.find((o) => o.name === name) ?? null
}

/** Not offered with this size ("override … allow: false"). */
export const allowed = (option: ItemOption, size: ItemOption | null) => !size || option.overrides?.[size.name]?.allow !== false

/** What one choice adds: the size's own price for sizes; otherwise its price for that size, a share of it, or nothing. */
export function optionAmount(option: ItemOption, size: ItemOption | null): number {
  const sizePrice = size?.price && 'amount' in size.price ? size.price.amount : 0
  const special = size ? option.overrides?.[size.name]?.amount : undefined
  if (special !== undefined) return special
  if (!option.price) return 0
  return 'amount' in option.price ? option.price.amount : Math.round(sizePrice * option.price.factor)
}

/** "(+$4.40)", or nothing when free. */
export const priceSuffix = (cents: number) => (cents > 0 ? ` (+${formatPrice(cents)})` : '')

/** Fields shown for the chosen size (a field whose every choice is ruled out for it disappears). */
export function visibleFields(item: ItemDetail, size: ItemOption | null): ItemField[] {
  return item.fields.filter((f) => f.type !== 'select' || f.key === 'size' || (f.options ?? []).some((o) => allowed(o, size)))
}

/** Flavors chosen per layer ("Flavors by Layer") or per half ("Half & Half Flavors"), from the size. */
export function layering(item: ItemDetail, size: ItemOption | null): { mode: 'layer' | 'half'; flavors: number; fillings: number } | null {
  if (!size?.flavorSelection || !item.fields.some((f) => f.key === 'flavor')) return null
  if (size.flavorSelection === 'half') return { mode: 'half', flavors: 2, fillings: 0 }
  const layers = size.layers ?? 1
  if (layers < 2) return null
  return { mode: 'layer', flavors: layers, fillings: item.fields.some((f) => f.key === 'filling') ? layers - 1 : 0 }
}

export const layerLabel = (mode: 'layer' | 'half', n: number) => (mode === 'layer' ? `Layer-${n + 1}` : `${n === 0 ? '1st' : '2nd'} Half`)
export const fillingLabel = (n: number, count: number) => (count > 1 ? `Filling ${n + 1}` : 'Filling')

export const REQUIRED = 'Please fill out this field.'

export interface PricedLine {
  choices: LineChoice[]
  unitPrice: number
  /** Field key → message, for the first things to fix. */
  problems: Record<string, string>
}

/** Checks the picks and prices one piece. A field with a problem is left out of `choices`. */
export function priceLine(item: ItemDetail, req: Pick<AddToCartRequest, 'selections' | 'layered' | 'photos'>): PricedLine {
  const problems: Record<string, string> = {}
  const choices: LineChoice[] = []
  const size = sizeOption(item, req.selections)
  const layers = layering(item, size)
  let total = 0

  for (const field of visibleFields(item, size)) {
    const picked = (req.selections[field.key] ?? []).map((v) => v.trim()).filter(Boolean)

    if (field.type === 'text') {
      const text = picked[0] ?? ''
      if (field.required && !text) problems[field.key] = REQUIRED
      else if (field.max && text.length > field.max) problems[field.key] = `Keep it under ${field.max} characters.`
      else if (text) choices.push({ field: field.key, name: field.name, values: [text], amount: 0 })
      continue
    }

    if (field.type === 'photo') {
      const count = req.photos.length
      if (field.required && !count) problems[field.key] = 'Please attach a photo.'
      else if (count > Math.max(1, field.max)) problems[field.key] = `Attach up to ${Math.max(1, field.max)} photos.`
      else if (count) {
        // The photo surcharge is added once, however many photos.
        const amount = field.price && 'amount' in field.price ? field.price.amount : 0
        total += amount
        choices.push({ field: field.key, name: field.name, values: [count === 1 ? '1 photo' : `${count} photos`], amount })
      }
      continue
    }

    const options = (field.options ?? []).filter((o) => field.key === 'size' || allowed(o, size))
    const find = (name: string) => options.find((o) => o.name === name)

    // Flavor (and filling) chosen per layer / half.
    if (layers && (field.key === 'flavor' || (field.key === 'filling' && layers.fillings > 0))) {
      const isFlavor = field.key === 'flavor'
      const names = isFlavor ? (req.layered?.flavors ?? []) : (req.layered?.fillings ?? [])
      const count = isFlavor ? layers.flavors : layers.fillings
      const opts = names.map(find)
      if (opts.length !== count || opts.some((o) => !o)) {
        if (field.required) problems[field.key] = REQUIRED
        continue
      }
      const amount = opts.reduce((sum, o) => sum + optionAmount(o!, size), 0)
      total += amount
      const values = opts.map((o, n) => (isFlavor ? `${layerLabel(layers.mode, n)}: ${o!.name}` : count > 1 ? `${fillingLabel(n, count)}: ${o!.name}` : o!.name))
      choices.push({ field: field.key, name: field.name, values, amount })
      continue
    }

    const opts = picked.map(find)
    if (opts.some((o) => !o)) {
      problems[field.key] = 'That choice is no longer offered. Please pick again.'
      continue
    }
    const min = field.required ? Math.max(1, field.min) : 0
    if (opts.length < min) {
      problems[field.key] = opts.length === 0 || min === 1 ? REQUIRED : `Pick at least ${min}.`
      continue
    }
    if (opts.length > Math.max(1, field.max)) {
      problems[field.key] = `Pick up to ${field.max}.`
      continue
    }
    if (!opts.length) continue
    const amount = field.key === 'size' ? optionAmount(opts[0]!, null) : opts.reduce((sum, o) => sum + optionAmount(o!, size), 0)
    total += amount
    choices.push({ field: field.key, name: field.name, values: opts.map((o) => o!.name), amount })
  }

  return { choices, unitPrice: total, problems }
}
