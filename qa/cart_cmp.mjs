import { chromium } from '/home/nazmul/.nvm/versions/node/v22.13.1/lib/node_modules/playwright/index.mjs'
// Build a cart (Croissant, first size) on both sites, then compare the two /cart/{id} pages.
const W = Number(process.argv[2] || 1440)
const TOL = 3
const b = await chromium.launch()
async function makeCart(base) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const p = await ctx.newPage()
  await p.goto(base + '/shop/breakfast/croissant-WGflH9Mkirg8lcxHpjY8', { waitUntil: 'networkidle', timeout: 90000 }); await p.waitForTimeout(1500)
  await p.locator('[role=combobox], button[aria-label^="Size"]').first().click(); await p.waitForTimeout(600)
  await p.getByRole('option').first().click(); await p.waitForTimeout(600)
  await p.getByRole('button', { name: /add to cart/i }).click(); await p.waitForTimeout(2500)
  const dlg = p.getByRole('dialog')
  if (await dlg.count()) { await dlg.locator('button[role=gridcell]:not([disabled])').nth(5).click(); await p.waitForTimeout(500); await dlg.getByRole('button', { name: /continue/i }).click(); await p.waitForTimeout(2500) }
  if (/\/shop\/breakfast/.test(p.url())) { await p.getByRole('button', { name: /add to cart/i }).click().catch(() => {}); await p.waitForTimeout(2500) }
  const href = await p.locator('a[aria-label^="view cart" i], a[aria-label^="View cart"]').first().getAttribute('href')
  return { href, ctx }
}
async function collect(url, ctx) {
  const p = await ctx.newPage()
  await p.setViewportSize({ width: W, height: 900 })
  await p.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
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
  return items
}

const live = await makeCart('https://www.thebakeryhouse.net'), ours = await makeCart('http://localhost:5194')
console.log('carts', live.href, ours.href)
const path = live.href
const [liveR, oursR] = [await collect('https://www.thebakeryhouse.net' + live.href, live.ctx), await collect('http://localhost:5194' + ours.href, ours.ctx)]
{
  const [live, ours] = [liveR, oursR]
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
