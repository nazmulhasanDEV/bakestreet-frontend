// Screenshot the same pages on the live site and ours, side by side (live left, ours right).
import { chromium } from '/home/nazmul/.nvm/versions/node/v22.13.1/lib/node_modules/playwright/index.mjs'
import { execFileSync } from 'node:child_process'
const [,, out, widthArg, ...paths] = process.argv
const w = Number(widthArg)
const b = await chromium.launch()
const shot = async (base, path, file) => {
  const p = await (await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 600, hasTouch: w < 600 })).newPage()
  await p.goto(base + path, { waitUntil: 'networkidle', timeout: 90000 }); await p.waitForTimeout(2500)
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300)
  const h = await p.evaluate(() => document.documentElement.scrollHeight)
  await p.screenshot({ path: file, fullPage: h < 4000, clip: h < 4000 ? undefined : { x: 0, y: 0, width: w, height: 2600 } })
  await p.context().close()
}
for (const path of paths) {
  const name = path.replace(/[/?=&]/g, '_') || 'home'
  await shot('https://www.thebakeryhouse.net', path, `${out}/L${name}-${w}.png`)
  await shot('http://localhost:5194', path, `${out}/O${name}-${w}.png`)
  execFileSync('python3', ['-I', '-c', `
from PIL import Image
a=Image.open('${out}/L${name}-${w}.png'); b=Image.open('${out}/O${name}-${w}.png')
h=max(a.height,b.height); im=Image.new('RGB',(a.width+b.width+20,h),'#ff00ff'); im.paste(a,(0,0)); im.paste(b,(a.width+20,0))
im.thumbnail((2000,2600)); im.save('${out}/C${name}-${w}.png')`])
  console.log('done', path)
}
await b.close()
