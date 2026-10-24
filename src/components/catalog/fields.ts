import type { NewItemField } from '@/types/catalog'

/** A field on the Add Item form (before it's sent): the API shape plus a key for lists. */
export type FieldDef = NewItemField & { key: string }

export const FIELD_KIND_LABEL: Record<NewItemField['kind'], string> = {
  selection: 'Select field',
  photo: 'Photo field',
  text: 'Text field',
}

/** The ready-made fields on "Choose a field type to add". */
export const FIELD_PRESETS = [
  { kind: 'selection', name: 'Flavor' },
  { kind: 'selection', name: 'Filling' },
  { kind: 'selection', name: 'Icing' },
  { kind: 'photo', name: 'Photo' },
  { kind: 'text', name: 'Inscription', textType: 'inscription' },
  { kind: 'text', name: 'Notes', textType: 'notes' },
] as const

export type FieldPreset = (typeof FIELD_PRESETS)[number]

/** "Selection · 3 options · Required" for the field list. */
export function fieldSummary(f: NewItemField): string {
  const parts: string[] = [
    f.kind === 'selection' ? (f.multiple ? 'Multiple choice' : 'Single choice') : f.kind === 'photo' ? `Up to ${f.maxPhotos} photo${f.maxPhotos === 1 ? '' : 's'}` : `Up to ${f.maxLength} characters`,
  ]
  if (f.kind === 'selection') parts.push(`${f.options.length} option${f.options.length === 1 ? '' : 's'}`)
  if (f.kind === 'photo' && f.surcharge > 0) parts.push(`+$${(f.surcharge / 100).toFixed(2)} with a photo`)
  parts.push(f.required ? 'Required' : 'Optional')
  return parts.join(' · ')
}

/** "+$2.00", "+10%" or "Free" for a selection option. */
export const optionPriceLabel = (o: { surcharge: number; percent: number }) =>
  o.percent > 0 ? `+${o.percent}%` : o.surcharge > 0 ? `+$${(o.surcharge / 100).toFixed(2)}` : 'Free'

/** The small-caps line on a field row: "SELECT FIELD • 0 OPTIONS • REQUIRED". */
export function fieldMeta(f: NewItemField): string[] {
  const parts: string[] = [FIELD_KIND_LABEL[f.kind]]
  if (f.kind === 'selection') {
    parts.push(`${f.options.length} option${f.options.length === 1 ? '' : 's'}`)
    if (f.multiple) parts.push('Multiple')
  } else if (f.kind === 'photo') {
    parts.push(`Max ${f.maxPhotos} photo${f.maxPhotos === 1 ? '' : 's'}`)
    if (f.surcharge > 0) parts.push(`+$${(f.surcharge / 100).toFixed(2)}`)
  } else {
    parts.push(`${f.maxLength} characters`)
  }
  parts.push(f.required ? 'Required' : 'Optional')
  return parts
}
