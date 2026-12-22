// Measurements of the storm replay, for finding out why it is slow, never shown to readers. Turned
// on only by `?stormdebug=1` in the address. With it, the scene counts what each frame costs and
// what it sends to the graphics card, an overlay shows the figures over the picture, and
// `window.__stormStats()` returns them for a script. Without it none of this is made, and the
// scene's hooks are no-ops.
import type * as T from 'three'

/** True when the address asks for the replay's measurements. */
export function debugWanted() {
  if (typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).get('stormdebug') === '1'
  } catch {
    return false
  }
}

/** A fixed number of the latest samples. */
class Ring {
  private data: Float64Array
  private next = 0
  count = 0
  constructor(size: number) {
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
  summary() {
    if (!this.count) return { n: 0, avg: 0, p95: 0, worst: 0 }
    const list = Array.from(this.data.subarray(0, this.count)).sort((a, b) => a - b)
    const sum = list.reduce((n, v) => n + v, 0)
    return {
      n: list.length,
      avg: round(sum / list.length),
      p95: round(list[Math.min(list.length - 1, Math.floor(list.length * 0.95))]),
      worst: round(list[list.length - 1]),
    }
  }
}
const round = (v: number) => Math.round(v * 100) / 100

/** The parts of a frame that are timed on their own. */
export const sections = ['tick', 'sky', 'glow', 'detail', 'shadow', 'render'] as const
export type Section = (typeof sections)[number]

type Memory = { usedJSHeapSize: number; totalJSHeapSize: number }

export type Probe = ReturnType<typeof probe>

/** The scene's counters. One is made for a replay when the address asks for it. */
export function probe() {
  const size = 1200
  const interval = new Ring(size)
  const busy = new Ring(size)
  const parts = Object.fromEntries(sections.map((s) => [s, new Ring(size)])) as Record<
    Section,
    Ring
  >
  const gpu = new Ring(size)
  const react = new Ring(size)
  let counters = fresh()
  let since = performance.now()
  let marks: Partial<Record<Section, number>> = {}
  let started = 0
  let renderer: T.WebGLRenderer | undefined
  let extra: () => Record<string, unknown> = () => ({})
  let renderBegan = 0
  let lastVsync = -1,
    sameVsync = 0,
    lastFrameEnd = 0
  const totals = { contextLost: 0, contextRestored: 0, engines: 0, destroyed: 0 }
  /** Set once a script reads the figures: the overlay then stops starting its own windows. */
  let manual = false
  function fresh() {
    return {
      frames: 0,
      glowRuns: 0,
      glowMs: 0,
      shadowRenders: 0,
      detailChanges: 0,
      textureUploads: 0,
      textureBytes: 0,
      bufferUploads: 0,
      bufferBytes: 0,
      reactRenders: 0,
      hudUpdates: 0,
      longFrames: 0,
      /** The most times the scene drew within one display frame. One is right; more is a forked loop. */
      rendersPerVsync: 0,
      /** Flashes of sheet lightning. */
      flashes: 0,
    }
  }

  /** Counts what is sent to the card: texture and buffer uploads, by wrapping the context's own calls. */
  function watch(gl: WebGL2RenderingContext) {
    const g = gl as unknown as Record<string, (...a: unknown[]) => unknown>
    const bytesOf = (a: unknown[]) => {
      for (const v of a)
        if (v && typeof v === 'object' && 'byteLength' in (v as ArrayBufferView))
          return (v as ArrayBufferView).byteLength
      // From an image or a canvas: width by height by four.
      for (const v of a)
        if (v && typeof v === 'object' && 'width' in (v as { width: number }))
          return (
            (v as { width: number; height: number }).width * (v as { height: number }).height * 4
          )
      return 0
    }
    for (const name of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) {
      const real = g[name].bind(gl)
      g[name] = (...a: unknown[]) => {
        counters.textureUploads++
        counters.textureBytes += bytesOf(a)
        return real(...a)
      }
    }
    for (const name of ['bufferData', 'bufferSubData']) {
      const real = g[name].bind(gl)
      g[name] = (...a: unknown[]) => {
        counters.bufferUploads++
        counters.bufferBytes += bytesOf(a)
        return real(...a)
      }
    }
  }

  // The card's own time for a frame, where the browser offers a timer (most do not, for privacy).
  let timer:
    | { ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }; gl: WebGL2RenderingContext }
    | undefined
  const pending: WebGLQuery[] = []
  let open: WebGLQuery | null = null
  function gpuBegin() {
    if (!timer || open || pending.length > 4) return
    open = timer.gl.createQuery()
    if (open) timer.gl.beginQuery(timer.ext.TIME_ELAPSED_EXT, open)
  }
  function gpuEnd() {
    if (!timer || !open) return
    timer.gl.endQuery(timer.ext.TIME_ELAPSED_EXT)
    pending.push(open)
    open = null
    const gl = timer.gl
    while (pending.length) {
      const q = pending[0]
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break
      pending.shift()
      if (!gl.getParameter(timer.ext.GPU_DISJOINT_EXT))
        gpu.push(Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6)
      gl.deleteQuery(q)
    }
  }

  return {
    /** Hands the probe the renderer, and anything else the scene wants reported. */
    attach(r: T.WebGLRenderer, more: () => Record<string, unknown>) {
      renderer = r
      extra = more
      totals.engines++
      const gl = r.getContext() as WebGL2RenderingContext
      watch(gl)
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      timer = ext ? { ext, gl } : undefined
    },
    detach() {
      renderer = undefined
      timer = undefined
      totals.destroyed++
    },
    /** The start of a frame: `gap` is the time since the last one, in a playing replay. */
    frameStart(now: number, gap: number) {
      started = performance.now()
      marks = {}
      // Two loops drawing in one display frame share its timestamp and run back to back.
      // Software GL can also reuse a timestamp for a later frame; that gap is a real frame,
      // not a second loop, so only a draw that starts as soon as the last one ended counts.
      const sinceLast = performance.now() - lastFrameEnd
      sameVsync = now === lastVsync && lastFrameEnd > 0 && sinceLast < 2 ? sameVsync + 1 : 1
      lastVsync = now
      counters.rendersPerVsync = Math.max(counters.rendersPerVsync, sameVsync)
      if (gap > 0) {
        interval.push(gap)
        if (gap > 50) counters.longFrames++
      }
      counters.frames++
      void now
    },
    begin(section: Section) {
      marks[section] = performance.now()
      if (section === 'render') gpuBegin()
    },
    end(section: Section) {
      const at = marks[section]
      if (at !== undefined) parts[section].push(performance.now() - at)
      if (section === 'render') gpuEnd()
    },
    frameEnd() {
      lastFrameEnd = performance.now()
      busy.push(lastFrameEnd - started)
    },
    glow(ms: number) {
      counters.glowRuns++
      counters.glowMs += ms
    },
    shadow() {
      counters.shadowRenders++
    },
    flash() {
      counters.flashes++
    },
    detail() {
      counters.detailChanges++
    },
    hud() {
      counters.hudUpdates++
    },
    /** A React render of the replay's parts has begun: the first of a batch marks the time. */
    renderStart() {
      if (!renderBegan) renderBegan = performance.now()
    },
    committed() {
      if (!renderBegan) return
      counters.reactRenders++
      react.push(performance.now() - renderBegan)
      renderBegan = 0
    },
    contextLost() {
      totals.contextLost++
    },
    contextRestored() {
      totals.contextRestored++
    },
    get manual() {
      return manual
    },
    set manual(on: boolean) {
      manual = on
    },
    /** Starts a fresh window of samples and counts. */
    reset() {
      for (const r of [interval, busy, gpu, react, ...Object.values(parts)]) r.clear()
      counters = fresh()
      lastVsync = -1
      sameVsync = 0
      lastFrameEnd = 0
      since = performance.now()
    },
    /** Everything measured since the last reset, and the state of the renderer now. */
    stats() {
      const seconds = (performance.now() - since) / 1000
      const memory = (performance as unknown as { memory?: Memory }).memory
      const info = renderer?.info
      return {
        seconds: round(seconds),
        frameInterval: interval.summary(),
        frameBusy: busy.summary(),
        sections: Object.fromEntries(sections.map((s) => [s, parts[s].summary()])),
        gpuMs: gpu.summary(),
        react: react.summary(),
        ...counters,
        glowMs: round(counters.glowMs),
        glowPerSecond: round(counters.glowRuns / Math.max(seconds, 0.001)),
        shadowPerSecond: round(counters.shadowRenders / Math.max(seconds, 0.001)),
        textureMBPerSecond: round(counters.textureBytes / 1e6 / Math.max(seconds, 0.001)),
        heapMB: memory ? round(memory.usedJSHeapSize / 1e6) : null,
        calls: info?.render.calls ?? null,
        triangles: info?.render.triangles ?? null,
        geometries: info?.memory.geometries ?? null,
        textures: info?.memory.textures ?? null,
        programs: info?.programs?.length ?? null,
        pixelRatio: renderer?.getPixelRatio() ?? null,
        ...totals,
        ...extra(),
      }
    },
  }
}

/** The figures over the picture, every two seconds. Plain DOM, so it costs React nothing. */
export function overlay(host: HTMLElement, p: Probe) {
  const box = document.createElement('pre')
  box.className = 'stormDebug'
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, {
    position: 'absolute',
    left: '8px',
    bottom: '8px',
    zIndex: '5',
    margin: '0',
    padding: '6px 8px',
    font: '11px/1.35 ui-monospace, monospace',
    color: '#e8f4e8',
    background: 'rgba(0,0,0,0.72)',
    borderRadius: '4px',
    pointerEvents: 'none',
    whiteSpace: 'pre',
    maxWidth: 'calc(100% - 16px)',
    overflow: 'hidden',
  })
  host.appendChild(box)
  const id = window.setInterval(() => {
    const s = p.stats()
    // Unless a script has taken the figures over, each line covers the last two seconds.
    if (!p.manual) p.reset()
    const f = s.frameInterval,
      b = s.frameBusy
    box.textContent = [
      `frame ms  avg ${f.avg}  p95 ${f.p95}  worst ${f.worst}  (n ${f.n})`,
      `js ms     avg ${b.avg}  p95 ${b.p95}  worst ${b.worst}`,
      `gpu ms    ${s.gpuMs.n ? `avg ${s.gpuMs.avg}  p95 ${s.gpuMs.p95}` : 'no timer'}`,
      `heap ${s.heapMB ?? '?'} MB  calls ${s.calls}  tris ${s.triangles}`,
      `geo ${s.geometries}  tex ${s.textures}  progs ${s.programs}  dpr ${s.pixelRatio}`,
      `quality ${String((s as Record<string, unknown>).quality)}  glow/s ${s.glowPerSecond}  shadow/s ${s.shadowPerSecond}`,
      `tex MB/s ${s.textureMBPerSecond}  react ${s.react.avg} ms x${s.reactRenders}  lost ${s.contextLost}`,
      `draws per display frame ${s.rendersPerVsync}`,
    ].join('\n')
  }, 2000)
  return () => {
    clearInterval(id)
    box.remove()
  }
}
