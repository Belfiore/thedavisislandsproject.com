// Measures the atlas on /explore and /village in a production build. Not a test: it records what
// each fixed view (scripts/atlas-bookmarks.mjs) costs and writes the figures down, for comparing
// one version of the scene with another.
//
//   npm run build && npm run start -- --port 3131      (in another shell)
//   SOFTWARE_GL=1 node scripts/profile-atlas.mjs --label after
//   (CHROME_CHANNEL=chrome, or CHROME_PATH=<the program>, if Playwright's own Chromium build is not installed)
//
// Options: --url (default http://127.0.0.1:3131), --out (default .local/atlas-profile), --label,
// --bookmarks a,b and --sizes desktop,phone (default all), --query (more of the address, for
// every view), --stages load,still,pan (default all three), --cpu (a CPU profile of the pan, with
// the functions that took longest; --maps <.next> names them from the build's source maps),
// --no-trace, --headed, --skip offscreen,instanced,plain (leaves those kinds of draw call out, to
// find what a frame's time goes on; the frame is then not the real picture).
//
// The probe is outside the page: it wraps the WebGL calls the scene makes, so the same script
// measures any commit, including ones that knew nothing of it.
//
//   load   the address is opened fresh. Time to the first frame the card has finished, and to the
//          view at rest (no frame for 1.5 s, with reduced motion so the water lies still).
//   still  ten frames of the view as it stands, each asked for by flipping the reduced-motion
//          setting (the scene redraws once, shadows and all, on that change). The card's time is
//          from the frame's first command to the fence after its last being signalled. The draw
//          calls, triangles, programs, textures and an estimate of the card's memory are read here.
//   pan    scripted drags across the view, three notches of zoom out and in, and drags back, with
//          real pointer events. The time between drawn frames, the frames drawn, the longest
//          stretch of script on the main thread (from a Chrome trace), and the time to come to rest.
//
// The scene holds a slow machine to one frame at a time and gives it plainer trees and no street
// shading. To measure the picture a quick machine is given, on this machine, run it against a
// build that does not fall back: this branch with `--query atlaslevel=0`, or the base commit with
// docs/pull-requests/atlas-fidelity/base-full.patch applied.
//
// This machine has no graphics card: WebGL is drawn on the processor by SwiftShader, so frame
// times are not those of a real device. Figures relative to the same view on another commit carry
// over; absolute frame rates do not.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { address, bookmarks, sizes } from './atlas-bookmarks.mjs'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const base = flag('url', process.env.TEST_URL ?? 'http://127.0.0.1:3131')
const label = flag('label', (process.env.SOFTWARE_GL ? 'swgl-' : 'default-') + Date.now())
const out = join(flag('out', '.local/atlas-profile'), label)
const stages = new Set(String(flag('stages', 'load,still,pan')).split(','))
const query = flag('query', '')
const onlyViews = flag('bookmarks', '')
const onlySizes = flag('sizes', '')
const cpu = !!flag('cpu', false)
const tracing = !flag('no-trace', false)
// Where the build's source maps are, for naming the functions in a CPU profile.
const maps = flag('maps', '')
// Kinds of draw call to leave out, for finding where a frame's time goes: offscreen,instanced,plain.
const skipping = flag('skip', '')
mkdirSync(out, { recursive: true })

const require = createRequire(import.meta.url)
// The source maps read so far, by file.
const consumers = new Map()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

/** Runs in the page before any of its scripts. */
function probe() {
  const P = (window.__atlasProbe = {
    frames: [],
    tasks: [],
    live: { programs: 0, textures: 0, buffers: 0, renderbuffers: 0 },
    bytes: { textures: 0, buffers: 0, renderbuffers: 0 },
    made: { programs: 0, textures: 0, buffers: 0 },
    canvas: undefined,
    mark: (name) => P.frames.push({ mark: name, t: performance.now() }),
  })
  const proto = WebGL2RenderingContext.prototype
  /** The frame being drawn: opened by a display-frame callback, or by a draw outside one. */
  let cur
  let target = null
  const open = (start, inside) => (cur = { start, inside, draws: 0, tris: 0, off: 0, gl: undefined, list: [] })
  // For finding what a frame's time goes on: kinds of draw call left out ("offscreen": the shadow
  // and shading passes; "instanced": trees, piles and the like; "plain": the rest).
  const skip = new Set(String(window.__atlasSkip ?? '').split(',').filter(Boolean))
  function close() {
    const f = cur
    cur = undefined
    if (!f || !f.draws) return
    const js = performance.now() - f.start
    const frame = { t: f.start, js, draws: f.draws, tris: Math.round(f.tris), off: f.off }
    P.lastList = f.list
    if (f.off) P.lastFreshList = f.list
    P.frames.push(frame)
    const gl = f.gl
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!sync) return
    gl.flush()
    const poll = () => {
      if (gl.isContextLost()) return
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - f.start < 60000) return setTimeout(poll, 2)
      frame.gpu = performance.now() - f.start
      gl.deleteSync(sync)
    }
    setTimeout(poll, 0)
  }
  const count = (gl, mode, n, copies, instanced = false) => {
    if (!cur) {
      // A frame drawn outside a display-frame callback (the scene redraws at once on a resize).
      open(performance.now(), false)
      Promise.resolve().then(close)
    }
    cur.gl = gl
    cur.draws++
    if (target) cur.off++
    const each = mode === gl.TRIANGLES ? n / 3 : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, n - 2) : 0
    cur.tris += each * copies
    // Each draw: triangles in one copy, copies (0 when not instanced), and whether it was off screen.
    if (cur.list.length < 600) cur.list.push([Math.round(each), instanced ? copies : 0, target ? 1 : 0])
    P.canvas = gl.canvas
    return (target && skip.has('offscreen')) || (instanced && skip.has('instanced')) || (!instanced && !target && skip.has('plain'))
  }
  const wrap = (name, before) => {
    const original = proto[name]
    if (!original) return
    proto[name] = function (...args) {
      if (before.call(this, ...args) === true) return
      return original.apply(this, args)
    }
  }
  wrap('drawArrays', function (mode, first, n) { return count(this, mode, n, 1) })
  wrap('drawElements', function (mode, n) { return count(this, mode, n, 1) })
  wrap('drawRangeElements', function (mode, a, b, n) { return count(this, mode, n, 1) })
  wrap('drawArraysInstanced', function (mode, first, n, copies) { return count(this, mode, n, copies, true) })
  wrap('drawElementsInstanced', function (mode, n, type, offset, copies) { return count(this, mode, n, copies, true) })
  wrap('bindFramebuffer', function (where, fb) { if (where !== this.READ_FRAMEBUFFER) target = fb })
  // The many-draws-in-one calls BatchedMesh uses come from an extension object.
  const extension = proto.getExtension
  proto.getExtension = function (name) {
    const ext = extension.call(this, name)
    if (ext && name === 'WEBGL_multi_draw' && !ext.__probed) {
      ext.__probed = true
      const gl = this
      const sum = (list, at, n) => { let s = 0; for (let i = 0; i < n; i++) s += list[at + i]; return s }
      for (const [fn, counts, n] of [['multiDrawElementsWEBGL', 1, 5], ['multiDrawArraysWEBGL', 3, 5]]) {
        const original = ext[fn]
        ext[fn] = function (...args) {
          count(gl, args[0], sum(args[counts], args[counts + 1], args[n]), 1)
          return original.apply(this, args)
        }
      }
    }
    return ext
  }
  // What is alive on the card, and roughly how much room it takes.
  const texel = (gl, format) => {
    switch (format) {
      case gl.R8: case gl.LUMINANCE: case gl.ALPHA: case gl.RED: return 1
      case gl.RG8: case gl.RG: case gl.DEPTH_COMPONENT16: case gl.R16F: return 2
      case gl.RGBA16F: return 8
      case gl.RGBA32F: return 16
      default: return 4
    }
  }
  const tally = (kind, create, remove) => {
    const made = proto[create], gone = proto[remove]
    proto[create] = function (...a) {
      const o = made.apply(this, a)
      if (o) { P.live[kind]++; if (P.made[kind] !== undefined) P.made[kind]++ }
      return o
    }
    proto[remove] = function (o) {
      if (o && !o.__gone) { o.__gone = true; P.live[kind]--; if (o.__bytes) P.bytes[kind] -= o.__bytes }
      return gone.call(this, o)
    }
  }
  tally('programs', 'createProgram', 'deleteProgram')
  tally('textures', 'createTexture', 'deleteTexture')
  tally('buffers', 'createBuffer', 'deleteBuffer')
  tally('renderbuffers', 'createRenderbuffer', 'deleteRenderbuffer')
  const set = (kind, o, bytes) => {
    if (!o) return
    P.bytes[kind] += bytes - (o.__bytes ?? 0)
    o.__bytes = bytes
  }
  const buffers = new Map()
  wrap('bindBuffer', function (where, b) { buffers.set(where, b) })
  wrap('bufferData', function (where, data) { set('buffers', buffers.get(where), typeof data === 'number' ? data : (data?.byteLength ?? 0)) })
  let unit = 0
  const textures = new Map()
  wrap('activeTexture', function (u) { unit = u })
  wrap('bindTexture', function (where, t) { textures.set(unit + ':' + where, t) })
  const level = (gl, where, lod, bytes) => {
    const face = where >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && where <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
    const t = textures.get(unit + ':' + (face ? gl.TEXTURE_CUBE_MAP : where))
    if (!t) return
    t.__levels ??= {}
    t.__levels[where + ':' + lod] = bytes
    set('textures', t, Object.values(t.__levels).reduce((n, b) => n + b, 0) * (t.__mips ? 4 / 3 : 1))
  }
  wrap('texImage2D', function (where, lod, format, a, b, c) {
    const [w, h] = arguments.length >= 9 ? [a, b] : [c?.width ?? c?.videoWidth ?? 0, c?.height ?? c?.videoHeight ?? 0]
    level(this, where, lod, w * h * texel(this, format))
  })
  wrap('texStorage2D', function (where, levels, format, w, h) {
    level(this, where, 0, w * h * texel(this, format) * (levels > 1 ? 4 / 3 : 1))
  })
  wrap('texImage3D', function (where, lod, format, w, h, d) { level(this, where, lod, w * h * d * texel(this, format)) })
  wrap('texStorage3D', function (where, levels, format, w, h, d) { level(this, where, 0, w * h * d * texel(this, format)) })
  wrap('compressedTexImage2D', function (where, lod, format, w, h, border, data) { level(this, where, lod, data?.byteLength ?? 0) })
  wrap('generateMipmap', function (where) {
    const t = textures.get(unit + ':' + where)
    if (t && !t.__mips) { t.__mips = true; set('textures', t, (t.__bytes ?? 0) * 4 / 3) }
  })
  let renderbuffer = null
  wrap('bindRenderbuffer', function (where, r) { renderbuffer = r })
  wrap('renderbufferStorage', function (where, format, w, h) { set('renderbuffers', renderbuffer, w * h * texel(this, format)) })
  wrap('renderbufferStorageMultisample', function (where, samples, format, w, h) { set('renderbuffers', renderbuffer, w * h * texel(this, format) * Math.max(1, samples)) })
  // Display frames: each callback is a task of the main thread, and the one that draws is a frame.
  const raf = window.requestAnimationFrame
  window.requestAnimationFrame = (step) =>
    raf.call(window, (now) => {
      if (cur) close()
      const start = performance.now()
      open(start, true)
      try {
        step(now)
      } finally {
        const took = performance.now() - start
        if (took > 4) P.tasks.push({ t: start, ms: took, frame: !!cur?.draws })
        close()
      }
    })
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.tasks.push({ t: e.startTime, ms: e.duration, long: true })
    }).observe({ entryTypes: ['longtask'] })
  } catch {}
}

const args = ['--enable-unsafe-swiftshader', '--enable-precise-memory-info']
if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
const browser = await chromium.launch({ args, channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_PATH || undefined, headless: !flag('headed', false) })

const stats = (list) => {
  const v = list.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return { n: 0 }
  const at = (q) => v[Math.min(v.length - 1, Math.floor(q * v.length))]
  const r = (x) => Math.round(x * 10) / 10
  return { n: v.length, median: r(at(0.5)), p90: r(at(0.9)), max: r(v[v.length - 1]), mean: r(v.reduce((s, x) => s + x, 0) / v.length) }
}
const frames = (page) => page.evaluate(() => window.__atlasProbe.frames.slice())
/** Waits until no frame has been drawn, and none is unfinished, for `quiet` ms. */
async function rest(page, quiet = 1500, limit = 120000) {
  const began = Date.now()
  for (;;) {
    const idle = await page.evaluate(() => {
      const f = window.__atlasProbe.frames.filter((x) => !x.mark)
      const last = f[f.length - 1]
      if (!last) return -1
      if (f.some((x) => x.gpu === undefined)) return 0
      return performance.now() - (last.t + (last.gpu ?? 0))
    })
    if (idle >= quiet) return true
    if (Date.now() - began > limit) return false
    await sleep(100)
  }
}
/** The frames drawn since a mark, once each is finished. */
async function since(page, name) {
  await rest(page, 300, 60000)
  const all = await frames(page)
  const at = all.findLastIndex((f) => f.mark === name)
  return all.slice(at + 1).filter((f) => !f.mark)
}
const summary = (list) => ({
  frames: list.length,
  gpu: stats(list.map((f) => f.gpu)),
  js: stats(list.map((f) => f.js)),
  draws: stats(list.map((f) => f.draws)),
  triangles: stats(list.map((f) => f.tris)),
  offscreenDraws: stats(list.map((f) => f.off)),
})
/** Redraws the view `n` times by flipping reduced motion, and returns the frames drawn. */
async function still(page, n) {
  await page.evaluate(() => window.__atlasProbe.mark('still'))
  for (let i = 0; i < n; i++) {
    // Each change of the setting is one fresh frame. Under "reduce" the water lies still, so no
    // other frame follows; the frames of moving water drawn in between are told apart by having
    // no shadow pass (no draws off screen on the map).
    const before = (await frames(page)).length
    await page.emulateMedia({ reducedMotion: i % 2 ? 'reduce' : 'no-preference' })
    // The first frame after the change, finished. Under "no-preference" the water may go on moving.
    await page.waitForFunction((n) => window.__atlasProbe.frames[n]?.gpu !== undefined, before, { timeout: 60000, polling: 30 }).catch(() => {})
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return since(page, 'still')
}

const results = []
const chunks = {}
for (const size of sizes.filter((s) => !onlySizes || String(onlySizes).split(',').includes(s.key))) {
  for (const view of bookmarks.filter((b) => !onlyViews || String(onlyViews).split(',').includes(b.key))) {
    const result = { view: view.key, size: size.key, address: address('', view, query) }
    {
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: size.scale,
        hasTouch: !!size.touch,
        isMobile: !!size.touch,
        reducedMotion: 'reduce',
      })
      if (skipping) await context.addInitScript((kinds) => (window.__atlasSkip = kinds), skipping)
      await context.addInitScript(probe)
      const page = await context.newPage()
      const scripts = []
      page.on('response', async (response) => {
        const url = response.url()
        if (!/\/_next\/static\/.*\.js(\?|$)/.test(url)) return
        try {
          const body = await response.body()
          scripts.push({ url: url.replace(base, ''), raw: body.length, gzip: gzipSync(body).length, three: body.includes('WebGLRenderer') || body.includes('shadowMap') })
        } catch {}
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e)))
      const began = Date.now()
      await page.goto(address(base, view, query), { waitUntil: 'commit' })
      await page.locator('canvas').first().waitFor({ state: 'attached', timeout: 120000 })
      // The first frame, as the card finishes it.
      await page.waitForFunction(() => window.__atlasProbe?.frames.some((f) => f.gpu !== undefined), null, { timeout: 180000, polling: 50 })
      const settled = await rest(page)
      const loaded = await frames(page)
      const first = loaded.find((f) => !f.mark)
      const last = loaded.filter((f) => !f.mark).at(-1)
      {
        result.load = {
          firstFrame: Math.round(first.t + first.gpu),
          firstFrameJs: Math.round(first.js),
          atRest: Math.round(last.t + last.gpu),
          framesToRest: loaded.filter((f) => !f.mark).length,
          settled,
          wall: Date.now() - began,
        }
        const tasks = await page.evaluate(() => window.__atlasProbe.tasks.slice())
        result.load.longestTask = Math.round(Math.max(0, ...tasks.map((t) => t.ms)))
        result.scripts = { count: scripts.length, raw: scripts.reduce((n, s) => n + s.raw, 0), gzip: scripts.reduce((n, s) => n + s.gzip, 0), scene: scripts.filter((s) => s.three).map((s) => ({ raw: s.raw, gzip: s.gzip })) }
        for (const s of scripts) chunks[s.url] = s
      }
      if (stages.has('still')) {
        const drawn = await still(page, 10)
        // On the map a fresh frame draws its shadows off screen first; a frame of moving water does not.
        const fresh = drawn.filter((f) => f.off > 0 || view.key === 'past')
        result.still = { fresh: summary(fresh.length ? fresh : drawn), flow: summary(drawn.filter((f) => f.off === 0)), all: summary(drawn) }
        // The last fresh frame draw by draw, largest first: [triangles in one copy, copies, off screen, times].
        const tally = new Map()
        for (const d of await page.evaluate(() => window.__atlasProbe.lastFreshList ?? window.__atlasProbe.lastList ?? [])) tally.set(d.join(), (tally.get(d.join()) ?? 0) + 1)
        result.draws = [...tally].map(([k, times]) => [...k.split(',').map(Number), times]).sort((a, b) => b[0] * Math.max(1, b[1]) * b[3] - a[0] * Math.max(1, a[1]) * a[3]).slice(0, 60)
        {
          result.card = await page.evaluate(() => {
            const P = window.__atlasProbe
            const c = P.canvas
            const gl = c?.getContext('webgl2')
            const samples = gl?.getContextAttributes()?.antialias ? 4 : 1
            // The canvas itself: colour and depth, at each sample, and the resolved colour.
            const back = c ? c.width * c.height * (4 * samples + 4 * samples + (samples > 1 ? 4 : 0)) : 0
            const mb = (n) => Math.round((n / 1048576) * 10) / 10
            return {
              programs: P.live.programs,
              textures: P.live.textures,
              buffers: P.live.buffers,
              canvas: c ? [c.width, c.height] : undefined,
              memory: { textures: mb(P.bytes.textures), buffers: mb(P.bytes.buffers), renderbuffers: mb(P.bytes.renderbuffers), canvas: mb(back), total: mb(P.bytes.textures + P.bytes.buffers + P.bytes.renderbuffers + back) },
              heap: performance.memory ? mb(performance.memory.usedJSHeapSize) : undefined,
            }
          })
        }
      }
      if (stages.has('pan')) {
        const box = await page.locator('canvas').first().boundingBox()
        const cx = box.x + box.width / 2,
          cy = box.y + box.height / 2
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await sleep(600)
        const client = cpu ? await context.newCDPSession(page) : undefined
        if (client) {
          await client.send('Profiler.enable')
          await client.send('Profiler.setSamplingInterval', { interval: 200 })
          await client.send('Profiler.start')
        }
        await page.evaluate(() => {
          window.__atlasProbe.tasks.length = 0
          window.__atlasProbe.mark('pan')
        })
        if (tracing) await browser.startTracing(page, { categories: ['devtools.timeline', 'v8', '__metadata'] })
        const start = Date.now()
        // Four drags one way, each a third of the view across in ten steps; three notches of zoom
        // out and in again about the middle; then four drags back. At the Village's zoom that is
        // some 200 m of ground each way, so the view crosses ground it has not shown.
        const reach = Math.min(box.width, box.height) * 0.36
        const drag = async (way) => {
          await page.mouse.move(cx + (way * reach) / 2, cy + (way * reach) / 4)
          await page.mouse.down()
          for (let i = 1; i <= 10; i++) {
            await page.mouse.move(cx + way * (reach / 2 - (reach * i) / 10), cy + way * (reach / 4 - (reach * i) / 20))
            await sleep(80)
          }
          await page.mouse.up()
          await sleep(250)
        }
        for (let i = 0; i < 4; i++) await drag(1)
        await page.mouse.move(cx, cy)
        for (const way of [1, 1, 1, -1, -1, -1]) {
          await page.mouse.wheel(0, way * 240)
          await sleep(350)
        }
        for (let i = 0; i < 4; i++) await drag(-1)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await rest(page, 1200, 120000)
        const took = Date.now() - start
        const script = tracing ? slices(JSON.parse((await browser.stopTracing()).toString('utf8'))) : undefined
        const drawn = await since(page, 'pan')
        const tasks = await page.evaluate(() => window.__atlasProbe.tasks.slice())
        const gaps = drawn.slice(1).map((f, i) => f.t - drawn[i].t)
        result.pan = {
          ...summary(drawn),
          betweenFrames: stats(gaps),
          seconds: Math.round(took / 100) / 10,
          // The longest stretch of the page's own script on the main thread, from Chrome's trace.
          longestScript: script?.longest,
          scriptOver50: script?.over50,
          script: script?.top,
          // The browser's own "long tasks". On a machine with no graphics card each frame is read
          // back to the processor inside the page's task, so these follow the card's frame time.
          longestTask: Math.round(Math.max(0, ...tasks.filter((t) => t.long).map((t) => t.ms)) * 10) / 10,
          longestFrameScript: Math.round(Math.max(0, ...tasks.filter((t) => t.frame).map((t) => t.ms)) * 10) / 10,
        }
        if (client) {
          const { profile } = await client.send('Profiler.stop')
          writeFileSync(join(out, `${view.key}-${size.key}.cpuprofile`), JSON.stringify(profile))
          result.pan.hot = hottest(profile)
        }
      }
      if (errors.length) result.errors = errors.slice(0, 5)
      await context.close()
    }
    results.push(result)
    writeFileSync(join(out, 'results.json'), JSON.stringify({ label, base, query, software: !!process.env.SOFTWARE_GL, at: new Date().toISOString(), results, chunks }, null, 1))
    const s = result.still?.fresh,
      p = result.pan
    log(
      `${view.key}/${size.key}`,
      result.load ? `first ${result.load.firstFrame} ms, rest ${result.load.atRest} ms` : '',
      s ? `| still gpu ${s.gpu.median} ms, ${s.draws.median} draws, ${s.triangles.median} tris` : '',
      p ? `| pan ${p.frames} frames, gap ${p.betweenFrames.median} ms, longest script ${p.longestScript} ms` : '',
    )
  }
}
await browser.close()
log('written to', join(out, 'results.json'))

/**
 * The stretches of script on the page's main thread in a Chrome trace: callbacks, timers, events,
 * microtasks and collections, outermost only. Waiting for the card is not script and is not here.
 */
function slices(trace) {
  const events = trace.traceEvents ?? trace
  const main = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => e.pid + ':' + e.tid))
  const kinds = new Set(['FunctionCall', 'FireAnimationFrame', 'TimerFire', 'FireIdleCallback', 'EventDispatch', 'RunMicrotasks', 'EvaluateScript', 'MajorGC', 'MinorGC', 'V8.GC_MARK_COMPACTOR', 'v8.callFunction'])
  const script = events.filter((e) => e.ph === 'X' && kinds.has(e.name) && main.has(e.pid + ':' + e.tid)).sort((a, b) => a.ts - b.ts || b.dur - a.dur)
  const outer = []
  let end = -Infinity
  for (const e of script) {
    if (e.ts + e.dur <= end) continue
    outer.push(e)
    end = e.ts + e.dur
  }
  const ms = (e) => Math.round(e.dur / 100) / 10
  const origin = outer[0]?.ts ?? 0
  const what = (e) => {
    const d = e.args?.data ?? {}
    const named = d.url ? original(d.url, d.lineNumber ?? 0, d.columnNumber ?? 0) : undefined
    return [e.name, d.type ?? d.functionName ?? '', named ?? ''].filter(Boolean).join(' ')
  }
  const sorted = outer.slice().sort((a, b) => b.dur - a.dur)
  return {
    longest: sorted.length ? ms(sorted[0]) : 0,
    over50: outer.filter((e) => e.dur > 50000).length,
    total: Math.round(outer.reduce((n, e) => n + e.dur, 0) / 1000),
    top: sorted.slice(0, 8).filter((e) => e.dur > 8000).map((e) => ({ at: Math.round((e.ts - origin) / 1000), ms: ms(e), what: what(e) })),
  }
}
/** The functions with the most time of their own in a CPU profile, named from source maps where there are any. */
function hottest(profile) {
  const own = new Map()
  const byId = new Map(profile.nodes.map((n) => [n.id, n]))
  const deltas = profile.timeDeltas ?? []
  profile.samples.forEach((id, i) => {
    const n = byId.get(id)
    if (!n) return
    const f = n.callFrame
    const key = `${f.functionName || '(anonymous)'}|${f.url}|${f.lineNumber}|${f.columnNumber}`
    own.set(key, (own.get(key) ?? 0) + (deltas[i] ?? 0) / 1000)
  })
  const total = [...own.values()].reduce((n, v) => n + v, 0)
  const named = [...own]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([key, ms]) => {
      const [name, url, line, column] = key.split('|')
      return { name: original(url, Number(line), Number(column)) ?? name, where: url ? url.replace(/^.*\/_next\//, '') + ':' + line + ':' + column : '', ms: Math.round(ms) }
    })
  return { total: Math.round(total), top: named.filter((n) => n.ms >= 5) }
}
function original(url, line, column) {
  if (!maps || !url.includes('/_next/')) return
  const file = join(maps, url.replace(/^.*\/_next\//, '').split('?')[0] + '.map')
  if (!consumers.has(file)) {
    let consumer
    if (existsSync(file)) {
      try {
        const { SourceMapConsumer } = require('source-map-js')
        consumer = new SourceMapConsumer(JSON.parse(readFileSync(file, 'utf8')))
      } catch {}
    }
    consumers.set(file, consumer)
  }
  const at = consumers.get(file)?.originalPositionFor({ line: line + 1, column })
  return at?.source ? `${at.name ?? ''} ${at.source.replace(/^.*?\/(src|node_modules)\//, '$1/')}:${at.line}` : undefined
}
