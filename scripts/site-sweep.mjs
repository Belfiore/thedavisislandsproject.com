// A sweep of the site's pages at a desktop and a phone size, for an audit. Not a test: it lists what it finds.
//
//   npm run build && npm run start -- --port 3131      (in another shell)
//   node scripts/site-sweep.mjs --url http://127.0.0.1:3131
//
// Options: --url (default http://127.0.0.1:3131), --out (default .local/site-sweep), --routes /a,/b (only these),
// --sizes desktop,phone (default both: 1440 by 900 and 390 by 844), --shots (a picture of each page as well),
// --no-axe (leave the accessibility scan out).
//
// The main pages are swept, with two of each kind of record page, found from the index pages. For each page at
// each size it notes: the status; errors and warnings on the console; exceptions; requests that failed, the site's
// own apart from other hosts'; how far the page is wider than the window, and what sticks out; pictures that did not
// load; controls smaller than 24 pixels either way that are not links in a sentence; controls with no name; the count
// of first-level headings; and what axe-core finds against WCAG 2.2 A and AA. Then every link to the site's own pages
// that any of them holds is asked for once. The whole of it is written to findings.json, and a summary is printed.
//
// A page served from localhost asks whether it is the local edition (src/community/client.ts), and on a server
// started as a host starts it the answer is a 404 on every page: that one is the sweep's own, not the site's. A
// machine that cannot reach the libraries' picture servers will list their pictures as failed.
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const base = String(flag('url', 'http://127.0.0.1:3131'))
const out = String(flag('out', '.local/site-sweep'))
const shots = !!flag('shots', false)
const onlySizes = String(flag('sizes', 'desktop,phone')).split(',')
const onlyRoutes = flag('routes', '') ? String(flag('routes', '')).split(',') : null
const noAxe = !!flag('no-axe', false)
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

const sizes = [
  { key: 'desktop', width: 1440, height: 900, scale: 1 },
  { key: 'phone', width: 390, height: 844, scale: 2, touch: true },
].filter((s) => onlySizes.includes(s.key))
let routes = ['/', '/explore', '/village', '/tour', '/storms', '/stories', '/stories/island', '/stories/residents', '/places', '/houses', '/archive', '/values', '/branding', '/sources', '/about', '/community']

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'], executablePath: process.env.CHROME_PATH || undefined })

// Find representative detail pages from the index pages.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const pick = async (index, pattern, n = 2) => {
    await page.goto(base + index, { waitUntil: 'domcontentloaded' })
    await sleep(800)
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))
    const found = [...new Set(hrefs.filter((h) => h && new RegExp(pattern).test(h)))]
    // first and last, so that two unlike records are seen
    return found.length <= n ? found : [found[0], found[Math.floor(found.length / 2)]].slice(0, n)
  }
  const details = [
    ...(await pick('/places', '^/places/[^/?#]+$')),
    ...(await pick('/houses', '^/houses/[^/?#]+$')),
    ...(await pick('/stories/island', '^/stories/(?!island$|residents$)[^/?#]+$')),
    ...(await pick('/stories', '^/stories/(?!island$|residents$)[^/?#]+$', 1)),
    ...(await pick('/archive', '^/archive/[^/?#]+$')),
  ]
  routes.push(...new Set(details))
  await context.close()
}
routes = [...new Set(routes)]
if (onlyRoutes) routes = routes.filter((r) => onlyRoutes.includes(r))
log('routes', routes.join(' '))

const findings = []
const links = new Map() // href -> Set(pages)
for (const size of sizes) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, hasTouch: !!size.touch, isMobile: !!size.touch })
  context.setDefaultTimeout(60000)
  for (const route of routes) {
    const page = await context.newPage()
    const row = { route, size: size.key, console: [], pageErrors: [], failed: [], external: [] }
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') row.console.push(`[${m.type()}] ${m.text().slice(0, 400)}`)
    })
    page.on('pageerror', (e) => row.pageErrors.push(String(e).slice(0, 400)))
    page.on('requestfailed', (r) => {
      const u = r.url()
      const entry = `${r.failure()?.errorText ?? 'failed'} ${u.slice(0, 200)}`
      if (u.startsWith(base)) {
        // a navigation away aborts requests: not a fault
        if (!/ERR_ABORTED/.test(entry)) row.failed.push(entry)
      } else row.external.push(entry)
    })
    page.on('response', (r) => {
      const u = r.url()
      if (r.status() >= 400) (u.startsWith(base) ? row.failed : row.external).push(`${r.status()} ${u.slice(0, 200)}`)
    })
    let status = 0
    const began = Date.now()
    try {
      const response = await page.goto(base + route, { waitUntil: 'load' })
      status = response?.status() ?? 0
    } catch (e) {
      row.pageErrors.push('goto: ' + String(e).slice(0, 200))
    }
    row.status = status
    row.loadMs = Date.now() - began
    // 3D pages take longer to settle
    const heavy = /^\/(explore|village|storms)/.test(route)
    await sleep(heavy ? 9000 : 2500)
    // scroll through the page so lazy images load, then back
    await page.evaluate(async () => {
      const step = Math.max(300, innerHeight * 0.8)
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 120))
      }
      scrollTo(0, 0)
    }).catch(() => {})
    await sleep(heavy ? 1500 : 1200)
    const dom = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth
      const doc = document.documentElement
      const overflow = Math.max(doc.scrollWidth, document.body?.scrollWidth ?? 0) - vw
      const visible = (el) => {
        const s = getComputedStyle(el)
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false
        const b = el.getBoundingClientRect()
        return b.width > 0 && b.height > 0
      }
      const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 50)
      const sel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')
      // elements that stick out to the right of the viewport
      const wide = []
      if (overflow > 1)
        for (const el of document.querySelectorAll('body *')) {
          const b = el.getBoundingClientRect()
          if (b.right > vw + 1 && b.width > 0 && visible(el)) {
            // only the outermost
            if (!wide.some((w) => w.el.contains(el))) wide.push({ el, sel: sel(el), right: Math.round(b.right), width: Math.round(b.width) })
          }
          if (wide.length > 12) break
        }
      const images = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && (i.currentSrc || i.src)).map((i) => (i.currentSrc || i.src).slice(0, 200))
      const pending = [...document.images].filter((i) => !i.complete).length
      // tap targets
      const small = []
      for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [role="button"], [role="tab"], [role="link"], summary')) {
        if (!visible(el) || el.disabled) continue
        const b = el.getBoundingClientRect()
        if (b.bottom < 0 || b.right < 0) continue
        // inline links inside a sentence are exempt from the target-size rule
        const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && /^(P|LI|SPAN|EM|STRONG|SMALL|CITE|FIGCAPTION|DD|TD|BLOCKQUOTE)$/.test(el.parentElement.tagName)
        if (inline) continue
        if (b.width < 24 || b.height < 24) small.push({ sel: sel(el), name: name(el), w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.left), y: Math.round(b.top + scrollY) })
      }
      const unnamed = []
      for (const el of document.querySelectorAll('button, a[href], [role="button"], input:not([type=hidden]), select, textarea')) {
        if (!visible(el)) continue
        const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || (el.textContent || '').trim() || el.querySelector('img[alt]:not([alt=""])') || (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) || el.closest('label') || el.getAttribute('placeholder')
        if (!labelled) unnamed.push(sel(el))
      }
      const hrefs = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => h && h.startsWith('/') && !h.startsWith('//'))
      const h1 = document.querySelectorAll('h1').length
      return { overflow, wide: wide.map(({ sel, right, width }) => ({ sel, right, width })), images, pending, small, unnamed, hrefs, h1, title: document.title, height: doc.scrollHeight, canvases: document.querySelectorAll('canvas').length }
    }).catch((e) => ({ error: String(e) }))
    Object.assign(row, dom)
    for (const h of dom.hrefs ?? []) {
      const clean = h.split('#')[0]
      if (!links.has(clean)) links.set(clean, new Set())
      links.get(clean).add(route)
    }
    delete row.hrefs
    if (!noAxe && status < 400) {
      try {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
        row.axe = axe.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(' '), html: n.html.slice(0, 160), why: (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 260) })) }))
      } catch (e) {
        row.axe = [{ id: 'axe-failed', impact: 'n/a', n: 0, help: String(e).slice(0, 200), nodes: [] }]
      }
    }
    if (shots) {
      const file = join(out, `${size.key}${route.replace(/[^a-z0-9]+/gi, '_') || '_home'}.png`)
      await page.screenshot({ path: file, fullPage: false }).catch(() => {})
    }
    findings.push(row)
    const bad = [row.status >= 400 ? 'status ' + row.status : '', row.console.length ? row.console.length + ' console' : '', row.pageErrors.length ? row.pageErrors.length + ' pageerror' : '', row.failed.length ? row.failed.length + ' failed' : '', row.external.length ? row.external.length + ' ext' : '', row.overflow > 1 ? 'overflow ' + row.overflow : '', row.images?.length ? row.images.length + ' broken img' : '', row.small?.length ? row.small.length + ' small' : '', row.unnamed?.length ? row.unnamed.length + ' unnamed' : '', row.axe?.length ? 'axe ' + row.axe.map((v) => v.id + '×' + v.n).join(',') : ''].filter(Boolean)
    log(`${size.key} ${route}: ${bad.join(' · ') || 'clean'}`)
    await page.close()
  }
  await context.close()
}

// Internal links: every one found, asked for once.
const broken = []
{
  const context = await browser.newContext()
  const all = [...links.keys()]
  log('checking', all.length, 'internal links')
  let i = 0
  const worker = async () => {
    while (i < all.length) {
      const href = all[i++]
      try {
        const r = await context.request.get(base + href, { maxRedirects: 5, timeout: 60000 })
        if (r.status() >= 400) broken.push({ href, status: r.status(), from: [...links.get(href)].slice(0, 4) })
      } catch (e) {
        broken.push({ href, status: 'error ' + String(e).slice(0, 80), from: [...links.get(href)].slice(0, 4) })
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
  await context.close()
}
await browser.close()
writeFileSync(join(out, 'findings.json'), JSON.stringify({ base, routes, findings, broken, linkCount: links.size }, null, 1))
log('broken links:', broken.length, 'of', links.size)
for (const b of broken) log('  ', b.status, b.href, 'from', b.from.join(', '))

// The summary: what is the same on many pages is said once, with how many pages it is on.
const tally = (pick) => {
  const seen = new Map()
  for (const row of findings) for (const key of pick(row)) seen.set(key, (seen.get(key) ?? new Set()).add(row.route + ' at ' + row.size))
  return [...seen.entries()].sort((a, b) => b[1].size - a[1].size)
}
const show = (title, entries, most = 20) => {
  console.log(`\n${title}: ${entries.length || 'none'}`)
  for (const [key, pages] of entries.slice(0, most)) console.log(`  ${String(pages.size).padStart(3)} pages  ${key}${pages.size <= 2 ? '  (' + [...pages].join(', ') + ')' : ''}`)
}
show('Exceptions', tally((r) => r.pageErrors))
show('Statuses of 400 and over', tally((r) => (r.status >= 400 ? [String(r.status)] : [])))
show("The site's own requests that failed", tally((r) => r.failed.map((f) => f.replace(base, ''))))
show('Console, apart from requests that failed', tally((r) => r.console.filter((c) => !/Failed to load resource|net::ERR_/.test(c)).map((c) => c.replace(/https?:\/\/\S+/g, '(address)').slice(0, 160))))
show('Wider than the window', tally((r) => (r.overflow > 1 ? [`by ${r.overflow} px: ${(r.wide ?? []).map((w) => w.sel).join(', ')}`] : [])))
show('Pages without exactly one first-level heading', tally((r) => (r.status < 400 && r.h1 !== 1 ? [`${r.h1} headings`] : [])))
show('Controls with no name', tally((r) => r.unnamed ?? []))
show('axe-core', tally((r) => (r.axe ?? []).map((v) => `${v.id} (${v.impact})`)))
console.log(`\nPictures that did not load: ${findings.reduce((n, r) => n + (r.images?.length ?? 0), 0)}; requests to other hosts that failed: ${findings.reduce((n, r) => n + r.external.length, 0)}`)
log('written', join(out, 'findings.json'))
