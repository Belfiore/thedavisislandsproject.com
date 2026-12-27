// How much the storm replay draws. Pure, so it can be checked without a GPU.
//
// The picture starts at a level chosen from the graphics card's name. From there the governor it
// shares with the map moves it (src/atlas/governor.ts), by the real time between frames while
// the replay plays or the view turns: first the share of pixels drawn, then the level.
//
// Antialiasing (MSAA) belongs to the WebGL context and cannot be turned off without making a new
// one, so it is decided once, with the start level.

export type Level = {
  /** The most device pixels per CSS pixel drawn. */
  pixelRatio: number
  /** The most pixels drawn in all, in millions: a large window on a dense screen is held by this, not by the ratio. */
  megapixels: number
  /** The sun's shadow map: its size in texels, or 0 for none. */
  shadow: 0 | 1024 | 2048
  /** The share of the rain's streaks drawn, 0 to 1. Its strength still follows the best track. */
  rain: number
  /** The cloud deck and the water at full detail (1) or plainer (0). */
  detail: 0 | 1
}

/** From the best (0) to the least. The last is under what the replay had before: for a machine that could not hold the fifth. */
export const levels: Level[] = [
  { pixelRatio: 1.6, megapixels: 8.3, shadow: 2048, rain: 1, detail: 1 },
  { pixelRatio: 1.35, megapixels: 6, shadow: 1024, rain: 1, detail: 1 },
  { pixelRatio: 1.15, megapixels: 4, shadow: 0, rain: 0.8, detail: 1 },
  { pixelRatio: 1, megapixels: 3, shadow: 0, rain: 0.6, detail: 0 },
  { pixelRatio: 0.8, megapixels: 2, shadow: 0, rain: 0.5, detail: 0 },
  { pixelRatio: 0.65, megapixels: 1.2, shadow: 0, rain: 0.35, detail: 0 },
]
export const lowest = levels.length - 1
/** The level a machine with no graphics card starts at: the replay's least before there was one under it. */
export const plainest = 4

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
      return { level: plainest, antialias: false }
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
