import type { ShopItem } from '@/customer/types/storefront'

/** The big red tiles on "What are you celebrating?", then the small red pills under them. */
export const OCCASIONS = [
  { title: 'birthday', icon: 'birthday.svg' },
  { title: 'baby shower', icon: 'teddy.svg' },
  { title: 'wedding', icon: 'wedding.svg' },
  { title: 'sweet sixteen', icon: 'crown.svg' },
] as const
export const OTHER_OCCASIONS = ['baptism', 'job', 'graduation', 'anniversary'] as const

/** "Who's birthday is it?" */
export const LIFESTAGES = [
  { title: 'baby', icon: 'infant.svg' },
  { title: 'small kid', icon: 'toddler.svg' },
  { title: 'teen', icon: 'bigkid.svg' },
  { title: 'adult', icon: 'adult.svg' },
] as const

/** The grey theme chips under "Search by Theme". */
export const THEME_CHIPS = ['burn-away', 'heart', 'letter', 'number', 'vintage'] as const

/** Photos a customer can add: up to 5 when they start from their own, up to 10 on "Customize your Order". */
export const UPLOAD_MAX = 5
export const CUSTOMIZE_MAX = 10

/** The search page's address: spaces become "-" in the keyword; the occasion and age come along. */
export function searchPath(keyword: string, occasion = '', lifestage = ''): string {
  const p = new URLSearchParams()
  p.set('keyword', keyword.trim().replace(/\s/g, '-'))
  if (occasion) p.set('occasion', occasion)
  if (lifestage) p.set('lifestage', lifestage)
  return `/get-quote/search?${p.toString()}`
}

/** "great-gatsby" in the address is searched (and shown) as "great gatsby". */
export const keywordFromParam = (param: string | null) => (param ?? '').replaceAll('-', ' ')

/** Tags compare without case, extra spaces or hyphens ("burn-away" = "burn away"). */
export const normalTag = (t: string) => t.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * What a keyword searches for: itself, plus the related themes some keywords stand for
 * ("adult" → basketball, floral, geode, …), which are also shown as chips to narrow the search.
 */
export function searchTerms(q: string, themes: Record<string, string[]>): { terms: string[]; related: string[] } {
  const key = normalTag(q)
  const related = themes[key] ?? []
  return { terms: [key, ...related.map(normalTag)].filter(Boolean), related }
}

/** A gallery design matches when one of its tags is exactly one of the terms. */
export const designMatches = (tags: string[], terms: string[]) => tags.some((t) => terms.includes(normalTag(t)))

/** A shop item is an "Express Option" when one of the terms is a whole word (or words) of its name. */
export function itemMatches(item: Pick<ShopItem, 'name'>, terms: string[]): boolean {
  const name = item.name.toLowerCase()
  return terms.some((t) => new RegExp(`(?<![a-z])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`).test(name))
}

/** Highest rank first; equal ranks in a fresh random order each search (as on the site). */
export function rankThenShuffle<T>(list: T[], rank: (x: T) => number = () => 0): T[] {
  return list
    .map((x) => ({ x, k: rank(x), r: Math.random() }))
    .sort((a, b) => b.k - a.k || a.r - b.r)
    .map(({ x }) => x)
}

/** The site's checks on "Final Step!", in its order and wording. */
export function contactErrors(phoneDigits: string, email: string): string[] {
  const out: string[] = []
  if (!phoneDigits) out.push('Phone is missing')
  else if (phoneDigits.length < 10) out.push('Invalid Phone Number')
  const e = email.trim()
  if (e.length < 5 || !e.includes('@') || !e.includes('.')) out.push('Invalid Email')
  return out
}

/** What "Tell us about your event" still needs, in the site's order and wording. */
export function eventErrors(f: { zip: string; date: string | null; servings: string; budget: string }): string[] {
  const out: string[] = []
  if (!/^\d{5}$/.test(f.zip)) out.push('Location is missing')
  if (!f.date) out.push('Date is missing')
  if (!(Number(f.servings) > 0)) out.push('Servings are missing')
  if (!(Number(f.budget) > 0)) out.push('Budget is missing')
  return out
}

/**
 * Zip codes around the two stores, shown as "Bryn Mawr PA (19010)" once typed (the site looks them up with Google).
 * Any other 5-digit zip is still accepted, just without the town.
 */
const NEARBY_ZIPS: Record<string, [string, string]> = {
  '19003': ['Ardmore', 'PA'],
  '19004': ['Bala Cynwyd', 'PA'],
  '19008': ['Broomall', 'PA'],
  '19010': ['Bryn Mawr', 'PA'],
  '19012': ['Cheltenham', 'PA'],
  '19026': ['Drexel Hill', 'PA'],
  '19035': ['Gladwyne', 'PA'],
  '19041': ['Haverford', 'PA'],
  '19063': ['Media', 'PA'],
  '19066': ['Merion Station', 'PA'],
  '19072': ['Narberth', 'PA'],
  '19073': ['Newtown Square', 'PA'],
  '19085': ['Villanova', 'PA'],
  '19087': ['Wayne', 'PA'],
  '19096': ['Wynnewood', 'PA'],
  '19103': ['Philadelphia', 'PA'],
  '19106': ['Philadelphia', 'PA'],
  '19146': ['Philadelphia', 'PA'],
  '19312': ['Berwyn', 'PA'],
  '19333': ['Devon', 'PA'],
  '19341': ['Exton', 'PA'],
  '19355': ['Malvern', 'PA'],
  '19380': ['West Chester', 'PA'],
  '19382': ['West Chester', 'PA'],
  '19401': ['Norristown', 'PA'],
  '19406': ['King of Prussia', 'PA'],
  '19425': ['Chester Springs', 'PA'],
  '19428': ['Conshohocken', 'PA'],
  '19460': ['Phoenixville', 'PA'],
  '19301': ['Paoli', 'PA'],
}

export interface EventLocation {
  zip: string
  city: string
  state: string
  /** "Paoli PA (19301)", or just the zip. */
  description: string
}

export function locationOf(zip: string): EventLocation | null {
  if (!/^\d{5}$/.test(zip)) return null
  const known = NEARBY_ZIPS[zip]
  return known ? { zip, city: known[0], state: known[1], description: `${known[0]} ${known[1]} (${zip})` } : { zip, city: '', state: '', description: zip }
}
