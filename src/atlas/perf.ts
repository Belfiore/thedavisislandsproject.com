// Measurements of the map and the storm replay on the reader's own machine, never shown unless
// the address asks: `?perf=1`. With it, each scene counts what its frames cost, a small panel
// over the picture shows the figures, one button runs a thirty second test and another copies
// the results. Without it nothing here is made and the scenes' hooks are not called.
//
// What is shown: the graphics card's name and whether it is hardware or software, frames a
// second, the 95th percentile and the worst gap between frames, the script's time in a frame,
// the card's time where the browser offers a timer (most do not, for privacy), draw calls,
// triangles, pixels drawn, the level of the picture, and how often the shadows were drawn again.
//
// Only frames that follow one another are counted. The scene says of each frame whether the one
// before it asked for it because something was moving; the gap to a frame drawn for any other
// reason (a click, the minute turning on a still map) is the picture at rest, not a slow frame.
import type * as T from 'three'
import { tierOf } from '../components/storms/storm-quality'

/** True when the address asks for the measurements. */
export function perfWanted(search = typeof location === 'undefined' ? '' : location.search) {
  try {
    return new URLSearchParams(search).get('perf') === '1'
  } catch {
    return false
  }
}

const round = (v: number, places = 1) => Math.round(v * 10 ** places) / 10 ** places

/** A fixed number of the latest samples, with nothing made anew for each. */
export class Ring {
  private data: Float64Array
  private next = 0
  count = 0
  constructor(size = 4096) {
    this.data = new Float64Array(size)
  }
  push(v: number) {
    this.data[this.next] = v
    this.next = (this.next + 1) % this.data.length
    this.count = Math.min(this.count + 1, this.data.length)
  }
  clear() {
    this.next = this.count = 0
  }
  values() {
    return Array.from(this.data.subarray(0, this.count))
  }
}

/** What a list of frame gaps or costs comes to. Pure. */
export function summary(list: number[]) {
  if (!list.length) return { n: 0, mean: 0, p95: 0, worst: 0 }
  const sorted = [...list].sort((a, b) => a - b)
  return {
    n: sorted.length,
    mean: round(sorted.reduce((n, v) => n + v, 0) / sorted.length, 2),
    p95: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]),
    worst: round(sorted[sorted.length - 1]),
  }
}
/** The gaps between frames set against the target: 95% within 20 ms and none over 33 ms. Pure. */
export function verdict(gaps: number[]) {
  const s = summary(gaps)
  const within = gaps.length ? (100 * gaps.filter((g) => g <= 20).length) / gaps.length : 0
  const over = gaps.filter((g) => g > 33.5).length
  return {
    fps: s.mean ? round(1000 / s.mean) : 0,
    p95: s.p95,
    worst: s.worst,
    within20: round(within),
    over33: over,
    /** True when the stretch met the target. Nothing drawn is not a failure: the picture was at rest. */
    met: !gaps.length || (within >= 95 && over === 0),
  }
}

export type Figures = ReturnType<Meter['stats']>
export type Meter = ReturnType<typeof meter>

/** The counters of one scene. `more` adds what only the scene knows: its level, its buffer. */
export function meter(renderer: T.WebGLRenderer, more: () => Record<string, unknown> = () => ({})) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '') || 'unknown'
  const tier = tierOf(card, typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
  // A frame may be several passes (the shadow map, the walk's shading): they are summed for the frame.
  renderer.info.autoReset = false
  const gaps = new Ring(),
    script = new Ring(),
    card_ = new Ring(),
    draws = new Ring(),
    triangles = new Ring()
  let last = 0,
    began = 0,
    frames = 0,
    shadows = 0,
    since = performance.now(),
    sent = 0,
    mostSent = 0
  // What is sent to the card in a frame: a large upload is a hitch on any machine.
  const g = gl as unknown as Record<string, (...a: unknown[]) => unknown>
  const bytesOf = (a: unknown[]) => {
    for (const v of a) if (v && typeof v === 'object' && 'byteLength' in (v as ArrayBufferView)) return (v as ArrayBufferView).byteLength
    for (const v of a) if (v && typeof v === 'object' && 'width' in (v as { width: number })) return (v as { width: number; height: number }).width * (v as { height: number }).height * 4
    return 0
  }
  const wrapped: [string, (...a: unknown[]) => unknown][] = []
  for (const name of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) {
    const real = g[name]
    if (typeof real !== 'function') continue
    wrapped.push([name, real])
    g[name] = function (this: unknown, ...a: unknown[]) {
      sent += bytesOf(a)
      return real.apply(gl, a)
    }
  }
  // The card's own time for a frame, where there is a timer.
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null
  const pending: WebGLQuery[] = []
  let open: WebGLQuery | null = null
  function poll() {
    if (!ext) return
    while (pending.length) {
      const q = pending[0]
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break
      pending.shift()
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) card_.push(Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6)
      gl.deleteQuery(q)
    }
  }
  // The script's time in a frame, by the part of the frame it went on.
  const parts = new Map<string, { sum: number; worst: number }>()
  let part = '',
    partAt = 0
  // The last frames one by one, for finding what a single long frame was spent on (`window.__perf.frames()`).
  const recent: { at: number; ms: number; sentMB: number; parts: Record<string, number> }[] = []
  let own: Record<string, number> = {}
  function mark(name: string) {
    const now = performance.now()
    if (part) {
      const p = parts.get(part) ?? { sum: 0, worst: 0 }
      p.sum += now - partAt
      p.worst = Math.max(p.worst, now - partAt)
      parts.set(part, p)
      own[part] = round((own[part] ?? 0) + now - partAt, 2)
    }
    part = name
    partAt = now
  }
  function reset() {
    for (const ring of [gaps, script, card_, draws, triangles]) ring.clear()
    parts.clear()
    frames = shadows = 0
    mostSent = 0
    since = performance.now()
  }
  return {
    card,
    tier,
    /**
     * The start of a frame, with the display's time for it. `following` is false when nothing was
     * moving before it, so the time since the last frame is not a frame's time.
     */
    frameStart(now: number, following = true) {
      began = performance.now()
      renderer.info.reset()
      const gap = last ? now - last : 0
      if (following && gap > 0 && gap < 5000) gaps.push(gap)
      last = now
      sent = 0
      if (ext && !open && pending.length < 4) {
        open = gl.createQuery()
        if (open) gl.beginQuery(ext.TIME_ELAPSED_EXT, open)
      }
    },
    /** A part of the frame begins: the script's time until the next is counted to it. */
    part: mark,
    /** The end of a frame: everything it was to send has been sent. */
    frameEnd() {
      mark('')
      if (ext && open) {
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        pending.push(open)
        open = null
      }
      poll()
      frames++
      script.push(performance.now() - began)
      recent.push({ at: round(began), ms: round(performance.now() - began), sentMB: round(sent / 1e6, 2), parts: own })
      if (recent.length > 1500) recent.splice(0, 500)
      own = {}
      draws.push(renderer.info.render.calls)
      triangles.push(renderer.info.render.triangles)
      mostSent = Math.max(mostSent, sent)
    },
    /** The shadow map was drawn again in this frame. */
    shadow() {
      shadows++
    },
    reset,
    /** The last frames, each with when it began on the page's clock, its script time, what it sent and its parts. */
    frames: () => recent.slice(),
    /** Everything since the last reset. */
    stats() {
      const seconds = Math.max(0.001, (performance.now() - since) / 1000)
      const canvas = renderer.domElement
      const s = summary(script.values()),
        c = summary(card_.values())
      return {
        card,
        hardware: tier !== 'software',
        tier,
        seconds: round(seconds),
        frames,
        ...verdict(gaps.values()),
        scriptMs: s.mean,
        scriptWorstMs: s.worst,
        gpuMs: c.n ? c.mean : null,
        gpuP95Ms: c.n ? c.p95 : null,
        draws: Math.round(summary(draws.values()).mean),
        triangles: Math.round(summary(triangles.values()).mean),
        pixels: canvas.width * canvas.height,
        buffer: `${canvas.width}x${canvas.height}`,
        shadowRedraws: shadows,
        shadowsPerSecond: round(shadows / seconds),
        uploadWorstMB: round(mostSent / 1e6, 2),
        /** Each part of a frame: the script's mean time in it and its worst, in milliseconds. */
        parts: Object.fromEntries([...parts].map(([name, p]) => [name, [round(p.sum / Math.max(1, frames), 2), round(p.worst)]])),
        ...more(),
      }
    },
    dispose() {
      for (const [name, real] of wrapped) g[name] = real
      for (const q of pending) gl.deleteQuery(q)
      if (open) gl.deleteQuery(open)
    },
  }
}

/** One part of the thirty second test: what to do on each display frame for so many seconds. */
export type Stage = {
  name: string
  seconds: number
  /** True when the picture should be moving throughout: a stage with almost no frames then missed the target. */
  moves?: boolean
  begin?: () => void
  /** Called every display frame with the seconds since the stage began and its share done, 0 to 1. */
  step?: (t: number, share: number) => void
  end?: () => void
}

type Result = { stage: string } & Record<string, unknown>

/** The results as a table to paste, with the page's address and the browser under it. */
export function report(results: Result[], where: { address: string; browser: string; screen: string }) {
  const head = ['stage', 'fps', 'p95', 'worst', 'within20', 'over33', 'scriptMs', 'gpuMs', 'draws', 'triangles', 'buffer', 'level', 'shadowRedraws', 'uploadWorstMB', 'met']
  const cell = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'boolean' ? (v ? 'yes' : 'NO') : String(v))
  const first = results[0] ?? {}
  return [
    `Davis Islands Project, perf test, ${new Date().toISOString()}`,
    `Address: ${where.address}`,
    `Card: ${cell(first.card)} (${first.hardware ? 'hardware' : 'SOFTWARE ONLY'}, ${cell(first.tier)})`,
    `Screen: ${where.screen}`,
    `Browser: ${where.browser}`,
    '',
    '| ' + head.join(' | ') + ' |',
    '|' + head.map(() => '---').join('|') + '|',
    ...results.map((r) => '| ' + head.map((k) => cell(r[k])).join(' | ') + ' |'),
    '',
    'Target: 60 fps; 95% of frames within 20 ms; none over 33 ms.',
  ].join('\n')
}

/**
 * The panel over the picture. `stages` is asked for the test when its button is pressed, so it
 * may differ from view to view (the map, the walk). Returns what takes the panel away again.
 * The same test can be run from a script: `window.__perf.run()` resolves with the results, and
 * `window.__perf.stats()` reads the figures as they stand.
 */
export function overlay(host: HTMLElement, m: Meter, stages: () => Stage[]) {
  const box = document.createElement('div')
  box.className = 'perfPanel'
  Object.assign(box.style, {
    position: 'absolute',
    left: '8px',
    top: '8px',
    zIndex: '40',
    padding: '6px 8px',
    font: '11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
    color: '#e8f4e8',
    background: 'rgba(12,20,16,0.86)',
    borderRadius: '4px',
    maxWidth: 'min(430px, calc(100% - 16px))',
    pointerEvents: 'auto',
    userSelect: 'text',
  })
  const text = document.createElement('pre')
  Object.assign(text.style, { margin: '0 0 6px', whiteSpace: 'pre-wrap', font: 'inherit' })
  text.setAttribute('aria-live', 'off')
  const button = (label: string) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    Object.assign(b.style, { font: 'inherit', color: '#10201a', background: '#f3ede0', border: '0', borderRadius: '3px', padding: '4px 8px', marginRight: '6px', cursor: 'pointer' })
    return b
  }
  const run = button('Run 30 s test'),
    copy = button('Copy results')
  copy.disabled = true
  box.append(text, run, copy)
  host.appendChild(box)
  let results: Result[] = [],
    running = '',
    stopped = false
  const where = () => ({ address: location.href, browser: navigator.userAgent, screen: `${screen.width}x${screen.height} at ${devicePixelRatio}x, window ${innerWidth}x${innerHeight}` })
  function show() {
    const s = m.stats()
    const lines = [
      `${s.card}`,
      `${s.hardware ? 'hardware' : 'SOFTWARE ONLY'} (${s.tier})`,
      `fps ${s.fps}   p95 ${s.p95} ms   worst ${s.worst} ms`,
      `script ${s.scriptMs} ms   gpu ${s.gpuMs === null ? 'no timer' : s.gpuMs + ' ms'}`,
      `draws ${s.draws}   triangles ${s.triangles}`,
      `pixels ${s.buffer} (${round(s.pixels / 1e6, 2)} MP)`,
      `level ${String((s as Record<string, unknown>).level ?? '?')}   shadow redraws ${s.shadowsPerSecond}/s   upload ${s.uploadWorstMB} MB`,
    ]
    const slowest = Object.entries(s.parts).sort((a, b) => b[1][1] - a[1][1])[0]
    if (slowest) lines.push(`slowest part: ${slowest[0]} ${slowest[1][1]} ms (mean ${slowest[1][0]})`)
    if (running) lines.push(`testing: ${running}`)
    else if (results.length) lines.push('', ...results.map((r) => `${String(r.stage).padEnd(10)} ${String(r.fps).padStart(5)} fps  p95 ${r.p95}  worst ${r.worst}  ${r.met ? 'ok' : 'MISSED'}`))
    text.textContent = lines.join('\n')
  }
  const timer = window.setInterval(() => {
    show()
    // Outside a test each reading covers the last second.
    if (!running) m.reset()
  }, 1000)
  function test(): Promise<Result[]> {
    if (running) return Promise.resolve(results)
    const list = stages()
    results = []
    copy.disabled = true
    run.disabled = true
    return new Promise((resolve) => {
      let index = -1,
        from = 0
      const next = (now: number) => {
        const done = list[index]
        if (done) {
          done.end?.()
          const s = m.stats()
          // Something that should have moved and drew a frame or two in all that time did not keep up, whatever its gaps were.
          results.push({ stage: done.name, ...s, met: s.met && !(done.moves && s.frames < done.seconds * 20) })
        }
        index++
        const stage = list[index]
        if (!stage || stopped) {
          running = ''
          run.disabled = false
          copy.disabled = !results.length
          show()
          return resolve(results)
        }
        running = `${stage.name} (${index + 1} of ${list.length})`
        from = now
        stage.begin?.()
        m.reset()
        requestAnimationFrame(tick)
      }
      // The test's own frame callback only moves the controls, as a hand would: the scenes draw from their own loops.
      const tick = (now: number) => {
        const stage = list[index]
        const t = (now - from) / 1000
        if (stopped || t >= stage.seconds) return next(now)
        stage.step?.(t, t / stage.seconds)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(next)
    })
  }
  run.addEventListener('click', () => void test())
  copy.addEventListener('click', () => {
    const words = report(results, where())
    const done = () => {
      copy.textContent = 'Copied'
      window.setTimeout(() => (copy.textContent = 'Copy results'), 1500)
    }
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(words).then(done, () => window.prompt('Copy the results:', words))
    else window.prompt('Copy the results:', words)
  })
  const api = { run: test, stats: () => m.stats(), reset: () => m.reset(), frames: () => m.frames(), results: () => results, report: () => report(results, where()) }
  ;(window as unknown as { __perf?: typeof api }).__perf = api
  show()
  return () => {
    stopped = true
    clearInterval(timer)
    box.remove()
    const w = window as unknown as { __perf?: typeof api }
    if (w.__perf === api) delete w.__perf
  }
}
