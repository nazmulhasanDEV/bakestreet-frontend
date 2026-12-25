import { CUSTOM_ITEM_ID, EMPTY_NOTES, newLineId, unitPrice, type InvoiceLine, type LineOption } from '@/components/invoice/draft'
import type { CatalogItemType } from '@/types/catalog'
import type { OrderItem } from '@/types/orders'
import type { QuotedItem } from '@/types/quotes'

/** One row per option group, as the saved order has them: a double cake's flavors read "Layer-1: Carrot, Layer-2: Lemon". */
function choiceRows(options: LineOption[]): { label: string; value: string; priceDelta: number }[] {
  const rows = new Map<string, { label: string; value: string; priceDelta: number }>()
  for (const o of options) {
    const value = o.part ? `${o.part}: ${o.name}` : o.name
    const row = rows.get(o.groupId)
    if (row) rows.set(o.groupId, { ...row, value: `${row.value}, ${value}`, priceDelta: row.priceDelta + o.price })
    else rows.set(o.groupId, { label: o.groupName, value, priceDelta: o.price })
  }
  return [...rows.values()]
}

/** A cart line in the shape the order item row already renders. */
export function asOrderItem(line: InvoiceLine): OrderItem {
  return {
    id: line.id,
    name: line.name,
    quantity: line.quantity,
    unitPrice: unitPrice(line),
    imageUrl: line.imageUrl,
    options: [
      ...choiceRows(line.options),
      // Custom items call it "Notes" (shown to the customer) and carry tags.
      ...(line.notes.specialRequest ? [{ label: line.custom ? 'Notes' : 'Special Request', value: line.notes.specialRequest }] : []),
      ...(line.custom?.tags.length ? [{ label: 'Tags', value: line.custom.tags.join(', ') }] : []),
      ...(line.notes.inscription ? [{ label: 'Inscription', value: line.notes.inscription }] : []),
      ...(line.photos.length
        ? [{ label: line.photos[0]!.label, value: line.photos.map((ph) => ph.name).join(', '), ...(line.photoSurcharge ? { priceDelta: line.photoSurcharge } : {}) }]
        : []),
    ],
  }
}

const SPECIAL = new Set(['Inscription', 'Notes', 'Special Request', 'Tags', 'Photo'])

/** A quoted item as the item screens edit it. Quotes sent before items were kept this way are read from their options. */
export function lineOf(item: QuotedItem, types: CatalogItemType[]): InvoiceLine {
  const l = item.line
  const base = { id: newLineId(), imageUrl: item.imageUrl, quantity: item.quantity }
  if (l?.custom) {
    return {
      ...base,
      itemId: CUSTOM_ITEM_ID,
      name: l.custom.name,
      options: l.custom.variants.map((v) => ({ groupId: `variant:${v.name}`, groupName: v.name, choiceId: null, name: v.value, price: v.amount ?? 0 })),
      notes: { ...EMPTY_NOTES, ...l.notes },
      photos: l.photos ?? [],
      custom: { price: l.custom.price, tags: l.custom.tags ?? [] },
      taxable: l.taxable,
    }
  }
  if (l) {
    return {
      ...base,
      itemId: l.itemId,
      name: item.name,
      options: (l.options ?? []).map((o) => ({ groupId: o.groupId, groupName: o.groupName ?? '', part: o.part, choiceId: o.choiceId, name: o.name, price: o.price })),
      notes: { ...EMPTY_NOTES, ...l.notes },
      photos: l.photos ?? [],
      photoSurcharge: l.photoSurcharge,
      taxable: l.taxable,
    }
  }
  // Older quotes: a custom item whose variants are its options; the list prices come out of the price typed in.
  const variants = types.find((t) => t.name === item.name)?.variants ?? []
  const options = item.options
    .filter((o) => !SPECIAL.has(o.label))
    .map((o) => ({ groupId: `variant:${o.label}`, groupName: o.label, choiceId: null, name: o.value, price: variants.find((v) => v.name === o.label)?.prices?.[o.value] ?? o.priceDelta ?? 0 }))
  const said = (label: string) => item.options.find((o) => o.label === label)?.value ?? ''
  return {
    ...base,
    itemId: CUSTOM_ITEM_ID,
    name: item.name,
    options,
    notes: { specialRequest: said('Notes'), inscription: said('Inscription') },
    photos: [],
    custom: { price: Math.max(1, item.unitPrice - options.reduce((sum, o) => sum + o.price, 0)), tags: said('Tags') ? said('Tags').split(', ') : [] },
    taxable: item.taxable ?? false,
  }
}
