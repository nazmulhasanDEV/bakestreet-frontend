import type { Cents } from '@/types/domain'
import type { CatalogChoice, CatalogOptionGroup } from '@/types/catalog'

// What an item's choices cost with the picked size, and how many flavors and fillings it takes. Shared by the item
// screen (live total) and the mock API; the backend's copy is app/modules/catalog/premiums.py.

/** What a choice adds with this size, or null when that size doesn't offer it. */
export function choicePrice(choice: CatalogChoice, size: CatalogChoice | null, sizePrice: Cents): Cents | null {
  const here = size ? choice.bySize?.[size.id] : undefined
  if (here?.allow === false) return null
  if (here?.price !== undefined) return here.price
  return choice.percent ? Math.round((sizePrice * choice.percent) / 100) : choice.price
}

/** The choices a group offers with this size (none: the group isn't asked). */
export const offeredChoices = (group: CatalogOptionGroup, size: CatalogChoice | null) => group.choices.filter((c) => choicePrice(c, size, 0) !== null)

/** What to call each pick a group takes with this size: ["Layer-1", "Layer-2"], or [""] for a single one. */
export function layerParts(group: CatalogOptionGroup, size: CatalogChoice | null): string[] {
  const layers = size?.layers
  if (!layers || !group.layered) return ['']
  if (group.layered === 'filling') return layers.fillings > 1 ? Array.from({ length: layers.fillings }, (_, n) => `Filling ${n + 1}`) : ['']
  if (layers.mode === 'half') return ['1st Half', '2nd Half']
  return Array.from({ length: layers.flavors }, (_, n) => `Layer-${n + 1}`)
}
