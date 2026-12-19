// How much the storm replay draws, and how it decides. Pure, so it can be checked without a GPU.
//
// The picture starts at a level chosen from the graphics card's name, then watches the time between
// display frames while it is animating. If frames run slow for most of a second it steps down a
// level; if they run comfortably for a few seconds it tries a level up. A step up that turns out
// too slow is undone, and that level is not tried again for twice as long as before, so the
// quality does not flap. A step down that does not speed anything up (a screen capped at 30 frames
// a second, or a slow processor rather than a slow card) is also undone: drawing less would only
// look worse.
//
// Antialiasing (MSAA) belongs to the WebGL context and cannot be turned off without making a new
// one, so it is decided once, with the start level.

export type Level = {
  /** The most device pixels per CSS pixel drawn. */
  pixelRatio: number
  /** The sun's shadow map: its size in texels, or 0 for none. */
  shadow: 0 | 1024 | 2048
  /** The share of the rain's streaks drawn, 0 to 1. Its strength still follows the best track. */
  rain: number
  /** The cloud deck and the water at full detail (1) or plainer (0). */
  detail: 0 | 1
}

/** From the best (0) to the least. */
export const levels: Level[] = [
  { pixelRatio: 1.6, shadow: 2048, rain: 1, detail: 1 },
  { pixelRatio: 1.35, shadow: 1024, rain: 1, detail: 1 },
  { pixelRatio: 1.15, shadow: 0, rain: 0.8, detail: 1 },
  { pixelRatio: 1, shadow: 0, rain: 0.6, detail: 0 },
  { pixelRatio: 0.8, shadow: 0, rain: 0.5, detail: 0 },
]
export const lowest = levels.length - 1

/**
 * The graphics card's name, from a WebGL context made for the asking and let go at once, so that
 * only one context is ever kept. Empty where there is no WebGL 2.
 */
export function cardName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return ''
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return name || 'unknown'
  } catch {
    return ''
  }
}

export type Tier = 'software' | 'mobile' | 'integrated' | 'discrete' | 'unknown'

/** What kind of graphics card a WebGL renderer name describes. */
export function tierOf(renderer: string, touch = false): Tier {
  const r = renderer.toLowerCase()
  if (!r || r === 'unknown') return 'unknown'
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/.test(r))
    return 'software'
  if (/mali|adreno|powervr|apple a\d|sgx|tegra|videocore|immortalis|xclipse/.test(r))
    return 'mobile'
  // Safari and iPhone Chrome say only "Apple GPU": a phone or tablet if it is touched.
  if (/apple gpu/.test(r)) return touch ? 'mobile' : 'integrated'
  if (/nvidia|geforce|quadro|rtx|gtx|radeon rx|radeon pro|radeon r9|apple m\d/.test(r))
    return 'discrete'
  if (/intel|iris|uhd|hd graphics|radeon\(tm\) graphics|radeon graphics|vega \d/.test(r))
    return 'integrated'
  return 'unknown'
}

/** Where to start, and whether to ask for antialiasing, for a kind of card and a screen. */
export function startFor(tier: Tier, screen: { width: number; pixelRatio: number }) {
  const phone = screen.width < 750
  switch (tier) {
    case 'software':
      return { level: lowest, antialias: false }
    case 'mobile':
      // A phone's screen is dense enough that its own pixels smooth the edges.
      return { level: 3, antialias: false }
    case 'integrated':
      return { level: phone ? 3 : 2, antialias: !phone }
    case 'discrete':
      return { level: 0, antialias: true }
    default:
      return { level: phone ? 3 : 1, antialias: !phone }
  }
}

export type Governor = ReturnType<typeof governor>

/**
 * Watches the time between display frames and says when to change level. `sample` is given the
 * milliseconds since the last frame of a continuous animation; it returns the level to draw at,
 * which is the current one unless it has just changed. Its clock is the animation's own: the sum
 * of the frames it has been given, so a paused replay does not count as time spent slow or fast.
 */
export function governor(start: number, options: Partial<typeof defaults> = {}) {
  const o = { ...defaults, ...options }
  let level = Math.min(lowest, Math.max(0, start))
  let average = 0
  let slowFor = 0,
    fastFor = 0
  let settleUntil = 0
  let now = 0
  // The last few frames as they were, for judging a step: the running average lags behind.
  const recent = new Float64Array(10)
  let recentAt = 0,
    recentCount = 0
  const lately = () => {
    let sum = 0
    for (let i = 0; i < recentCount; i++) sum += recent[i]
    return recentCount ? sum / recentCount : 0
  }
  /** The time before which each level is not tried again from below. */
  const barred = levels.map(() => 0)
  const waits = levels.map(() => o.upAfter)
  /** A step taken and not yet confirmed: what it was, when, and the frame time before it. */
  let trial: { from: number; to: number; at: number; before: number } | undefined
  /** The lowest level worth drawing at, once a step below it has bought nothing; with the frame time then. */
  let floor = lowest,
    floorAverage = 0
  const changes: { at: number; from: number; to: number; why: string }[] = []

  function move(to: number, now: number, why: string) {
    changes.push({ at: now, from: level, to, why })
    if (changes.length > 40) changes.shift()
    level = to
    slowFor = fastFor = 0
    settleUntil = now + o.settle
  }
  return {
    get level() {
      return level
    },
    get average() {
      return average
    },
    get changes() {
      return changes.slice()
    },
    /** The animation time the governor has seen, in ms. */
    get time() {
      return now
    },
    /** A frame of continuous animation took `ms` since the one before it. */
    sample(ms: number) {
      // A pause in the animation, a tab put away and brought back: not a measure of the card.
      if (!(ms > 0) || ms > o.ignoreAbove) return level
      now += ms
      const capped = Math.min(ms, 250)
      average = average ? average + (capped - average) * o.weight : capped
      recent[recentAt] = capped
      recentAt = (recentAt + 1) % recent.length
      recentCount = Math.min(recentCount + 1, recent.length)
      if (now < settleUntil) return level
      // Frames much slower than when the floor was set: the picture has grown heavier since.
      if (floor < lowest && average > floorAverage * 1.3) floor = lowest
      const judged = trial !== undefined && now - trial.at > o.settle + o.judge
      const up = trial !== undefined && trial.to < trial.from
      const t = trial
      if (t && !up && judged) {
        trial = undefined
        if (lately() > t.before * o.helped) {
          // Drawing less bought nothing: go back, and go no lower while frames stay as they are.
          floor = t.from
          floorAverage = t.before
          move(t.from, now, 'a step down did not help')
          return level
        }
      }
      if (t && up && judged && average <= o.slow) trial = undefined
      if (average > o.slow) {
        fastFor = 0
        slowFor += ms
        const due = average > o.verySlow ? o.downAfter / 2 : o.downAfter
        if (slowFor < due) return level
        if (trial && up) {
          // The better level was too much: back down, and leave it alone for longer next time.
          trial = undefined
          waits[t!.to] = Math.min(o.longestWait, waits[t!.to] * 2)
          barred[t!.to] = now + waits[t!.to]
          move(t!.from, now, 'a step up was too slow')
          return level
        }
        // A step down still to show its worth is waited for, unless it is plainly helping.
        if (trial && lately() > trial.before * o.helped) return level
        if (level < floor) {
          const to = Math.min(floor, level + (average > o.verySlow * 2 ? 2 : 1))
          trial = { from: level, to, at: now, before: lately() }
          move(to, now, `frames at ${Math.round(average)} ms`)
        }
      } else if (average < o.fast) {
        slowFor = 0
        fastFor += ms
        const to = level - 1
        if (to >= 0 && fastFor >= waits[to] && now >= barred[to]) {
          trial = { from: level, to, at: now, before: lately() }
          move(to, now, `frames at ${Math.round(average)} ms`)
        }
      } else {
        slowFor = Math.max(0, slowFor - ms)
        fastFor = Math.max(0, fastFor - ms)
      }
      return level
    },
  }
}

export const defaults = {
  /** Frames slower than this on average are slow: under about 40 a second. */
  slow: 25,
  /** Much too slow: step sooner, and two levels at a time at twice this. */
  verySlow: 45,
  /** Frames faster than this have room to spare: about 55 a second or better. */
  fast: 18.2,
  /** How long frames must run slow before a step down, in ms of animation. */
  downAfter: 700,
  /** How long frames must run fast before the first try at the level above. */
  upAfter: 4000,
  /** The longest a level that failed is left before it is tried again. */
  longestWait: 64000,
  /** After a change, how long before frames count again: the new size settles. */
  settle: 400,
  /** How long after settling a step is judged. */
  judge: 1200,
  /** A step down helped if frames got at least this much quicker. */
  helped: 0.88,
  /** The weight of each new frame in the running average. */
  weight: 0.12,
  /** Gaps longer than this are a pause, not a frame. */
  ignoreAbove: 1000,
}
