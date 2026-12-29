// What a page fetches in script after its first load, in a real browser: the scripts its HTML
// names (scripts/first-load.mjs counts those without a browser), then what it fetches by itself in
// the next seconds, which is the router fetching ahead the pages behind the links in view, and then
// what the first pointing at Search fetches. Each raw and gzipped, the catalog's scripts marked.
//
//   npm run build && npm run start -- --port 3210
//   node scripts/later-load.mjs --base http://127.0.0.1:3210 /about
//
// --wait <ms> is how long the page is left alone before Search is pointed at (6000). Outside hosts
// are refused, so nothing waits on a library's pictures. SOFTWARE_GL=1 draws WebGL on the
// processor, for a machine with no graphics card, and CHROME_PATH names a browser already on the
// machine, both as in playwright.config.ts.
import { chromium } from '@playwright/test'
import { gzipSync } from 'node:zlib'

const args = process.argv.slice(2)
const paths = []
let base = 'http://127.0.0.1:3000'
let wait = 6000
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--base') base = args[++i]
  else if (args[i] === '--wait') wait = Number(args[++i])
  else paths.push(args[i])
}
if (!paths.length) paths.push('/about')

// One piece of text from each source the header's search reads (tests/browser/search-load.spec.ts).
const catalog = /"businessId":|disappearance-of-d-p-davis|two-muddy-islands|finished-on-paper|the-island-fills-up|1967-01-26-coliseum-burns/
const kB = (n) => (n / 1000).toFixed(1)

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: ['--enable-unsafe-swiftshader', ...(process.env.SOFTWARE_GL ? ['--use-angle=swiftshader'] : [])],
})
for (const path of paths) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.route(
    (url) => url.origin !== new URL(base).origin,
    (route) => route.abort(),
  )
  const scripts = []
  let searching = false
  page.on('response', (response) => {
    if (!response.url().includes('/_next/static/chunks/')) return
    const entry = { name: response.url().split('/chunks/')[1], searching, raw: 0, gzip: 0, catalog: false }
    scripts.push(entry)
    entry.done = response.body().then(
      (body) => {
        entry.raw = body.length
        entry.gzip = gzipSync(body, { level: 9 }).length
        entry.catalog = catalog.test(body.toString('utf8'))
      },
      () => {},
    )
  })
  const html = await (await page.request.get(base + path)).text()
  const named = new Set([...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1].split('/chunks/')[1]))
  await page.goto(base + path)
  await page.waitForTimeout(wait)
  searching = true
  await page.locator('.searchTrigger').hover()
  await page.waitForTimeout(3000)
  await Promise.all(scripts.map((s) => s.done))
  const groups = [
    ['named in the HTML', scripts.filter((s) => !s.searching && named.has(s.name))],
    [`fetched by the page itself in the next ${wait / 1000} s`, scripts.filter((s) => !s.searching && !named.has(s.name))],
    ['fetched when Search is first pointed at', scripts.filter((s) => s.searching)],
  ]
  console.log(path)
  for (const [title, list] of groups) {
    const sum = (key) => list.reduce((total, s) => total + s[key], 0)
    const held = list.filter((s) => s.catalog)
    console.log(
      `  ${title}: ${list.length} scripts, ${kB(sum('raw'))} kB raw, ${kB(sum('gzip'))} kB gzipped` +
        (held.length ? `; ${held.length} hold part of the catalog` : ''),
    )
    if (list !== groups[0][1])
      for (const s of list)
        console.log(`    ${kB(s.raw).padStart(7)} ${kB(s.gzip).padStart(7)}  ${s.name}${s.catalog ? '  <- catalog' : ''}`)
  }
  await page.close()
}
await browser.close()
