import type { LibraryPhoto } from '@/types/photos'

// The bakery's past cakes, drawn as simple illustrations (no stock photos in the repo).

type Decoration = 'flowers' | 'drip' | 'candles' | 'sprinkles' | 'hearts' | 'stars' | 'writing' | 'berries' | 'ruffles'

interface CakeSpec {
  name: string
  tags: string[]
  /** Backdrop, cake, accent */
  colors: [string, string, string]
  tiers: 1 | 2 | 3
  decoration: Decoration
}

const SPECS: CakeSpec[] = [
  { name: 'Charcuterie Cake', tags: ['appetizer', 'cheese plate', 'savory', 'party'], colors: ['#ece9e4', '#f4e9cf', '#7a3e8f'], tiers: 1, decoration: 'berries' },
  { name: 'Pink Monster Cake', tags: ['kids', 'birthday', 'monster'], colors: ['#ece9e4', '#f06b8f', '#8a6cc4'], tiers: 1, decoration: 'stars' },
  { name: 'Wildflower Cake', tags: ['floral', 'birthday'], colors: ['#ece9e4', '#fbf8f1', '#e39a3b'], tiers: 1, decoration: 'flowers' },
  { name: 'Mermaid Cake', tags: ['kids', 'birthday', 'mermaid', 'ocean', '2 tiered'], colors: ['#ece9e4', '#c8a2d8', '#3bb3a8'], tiers: 2, decoration: 'stars' },
  { name: '80th Birthday Floral Cake', tags: ['birthday', 'floral', 'milestone'], colors: ['#ece9e4', '#9cc3cf', '#e07a5f'], tiers: 2, decoration: 'flowers' },
  { name: 'Halloween Ghost Cake', tags: ['halloween', 'holiday'], colors: ['#ece9e4', '#fbfaf7', '#222222'], tiers: 1, decoration: 'writing' },
  { name: 'Anniversary Chocolate Cake', tags: ['scroll', 'anniversary', 'chocolate', 'gold'], colors: ['#ece9e4', '#6b4129', '#d8b35a'], tiers: 1, decoration: 'ruffles' },
  { name: 'New York City Cake', tags: ['skyline', 'city', 'birthday', '2 tiered', 'travel'], colors: ['#ece9e4', '#6cb4e4', '#e04848'], tiers: 2, decoration: 'stars' },
  { name: 'Ski Slope Cake', tags: ['3 tiered', 'ski', 'ski slope', 'slope', 'mountain', 'winter', 'sports'], colors: ['#ece9e4', '#f7f7f5', '#2f6b3b'], tiers: 3, decoration: 'drip' },
  { name: 'Geode Wedding Cake', tags: ['engagement', 'wedding', 'geode', '3 tiered'], colors: ['#ece9e4', '#f6f3ee', '#1f8a8a'], tiers: 3, decoration: 'drip' },
  { name: 'White Lace Wedding Cake', tags: ['wedding', 'floral', 'lace', '3 tiered'], colors: ['#ece9e4', '#f8f6f0', '#e6dfcf'], tiers: 3, decoration: 'ruffles' },
  { name: 'Firetruck Cake', tags: ['kids', 'birthday', 'firetruck'], colors: ['#e9ecef', '#e23b3b', '#f2c94c'], tiers: 1, decoration: 'stars' },
  { name: 'Dalmatian Cake', tags: ['kids', 'birthday', 'dog'], colors: ['#e9ecef', '#fbfbfb', '#222222'], tiers: 1, decoration: 'sprinkles' },
  { name: 'Golf Course Cake', tags: ['sports', 'golf', 'retirement'], colors: ['#eef0ea', '#5fa85a', '#e23b3b'], tiers: 1, decoration: 'stars' },
  { name: 'Garden Cake', tags: ['floral', 'spring'], colors: ['#eef0ea', '#7cbf5f', '#f06b8f'], tiers: 1, decoration: 'flowers' },
  { name: 'Graduation Cap Cake', tags: ['graduation', 'school'], colors: ['#e9ecef', '#fbfbfb', '#222222'], tiers: 1, decoration: 'stars' },
  { name: 'Class of 2026 Cake', tags: ['graduation', 'school'], colors: ['#e9ecef', '#1e4f9c', '#f2c94c'], tiers: 2, decoration: 'writing' },
  { name: 'Terriers Logo Cake', tags: ['graduation', 'sports', 'logo'], colors: ['#ece9e4', '#fbfbfb', '#d6343c'], tiers: 1, decoration: 'writing' },
  { name: 'Baby Shower Cake', tags: ['baby shower', 'pastel'], colors: ['#eef1f6', '#bcd7ef', '#f6c7d5'], tiers: 2, decoration: 'hearts' },
  { name: 'Gender Reveal Cake', tags: ['baby shower', 'gender reveal', 'pastel'], colors: ['#eef1f6', '#f6c7d5', '#8cc0e8'], tiers: 1, decoration: 'drip' },
  { name: 'Valentine Heart Cake', tags: ['valentine', 'holiday', 'hearts'], colors: ['#f6ecee', '#e34b6b', '#fbe0e6'], tiers: 1, decoration: 'hearts' },
  { name: 'Christmas Tree Cake', tags: ['christmas', 'holiday', 'winter'], colors: ['#eef0ea', '#fbfbfb', '#2f8a4b'], tiers: 2, decoration: 'stars' },
  { name: 'Gingerbread Cake', tags: ['christmas', 'holiday'], colors: ['#f2ece4', '#b07a4a', '#fbfbfb'], tiers: 1, decoration: 'drip' },
  { name: 'Thanksgiving Harvest Cake', tags: ['thanksgiving', 'holiday', 'fall'], colors: ['#f2ece4', '#e09a3e', '#8a4b22'], tiers: 1, decoration: 'flowers' },
  { name: 'Unicorn Cake', tags: ['kids', 'birthday', 'unicorn', 'pastel'], colors: ['#f3eef6', '#fbfbfb', '#c79be0'], tiers: 1, decoration: 'drip' },
  { name: 'Rainbow Sprinkle Cake', tags: ['kids', 'birthday', 'sprinkles'], colors: ['#f3eef6', '#fbf2df', '#f06b8f'], tiers: 1, decoration: 'sprinkles' },
  { name: 'Strawberry Shortcake', tags: ['fruit', 'summer'], colors: ['#f6ecee', '#fbf6ea', '#d93a4a'], tiers: 1, decoration: 'berries' },
  { name: 'Lemon Drip Cake', tags: ['drip', 'summer'], colors: ['#f6f3e4', '#f7e27a', '#fbfbfb'], tiers: 1, decoration: 'drip' },
  { name: 'Retirement Cake', tags: ['retirement', 'party'], colors: ['#e9ecef', '#2b3a55', '#d8b35a'], tiers: 1, decoration: 'writing' },
  { name: 'First Communion Cake', tags: ['communion', 'religious'], colors: ['#eef1f6', '#fbfbfb', '#d8b35a'], tiers: 2, decoration: 'ruffles' },
  { name: 'Sweet 16 Cake', tags: ['birthday', 'milestone', 'pastel'], colors: ['#f6ecee', '#f6c7d5', '#d8b35a'], tiers: 2, decoration: 'candles' },
  { name: 'Classic Birthday Cake', tags: ['birthday'], colors: ['#ece9e4', '#fbf6ea', '#4f8fd6'], tiers: 1, decoration: 'candles' },
]

/** Deterministic 0..1 values per photo, so the sprinkles don't move between reloads. */
function rand(seed: number) {
  let s = seed * 9301 + 49297
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

function decorate(d: Decoration, x: number, y: number, w: number, accent: string, cake: string, r: () => number): string {
  const cx = x + w / 2
  switch (d) {
    case 'flowers':
      return [0.2, 0.45, 0.7]
        .map((f, i) => {
          const fx = x + w * f + 8
          const fy = y - 4 - (i % 2) * 6
          return `<g fill="${accent}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${fx + 6 * Math.cos((a * Math.PI) / 180)}" cy="${fy + 6 * Math.sin((a * Math.PI) / 180)}" r="5"/>`).join('')}</g><circle cx="${fx}" cy="${fy}" r="3.5" fill="#f7d774"/>`
        })
        .join('')
    case 'drip': {
      const n = Math.max(4, Math.round(w / 14))
      const drips = Array.from({ length: n }, (_, i) => {
        const dx = x + 4 + ((w - 8) / (n - 1)) * i
        const len = 6 + r() * 12
        return `<rect x="${dx - 3}" y="${y}" width="6" height="${len}" rx="3"/>`
      }).join('')
      return `<g fill="${accent}"><rect x="${x}" y="${y - 2}" width="${w}" height="6" rx="3"/>${drips}</g>`
    }
    case 'candles':
      return [-16, 0, 16]
        .map((o) => `<rect x="${cx + o - 2.5}" y="${y - 22}" width="5" height="22" rx="1.5" fill="${accent}"/><path d="M${cx + o} ${y - 32} q4 6 0 9 q-4 -3 0 -9z" fill="#f2a93b"/>`)
        .join('')
    case 'sprinkles':
      return Array.from({ length: 14 }, () => {
        const sx = x + 6 + r() * (w - 12)
        const sy = y + 6 + r() * 30
        const colors = ['#f06b8f', '#4f8fd6', '#f2c94c', '#5fa85a', accent]
        return `<rect x="${sx}" y="${sy}" width="7" height="2.5" rx="1.2" fill="${colors[Math.floor(r() * colors.length)]}" transform="rotate(${Math.round(r() * 180)} ${sx + 3} ${sy + 1})"/>`
      }).join('')
    case 'hearts':
      return [0.25, 0.5, 0.75]
        .map((f) => {
          const hx = x + w * f
          const hy = y + 18
          return `<path d="M${hx} ${hy + 8} l-8 -8 a5 5 0 0 1 8 -6 a5 5 0 0 1 8 6z" fill="${accent}"/>`
        })
        .join('')
    case 'stars':
      return [0.22, 0.5, 0.78]
        .map((f, i) => {
          const sx = x + w * f
          const sy = y + 16 + (i % 2) * 8
          const pts = Array.from({ length: 10 }, (_, k) => {
            const rad = k % 2 ? 3.5 : 8
            const a = (Math.PI / 5) * k - Math.PI / 2
            return `${(sx + rad * Math.cos(a)).toFixed(1)},${(sy + rad * Math.sin(a)).toFixed(1)}`
          }).join(' ')
          return `<polygon points="${pts}" fill="${accent}"/>`
        })
        .join('')
    case 'writing':
      return `<path d="M${x + 14} ${y + 22} q10 -12 20 0 t20 0 t20 0 t20 0" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round"/>`
    case 'berries':
      return [0.2, 0.35, 0.5, 0.65, 0.8].map((f, i) => `<circle cx="${x + w * f}" cy="${y - 4 - (i % 2) * 4}" r="7" fill="${accent}"/>`).join('')
    case 'ruffles':
      return `<g fill="${accent}">${Array.from({ length: Math.round(w / 12) }, (_, i) => `<circle cx="${x + 6 + i * 12}" cy="${y + 40}" r="6"/>`).join('')}</g><rect x="${x}" y="${y}" width="${w}" height="4" fill="${cake}"/>`
  }
}

function cakeSvg(spec: CakeSpec, index: number): string {
  const [bg, cake, accent] = spec.colors
  const r = rand(index + 1)
  const widths = [130, 98, 70].slice(0, spec.tiers)
  const heights = spec.tiers === 1 ? [70] : spec.tiers === 2 ? [52, 46] : [42, 38, 34]
  let bottom = 172
  const tiers = widths.map((w, i) => {
    const h = heights[i]!
    const x = 100 - w / 2
    const y = bottom - h
    bottom = y
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${cake}" stroke="rgba(0,0,0,0.08)"/>`
  })
  const topW = widths[widths.length - 1]!
  const deco = decorate(spec.decoration, 100 - topW / 2, bottom, topW, accent, cake, r)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="${bg}"/><ellipse cx="100" cy="174" rx="82" ry="9" fill="rgba(0,0,0,0.12)"/>${tiers.join('')}${deco}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** The library as it ships; uploads are added on top (newest first). */
export function createPhotoLibrarySeed(now = Date.now()): LibraryPhoto[] {
  return SPECS.map((spec, i) => ({
    id: `pho_${String(i + 1).padStart(3, '0')}`,
    name: spec.name,
    url: cakeSvg(spec, i),
    tags: spec.tags,
    // Spread over the last few months, newest first.
    createdAt: new Date(now - (i + 1) * 3.5 * 86_400_000).toISOString(),
  }))
}
