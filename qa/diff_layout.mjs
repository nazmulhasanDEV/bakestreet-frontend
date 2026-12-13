// Compare a page on the live site and ours: every visible piece of text, where it is and how it looks.
// usage: node diff_layout.mjs <width> <path> [<path>…]   (prints a report per page)
import { chromium } from '/home/nazmul/.nvm/versions/node/v22.13.1/lib/node_modules/playwright/index.mjs'
const [,, widthArg, ...paths] = process.argv
const W = Number(widthArg)
const LIVE = 'https://www.thebakeryhouse.net', OURS = 'http://localhost:5194'
const TOL = 3
const b = await chromium.launch()

async function collect(base, path) {
  const p = await (await b.newContext({ viewport: { width: W, height: 900 }, isMobile: W < 600, hasTouch: W < 600 })).newPage()
  await p.goto(base + path, { waitUntil: 'networkidle', timeout: 90000 })
  await p.waitForTimeout(2500)
  await p.evaluate(() => scrollTo(0, 0))
  const items = await p.evaluate(() => {
    const out = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const seen = new Set()
    while (walker.nextNode()) {
      const t = walker.currentNode
      const text = t.textContent.replace(/\s+/g, ' ').trim()
      if (!text) continue
      const el = t.parentElement
      if (!el || seen.has(el)) continue
      const s = getComputedStyle(el)
      if (s.visibility === 'hidden' || s.display === 'none' || el.closest('[aria-hidden="true"], script, style, noscript, [hidden]')) continue
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      seen.add(el)
      const full = el.innerText?.replace(/\s+/g, ' ').trim() || text
      out.push({ text: (s.textTransform === 'uppercase' ? full.toUpperCase() : full).slice(0, 80), x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: s.fontSize, fw: s.fontWeight, color: s.color })
    }
    return { items: out, height: document.documentElement.scrollHeight, title: document.title }
  })
  await p.context().close()
  return items
}

for (const path of paths) {
  const [live, ours] = await Promise.all([collect(LIVE, path), collect(OURS, path)])
  const key = (i) => i.text.toUpperCase()
  const pool = new Map()
  for (const o of ours.items) { const k = key(o); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(o) }
  const missing = [], moved = [], styled = []
  for (const l of live.items) {
    const cands = pool.get(key(l))
    if (!cands?.length) { missing.push(l); continue }
    // closest candidate by position
    cands.sort((a, c) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(c.x - l.x, c.y - l.y))
    const o = cands.shift()
    const dx = o.x - l.x, dy = o.y - l.y, dw = o.w - l.w, dh = o.h - l.h
    if (Math.abs(dx) > TOL || Math.abs(dy) > TOL || Math.abs(dw) > TOL + 2 || Math.abs(dh) > TOL) moved.push(`${l.text.slice(0, 40).padEnd(40)} live ${l.x},${l.y} ${l.w}x${l.h}  ours ${o.x},${o.y} ${o.w}x${o.h}  (Δ ${dx},${dy} / ${dw}x${dh})`)
    if (o.fs !== l.fs || o.fw !== l.fw || o.color !== l.color) styled.push(`${l.text.slice(0, 40).padEnd(40)} live ${l.fs}/${l.fw}/${l.color}  ours ${o.fs}/${o.fw}/${o.color}`)
  }
  const extra = [...pool.values()].flat()
  console.log(`\n=== ${path} @${W}  page height live ${live.height} / ours ${ours.height}  title "${live.title}" / "${ours.title}"  texts ${live.items.length}/${ours.items.length}`)
  if (missing.length) console.log(`  MISSING on ours (${missing.length}):\n    ` + missing.slice(0, 400).map((m) => `${m.text.slice(0, 60)} @${m.x},${m.y}`).join('\n    '))
  if (extra.length) console.log(`  EXTRA on ours (${extra.length}):\n    ` + extra.slice(0, 400).map((m) => `${m.text.slice(0, 60)} @${m.x},${m.y}`).join('\n    '))
  if (moved.length) console.log(`  POSITION (${moved.length}):\n    ` + moved.slice(0, 400).join('\n    '))
  if (styled.length) console.log(`  STYLE (${styled.length}):\n    ` + styled.slice(0, 400).join('\n    '))
  if (!missing.length && !extra.length && !moved.length && !styled.length) console.log('  identical (within 3px)')
}
await b.close()
