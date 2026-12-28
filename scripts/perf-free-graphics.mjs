// What the map and the storm replay cost in our own code, with the graphics card taken out of the
// sum. Not a test, and not a frame rate anyone will see: a way to find the lag that is ours.
//
// This machine has no graphics card, so every earlier figure for the scene was the processor
// drawing triangles. Here the page is told its card is an Apple M2 (so the scene chooses what it
// would on a good laptop) and every WebGL draw call is made a no-op that only counts. Whatever
// lag is left comes from script: building geometry, choosing plants, uploads, timers, page layout.
// A view that cannot hold 60 frames a second here cannot hold it anywhere.
//
//   npm run build && npm run start -- --port 3131      (in another shell)
//   node scripts/perf-free-graphics.mjs --label after
//
// Options: --url (default http://127.0.0.1:3131), --out (default .local/perf-free), --label,
// --views overview,village,walk,marina,residential,past,storm (default all), --sizes desktop,phone
// (default desktop), --query (more of the address), --real (draw for real: the processor's
// timings, for ordering the parts of a frame by cost), --frames (every gap over 25 ms and the frames
// on either side of it; with --perf, what their script was spent on), --slow <ms> (a card that takes that long
// over each frame: the page is held that long after every drawn frame, as a slow card holds it),
// --card "<name>" (another renderer name), --at <time> (default 2026-12-19T15:00, Tampa time:
// a fixed afternoon, so the light and what moves are the same every run), --seconds <n> for each
// stage (default 5), --perf (adds perf=1, to exercise the overlay as well, and prints the parts of
// a frame that took longest), --profile (samples the processor through each stage and prints the
// functions the time went to, with the text of each from the built script: for finding a hitch).
//
// The probe is outside the page (an init script), so the same script measures any commit.
// A stage's figures are of the frames in which something was drawn:
//
//   fps      drawn frames a second          p95, worst   the gap between two drawn frames, ms
//   script   the page's script inside the display's frame callbacks, ms (mean and worst)
//   draws, triangles   to a drawn frame     upload   the most sent to the card in one frame, MB
//   task     the longest stretch of script on the main thread, ms
//   rests    long gaps before which the page had asked for no frame (they are counted all the same)
//   shadowed the share of drawn frames that also drew into a buffer off the screen (the shadow map again), percent
//   input, inputP95, inputWorst   how long a move of the pointer or a notch of the wheel waited for its picture, ms:
//            from the browser's time for the event to the end of the script of the next drawn frame
//
// At desktop size a map view is rested, dragged, zoomed with the wheel and turned. On a phone it is rested, dragged
// with one finger and pinched with two: in twice and out twice (a close view out first).
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { address, bookmarks, sizes } from './atlas-bookmarks.mjs'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const base = flag('url', process.env.TEST_URL ?? 'http://127.0.0.1:3131')
const label = String(flag('label', 'run-' + Date.now()))
const out = join(String(flag('out', '.local/perf-free')), label)
const onlyViews = String(flag('views', ''))
const onlySizes = String(flag('sizes', 'desktop'))
const more = String(flag('query', '') === true ? '' : flag('query', ''))
const real = !!flag('real', false)
const slow = Number(flag('slow', 0)) || 0
const card = String(flag('card', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)'))
const at = String(flag('at', '2026-12-19T15:00'))
const seconds = Number(flag('seconds', 5))
const perf = !!flag('perf', false)
const profile = !!flag('profile', false)
const slowFrames = !!flag('frames', false)
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

/** Runs in the page before any of its scripts. */
function probe(o) {
  const P = (window.__free = { frames: [], tasks: [], marks: [], o })
  const proto = WebGL2RenderingContext.prototype
  let cur
  const frame = (t) => {
    if (cur && cur.t === t) return cur
    cur = { t, at: performance.now(), script: 0, draws: 0, tris: 0, off: 0, upload: 0, uploads: 0 }
    P.frames.push(cur)
    if (P.frames.length > 40000) P.frames.splice(0, 10000)
    return cur
  }
  /** Work outside a display frame's callbacks (a resize, a timer) is counted to a frame of its own. */
  const loose = () => cur ?? frame(-1)
  const trisOf = (mode, count) => (mode === 4 ? count / 3 : mode === 5 || mode === 6 ? Math.max(0, count - 2) : 0)
  const real = {}
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'getParameter', 'bindFramebuffer']) real[name] = proto[name]
  const bound = new WeakMap()
  proto.bindFramebuffer = function (target, fb) {
    if (target !== 0x8ca8) bound.set(this, fb)
    return real.bindFramebuffer.call(this, target, fb)
  }
  const count = (gl, mode, n, instances) => {
    const f = loose()
    f.draws++
    f.tris += trisOf(mode, n) * instances
    if (bound.get(gl)) f.off++
  }
  proto.drawArrays = function (mode, first, n) {
    count(this, mode, n, 1)
    if (!o.free) real.drawArrays.call(this, mode, first, n)
  }
  proto.drawElements = function (mode, n, type, offset) {
    count(this, mode, n, 1)
    if (!o.free) real.drawElements.call(this, mode, n, type, offset)
  }
  proto.drawRangeElements = function (mode, a, b, n, type, offset) {
    count(this, mode, n, 1)
    if (!o.free) real.drawRangeElements.call(this, mode, a, b, n, type, offset)
  }
  proto.drawArraysInstanced = function (mode, first, n, instances) {
    count(this, mode, n, instances)
    if (!o.free) real.drawArraysInstanced.call(this, mode, first, n, instances)
  }
  proto.drawElementsInstanced = function (mode, n, type, offset, instances) {
    count(this, mode, n, instances)
    if (!o.free) real.drawElementsInstanced.call(this, mode, n, type, offset, instances)
  }
  if (o.free) {
    // Clearing and copying whole buffers is the card's work too.
    proto.clear = function () {}
    proto.blitFramebuffer = function () {}
    // And so is copying the picture into a texture: the map does it for a moving picture drawn with fewer pixels (src/atlas/fewer.ts).
    proto.copyTexSubImage2D = function () {}
  }
  if (o.card)
    proto.getParameter = function (name) {
      if (name === 0x9246) return o.card
      if (name === 0x9245) return 'Google Inc. (Apple)'
      return real.getParameter.call(this, name)
    }
  const bytesOf = (a) => {
    for (const v of a) if (v && typeof v === 'object' && 'byteLength' in v) return v.byteLength
    for (const v of a) if (v && typeof v === 'object' && 'width' in v) return v.width * v.height * 4
    return typeof a[1] === 'number' && a.length <= 3 ? a[1] : 0
  }
  for (const name of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D']) {
    const was = proto[name]
    proto[name] = function (...a) {
      const f = loose()
      const bytes = bytesOf(a)
      f.upload += bytes
      f.uploads++
      // The largest thing sent in the frame, by name and size: a texture says its width and height.
      if (bytes > (f.big?.[0] ?? 0)) {
        const image = a.find((v) => v && typeof v === 'object' && 'width' in v)
        f.big = [bytes, name + (image ? ` ${image.width}x${image.height}` : name.startsWith('tex') ? ` ${a.slice(1, 6).filter((v) => typeof v === 'number').join(',')}` : '')]
      }
      return was.apply(this, a)
    }
  }
  const raf = window.requestAnimationFrame.bind(window)
  // A page that has nothing to draw asks for no frame until it has. So does one that draws on a timer and not on the display's
  // frames, and the two cannot be told apart from here: each such time is kept (`rests`) and reported, and every gap is counted.
  let waiting = 0,
    ended = 0
  P.rests = []
  window.requestAnimationFrame = (step) => {
    const now = performance.now()
    if (!waiting && ended && now - ended > 12) {
      P.rests.push([ended, now])
      if (P.rests.length > 4000) P.rests.splice(0, 1000)
    }
    waiting++
    return raf((t) => {
      waiting--
      const f = frame(t)
      const from = performance.now(),
        drawn = f.draws
      try {
        step(t)
      } finally {
        f.script += performance.now() - from
        // A slow card: the page waits on it after each frame it draws.
        if (o.slow && f.draws > drawn) {
          const until = performance.now() + o.slow
          while (performance.now() < until);
        }
        ended = performance.now()
      }
    })
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) P.tasks.push([e.startTime, e.duration])
    }).observe({ entryTypes: ['longtask'] })
  } catch {}
  // Every move of a pointer and every notch of a wheel: when the browser made the event, and when the page was given it.
  // The time from the first to the end of the next drawn frame is what a hand waits for the map to answer (`figures`).
  P.inputs = []
  const felt = (e) => {
    P.inputs.push([e.timeStamp, performance.now()])
    if (P.inputs.length > 20000) P.inputs.splice(0, 5000)
  }
  for (const type of ['pointermove', 'wheel']) window.addEventListener(type, felt, { capture: true, passive: true })
}

/** The figures of the drawn frames between two instants of the page's clock. */
/**
 * Whether the page rested between two drawn frames by its own choice: it asked for no frame for a while (`rests`), or ran
 * one in which it had nothing to draw and little to do, and neither the frame before nor a long task kept it. Such a gap
 * is counted like any other, for a page that draws on a timer rests between every two frames and would be let off all of
 * them; how many there were is reported beside the figures (`rests`), and each is marked in the list of long gaps.
 */
const restedIn = ({ frames, tasks, rests = [] }) => (a, b) =>
  b.t - a.t > 25 &&
  (rests.some(([r0, r1]) => r0 >= a.at && r1 <= b.at + 1) || frames.some((f) => f.at > a.at && f.at < b.at && f.draws === 0 && f.t >= 0 && f.script < 6)) &&
  a.script < 12 &&
  !tasks.some(([s0, d]) => s0 + d > a.at && s0 < b.at)
function figures(snap, from, to) {
  const { frames, tasks } = snap
  const drawn = frames.filter((f) => f.at >= from && f.at <= to && f.draws > 0 && f.t >= 0)
  const rested = restedIn(snap)
  const pairs = drawn.slice(1).map((f, i) => [drawn[i], f])
  const gaps = pairs.map(([a, b]) => b.t - a.t).sort((a, b) => a - b)
  const span = gaps.reduce((n, g) => n + g, 0)
  const mean = (list) => (list.length ? list.reduce((n, v) => n + v, 0) / list.length : 0)
  const r = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d
  const all = frames.filter((f) => f.at >= from && f.at <= to)
  // How long a move of the hand waits for its picture: from the browser's own time for the event to the end of the script
  // of the first frame drawn after the page was given it. A frame at sixty a second answers within 17 ms or so.
  const waits = []
  let next = 0
  for (const [made, given] of (snap.inputs ?? []).filter(([, given]) => given >= from && given <= to)) {
    while (next < drawn.length && drawn[next].at < given) next++
    if (next < drawn.length) waits.push(drawn[next].at + drawn[next].script - made)
  }
  waits.sort((a, b) => a - b)
  return {
    input: waits.length ? r(waits[Math.floor(waits.length / 2)]) : '',
    inputP95: waits.length ? r(waits[Math.min(waits.length - 1, Math.floor(waits.length * 0.95))]) : '',
    inputWorst: waits.length ? r(waits.at(-1)) : '',
    frames: drawn.length,
    fps: span ? r((gaps.length * 1000) / span) : 0,
    rests: pairs.filter(([a, b]) => rested(a, b)).length,
    p95: gaps.length ? r(gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * 0.95))]) : 0,
    worst: gaps.length ? r(gaps.at(-1)) : 0,
    within20: gaps.length ? r((100 * gaps.filter((g) => g <= 20).length) / gaps.length) : 0,
    over33: gaps.filter((g) => g > 33.5).length,
    script: r(mean(drawn.map((f) => f.script)), 2),
    scriptWorst: r(Math.max(0, ...all.map((f) => f.script))),
    draws: Math.round(mean(drawn.map((f) => f.draws))),
    offscreen: Math.round(mean(drawn.map((f) => f.off))),
    shadowed: drawn.length ? r((100 * drawn.filter((f) => f.off > 0).length) / drawn.length) : 0,
    triangles: Math.round(mean(drawn.map((f) => f.tris))),
    uploadMB: r(Math.max(0, ...all.map((f) => f.upload)) / 1e6, 2),
    task: r(Math.max(0, ...tasks.filter(([s]) => s >= from && s <= to).map(([, d]) => d))),
  }
}

const args = ['--enable-unsafe-swiftshader']
if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
const browser = await chromium.launch({ args, channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_PATH || undefined })
const results = []
const clockOf = (page) => page.evaluate(() => performance.now())
const snapshot = (page) => page.evaluate(() => ({ frames: window.__free.frames, tasks: window.__free.tasks, rests: window.__free.rests, inputs: window.__free.inputs }))

/** Runs one stage: `act` moves the page for a while, and the frames drawn meanwhile are summed up. */
async function stage(page, row, name, act) {
  const from = await clockOf(page)
  if (perf) await page.evaluate(() => window.__perf?.reset())
  const cdp = profile ? await page.context().newCDPSession(page) : undefined
  if (cdp) {
    await cdp.send('Debugger.enable')
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval', { interval: 400 })
    await cdp.send('Profiler.start')
  }
  await act()
  const to = await clockOf(page)
  if (cdp) await hot(cdp, `${row.view} ${name}`)
  const f = figures(await snapshot(page), from, to)
  // With --perf, the page's own account of where the script's time went: the parts with the worst single frame.
  const parts = perf ? await page.evaluate(() => window.__perf?.stats().parts ?? {}) : {}
  const worst = Object.entries(parts).sort((a, b) => b[1][1] - a[1][1]).slice(0, 4)
  if (worst.length) f.parts = worst.map(([name, [mean, most]]) => `${name} ${most} (${mean})`).join(', ')
  // With --frames (and --perf), every long gap of the stage: the frame it followed, and what that frame's script was spent on.
  if (slowFrames) {
    const snap = await snapshot(page)
    const drawn = snap.frames.filter((x) => x.at >= from && x.at <= to && x.draws > 0 && x.t >= 0)
    const own = perf ? await page.evaluate(() => window.__perf?.frames?.() ?? []) : []
    const lines = []
    drawn.forEach((x, i) => {
      if (!i || x.t - drawn[i - 1].t <= 25) return
      const before = drawn[i - 1]
      const rested = restedIn(snap)(before, x)
      const told = (fr) => {
        const o = own.find((p) => Math.abs(p.at - fr.at) < 3)
        return `script ${fr.script.toFixed(1)}, ${fr.uploads} uploads ${(fr.upload / 1e6).toFixed(2)} MB${fr.big && fr.big[0] > 1e6 ? ` (largest ${fr.big[1]}, ${(fr.big[0] / 1e6).toFixed(1)} MB)` : ''}${o ? ', ' + Object.entries(o.parts).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') : ''}`
      }
      const between = snap.frames.filter((y) => y.at > before.at && y.at < x.at && y !== before && y !== x)
      const tasks = snap.tasks.filter(([s0, d]) => s0 + d > before.at && s0 < x.at).map(([s0, d]) => `${Math.round(d)}@${Math.round(s0 - before.at)}`)
      lines.push(`    gap ${(x.t - before.t).toFixed(0)} ms at ${((x.at - from) / 1000).toFixed(2)} s | before: ${told(before)} | after: ${told(x)}${between.length ? ` | ${between.length} undrawn between, script ${between.reduce((n, y) => n + y.script, 0).toFixed(1)}` : ''}${tasks.length ? ` | long tasks ${tasks.join(' ')}` : ''}${rested ? ' | the page had asked for no frame' : ''}`)
    })
    // A page that draws on a timer has one at nearly every frame: the first forty say enough.
    if (lines.length) log(`  long gaps, ${row.view} ${name}:\n${lines.slice(0, 40).join('\n')}${lines.length > 40 ? `\n    and ${lines.length - 40} more` : ''}`)
  }
  const extra = await page.evaluate(() => {
    const c = document.querySelector('canvas[data-life], .theatre canvas, canvas')
    // The map draws a moving picture into a part of its canvas (src/atlas/fewer.ts) and says which part.
    return { level: c?.dataset.level ?? c?.dataset.quality ?? null, pixels: c ? Math.round(c.width * c.height * Number(c.dataset.scale ?? 1) ** 2) : 0 }
  })
  results.push({ ...row, stage: name, ...f, ...extra })
  log(`${row.view} ${row.size} ${name}: ${f.fps} fps, p95 ${f.p95}, worst ${f.worst}, script ${f.script}/${f.scriptWorst}, ${f.draws} draws, ${f.triangles} tris, upload ${f.uploadMB} MB, task ${f.task}${f.parts ? `\n         parts, worst ms (mean): ${f.parts}` : ''}`)
}
/** Where the processor's time went in a stage: the functions with the most time of their own, and the text each begins with. */
async function hot(cdp, title) {
  const { profile: p } = await cdp.send('Profiler.stop')
  const own = new Map()
  const step = p.timeDeltas ?? []
  const byId = new Map(p.nodes.map((n) => [n.id, n]))
  p.samples.forEach((id, i) => {
    const f = byId.get(id).callFrame
    const key = `${f.scriptId}:${f.lineNumber}:${f.columnNumber}`
    const had = own.get(key) ?? { ms: 0, f }
    had.ms += (step[i] ?? 0) / 1000
    own.set(key, had)
  })
  // And with the time of all they call: the functions a hitch is inside of stand at the top of this list.
  const parent = new Map()
  for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
  const whole = new Map()
  p.samples.forEach((id, i) => {
    const seen = new Set()
    for (let at = id; at !== undefined; at = parent.get(at)) {
      const f = byId.get(at).callFrame
      const key = `${f.scriptId}:${f.lineNumber}:${f.columnNumber}`
      if (seen.has(key)) continue
      seen.add(key)
      const had = whole.get(key) ?? { ms: 0, f }
      had.ms += (step[i] ?? 0) / 1000
      whole.set(key, had)
    }
  })
  const named = ({ f }) => f.url && !/^\(/.test(f.functionName)
  const top = [...[...whole.values()].filter(named).sort((a, b) => b.ms - a.ms).slice(0, 16).map((e) => ({ ...e, all: true })), ...[...own.values()].filter(named).sort((a, b) => b.ms - a.ms).slice(0, 12)]
  const sources = new Map()
  const lines = [`  processor, ${title} (first with what they call, then their own time):`]
  for (const { ms, f, all } of top) {
    if (ms < (all ? 60 : 20)) continue
    if (!sources.has(f.scriptId)) sources.set(f.scriptId, await cdp.send('Debugger.getScriptSource', { scriptId: f.scriptId }).then((r) => r.scriptSource.split('\n'), () => []))
    const text = (sources.get(f.scriptId)[f.lineNumber] ?? '').slice(f.columnNumber, f.columnNumber + 150).replace(/\s+/g, ' ')
    lines.push(`    ${ms.toFixed(0).padStart(5)} ms  ${f.functionName || '(anonymous)'}  ${f.url.split('/').pop().slice(0, 28)}:${f.lineNumber}:${f.columnNumber}  ${text}`)
  }
  // The same for the long stretches alone: where the processor was busy for 20 ms or more without a pause, which is where
  // a frame is missed. A function that is cheap over the whole stage and dear in one frame stands at the top of this list,
  // and so does the collecting of garbage, which the list above leaves out.
  const busy = p.samples.map((id) => byId.get(id).callFrame.functionName !== '(idle)')
  const inBurst = new Array(p.samples.length).fill(false)
  let bursts = 0
  for (let i = 0; i < busy.length; ) {
    if (!busy[i]) {
      i++
      continue
    }
    let j = i,
      ms = 0
    while (j < busy.length && busy[j]) ms += (step[j++] ?? 0) / 1000
    if (ms >= 20) {
      bursts++
      for (let k = i; k < j; k++) inBurst[k] = true
    }
    i = j
  }
  const inside = new Map()
  p.samples.forEach((id, i) => {
    if (!inBurst[i]) return
    const seen = new Set()
    for (let at = id; at !== undefined; at = parent.get(at)) {
      const f = byId.get(at).callFrame
      const key = `${f.scriptId}:${f.lineNumber}:${f.columnNumber}:${f.functionName}`
      if (seen.has(key)) continue
      seen.add(key)
      const had = inside.get(key) ?? { ms: 0, f }
      had.ms += (step[i] ?? 0) / 1000
      inside.set(key, had)
    }
  })
  if (bursts) {
    lines.push(`  in the ${bursts} stretches of 20 ms or more without a pause (with what they call):`)
    for (const { ms, f } of [...inside.values()].filter(({ f }) => f.functionName !== '(root)').sort((a, b) => b.ms - a.ms).slice(0, 48)) {
      if (ms < 8) continue
      if (f.url && !sources.has(f.scriptId)) sources.set(f.scriptId, await cdp.send('Debugger.getScriptSource', { scriptId: f.scriptId }).then((r) => r.scriptSource.split('\n'), () => []))
      const text = f.url ? (sources.get(f.scriptId)[f.lineNumber] ?? '').slice(f.columnNumber, f.columnNumber + 110).replace(/\s+/g, ' ') : ''
      lines.push(`    ${ms.toFixed(0).padStart(5)} ms  ${f.functionName || '(anonymous)'}  ${f.url ? f.url.split('/').pop().slice(0, 28) + ':' + f.lineNumber + ':' + f.columnNumber : ''}  ${text}`)
    }
  }
  log(lines.join('\n'))
  await cdp.detach().catch(() => {})
}
/** Waits for the page to have gone quiet: no long task for two seconds, or `most` ms at the longest. */
async function quiet(page, least = 6000, most = 45000) {
  const began = Date.now()
  await sleep(least)
  while (Date.now() - began < most) {
    const idle = await page.evaluate(() => {
      const last = window.__free.tasks.at(-1)
      return !last || performance.now() - (last[0] + last[1]) > 2000
    })
    if (idle) return
    await sleep(500)
  }
}
const steps = (ms) => Math.max(2, Math.round(ms / 16))
async function drag(page, x, y, dx, dy, ms, button = 'left') {
  await page.mouse.move(x, y)
  await page.mouse.down({ button })
  const n = steps(ms)
  const began = Date.now()
  for (let i = 1; i <= n; i++) {
    await page.mouse.move(x + (dx * i) / n, y + (dy * i) / n)
    const due = began + (ms * i) / n
    if (Date.now() < due) await sleep(due - Date.now())
  }
  await page.mouse.up({ button })
}

const views = [...bookmarks, { key: 'storm', name: 'The storm replay', path: '/storms' }].filter((b) => !onlyViews || onlyViews.split(',').includes(b.key))
for (const size of sizes.filter((s) => onlySizes.split(',').includes(s.key))) {
  for (const view of views) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, hasTouch: !!size.touch, isMobile: !!size.touch })
    context.setDefaultTimeout(120000)
    await context.addInitScript(probe, { free: !real, card, slow })
    const page = await context.newPage()
    const query = [more, perf ? 'perf=1' : '', view.key === 'storm' || view.key === 'past' ? '' : 'at=' + at].filter(Boolean).join('&')
    const url = view.key === 'storm' ? base + view.path + (query ? '?' + query : '') : address(base, view, query)
    const row = { view: view.key, size: size.key, url }
    log('opening', url)
    await page.goto(url, { waitUntil: 'load' })
    const cx = size.width * (size.key === 'desktop' ? 0.36 : 0.5),
      cy = size.height * 0.45
    try {
      if (view.key === 'storm') {
        const theatre = page.locator('.theatre')
        await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
        await page.waitForFunction(() => document.querySelector('.theatre')?.dataset.state === 'ready')
        await quiet(page, 3000)
        await stage(page, row, 'held', () => sleep(seconds * 1000))
        const box = await theatre.locator('canvas').boundingBox()
        await stage(page, row, 'held, turning', () => drag(page, box.x + box.width / 2, box.y + box.height / 2, 260, 30, seconds * 1000))
        await theatre.locator('.theatrePlay').click()
        await sleep(500)
        await stage(page, row, 'playing 1x', () => sleep(seconds * 1000))
        const speed = theatre.getByRole('button', { name: /Change speed/ })
        await speed.click()
        await speed.click()
        await sleep(500)
        await stage(page, row, 'playing 4x', () => sleep(seconds * 1000))
        await stage(page, row, 'playing 4x, turning', () => drag(page, box.x + box.width / 2, box.y + box.height / 2, -260, -30, seconds * 1000))
      } else {
        await page.waitForSelector('canvas')
        const opened = Date.now()
        await quiet(page)
        // Map life is made some seconds after the first picture, in one long step. Left to chance it fell before the
        // "rest" stage in one run and inside it in the next: the stages begin once it is made, and what the opening
        // of the view cost is kept apart (`opening`).
        const unmade = () => page.evaluate(() => document.querySelector('canvas[data-life]')?.dataset.life === 'unmade')
        while ((await unmade()) && Date.now() - opened < 60000) await sleep(500)
        // And so is what else is made after the first picture, in idle moments: the bridges, the far shores, what is made
        // ahead of a closer view. The map says on its canvas while any of it is left (`data-ahead`), and the stages begin
        // once none has been for a second and a half. A build that does not say so is taken at its word, as before.
        const making = () => page.evaluate(() => document.querySelector('canvas[data-ahead]')?.dataset.ahead === 'making')
        for (let still = 0; still < 3 && Date.now() - opened < 120000; ) {
          still = (await making()) ? 0 : still + 1
          await sleep(500)
        }
        await quiet(page, 3000)
        row.life = await page.evaluate(() => document.querySelector('canvas[data-life]')?.dataset.life?.slice(0, 40) ?? null)
        row.opening = await page.evaluate(() => ({ seconds: Math.round(performance.now() / 100) / 10, longestTask: Math.round(Math.max(0, ...window.__free.tasks.map(([, d]) => d))), tasksOver200: window.__free.tasks.filter(([, d]) => d > 200).length }))
        log(`${view.key} ${size.key} opening: settled after ${row.opening.seconds} s, longest task ${row.opening.longestTask} ms, ${row.opening.tasksOver200} over 200 ms`)
        await stage(page, row, 'rest', () => sleep(seconds * 1000))
        if (view.key === 'walk') {
          await page.locator('canvas').first().focus()
          await stage(page, row, 'walk', async () => {
            await page.keyboard.down('ArrowUp')
            await sleep(seconds * 600)
            await page.keyboard.up('ArrowUp')
            await page.keyboard.down('ArrowLeft')
            await sleep(seconds * 400)
            await page.keyboard.up('ArrowLeft')
          })
          await stage(page, row, 'look', async () => {
            await drag(page, cx, cy, 240, 0, seconds * 500)
            await drag(page, cx, cy, -240, 0, seconds * 500)
          })
        } else if (size.touch) {
          // A finger: the same drag as touch points.
          const client = await context.newCDPSession(page)
          const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
          await stage(page, row, 'drag', async () => {
            await touch('touchStart', cx, cy)
            const n = steps(seconds * 1000)
            for (let i = 1; i <= n; i++) {
              await touch('touchMove', cx + 120 * Math.sin((i / n) * Math.PI * 2), cy + (160 * i) / n)
              await sleep(12)
            }
            await touch('touchEnd', cx, cy)
          })
          await sleep(1200)
          // Two fingers: pinches that zoom in about the middle of the map, then pinches that zoom out again, each a little
          // under a second with a lift between them, as a hand does it. A view that is close already goes out first, like
          // the wheel at desktop size. The fingers lie on a slant, so that a narrow screen has room for them.
          const pair = (type, gap) =>
            client.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: type === 'touchEnd' ? [] : [-1, 1].map((side, id) => ({ id, x: cx + side * gap * 0.25, y: cy + side * gap * 0.433 })),
            })
          const close = Number(/[?&]cam=[^,]+,[^,]+,([\d.]+)/.exec(view.path)?.[1] ?? 1) >= 6
          await stage(page, row, 'pinch', async () => {
            const each = (seconds * 1000) / 4
            for (let g = 0; g < 4; g++) {
              const began = Date.now()
              // Apart to zoom in, together to zoom out.
              const [from, to] = g < 2 !== close ? [90, 330] : [330, 90]
              await pair('touchStart', from)
              const long = each * 0.72,
                n = steps(long)
              for (let i = 1; i <= n; i++) {
                // Eased at both ends, as fingers are.
                const u = i / n
                await pair('touchMove', from + (to - from) * (u * u * (3 - 2 * u)))
                // Kept to the clock: a move the browser was slow to take is not made up for with a longer pinch.
                const due = began + (long * i) / n
                if (Date.now() < due) await sleep(due - Date.now())
              }
              await pair('touchEnd', to)
              const rest = began + each - Date.now()
              if (rest > 0) await sleep(rest)
            }
          })
        } else {
          await stage(page, row, 'drag', async () => {
            await drag(page, cx, cy, -320, 140, seconds * 500)
            await drag(page, cx - 320, cy + 140, 320, -140, seconds * 500)
          })
          await sleep(1200)
          await stage(page, row, 'zoom', async () => {
            await page.mouse.move(cx, cy)
            const n = Math.round(seconds * 6)
            // In, then out again. A view that is close already goes out first: at the limit of the zoom the wheel moves
            // nothing, and frames drawn while nothing moves are not what this stage is to measure.
            const way = Number(/[?&]cam=[^,]+,[^,]+,([\d.]+)/.exec(view.path)?.[1] ?? 1) >= 6 ? 1 : -1
            for (let i = 0; i < n; i++) {
              await page.mouse.wheel(0, (i < n / 2 ? 90 : -90) * way)
              await sleep(1000 / 6)
            }
          })
          await sleep(1200)
          await stage(page, row, 'turn', async () => {
            await drag(page, cx, cy, 300, 0, seconds * 500, 'right')
            await drag(page, cx + 300, cy, -300, 0, seconds * 500, 'right')
          })
        }
      }
    } catch (error) {
      log('failed:', view.key, String(error).slice(0, 300))
      results.push({ ...row, stage: 'failed', error: String(error).slice(0, 300) })
    }
    await context.close()
  }
}
await browser.close()

const head = ['view', 'size', 'stage', 'fps', 'p95', 'worst', 'within20', 'over33', 'script', 'scriptWorst', 'draws', 'triangles', 'uploadMB', 'task', 'level', 'pixels', 'rests', 'shadowed', 'input', 'inputP95', 'inputWorst']
const table = ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...results.filter((r) => r.stage !== 'failed').map((r) => '| ' + head.map((k) => r[k] ?? '').join(' | ') + ' |')].join('\n')
writeFileSync(join(out, 'results.json'), JSON.stringify({ label, base, free: !real, card, slow, at, seconds, results }, null, 2))
writeFileSync(join(out, 'results.md'), `# ${label}\n\n${real ? 'Drawn for real (software rendering here).' : 'Free graphics: draw calls are no-ops.'} Card reported: ${card}.${slow ? ` A card held to ${slow} ms a frame.` : ''}\n\n${table}\n`)
console.log('\n' + table)
log('written to', out)
