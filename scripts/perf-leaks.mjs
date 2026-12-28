// What a 3D page leaves behind when the reader goes away from it and comes back, and what it gathers while they
// stay. Not a test: it counts, so that one build can be held against another.
//
//   npm run build && npm run start -- --port 3131      (in another shell)
//   node scripts/perf-leaks.mjs --label before
//
// Options: --url (default http://127.0.0.1:3131), --out (default .local/perf-leaks), --label,
// --pages explore,village,storms,tour (default all), --sizes desktop,phone (default desktop), --trips <n>
// (default 6: how many times each page is opened and left), --years <n> (default 6: changes of year on /explore),
// --settle <ms> (default 9000: how long an opened page is left to fill in before it is left).
//
// The probe is outside the page (an init script), so the same script measures any commit. It counts:
//
//   contexts   WebGL contexts made, and how many are still alive: not lost, and not collected after the page was
//              asked to collect its garbage. A browser keeps only so many (Chrome: sixteen on a desktop, fewer on a phone),
//              and each holds its pictures and its buffers on the card until it is gone.
//   held       the same two counts (contexts, megabytes on the card) before the collection was asked for: what stays
//              on the card until the browser next collects of its own accord, which it does when the page's own
//              memory fills and not when the card's does.
//   objects    buffers, textures, framebuffers, renderbuffers, programs and vertex arrays made and not deleted, in
//              contexts that are still alive; and what the buffers, textures and renderbuffers come to in megabytes
//              (an estimate: four bytes a texel, a third more for a texture, times the samples of a renderbuffer).
//   heap       the page's JavaScript heap after a collection, in megabytes.
//   listeners  listeners on the window and the document.
//   workers    workers started and not ended.
//   frames     display frames the page asked for in two seconds, once it has been left: a loop left running shows here.
//
// A trip is: from /about, a link to the page (the site's own router, with no reload), a wait for it to fill in, a
// drag and a zoom, back to /about, a collection, the counts. What a page leaves behind shows as a count that grows
// with every trip. This machine has no graphics card, so megabytes on the card are reckoned and not read.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const base = String(flag('url', process.env.TEST_URL ?? 'http://127.0.0.1:3131'))
const label = String(flag('label', 'run-' + Date.now()))
const out = join(String(flag('out', '.local/perf-leaks')), label)
const onlyPages = String(flag('pages', 'explore,village,storms,tour')).split(',')
const onlySizes = String(flag('sizes', 'desktop')).split(',')
const trips = Number(flag('trips', 6))
const years = Number(flag('years', 6))
const settle = Number(flag('settle', 9000))
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

/** Runs in the page before any of its scripts. */
function probe() {
  const P = (window.__leaks = { contexts: [], workers: { made: 0, ended: 0 }, listeners: { window: 0, document: 0 }, frames: 0 })
  const proto = WebGL2RenderingContext.prototype
  const of = new WeakMap()
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const gl = getContext.call(this, kind, ...rest)
    if (gl && (kind === 'webgl2' || kind === 'webgl') && !of.has(gl)) {
      const c = { ref: new WeakRef(gl), lost: false, made: {}, gone: {}, bytes: 0 }
      of.set(gl, c)
      P.contexts.push(c)
      this.addEventListener('webglcontextlost', () => (c.lost = true))
      this.addEventListener('webglcontextrestored', () => (c.lost = false))
    }
    return gl
  }
  const sizes = new WeakMap()
  const weigh = (gl, thing, bytes) => {
    const c = of.get(gl)
    if (!c || !thing) return
    c.bytes += bytes - (sizes.get(thing) ?? 0)
    sizes.set(thing, bytes)
  }
  for (const kind of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'Program', 'VertexArray']) {
    const make = proto['create' + kind],
      drop = proto['delete' + kind]
    proto['create' + kind] = function (...a) {
      const c = of.get(this)
      if (c) c.made[kind] = (c.made[kind] ?? 0) + 1
      return make.apply(this, a)
    }
    proto['delete' + kind] = function (thing, ...a) {
      const c = of.get(this)
      if (c && thing) {
        c.gone[kind] = (c.gone[kind] ?? 0) + 1
        weigh(this, thing, 0)
      }
      return drop.call(this, thing, ...a)
    }
  }
  // What is bound where, to know which buffer, texture or renderbuffer a size belongs to.
  const bound = new WeakMap()
  const slot = (gl) => bound.get(gl) ?? (bound.set(gl, {}), bound.get(gl))
  for (const [name, key] of [['bindBuffer', 'b'], ['bindTexture', 't'], ['bindRenderbuffer', 'r']]) {
    const was = proto[name]
    proto[name] = function (target, thing) {
      slot(this)[key + target] = thing
      return was.call(this, target, thing)
    }
  }
  const bufferData = proto.bufferData
  proto.bufferData = function (target, data, ...a) {
    weigh(this, slot(this)['b' + target], typeof data === 'number' ? data : (data?.byteLength ?? 0))
    return bufferData.call(this, target, data, ...a)
  }
  const texStorage2D = proto.texStorage2D
  proto.texStorage2D = function (target, levels, format, w, h) {
    weigh(this, slot(this)['t' + target], w * h * 4 * (levels > 1 ? 4 / 3 : 1))
    return texStorage2D.call(this, target, levels, format, w, h)
  }
  const texImage2D = proto.texImage2D
  proto.texImage2D = function (target, level, format, ...a) {
    const image = a.find((v) => v && typeof v === 'object' && 'width' in v)
    const [w, h] = image ? [image.width, image.height] : typeof a[0] === 'number' && typeof a[1] === 'number' ? [a[0], a[1]] : [0, 0]
    if (level === 0) weigh(this, slot(this)['t' + target], w * h * 4 * (4 / 3))
    return texImage2D.call(this, target, level, format, ...a)
  }
  for (const name of ['renderbufferStorage', 'renderbufferStorageMultisample']) {
    const was = proto[name]
    proto[name] = function (target, ...a) {
      const [samples, w, h] = name === 'renderbufferStorage' ? [1, a[1], a[2]] : [Math.max(1, a[0]), a[2], a[3]]
      weigh(this, slot(this)['r' + target], w * h * 4 * samples)
      return was.call(this, target, ...a)
    }
  }
  const Real = window.Worker
  window.Worker = class extends Real {
    constructor(...a) {
      super(...a)
      P.workers.made++
    }
    terminate() {
      if (!this.__ended) P.workers.ended++
      this.__ended = true
      return super.terminate()
    }
  }
  const add = EventTarget.prototype.addEventListener,
    remove = EventTarget.prototype.removeEventListener
  const held = new Map()
  const keyOf = (target, type, fn, options) => (target === window ? 'window' : 'document') + '|' + type + '|' + (typeof options === 'boolean' ? options : !!options?.capture)
  EventTarget.prototype.addEventListener = function (type, fn, options) {
    if ((this === window || this === document) && fn) {
      const key = keyOf(this, type, fn, options)
      const set = held.get(key) ?? (held.set(key, new Set()), held.get(key))
      if (!set.has(fn) && !(typeof options === 'object' && options?.once)) set.add(fn)
    }
    return add.call(this, type, fn, options)
  }
  EventTarget.prototype.removeEventListener = function (type, fn, options) {
    if ((this === window || this === document) && fn) held.get(keyOf(this, type, fn, options))?.delete(fn)
    return remove.call(this, type, fn, options)
  }
  P.listenersNow = () => {
    const count = { window: 0, document: 0, by: {} }
    for (const [key, set] of held) {
      const [where, type] = key.split('|')
      count[where] += set.size
      if (set.size) count.by[where + ':' + type] = (count.by[where + ':' + type] ?? 0) + set.size
    }
    return count
  }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = (step) => {
    P.frames++
    return raf(step)
  }
  P.read = () => {
    const alive = P.contexts.filter((c) => !c.lost && c.ref.deref())
    const left = (kind) => alive.reduce((n, c) => n + (c.made[kind] ?? 0) - (c.gone[kind] ?? 0), 0)
    return {
      contextsMade: P.contexts.length,
      contextsAlive: alive.length,
      buffers: left('Buffer'),
      textures: left('Texture'),
      framebuffers: left('Framebuffer'),
      renderbuffers: left('Renderbuffer'),
      programs: left('Program'),
      vertexArrays: left('VertexArray'),
      cardMB: Math.round(alive.reduce((n, c) => n + c.bytes, 0) / 1e4) / 100,
      workers: P.workers.made - P.workers.ended,
      listeners: P.listenersNow(),
    }
  }
}

const sizes = [
  { key: 'desktop', width: 1440, height: 900, scale: 1 },
  { key: 'phone', width: 390, height: 844, scale: 3, touch: true },
]
const pages = [
  { key: 'explore', path: '/explore?at=fixed', ready: 'canvas[data-ahead]' },
  { key: 'village', path: '/village?at=fixed', ready: 'canvas[data-ahead]' },
  { key: 'storms', path: '/storms', ready: '.theatre' },
  { key: 'tour', path: '/tour', ready: '.tour, main' },
].filter((p) => onlyPages.includes(p.key))

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc', ...(process.env.SOFTWARE_GL ? ['--use-angle=swiftshader'] : [])], executablePath: process.env.CHROME_PATH || undefined })
const results = []
const warnings = []

/** The counts, after the page has been asked twice to collect its garbage. */
async function counts(page, cdp) {
  // Before any collection is asked for: the contexts the browser still holds, and what they hold on the card.
  const held = await page.evaluate(() => window.__leaks.read())
  for (let i = 0; i < 3; i++) {
    await cdp.send('HeapProfiler.collectGarbage')
    await sleep(250)
  }
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  const read = await page.evaluate(() => window.__leaks.read())
  const before = await page.evaluate(() => window.__leaks.frames)
  await sleep(2000)
  const frames = (await page.evaluate(() => window.__leaks.frames)) - before
  return { heapMB: Math.round(usedSize / 1e4) / 100, heldContexts: held.contextsAlive, heldCardMB: held.cardMB, ...read, frames }
}
/** Goes to an address with the site's own router, as a link does: no reload, and the page before it is unmounted. */
async function go(page, path) {
  const pushed = await page.evaluate((to) => {
    const router = window.next?.router
    if (!router?.push) return false
    router.push(to)
    return true
  }, path)
  if (!pushed) {
    // No router to ask: a link is put on the page and pressed, which the site's own code does not handle, so this reloads.
    await page.goto(base + path, { waitUntil: 'load' })
    return false
  }
  await page.waitForFunction((to) => location.pathname === to.split('?')[0], path, { timeout: 60000 })
  return true
}
async function fill(page, target) {
  if (target.key === 'storms') {
    await page.locator('.theatre .theatreView').scrollIntoViewIfNeeded()
    await page.waitForFunction(() => ['ready', 'still', 'unsupported', 'failed'].includes(document.querySelector('.theatre')?.dataset.state ?? ''), null, { timeout: 120000 }).catch(() => {})
    await sleep(Math.min(settle, 4000))
    return
  }
  if (target.key === 'tour') return void (await sleep(1500))
  await page.waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 60000 })
  const began = Date.now()
  // The map says on its canvas while it still has things to make after the first picture.
  for (let still = 0; still < 3 && Date.now() - began < settle + 30000; ) {
    still = (await page.evaluate(() => document.querySelector('canvas[data-ahead]')?.dataset.ahead === 'making')) ? 0 : still + 1
    await sleep(500)
  }
  const left = settle - (Date.now() - began)
  if (left > 0) await sleep(left)
}
async function handle(page, size, target) {
  const box = await page.locator(target.key === 'storms' ? '.theatre canvas' : target.key === 'tour' ? 'main' : 'canvas').first().boundingBox().catch(() => null)
  if (!box) return
  const cx = box.x + box.width * 0.5,
    cy = box.y + Math.min(box.height, size.height) * 0.45
  if (target.key === 'tour') return
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(cx + i * 8, cy + i * 3)
    await sleep(16)
  }
  await page.mouse.up()
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, i < 3 ? -120 : 120)
    await sleep(120)
  }
  await sleep(800)
}

for (const size of sizes.filter((s) => onlySizes.includes(s.key))) {
  for (const target of pages) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, hasTouch: !!size.touch, isMobile: !!size.touch })
    context.setDefaultTimeout(120000)
    await context.addInitScript(probe)
    const page = await context.newPage()
    page.on('console', (m) => {
      const text = m.text()
      if (/WebGL|context/i.test(text) && (m.type() === 'warning' || m.type() === 'error')) warnings.push({ page: target.key, size: size.key, text: text.slice(0, 200) })
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('HeapProfiler.enable')
    await page.goto(base + '/about', { waitUntil: 'load' })
    await sleep(1500)
    const first = await counts(page, cdp)
    results.push({ page: target.key, size: size.key, trip: 0, where: 'before any trip', ...first })
    log(`${target.key} ${size.key} before: heap ${first.heapMB} MB, listeners ${first.listeners.window}+${first.listeners.document}`)
    let routed = true
    for (let trip = 1; trip <= trips; trip++) {
      routed = (await go(page, target.path)) && routed
      await fill(page, target)
      await handle(page, size, target)
      // On the first trip, what the page holds while it is open.
      if (trip === 1) {
        const open = await counts(page, cdp)
        results.push({ page: target.key, size: size.key, trip, where: 'open', ...open })
        log(`${target.key} ${size.key} open: heap ${open.heapMB} MB, ${open.contextsAlive} contexts, ${open.buffers} buffers, ${open.textures} textures, ${open.programs} programs, card ${open.cardMB} MB, ${open.workers} workers`)
      }
      routed = (await go(page, '/about')) && routed
      await sleep(1200)
      const left = await counts(page, cdp)
      results.push({ page: target.key, size: size.key, trip, where: 'left', routed, ...left })
      log(`${target.key} ${size.key} trip ${trip} left: heap ${left.heapMB} MB, contexts ${left.heldContexts} held (${left.heldCardMB} MB) before a collection, ${left.contextsAlive} alive after, of ${left.contextsMade}, ${left.buffers} buffers, ${left.textures} textures, card ${left.cardMB} MB, ${left.workers} workers, listeners ${left.listeners.window}+${left.listeners.document}, ${left.frames} frames asked in 2 s`)
    }
    // And what gathers while the reader stays: the year changed back and forth on the map, and map life off and on.
    if (target.key === 'explore' && years > 0) {
      await go(page, target.path)
      await fill(page, target)
      const start = await counts(page, cdp)
      results.push({ page: target.key, size: size.key, trip: 0, where: 'years: start', ...start })
      const set = (query) => page.evaluate((q) => window.next?.router?.replace('/explore?' + q), query)
      for (let i = 1; i <= years; i++) {
        for (const query of ['at=fixed&year=1952', 'at=fixed&year=1926', 'at=fixed&life=0', 'at=fixed']) {
          await set(query)
          await sleep(1800)
        }
        await sleep(1500)
        const now = await counts(page, cdp)
        results.push({ page: target.key, size: size.key, trip: i, where: 'years', ...now })
        log(`${target.key} ${size.key} years ${i}: heap ${now.heapMB} MB, ${now.buffers} buffers, ${now.textures} textures, ${now.programs} programs, card ${now.cardMB} MB, listeners ${now.listeners.window}+${now.listeners.document}`)
      }
    }
    await context.close()
  }
}
await browser.close()

const head = ['page', 'size', 'where', 'trip', 'heapMB', 'contextsMade', 'heldContexts', 'heldCardMB', 'contextsAlive', 'buffers', 'textures', 'framebuffers', 'renderbuffers', 'programs', 'vertexArrays', 'cardMB', 'workers', 'frames']
const cell = (r, k) => (r[k] ?? '')
const table = ['| ' + [...head, 'listeners'].join(' | ') + ' |', '|' + [...head, 'listeners'].map(() => '---').join('|') + '|', ...results.map((r) => '| ' + [...head.map((k) => cell(r, k)), `${r.listeners.window}+${r.listeners.document}`].join(' | ') + ' |')].join('\n')
writeFileSync(join(out, 'results.json'), JSON.stringify({ label, base, trips, years, settle, results, warnings }, null, 2))
writeFileSync(join(out, 'results.md'), `# ${label}\n\nCounts after a collection. Megabytes on the card are reckoned from what was sent, not read from one.\n\n${table}\n\n${warnings.length ? 'Console warnings about WebGL:\n\n' + warnings.map((w) => `- ${w.page} ${w.size}: ${w.text}`).join('\n') : 'No console warning about WebGL.'}\n`)
console.log('\n' + table)
if (warnings.length) console.log('\nWebGL warnings:\n' + warnings.map((w) => `  ${w.page} ${w.size}: ${w.text}`).join('\n'))
log('written to', out)
