// Dump a live (or our) page section with computed styles.
// usage: node dom_dump.mjs <url> <width> "<text inside the section>" <levels up> [max nodes] [max depth]
import { chromium } from '/home/nazmul/.nvm/versions/node/v22.13.1/lib/node_modules/playwright/index.mjs'
const [,, url, w, text, up, maxNodes = '150', maxDepth = '12'] = process.argv
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: Number(w), height: 900 }, isMobile: Number(w) < 600, hasTouch: Number(w) < 600 })).newPage()
await p.goto(url, { waitUntil: 'networkidle', timeout: 90000 }); await p.waitForTimeout(2500)
const out = await p.evaluate(({ text, up, maxNodes, maxDepth }) => {
  const all = [...document.querySelectorAll('body *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === text))
  if (!all.length) return 'TEXT NOT FOUND'
  let root = all[0]
  for (let i = 0; i < up && root.parentElement; i++) root = root.parentElement
  const lines = []
  const D = { display: 'inline', position: 'static', margin: '0px', padding: '0px', gap: 'normal', 'background-color': 'rgba(0, 0, 0, 0)', 'border-radius': '0px', 'text-transform': 'none', 'box-shadow': 'none', 'max-width': 'none', 'justify-content': 'normal', 'align-items': 'normal', 'flex-direction': 'row', 'flex-wrap': 'nowrap', 'text-align': 'start', 'object-fit': 'fill', overflow: 'visible', 'grid-template-columns': 'none', 'flex-grow': '0', 'flex-shrink': '1', 'flex-basis': 'auto', 'aspect-ratio': 'auto', opacity: '1', 'white-space': 'normal' }
  const props = ['display', 'position', 'margin', 'padding', 'gap', 'background-color', 'border-radius', 'text-transform', 'box-shadow', 'max-width', 'justify-content', 'align-items', 'flex-direction', 'flex-wrap', 'text-align', 'object-fit', 'overflow', 'grid-template-columns', 'flex-grow', 'flex-shrink', 'flex-basis', 'aspect-ratio', 'opacity', 'white-space']
  let n = 0
  const walk = (el, d) => {
    if (n++ > maxNodes || d > maxDepth) return
    const s = getComputedStyle(el), r = el.getBoundingClientRect()
    const own = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent.trim()).join(' ').trim()
    const st = props.filter((k) => s.getPropertyValue(k) !== D[k] && !(k === 'display' && s.display === 'block')).map((k) => `${k}:${s.getPropertyValue(k)}`)
    if (own || el.tagName === 'IMG' || el.tagName === 'svg') st.push(`font:${s.fontSize}/${s.lineHeight} ${s.fontWeight} ls:${s.letterSpacing} c:${s.color}`)
    const b = s.borderTopWidth !== '0px' ? ` border:${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}` : ''
    lines.push(`${'  '.repeat(d)}<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ' role=' + el.getAttribute('role') : ''}${el.getAttribute('aria-label') ? ' aria-label="' + el.getAttribute('aria-label') + '"' : ''}> [${Math.round(r.x)},${Math.round(r.y + scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}] ${st.join('; ')}${b}${own ? '  "' + own.slice(0, 70) + '"' : ''}${el.tagName === 'IMG' ? ' src=' + (el.getAttribute('src') || '').slice(-50) : ''}`)
    const kids = [...el.children]
    if (kids.length > 4 && kids.every((k) => k.tagName === kids[0].tagName && k.className === kids[0].className)) {
      walk(kids[0], d + 1); walk(kids[1], d + 1)
      lines.push(`${'  '.repeat(d + 1)}… ${kids.length - 2} more <${kids[0].tagName.toLowerCase()}> like these`)
    } else for (const c of kids) walk(c, d + 1)
  }
  walk(root, 0)
  return lines.join('\n')
}, { text, up: Number(up), maxNodes: Number(maxNodes), maxDepth: Number(maxDepth) })
console.log(out)
await b.close()
