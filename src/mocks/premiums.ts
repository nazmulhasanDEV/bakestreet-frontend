import type { CatalogChoice, CatalogItem, CatalogOptionGroup } from '@/types/catalog'

// The bakery's premium prices (Cake Flavors / Fillings / Icings, Cupcake Flavors / Icings) for the mock catalog, as
// the backend has them: app/modules/catalog/premiums.py explains the rules. Change both together.

type Role = 'flavor' | 'filling' | 'icing'
/** Cents; filling null = not offered. layers: flavors are picked one per layer. */
interface Premium {
  flavor: number
  filling: number | null
  icing: number
  layers?: number
}

const RATE: Record<number, number> = { 4: 200, 6: 300, 8: 400, 9: 450, 10: 500, 12: 600, 14: 700, 16: 800 }
const MOST_LAYERS: Record<string, Record<number, number>> = {
  round: { 6: 3, 8: 3, 9: 3, 10: 3, 12: 2, 14: 2, 16: 2 },
  heart: { 6: 3, 8: 3, 10: 3 },
  smash: { 4: 2 },
}
const SHEETS: Record<string, Premium> = {
  '1/4 1': { flavor: 1500, filling: null, icing: 1500, layers: 1 },
  '1/4 2': { flavor: 1500, filling: 1500, icing: 3000, layers: 2 },
  '1/2 1': { flavor: 1000, filling: null, icing: 2000, layers: 1 },
  'full 1': { flavor: 1500, filling: null, icing: 3000, layers: 1 },
}
const tier = (flavor: number, filling: number, icing: number): Premium => ({ flavor, filling, icing })
const TIERS: Record<string, Premium> = {
  '6/8 2': tier(800, 400, 1600),
  '6/9 2': tier(900, 450, 1800),
  '6/10 2': tier(1000, 500, 2000),
  '8/9 2': tier(900, 450, 1800),
  '8/10 2': tier(1000, 500, 2000),
  '8/12 2': tier(1200, 600, 2400),
  '9/12 2': tier(1200, 600, 2400),
  '6/8 3': tier(1200, 800, 2400),
  '6/9 3': tier(1350, 900, 2700),
  '6/8/10 2': tier(1000, 500, 3000),
  '6/9/12 2': tier(1200, 600, 3600),
  '6/8/10/12 2': tier(1200, 600, 4800),
  '6/9/12/14 2': tier(1400, 700, 5600),
  '6/8/10/12/14 2': tier(1400, 700, 7000),
}

const FREE = ['chocolate', 'vanilla']
const CAKE: Record<Role, string[]> = {
  flavor: ['carrot', 'coconut', 'devils food', 'funfetti', 'lemon', 'oreo', 'red velvet', 'strawberry', 'vanilla with blueberry', 'vanilla with chocolate chips'],
  filling: ['coconut', 'cream cheese', 'lemon', 'mocha', 'no filling', 'oreo', 'raspberry', 'strawberry', 'vegan chocolate', 'vegan vanilla'],
  icing: ['coconut', 'cream cheese', 'lemon', 'mocha', 'oreo', 'peanut butter', 'raspberry', 'strawberry'],
}
const each = (names: string[], price: number) => Object.fromEntries(names.map((n) => [n, price]))
const CUPCAKE: Record<Role, Record<string, number>> = {
  flavor: {
    ...each(['carrot', 'coconut', 'lemon', 'red velvet', 'strawberry', 'vanilla with chocolate chips'], 25),
    ...each(['gf chocolate', 'gf chocolate chips', 'gf vanilla', 'vegan chocolate', 'vegan vanilla'], 150),
  },
  filling: {},
  icing: { ...each(['coconut', 'coconut with coconut shavings', 'cream cheese', 'lemon', 'mocha', 'oreo', 'peanut butter', 'raspberry', 'strawberry'], 25), 'vegan vanilla': 50 },
}

function cakePremium(size: string): Premium | undefined {
  const s = size.toLowerCase().replace(/[”″]/g, '"')
  const word = /\b(single|double|triple)\b/.exec(s)?.[1]
  const named = word ? { single: 1, double: 2, triple: 3 }[word as 'single'] : undefined
  if (s.includes('sheet')) return SHEETS[`${/1\/4|quarter/.test(s) ? '1/4' : /1\/2|half/.test(s) ? '1/2' : 'full'} ${named ?? 1}`]
  let inches = [...s.matchAll(/(\d+)\s*-?\s*(?:inch|in\b|")/g)].map((m) => Number(m[1]))
  const short = inches.length < 2 ? /\b\d+(?:\s*\/\s*\d+)+/.exec(s) : null
  if (short) inches = short[0].split('/').map(Number)
  if (inches.length > 1) return TIERS[`${inches.sort((a, b) => a - b).join('/')} ${named ?? 2}`]
  if (!inches.length || /\bhalf\b|[2-9][\s-]*tier/.test(s)) return undefined
  const shape = s.includes('heart') ? 'heart' : s.includes('smash') ? 'smash' : 'round'
  const layers = named ?? (shape === 'heart' ? 2 : undefined)
  if (!layers || layers > (MOST_LAYERS[shape]![inches[0]!] ?? 0)) return undefined
  const rate = RATE[inches[0]!]!
  return { flavor: rate, filling: layers > 1 ? rate : null, icing: rate * layers, layers }
}

function cupcakesIn(size: string): number {
  const s = size.trim().toLowerCase().replace(/^(pack|box|set) of\s+/, '')
  const n = /^(\d+)(?:$|[\s-]*(?:pack|pk|ct|count|cupcakes?|pieces?|pcs?)\b)/.exec(s)
  return n ? Math.max(1, Number(n[1])) : /half[\s-]*dozen/.test(s) ? 6 : s.includes('dozen') ? 12 : 1
}

function plain(name: string, role: Role): string {
  const s = name
    .toLowerCase()
    .replace('’', "'")
    .replace("devil's", 'devils')
    .replace('w/', 'with ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\(naturally (gf|gluten free)\)/, '')
    .replace(/\bgluten[\s-]free\b/g, 'gf')
    .replace(/\bchoc\b/g, 'chocolate')
    .replace(/\bchip$/, 'chips')
  return role === 'flavor' ? s : s.replace(/ buttercream$/, '')
}

function roleOf(group: CatalogOptionGroup): Role | null {
  const name = group.name.trim().toLowerCase().replace(/^(cake|cupcake)\s+/, '')
  if (group.kind === 'base') return null
  return /^flavou?rs?$/.test(name) ? 'flavor' : /^fillings?$/.test(name) ? 'filling' : /^(icing|frosting)s?( flavou?rs?)?$/.test(name) ? 'icing' : null
}

/** The item as the item screen gets it: prices per size, flavors per layer. */
export function withPremiums(item: CatalogItem): CatalogItem {
  const base = item.optionGroups.find((g) => g.kind === 'base')
  if (!base) return item
  const roles = new Map<string, Role>()
  for (const g of item.optionGroups) {
    const role = roleOf(g)
    if (role && ![...roles.values()].includes(role)) roles.set(g.id, role)
  }
  const cupcake = item.name.toLowerCase().includes('cupcake')
  const cakes = new Map(cupcake ? [] : base.choices.map((c) => [c.id, cakePremium(`${c.name} ${c.description ?? ''}`)]))
  const hasFilling = [...roles.values()].includes('filling')
  const byLayer = item.optionGroups.some((g) => roles.get(g.id) === 'flavor' && g.choices.length > 1) && [...cakes.values()].some((p) => (p?.layers ?? 1) > 1)
  const isFree = (name: string) => FREE.includes(cupcake ? name : name.replace(/^gf /, ''))

  const choiceFor = (c: CatalogChoice, role: Role, freeChoice: boolean): CatalogChoice => {
    const name = plain(c.name, role)
    // A price typed in the catalog stands; with nothing free to pick, the item's own price covers it.
    const own = c.price > 0 || Boolean(c.percent) || !freeChoice
    const bySize: NonNullable<CatalogChoice['bySize']> = {}
    for (const size of base.choices) {
      const cake = cakes.get(size.id)
      if (role === 'filling' && cake?.filling === null) bySize[size.id] = { allow: false }
      else if (own || (!cupcake && !cake)) continue
      else if (isFree(name)) bySize[size.id] = { price: 0 }
      else {
        const price = cupcake ? (CUPCAKE[role][name] ?? 0) * cupcakesIn(size.name) : CAKE[role].includes(name.replace(/^gf /, '')) ? cake![role] : 0
        if (price) bySize[size.id] = { price }
      }
    }
    return Object.keys(bySize).length ? { ...c, bySize } : c
  }

  return {
    ...item,
    optionGroups: item.optionGroups.map((g) => {
      const role = roles.get(g.id)
      if (g.kind === 'base' && byLayer) {
        return {
          ...g,
          choices: g.choices.map((c) => {
            const layers = cakes.get(c.id)?.layers ?? 1
            return layers > 1 ? { ...c, layers: { mode: 'layer' as const, flavors: layers, fillings: hasFilling ? layers - 1 : 0 } } : c
          }),
        }
      }
      if (!role) return g
      const freeChoice = g.choices.some((c) => isFree(plain(c.name, role)))
      return { ...g, choices: g.choices.map((c) => choiceFor(c, role, freeChoice)), ...(byLayer && role !== 'icing' ? { layered: role } : {}) }
    }),
  }
}
