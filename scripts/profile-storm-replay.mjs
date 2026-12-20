// Measures the storm replay on /storms in a production build. Not a test: it records what the
// replay costs and writes the figures down, for comparing one version of the scene with another.
//
//   npm run build && npm run start -- --port 3131      (in another shell)
//   node scripts/profile-storm-replay.mjs --label before
//   SOFTWARE_GL=1 node scripts/profile-storm-replay.mjs --label before-swgl
//   (CHROME_CHANNEL=chrome if Playwright's own Chromium build is not installed)
//
// Options: --url (default http://127.0.0.1:3131), --out (default .local/storm-profile), --label,
// --stages (holds,lightning,replays,switches,breakdown), --query (more of the address), --headed,
// --replays N (full replays, Helene, Milton, Helene, ...; default 3), --switches N (default 10),
// --hold S (seconds to time each steady moment; default 8), --no-trace, --quick (one replay, two
// moments, two switches: a smoke run).
//
// What it does, with ?stormdebug=1 so the page keeps its own counts (storm-debug.ts):
//   1. Holds the picture still at four moments (Helene's afternoon, the 12:42 AM peak, Milton's
//      low, the aftermath) on the overview camera, with rain, water and clouds moving, and times
//      the frames.
//   2. Plays full replays at the fastest speed, reading the counts every two seconds.
//   3. Switches storms back and forth, reading the renderer's geometry and texture counts.
//   Throughout, it samples the JS heap, the memory of the page's processes, and records a Chrome
//   trace of each stage for long tasks and garbage collection.
//
// This machine has no graphics card: with SOFTWARE_GL=1 or without, WebGL is drawn on the processor
// by SwiftShader, so frame rates are not those of a real device. The relative figures (JS time a
// frame, collections, uploads, growth) carry over; absolute frame rates do not.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, createWriteStream, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createGzip, gunzipSync } from 'node:zlib'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf('--' + name)
  if (i < 0) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const quick = !!flag('quick', false)
// --analyze <trace.json.gz> reads a saved trace and prints what readTrace finds, without a browser.
const analyze = flag('analyze', '')
const base = flag('url', process.env.TEST_URL ?? 'http://127.0.0.1:3131')
const label = flag('label', (process.env.SOFTWARE_GL ? 'swgl-' : 'default-') + Date.now())
const out = join(flag('out', '.local/storm-profile'), label)
// --stages picks stages by name: holds, lightning, replays, switches, breakdown (default: all).
const stages = new Set(
  String(flag('stages', 'holds,lightning,replays,switches,breakdown')).split(','),
)
let replays = Number(flag('replays', quick ? 1 : 3))
const switches = stages.has('switches') ? Number(flag('switches', quick ? 2 : 10)) : 0
const holdSeconds = Number(flag('hold', quick ? 4 : 8))
const tracing = !flag('no-trace', false)
// --query adds to the address, e.g. --query stormaa=1 (antialiasing on) or stormlevel=0.
const query = flag('query', '') ? '&' + flag('query', '') : ''
const width = Number(flag('width', 1440)),
  height = Number(flag('height', 900))
mkdirSync(out, { recursive: true })

if (analyze) {
  const text = gunzipSync(readFileSync(analyze)).toString('utf8')
  const parsed = JSON.parse(text)
  console.log(JSON.stringify(readTrace(parsed.traceEvents ?? parsed), null, 1))
  process.exit(0)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)

const args = ['--enable-unsafe-swiftshader', '--enable-precise-memory-info']
if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
// CHROME_CHANNEL=chrome runs the installed Chrome, as the browser tests do on a machine without
// Playwright's own build; STORM_CHROME names any other binary.
// --headed opens a visible window, which on a machine with a graphics card draws on the card.
const browser = await chromium.launch({
  headless: !flag('headed', false),
  args,
  channel: process.env.CHROME_CHANNEL || undefined,
  executablePath: process.env.STORM_CHROME || undefined,
})
const events = { crashed: false, disconnected: false, contextLost: 0, console: [], pageErrors: [] }
browser.on('disconnected', () => (events.disconnected = true))
const context = await browser.newContext({ viewport: { width, height } })
context.setDefaultTimeout(20000)
// Counts the WebGL contexts the page makes, and those it gives up (lost on purpose or not).
await context.addInitScript(() => {
  const real = HTMLCanvasElement.prototype.getContext
  const seen = new WeakSet()
  const count = { made: 0, lost: 0 }
  window.__glContexts = count
  HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
    const made = real.call(this, kind, ...rest)
    if (made && /webgl/.test(kind) && !seen.has(made)) {
      seen.add(made)
      count.made++
      this.addEventListener('webglcontextlost', () => count.lost++)
    }
    return made
  }
})
let page, cdp
async function openPage() {
  page = await context.newPage()
  page.on('crash', () => {
    events.crashed = true
    log('PAGE CRASHED')
  })
  page.on('pageerror', (e) => events.pageErrors.push(e.message))
  page.on('console', (m) => {
    const text = m.text()
    if (/webgl|context|gl_|GPU|memory/i.test(text) || m.type() === 'error')
      events.console.push(`${m.type()}: ${text}`.slice(0, 300))
  })
  cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
}
await openPage()

/** Resident memory of each of the browser's processes, by kind, in MB. */
function processMemory() {
  const root = browser.process?.()?.pid
  try {
    const rows = execFileSync('ps', ['-eo', 'pid,ppid,rss,args', '--no-headers'], {
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [pid, ppid, rss, ...rest] = line.trim().split(/\s+/)
        return { pid: +pid, ppid: +ppid, rss: +rss, args: rest.join(' ') }
      })
    const mine = new Set(root ? [root] : [])
    for (let grew = true; grew;) {
      grew = false
      for (const r of rows)
        if (mine.has(r.ppid) && !mine.has(r.pid)) {
          mine.add(r.pid)
          grew = true
        }
    }
    const by = {}
    for (const r of rows) {
      if (!mine.has(r.pid)) continue
      const kind = /--type=([\w-]+)/.exec(r.args)?.[1] ?? 'browser'
      by[kind] = Math.round(((by[kind] ?? 0) + r.rss / 1024) * 10) / 10
    }
    return by
  } catch {
    return {}
  }
}
async function heap() {
  const { usedSize, totalSize } = await cdp.send('Runtime.getHeapUsage')
  return { usedMB: +(usedSize / 1e6).toFixed(2), totalMB: +(totalSize / 1e6).toFixed(2) }
}
async function settledHeap() {
  await cdp.send('HeapProfiler.collectGarbage')
  await sleep(300)
  await cdp.send('HeapProfiler.collectGarbage')
  return heap()
}
/** Resolves to `fallback` if the page has not answered in `ms`: its main thread is stuck. */
const within = (promise, ms, fallback) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(fallback), ms))])
const FROZEN = { frozen: true }
const stats = (reset = false) =>
  within(
    page.evaluate((r) => (window.__stormStats ? window.__stormStats(r) : null), reset),
    45000,
    FROZEN,
  )

// ── Tracing, a stage at a time ──
let traceIndex = 0
async function startTrace() {
  if (!tracing) return
  await cdp.send('Tracing.start', {
    transferMode: 'ReturnAsStream',
    traceConfig: {
      recordMode: 'recordContinuously',
      includedCategories: [
        'devtools.timeline',
        'disabled-by-default-devtools.timeline',
        'v8',
        'toplevel',
        'blink.user_timing',
        'gpu',
      ],
      excludedCategories: ['*'],
    },
  })
}
/** Stops the trace, saves it gzipped, and returns what was read from it. */
async function stopTrace(name) {
  if (!tracing) return null
  const done = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.end')
  const { stream } = await done
  const chunks = []
  for (;;) {
    const { data, eof, base64Encoded } = await cdp.send('IO.read', {
      handle: stream,
      size: 1 << 22,
    })
    chunks.push(base64Encoded ? Buffer.from(data, 'base64').toString('utf8') : data)
    if (eof) break
  }
  await cdp.send('IO.close', { handle: stream })
  const text = chunks.join('')
  const file = join(out, `trace-${++traceIndex}-${name}.json.gz`)
  await new Promise((resolve) => {
    const gz = createGzip()
    gz.pipe(createWriteStream(file)).on('finish', resolve)
    gz.end(text)
  })
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { file, error: 'unparsable' }
  }
  return { file, ...readTrace(parsed.traceEvents ?? parsed) }
}

/** Long tasks, garbage collection and frames, on the page's main thread. */
function readTrace(list) {
  // The page's renderer main thread: the CrRendererMain with the most work.
  const names = new Map()
  for (const e of list)
    if (e.ph === 'M' && e.name === 'thread_name') names.set(e.pid + ':' + e.tid, e.args?.name)
  const work = new Map()
  for (const e of list) {
    if (e.ph !== 'X' || !e.dur) continue
    const key = e.pid + ':' + e.tid
    if (names.get(key) !== 'CrRendererMain') continue
    if (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')
      work.set(key, (work.get(key) ?? 0) + e.dur)
  }
  const main = [...work].sort((a, b) => b[1] - a[1])[0]?.[0]
  if (!main) return { error: 'no renderer main thread found' }
  const on = list.filter((e) => e.pid + ':' + e.tid === main)
  // Each task is recorded twice, as RunTask and inside it ThreadControllerImpl::RunTask: count one.
  const outer = on.some((e) => e.name === 'RunTask') ? 'RunTask' : 'ThreadControllerImpl::RunTask'
  const tasks = on.filter((e) => e.ph === 'X' && e.name === outer)
  let start = Infinity,
    end = -Infinity
  for (const e of on)
    if (e.ts) {
      start = Math.min(start, e.ts)
      end = Math.max(end, e.ts + (e.dur ?? 0))
    }
  const minutes = (end - start) / 6e7
  const long = tasks.filter((e) => e.dur > 50000)
  const gc = on.filter(
    (e) => e.ph === 'X' && /^(MinorGC|MajorGC|V8\.GC_MARK_COMPACTOR|V8\.GCScavenger)$/.test(e.name),
  )
  // MinorGC and MajorGC are the collections; the V8 names are their parts on some builds.
  const collections = gc.filter((e) => e.name === 'MinorGC' || e.name === 'MajorGC')
  const counted = collections.length ? collections : gc
  const gcMs = counted.reduce((n, e) => n + e.dur, 0) / 1000
  const frames = on
    .filter((e) => e.name === 'FireAnimationFrame' && e.ph === 'X')
    .map((e) => ({ ts: e.ts, dur: e.dur }))
    .sort((a, b) => a.ts - b.ts)
  // A hitch: more than 50 ms between two animation frames. Does a collection fall inside it?
  let hitches = 0,
    hitchesWithGc = 0
  for (let i = 1; i < frames.length; i++) {
    const gap = frames[i].ts - frames[i - 1].ts
    if (gap <= 50000) continue
    hitches++
    if (counted.some((g) => g.ts >= frames[i - 1].ts && g.ts < frames[i].ts)) hitchesWithGc++
  }
  const top = (filter) => {
    const by = new Map()
    for (const e of on)
      if (e.ph === 'X' && filter(e)) by.set(e.name, (by.get(e.name) ?? 0) + e.dur / 1000)
    return Object.fromEntries(
      [...by]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12)
        .map(([k, v]) => [k, Math.round(v)]),
    )
  }
  return {
    minutes: +minutes.toFixed(2),
    tasks: tasks.length,
    longTasks: long.length,
    longTasksPerMinute: +(long.length / Math.max(minutes, 1e-6)).toFixed(1),
    longestTaskMs: Math.round(tasks.reduce((n, e) => Math.max(n, e.dur), 0) / 1000),
    mainThreadBusyShare: +(tasks.reduce((n, e) => n + e.dur, 0) / (end - start)).toFixed(3),
    gcCount: counted.length,
    gcMs: Math.round(gcMs),
    gcMsPerMinute: Math.round(gcMs / Math.max(minutes, 1e-6)),
    animationFrames: frames.length,
    hitches,
    hitchesWithGc,
    busiestEvents: top((e) => e.name !== 'RunTask' && e.name !== 'ThreadControllerImpl::RunTask'),
  }
}

// ── The page ──
async function load() {
  log('loading', base + '/storms?stormdebug=1' + query)
  await page.goto(base + '/storms?stormdebug=1' + query, { waitUntil: 'load' })
  theatre = page.locator('.theatre')
  await theatre.locator('.theatreView').scrollIntoViewIfNeeded()
  await page.waitForFunction(
    () => document.querySelector('.theatre')?.getAttribute('data-state') === 'ready',
    null,
    { timeout: 120000 },
  )
  await page.waitForFunction(
    () => Number(document.querySelector('.theatre canvas')?.getAttribute('data-frames')) > 1,
  )
}
/** After the page has stopped answering: a fresh tab, so the later stages still run. */
async function reopen(why) {
  log('page stuck:', why, '- opening a fresh tab')
  result.freezes.push({ why, at: +((Date.now() - t0) / 1000).toFixed(1) })
  save()
  try {
    await cdp.send('Tracing.end').catch(() => {})
  } catch {}
  await within(page.close({ runBeforeUnload: false }), 20000, null)
  await openPage()
  await load()
}
const result = {
  label,
  url: base,
  softwareGL: !!process.env.SOFTWARE_GL,
  viewport: [width, height],
  started: new Date().toISOString(),
  renderer: null,
  baseline: null,
  holds: [],
  breakdown: null,
  lightning: null,
  freezes: [],
  replays: [],
  switches: [],
  heapSeries: [],
  traces: [],
  events,
}
const save = () => writeFileSync(join(out, 'result.json'), JSON.stringify(result, null, 1))
for (const signal of ['SIGTERM', 'SIGINT'])
  process.on(signal, () => {
    result.interrupted = signal
    save()
    process.exit(1)
  })
let theatre
const t0 = Date.now()
const tick = setInterval(async () => {
  try {
    const m = await within(cdp.send('Performance.getMetrics'), 5000, null)
    if (!m) return
    const get = (n) => m.metrics.find((x) => x.name === n)?.value ?? 0
    result.heapSeries.push({
      t: +((Date.now() - t0) / 1000).toFixed(2),
      heapMB: +(get('JSHeapUsedSize') / 1e6).toFixed(2),
      nodes: get('Nodes'),
      processes: processMemory(),
    })
  } catch {}
}, 1000)

try {
  await startTrace()
  await load()
  result.renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'
  })
  await sleep(1500)
  result.baseline = {
    stats: await stats(true),
    heap: await settledHeap(),
    processes: processMemory(),
  }
  log('ready on', result.renderer, 'quality', result.baseline.stats?.engine?.quality)
  result.traces.push({ stage: 'load', ...(await stopTrace('load')) })

  const chapter = (name) => theatre.locator('.theatreChapters').getByRole('button', { name })
  const storm = (name) => theatre.locator('.theatreSwitch').getByRole('button', { name })
  const camera = (name) => theatre.locator('.theatreViews').getByRole('button', { name })

  // ── 1. Steady moments on the overview camera ──
  if (stages.has('holds')) await startTrace()
  const moments = [
    ['helene', /Afternoon calm/, 'Helene afternoon', 'Island Overview'],
    ['helene', /Peak surge & blackout/, 'Helene peak 12:42 AM', 'Island Overview'],
    ['milton', /Bay pulled out/, 'Milton low', 'Island Overview'],
    ['milton', /Bay pulled out/, 'Milton low, seawall camera', 'Seawall & Bayfront'],
    ['helene', /Aftermath/, 'Helene aftermath', 'Island Overview'],
  ]
  // Each moment on a freshly loaded page: the scene's own clock, and its lightning, start again.
  for (const [key, chapterName, name, view] of !stages.has('holds')
    ? []
    : quick
      ? moments.slice(1, 3)
      : moments) {
    if (events.crashed) break
    await load()
    await storm(key === 'helene' ? /Helene/ : /Milton/).click()
    await chapter(chapterName).click()
    await camera(view).click()
    await sleep(2800)
    await page.evaluate(() => window.__stormDebug?.hold(true))
    await sleep(1200)
    await stats(true)
    await sleep(holdSeconds * 1000)
    const s = await stats(true)
    if (s === FROZEN) {
      result.holds.push({ name, view, frozen: true })
      await reopen('hold ' + name)
      continue
    }
    await within(
      page.evaluate(() => window.__stormDebug?.hold(false)),
      20000,
      null,
    )
    result.holds.push({ name, view, stats: s, processes: processMemory() })
    save()
    log(
      'hold',
      name.padEnd(28),
      'frame avg',
      s?.frameInterval.avg,
      'p95',
      s?.frameInterval.p95,
      'js avg',
      s?.frameBusy.avg,
      'calls',
      s?.calls,
      'glow/s',
      s?.glowPerSecond,
      'shadow/s',
      s?.shadowPerSecond,
      'quality',
      s?.engine?.quality,
    )
  }
  if (stages.has('holds')) result.traces.push({ stage: 'holds', ...(await stopTrace('holds')) })

  // ── 1a. Where a frame's time goes: each part left out in turn, then each level held ──
  if (stages.has('breakdown')) {
    await load()
    const able = await page.evaluate(() => typeof window.__stormDebug?.hide === 'function')
    if (able) {
      await storm(/Helene/).click()
      await chapter(/Peak surge & blackout/).click()
      await camera('Island Overview').click()
      await sleep(2800)
      await page.evaluate(() => window.__stormDebug.hold(true))
      const measure = async (name) => {
        await sleep(1500)
        await stats(true)
        await sleep(Number(flag('breakdown-seconds', 6)) * 1000)
        const s = await stats(true)
        const row = {
          name,
          frame: s?.frameInterval,
          busy: s?.frameBusy?.avg,
          gpu: s?.gpuMs,
          calls: s?.calls,
          quality: s?.engine?.quality,
          buffer: s?.buffer,
        }
        log('breakdown', name.padEnd(18), 'frame avg', row.frame?.avg, 'p95', row.frame?.p95)
        return row
      }
      const startLevel = await page.evaluate(() => window.__stormStats().quality)
      await page.evaluate((l) => window.__stormDebug.level(l), startLevel)
      const rows = [await measure('everything')]
      for (const part of [
        'rain',
        'sky',
        'bay',
        'sheet',
        'lamps',
        'buildings',
        'greenery',
        'town',
        'detail',
      ]) {
        await page.evaluate((p) => window.__stormDebug.hide(p, true), part)
        rows.push(await measure('without ' + part))
        await page.evaluate((p) => window.__stormDebug.hide(p, false), part)
      }
      for (const level of [0, 1, 2, 3, 4]) {
        await page.evaluate((l) => window.__stormDebug.level(l), level)
        rows.push(await measure('level ' + level))
      }
      await page.evaluate(() => window.__stormDebug.level(null))
      await page.evaluate(() => window.__stormDebug.hold(false))
      result.breakdown = { startLevel, rows }
      save()
    } else result.breakdown = { unavailable: 'this build has no __stormDebug.hide' }
  }

  // ── 1b. Lightning: Helene's peak held long enough for sheet lightning to fire ──
  if (stages.has('lightning') && (!quick || flag('lightning', false))) {
    await load()
    await storm(/Helene/).click()
    await chapter(/Peak surge & blackout/).click()
    await camera('Island Overview').click()
    await sleep(2800)
    await stats(true)
    await within(
      page.evaluate(() => window.__stormDebug?.hold(true)),
      20000,
      null,
    )
    const lightning = { seconds: Number(flag('lightning-seconds', 90)), windows: [], froze: false }
    const began = Date.now()
    while (Date.now() - began < lightning.seconds * 1000) {
      await sleep(3000)
      const s = await stats(true)
      if (s === FROZEN) {
        lightning.froze = true
        lightning.frozeAfter = +((Date.now() - began) / 1000).toFixed(1)
        break
      }
      lightning.windows.push({
        t: +((Date.now() - began) / 1000).toFixed(1),
        rendersPerVsync: s?.rendersPerVsync,
        frame: s?.frameInterval,
        busy: s?.frameBusy,
        frames: s?.frames,
        calls: s?.calls,
      })
      log('lightning', lightning.windows.at(-1))
      result.lightning = lightning
      save()
    }
    result.lightning = lightning
    if (lightning.froze) await reopen('lightning hold')
    else
      await within(
        page.evaluate(() => window.__stormDebug?.hold(false)),
        20000,
        null,
      )
    save()
  }

  // ── 2. Full replays at the fastest speed, one after another on one page ──
  await load()
  result.beforeReplays = { heap: await settledHeap(), stats: await stats(true) }
  if (!stages.has('replays')) replays = 0
  for (let n = 0; n < replays && !events.crashed; n++) {
    const key = n % 2 ? 'milton' : 'helene'
    await storm(key === 'helene' ? /Helene/ : /Milton/).click()
    await camera('Island Overview').click()
    await theatre.getByRole('slider', { name: /Time in the replay/ }).fill('0')
    const speedButton = theatre.locator('.theatreSpeed')
    for (let i = 0; i < 3 && (await speedButton.textContent())?.trim() !== '4×'; i++)
      await speedButton.click()
    await sleep(2600)
    await startTrace()
    await stats(true)
    const began = Date.now()
    await theatre.getByRole('button', { name: 'Play the replay' }).click()
    const windows = []
    for (;;) {
      await sleep(2000)
      if (events.crashed || events.disconnected) break
      const s = await stats(true)
      if (!s) break
      if (s === FROZEN) {
        windows.push({ t: +((Date.now() - began) / 1000).toFixed(1), frozen: true })
        break
      }
      windows.push({
        t: +((Date.now() - began) / 1000).toFixed(1),
        position: +s.position.toFixed(4),
        frame: s.frameInterval,
        busy: s.frameBusy,
        sections: Object.fromEntries(Object.entries(s.sections).map(([k, v]) => [k, v.avg])),
        react: s.react,
        reactRenders: s.reactRenders,
        glowRuns: s.glowRuns,
        glowMs: s.glowMs,
        shadowRenders: s.shadowRenders,
        textureMB: +(s.textureBytes / 1e6).toFixed(2),
        textureUploads: s.textureUploads,
        bufferMB: +(s.bufferBytes / 1e6).toFixed(2),
        calls: s.calls,
        quality: s.engine?.quality,
        heapMB: s.heapMB,
        geometries: s.geometries,
        textures: s.textures,
        contextLost: s.contextLost,
        rendersPerVsync: s.rendersPerVsync,
      })
      const w = windows[windows.length - 1]
      result.current = { storm: key, replay: n + 1, windows }
      save()
      log(
        `${key} ${String(n + 1)}`,
        'pos',
        w.position.toFixed(3),
        'frame avg',
        w.frame.avg,
        'p95',
        w.frame.p95,
        'js',
        w.busy.avg,
        'glow',
        w.glowRuns,
        'shadow',
        w.shadowRenders,
        'texMB',
        w.textureMB,
        'react',
        w.reactRenders,
        'q',
        w.quality,
        'heap',
        w.heapMB,
        'renders/vsync',
        w.rendersPerVsync,
      )
      if (!s.playing && s.position >= 0.999) break
      if (Date.now() - began > 600000) break
    }
    if (windows.at(-1)?.frozen) {
      result.replays.push({
        storm: key,
        frozen: true,
        seconds: +((Date.now() - began) / 1000).toFixed(1),
        windows,
      })
      delete result.current
      await reopen(`replay ${n + 1} ${key}`)
      continue
    }
    const trace = await stopTrace(`replay-${n + 1}-${key}`)
    result.traces.push({ stage: `replay ${n + 1} ${key}`, ...trace })
    const after = await stats(true)
    result.replays.push({
      storm: key,
      seconds: +((Date.now() - began) / 1000).toFixed(1),
      windows,
      after: {
        heap: await settledHeap(),
        geometries: after?.geometries,
        textures: after?.textures,
        programs: after?.programs,
        processes: processMemory(),
      },
    })
    delete result.current
    save()
    log('replay done', key, result.replays.at(-1).after)
  }

  // ── 3. Storm switches ──
  await startTrace()
  for (let n = 0; n < switches && !events.crashed; n++) {
    await storm(n % 2 ? /Helene/ : /Milton/).click()
    await sleep(1500)
    const s = await stats(true)
    result.switches.push({
      n: n + 1,
      to: n % 2 ? 'helene' : 'milton',
      geometries: s?.geometries,
      textures: s?.textures,
      programs: s?.programs,
      heapMB: s?.heapMB,
      engines: s?.engines,
      contextLost: s?.contextLost,
      contexts: await page.evaluate(() => window.__glContexts),
      processes: processMemory(),
    })
    save()
  }
  result.traces.push({ stage: 'switches', ...(await stopTrace('switches')) })
  result.afterSwitches = {
    heap: await settledHeap(),
    stats: await stats(true),
    processes: processMemory(),
    canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
    contexts: await page.evaluate(() => window.__glContexts),
  }
  log('after switches', result.afterSwitches.heap, result.switches.at(-1))
} catch (error) {
  result.error = String(error?.stack ?? error)
  log('ERROR', result.error)
} finally {
  clearInterval(tick)
  result.finished = new Date().toISOString()
  save()
  log('wrote', join(out, 'result.json'))
  await browser.close().catch(() => {})
}
