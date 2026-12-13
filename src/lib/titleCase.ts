/** "8 pack variety Mini Scones" → "8 Pack Variety Mini Scones", "SIZE" → "Size" with `lower`. Letters already in capitals stay. */
export function titleCase(text: string, lower = false): string {
  return (lower ? text.toLowerCase() : text).replace(/(^|[\s(/-])(\p{Ll})/gu, (_, before: string, letter: string) => before + letter.toUpperCase())
}
