// The storm replay's picture. The island is the atlas's own: its land and seawall, streets,
// greenery, measured buildings, marinas, hospital and airfield, built by the same functions that
// build /explore and left as they are. What is added here is the weather over it and the water
// through it: a sky that follows the sun over Tampa, a bay that stands where the East Bay gauge
// read, water over the land where the lidar model says the bay could reach, rain, lightning, the
// island's lights, and the lots with a demolition permit afterwards.
//
// What is true to scale and what is not:
//   The island is drawn level, as the atlas draws it. The water over a place stands at its
//   modelled depth above that place, in true metres: gauge level minus the level at which the
//   4 m flood raster says the bay reaches it. So depth and extent are the model's; the gentle
//   slope of the real ground is not drawn.
//   The bay floor round the island is illustrative. The lidar has no depths.
//   The AquaFence line is illustrative: a ring round the hospital's mapped wings, kept on land.
//   Buildings are today's: City outlines at January 2025 lidar heights. Nothing is backdated.
import * as T from 'three'
import { geometry, dispose, Surface, undergrowth } from '@/atlas/geometry'
import { shoreField, ripples, tile, waterLevel, cell, type ShoreField } from '@/atlas/water'
import { marina } from '@/atlas/marina'
import { waterfront } from '@/atlas/waterfront'
import { islandMesh, surroundMesh } from '@/atlas/street/mesh'
import { local, type AtlasData } from '@/atlas/geo'
import { skyPalette } from '@/atlas/sky'
import { wings } from '@/content/landmarks'
import { flora, grove, type Air } from '@/atlas/flora'
import { sceneBuildings, type Grove } from '@/content/scene'
import type { IslandBuilding } from '@/content/island'
import { theatre } from '@/content/storm-theatre'
import { clamp, smooth, type Snapshot, type ViewId } from './storm-sim'
import * as glsl from './storm-shaders'
import type { Probe } from './storm-debug'
import { frameLoop } from './storm-loop'
import { meter } from '@/atlas/perf'
import { levels, tierOf, startFor, cardName } from './storm-quality'
import { governor as makeGovernor, measureDisplay, ratioFor, type Motion } from '@/atlas/governor'

type XY = [number, number]
export type Assets = {
  atlas: AtlasData
  island: IslandBuilding[]
  /** Every tree the lidar found away from the Village (src/content/trees.ts). */
  trees: Grove
  /** The flood raster, a byte a cell: 0 water, 255 not modelled, else tenths of a foot NAVD88. */
  cells: Uint8Array | Uint8ClampedArray
  raster: { width: number; height: number }
}
export type Hooks = {
  /** Called once a frame with the seconds of play since the last, for the state to draw. */
  tick: (seconds: number) => Snapshot
  /** Sheet lightning has shown: how strong, and the seconds before its thunder should arrive. */
  flash?: (strength: number, delay: number) => void
  /** The graphics context was lost. */
  lost?: () => void
  /** The browser has given the context back, and the picture is drawn again. */
  restored?: () => void
  /** Measurements, only with `?stormdebug=1` (storm-debug.ts). */
  probe?: Probe
}

/** The scene height the water is drawn at when it only just reaches a place: above kerb and asphalt. */
export const groundLine = 0.72
/**
 * The level, in feet above NAVD88, that the open bay is drawn against. Chosen so that mean higher
 * high water at East Bay (0.86 ft) stands where the atlas draws the bay, 1.4 m down the seawall.
 * It comes to 6.17 ft, within an inch of the island's median ground in the lidar (6.15 ft).
 */
export const datum = 0.86 + (groundLine - waterLevel) / 0.3048
/** Scene metres for a level in the open bay. */
export const bayHeight = (level: number) => groundLine + (level - datum) * 0.3048

const inRing = (x: number, z: number, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
const nearRing = (x: number, z: number, ring: XY[]) => {
  let best = Infinity
  for (let i = 1; i < ring.length; i++) {
    const [ax, az] = ring[i - 1],
      [bx, bz] = ring[i]
    const dx = bx - ax,
      dz = bz - az
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
/** The convex hull of some points, anticlockwise. */
function hull(points: XY[]) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: XY, a: XY, b: XY) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: XY[]) => {
    const out: XY[] = []
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    out.pop()
    return out
  }
  return [...half(p), ...half(p.reverse())]
}

/**
 * The line of the hospital's flood barrier, for the picture: the hull of its mapped wings pushed
 * out 16 m, and drawn back wherever that would stand it in the bay. Illustrative, and closed.
 */
export function barrierRing(shore: ShoreField): XY[] {
  const corners = hull(wings.flatMap((w) => w.ring.map((p) => local(p) as XY)))
  const cx = corners.reduce((n, p) => n + p[0], 0) / corners.length,
    cz = corners.reduce((n, p) => n + p[1], 0) / corners.length
  const out: XY[] = []
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i],
      b = corners[(i + 1) % corners.length]
    const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9))
    for (let k = 0; k < steps; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / steps,
        z = a[1] + ((b[1] - a[1]) * k) / steps
      const far = Math.hypot(x - cx, z - cz) || 1
      let reach = far + 16
      // Stand it at least 5 m behind the seawall.
      while (
        reach > far * 0.5 &&
        shore.toWater(cx + ((x - cx) / far) * reach, cz + ((z - cz) / far) * reach) < 5
      )
        reach -= 1.5
      out.push([cx + ((x - cx) / far) * reach, cz + ((z - cz) / far) * reach])
    }
  }
  out.push(out[0])
  return out
}

/**
 * The level at which the bay reaches each 3 m square of the scene, in tenths of a foot, laid on
 * the shore field's frame. Squares the raster does not cover take the nearest island value, so
 * the water's edge meets the seawall; open bay takes the datum. `dry` rings are never reached.
 */
export function reachField(
  shore: ShoreField,
  assets: Pick<Assets, 'cells' | 'raster'>,
  dry: XY[][] = [],
) {
  const fine = 2
  const size = cell / fine
  const width = shore.width * fine,
    height = shore.height * fine
  const data = new Uint8Array(width * height)
  const [a, b, c, d, e, f] = theatre.raster.frame
  const { cells, raster } = assets
  let queue: number[] = []
  for (let j = 0; j < height; j++) {
    const z = shore.north + (j + 0.5) * size
    for (let i = 0; i < width; i++) {
      const x = shore.west + (i + 0.5) * size
      const px = Math.floor(a * x + b * z + c),
        py = Math.floor(d * x + e * z + f)
      if (px < 0 || py < 0 || px >= raster.width || py >= raster.height) continue
      const v = cells[py * raster.width + px]
      if (v >= 1 && v <= 254) {
        data[j * width + i] = v
        queue.push(j * width + i)
      }
    }
  }
  // Spread the island's values outward a square at a time, up to 120 m.
  for (let step = 0; step < 40 && queue.length; step++) {
    const next: number[] = []
    for (const at of queue) {
      const i = at % width
      for (const to of [at - width, at + width, i ? at - 1 : -1, i < width - 1 ? at + 1 : -1]) {
        if (to < 0 || to >= data.length || data[to]) continue
        data[to] = data[at]
        next.push(to)
      }
    }
    queue = next
  }
  const open = Math.round(datum * 10)
  for (let i = 0; i < data.length; i++) if (!data[i]) data[i] = open
  for (const ring of dry) {
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - shore.west) / size)),
      i1 = Math.min(width - 1, Math.ceil((Math.max(...xs) - shore.west) / size))
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - shore.north) / size)),
      j1 = Math.min(height - 1, Math.ceil((Math.max(...zs) - shore.north) / size))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        if (inRing(shore.west + (i + 0.5) * size, shore.north + (j + 0.5) * size, ring))
          data[j * width + i] = 255
  }
  return {
    data,
    width,
    height,
    /** Feet above NAVD88 at which the bay reaches a point. 25.5 is never. */
    at(x: number, z: number) {
      const i = Math.floor((x - shore.west) / size),
        j = Math.floor((z - shore.north) / size)
      return i < 0 || j < 0 || i >= width || j >= height ? datum : data[j * width + i] / 10
    },
  }
}

/** Noise that repeats without a seam, three decks of it, for the cloud. */
function cloudNoise(size = 256) {
  let seed = 20240926
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const data = new Uint8Array(size * size * 4)
  for (let channel = 0; channel < 3; channel++) {
    const sum = new Float32Array(size * size)
    let weight = 0
    for (let octave = 0; octave < 5; octave++) {
      const n = (channel === 2 ? 8 : 4) << octave
      const lattice = new Float32Array(n * n).map(random)
      const gain = Math.pow(0.55, octave)
      weight += gain
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * n,
          y0 = Math.floor(fy),
          ty = fy - y0,
          sy = ty * ty * (3 - 2 * ty)
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * n,
            x0 = Math.floor(fx),
            tx = fx - x0,
            sx = tx * tx * (3 - 2 * tx)
          const v = (i: number, j: number) => lattice[(j % n) * n + (i % n)]
          const top = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx,
            bottom = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx
          sum[y * size + x] += (top + (bottom - top) * sy) * gain
        }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.round((255 * sum[i]) / weight)
  }
  for (let i = 0; i < size * size; i++) data[i * 4 + 3] = 255
  const map = new T.DataTexture(data, size, size, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

type Pose = { x: number; y: number; z: number; distance: number; turn: number; tilt: number }
const degrees = Math.PI / 180
/** The chosen views. `bearing` is the compass direction looked along; `tilt` is from straight down. */
const posed: Record<
  ViewId,
  {
    x: number
    z: number
    y?: number
    distance: number
    bearing: number
    tilt: number
    tall?: { distance: number; bearing: number; tilt: number; x?: number; z?: number }
  }
> = {
  overview: {
    x: 560,
    z: 120,
    distance: 5300,
    bearing: 316,
    tilt: 64,
    tall: { distance: 8000, bearing: 352, tilt: 50, x: 380, z: 420 },
  },
  seawall: {
    x: -395,
    z: 150,
    y: 1,
    distance: 210,
    bearing: 36,
    tilt: 81,
    tall: { distance: 300, bearing: 28, tilt: 79 },
  },
  tgh: {
    x: -80,
    z: -1740,
    distance: 900,
    bearing: 322,
    tilt: 56,
    tall: { distance: 1250, bearing: 350, tilt: 55 },
  },
  airport: {
    x: 760,
    z: 690,
    distance: 1750,
    bearing: 28,
    tilt: 61,
    tall: { distance: 2900, bearing: 8, tilt: 54 },
  },
  village: {
    x: 424,
    z: -495,
    y: 2,
    distance: 340,
    bearing: 332,
    tilt: 69,
    tall: { distance: 520, bearing: 340, tilt: 64 },
  },
}
export function poseOf(id: ViewId, aspect: number): Pose {
  const p = posed[id]
  const q = aspect < 1 && p.tall ? { ...p, ...p.tall } : p
  return {
    x: q.x,
    y: p.y ?? 0,
    z: q.z,
    distance: q.distance,
    turn: -q.bearing * degrees,
    tilt: q.tilt * degrees,
  }
}
const wrap = (angle: number) => angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** The sky's colours, read once from the hex values: the sky is worked out every frame. */
const P = (hex: string) => new T.Color(hex)
// The colours themselves are in src/atlas/sky.ts, shared with the atlas.
const palette = {
  zenith: skyPalette.zenith.map(P),
  horizon: skyPalette.horizon.map(P),
  warmHorizon: P(skyPalette.warmHorizon),
  grey: skyPalette.grey.map(P),
  greyLow: skyPalette.greyLow.map(P),
  twilight: P(skyPalette.twilight),
  sun: skyPalette.sun.map(P),
  cloudLit: skyPalette.cloudLit.map(P),
  cloudDark: skyPalette.cloudDark.map(P),
}
const sky = { grey: new T.Color(), greyLow: new T.Color(), by: new T.Color() }
export type Sky = ReturnType<typeof emptySky>
function emptySky() {
  return {
    day: 0,
    zenith: new T.Color(),
    horizon: new T.Color(),
    twilight: new T.Color(),
    cloudLit: new T.Color(),
    cloudDark: new T.Color(),
    fog: new T.Color(),
    sun: new T.Color(),
    /** The strength of the sun's own light on the ground, through the cloud. */
    direct: 0,
    /** The strength of the light from the whole sky. */
    ambient: 0,
    /** How much of a patch of ground a passing cloud takes the sun from: nothing under a clear or a closed sky. */
    shade: 0,
  }
}

/**
 * The colours of the sky and its light for a sun height in degrees, cloud, rain and the glow of the
 * city. Fills `out` when given one, so a frame makes no new colours.
 */
export function skyOf(
  elevation: number,
  cloud: number,
  rain: number,
  glow: number,
  out: Sky = emptySky(),
) {
  const day = smooth(-7, 9, elevation)
  const low = smooth(-9, -1, elevation) * (1 - smooth(3, 17, elevation))
  const heavy = Math.pow(cloud, 1.4)
  const { by } = sky
  // A clear sky from night through twilight to day.
  const [zn, zt, zd] = palette.zenith,
    [hn, ht, hd] = palette.horizon
  out.zenith
    .copy(zn)
    .lerp(zt, smooth(-12, -3, elevation))
    .lerp(zd, smooth(-3, 12, elevation))
  out.horizon
    .copy(hn)
    .lerp(ht, smooth(-12, -3, elevation))
    .lerp(hd, smooth(-3, 12, elevation))
  out.horizon.lerp(palette.warmHorizon, low * 0.6 * (1 - heavy * 0.9))
  // Under cloud: grey by day, darker in rain; by night the deck is a cold slate, carrying what glow
  // the county's lights still give it.
  const [g0, g1, g2, g3] = palette.grey
  const grey = sky.grey.copy(g0).lerp(g1, glow).lerp(by.copy(g2).lerp(g3, rain), day)
  const [l0, l1, l2, l3] = palette.greyLow
  const greyLow = sky.greyLow.copy(l0).lerp(l1, glow).lerp(by.copy(l2).lerp(l3, rain), day)
  out.zenith.lerp(grey, heavy)
  out.horizon.lerp(greyLow, heavy)
  out.twilight.copy(palette.twilight).multiplyScalar(low * 0.55 * (1 - heavy * 0.9))
  out.sun.copy(palette.sun[0]).lerp(palette.sun[1], smooth(0, 24, elevation))
  const sunPower = smooth(-2, 14, elevation)
  const [c0, c1, c2, c3, c4] = palette.cloudLit
  out.cloudLit
    .copy(c0)
    .lerp(c1, glow)
    .lerp(by.copy(c2).lerp(c3, rain * 0.9 + heavy * 0.1), day)
    .lerp(c4, low * 0.55 * (1 - rain) * (1 - heavy * 0.85))
  const [d0, d1, d2, d3] = palette.cloudDark
  out.cloudDark
    .copy(d0)
    .lerp(d1, glow)
    .lerp(by.copy(d2).lerp(d3, Math.max(rain, heavy * 0.6)), day)
  out.fog.copy(out.horizon).lerp(out.cloudLit, 0.25 * cloud)
  out.day = day
  out.direct = 2.9 * sunPower * (1 - 0.94 * Math.pow(cloud, 1.2))
  out.ambient = mix(0.5 + 0.4 * glow * cloud, 1.5 - 0.55 * heavy - 0.25 * rain, day)
  out.shade = 0.42 * sunPower * smooth(0.04, 0.3, cloud) * (1 - smooth(0.55, 0.9, cloud))
  return out
}

export function start(
  canvas: HTMLCanvasElement,
  assets: Assets,
  hooks: Hooks,
  /** `perf` counts what the frames cost, for the panel that `?perf=1` shows (src/atlas/perf.ts). */
  options: { card?: string; antialias?: boolean; level?: number; perf?: boolean } = {},
) {
  const host = canvas.parentElement!
  // The card decides the level to start at, and whether to ask for antialiasing, which cannot be
  // changed afterwards without a new context (storm-quality.ts).
  const card = options.card ?? cardName()
  const tier = tierOf(card, matchMedia('(pointer: coarse)').matches)
  const begin = startFor(tier, { width: innerWidth, pixelRatio: devicePixelRatio })
  // The measurements page may ask for antialiasing on or off, and a level held, to time them.
  if (options.antialias !== undefined) begin.antialias = options.antialias
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: begin.antialias,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const software = tier === 'software'
  // 0 draws everything; each level after draws less (storm-quality.ts). The governor moves it.
  let quality = begin.level
  const governor = makeGovernor({ levels: levels.length, start: quality })
  /** A level held by the measurements page, or null to let the governor choose. */
  let forced: number | null = null
  if (options.level !== undefined && options.level >= 0 && options.level < levels.length)
    quality = forced = Math.round(options.level)
  const probe = hooks.probe
  const perf = options.perf ? meter(renderer, () => ({ level: quality, pixelRatio: renderer.getPixelRatio(), antialias: renderer.getContextAttributes()?.antialias ?? null, playing: running })) : undefined
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 2, 90000)
  const { atlas } = assets

  // ── The island, as the atlas builds it ──
  const shoreline = atlas.land.map((ring) => ring.map(local) as XY[])
  const shore = shoreField(shoreline)
  const { terrain, town } = geometry(atlas)
  const greenery = undergrowth(atlas, shore)
  const docks = marina(atlas, shore)
  const shoreside = waterfront(atlas)
  const around = surroundMesh()
  // Patches of 100 m, as the map draws them: a close view sends the card only what it shows.
  // A machine drawing on the processor keeps the measured roofs and leaves out the windows and doors,
  // which a storm view cannot tell apart and which made a close chapter take a minute to settle.
  const isle = islandMesh(assets.island, true, !software)
  const trees = flora(grove(assets.trees))
  town.add(greenery.group, docks.group, shoreside.ground, shoreside.paint, around.group, isle.group, trees.group)
  scene.add(terrain, town)

  // ── The hospital's barrier, and the level at which the bay reaches every place ──
  const barrier = barrierRing(shore)
  const reach = reachField(shore, assets, [barrier])
  const fence = new Surface()
  {
    const [inner, outer, top] = ['#c9d6dc', '#eef3f5', 2.4]
    fence.ribbon(barrier, -0.5, 0.5, top, outer)
    const face = new T.Color(inner)
    for (let i = 1; i < barrier.length; i++) {
      const [ax, az] = barrier[i - 1],
        [bx, bz] = barrier[i]
      fence.tri([ax, top, az], [ax, 0.5, az], [bx, 0.5, bz], face)
      fence.tri([ax, top, az], [bx, 0.5, bz], [bx, top, bz], face)
    }
  }
  const fenceMesh = fence.mesh()
  fenceMesh.name = 'AquaFence (illustrative line)'
  fenceMesh.castShadow = true
  // The barrier is the one thing drawn to be found in the dark: it keeps a little of its own light.
  const fencePaint = fenceMesh.material as T.MeshLambertMaterial
  fencePaint.emissive.set('#9fb6c6')
  scene.add(fenceMesh)

  // ── What every material reads of the weather ──
  const xs = shoreline.flatMap((ring) => ring.map((p) => p[0])),
    zs = shoreline.flatMap((ring) => ring.map((p) => p[1]))
  const bounds = {
    west: Math.min(...xs),
    east: Math.max(...xs),
    north: Math.min(...zs),
    south: Math.max(...zs),
  }
  const lampCell = 6
  const lampFrame = {
    west: bounds.west - 60,
    north: bounds.north - 60,
    width: Math.ceil((bounds.east - bounds.west + 120) / lampCell),
    height: Math.ceil((bounds.south - bounds.north + 120) / lampCell),
  }
  const lampData = new Uint8Array(lampFrame.width * lampFrame.height)
  const lampMap = new T.DataTexture(
    lampData,
    lampFrame.width,
    lampFrame.height,
    T.RedFormat,
    T.UnsignedByteType,
  )
  lampMap.magFilter = T.LinearFilter
  lampMap.minFilter = T.LinearMipmapLinearFilter
  lampMap.generateMipmaps = true
  lampMap.needsUpdate = true
  const shoreMap = new T.DataTexture(
    shore.data,
    shore.width,
    shore.height,
    T.RGFormat,
    T.UnsignedByteType,
  )
  shoreMap.magFilter = shoreMap.minFilter = T.LinearFilter
  shoreMap.needsUpdate = true
  const reachMap = new T.DataTexture(
    reach.data,
    reach.width,
    reach.height,
    T.RedFormat,
    T.UnsignedByteType,
  )
  reachMap.magFilter = reachMap.minFilter = T.LinearFilter
  reachMap.needsUpdate = true
  const rippleMap = new T.DataTexture(ripples(), tile, tile, T.RGBAFormat, T.UnsignedByteType)
  rippleMap.wrapS = rippleMap.wrapT = T.RepeatWrapping
  rippleMap.magFilter = T.LinearFilter
  rippleMap.minFilter = T.LinearMipmapLinearFilter
  rippleMap.generateMipmaps = true
  rippleMap.anisotropy = 4
  rippleMap.needsUpdate = true
  const noiseMap = cloudNoise()
  const u = {
    uSunDir: { value: new T.Vector3(0, 1, 0) },
    uSunColor: { value: new T.Color() },
    uZenith: { value: new T.Color() },
    uHorizon: { value: new T.Color() },
    uTwilight: { value: new T.Color() },
    uCloudLit: { value: new T.Color() },
    uCloudDark: { value: new T.Color() },
    uFogColor: { value: new T.Color() },
    uFogDensity: { value: 0.00002 },
    uCover: { value: 0 },
    uShade: { value: 0 },
    uFlash: { value: 0 },
    uFlashDir: { value: new T.Vector3(-1, 0.3, 0).normalize() },
    uTime: { value: 0 },
    uWind: { value: new T.Vector2(1, 0) },
    uScud: { value: 0 },
    uMist: { value: 0 },
    uNoise: { value: noiseMap },
    uShore: { value: shoreMap },
    uReach: { value: reachMap },
    uFrame: {
      value: new T.Vector4(
        shore.west,
        shore.north,
        1 / (shore.width * cell),
        1 / (shore.height * cell),
      ),
    },
    uLevel: { value: 0.86 },
    uGround: { value: groundLine },
    uDatum: { value: datum },
    uRipple: { value: rippleMap },
    uLights: { value: lampMap },
    uLightFrame: {
      value: new T.Vector4(
        lampFrame.west,
        lampFrame.north,
        1 / (lampFrame.width * lampCell),
        1 / (lampFrame.height * lampCell),
      ),
    },
    uGlow: { value: new T.Color('#ffb066') },
    uNight: { value: 0 },
    uChop: { value: 0.5 },
    uMurk: { value: 0 },
    uShallow: { value: new T.Color() },
    uDeep: { value: new T.Color() },
    uAmbient: { value: new T.Color() },
    uWet: { value: 0 },
    uSheen: { value: new T.Color() },
    uAfter: { value: -1 },
    uLift: { value: 0 },
    uOut: { value: 0 },
    uHighest: { value: 0 },
    uScale: { value: 1 },
    uRain: { value: 0 },
    uFall: { value: new T.Vector3(0, -26, 0) },
    uBox: { value: new T.Vector3(110, 80, 110) },
    uTint: { value: new T.Color() },
    /** The drawing buffer's size in pixels, for streaks of a set width on screen. */
    uViewport: { value: new T.Vector2(1, 1) },
    /** How hard the wind blows, 0 to 1: it bends the trees. */
    uGale: { value: 0 },
    /** The way to the storm's centre across the ground, for the cloud's bands. */
    uStorm: { value: new T.Vector2(0, -1) },
    uRainView: { value: new T.Matrix4() },
    /** The cloud deck and the water at full detail (1) or plainer (0): the level's to say. */
    uDetail: { value: 1 },
  }

  // ── The film of wet over the atlas's materials, and two things only the replay needs of them:
  //    a house on a permitted lot comes down on its day, and a boat afloat rides the water. ──
  const soaked = new Set<T.Material>()
  function soak(
    material: T.Material,
    lots = false,
    floats = false,
    /** Plants, which lean and sway in the wind. */
    sway = false,
    /** The bay bottom: wet wherever the bay has left it. */
    bed = false,
  ) {
    if (soaked.has(material) || !(material instanceof T.MeshLambertMaterial)) return
    soaked.add(material)
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vStormWorld;\n' +
            (lots ? 'attribute float aGone;\nuniform float uAfter;\n' : '') +
            (floats ? 'attribute float aFloat;\nuniform float uLift;\n' : '') +
            (sway ? 'uniform float uTime;\nuniform vec2 uWind;\nuniform float uGale;\n' : ''),
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\n' +
            (lots
              ? 'float stormGone = aGone < 0.0 ? 0.0 : smoothstep(aGone - 6.0, aGone + 6.0, uAfter);\n#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb, vec3(0.5, 0.19, 0.1), stormGone * 0.85);\n#endif\n'
              : ''),
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n' +
            (lots
              ? 'transformed.y = mix(transformed.y, min(transformed.y, 0.6), stormGone);\n'
              : '') +
            (floats ? 'transformed.y += aFloat * uLift;\n' : '') +
            (sway ? glsl.swayVertex : ''),
        )
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvec4 stormAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nstormAt = instanceMatrix * stormAt;\n#endif\nvStormWorld = (modelMatrix * stormAt).xyz;',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\n' + (bed ? '#define STORM_BED\n' : '') + (sway ? '#define STORM_PLANT\n' : '') + glsl.soakPars,
        )
        .replace('#include <opaque_fragment>', glsl.soakFragment + '#include <opaque_fragment>')
    }
    material.customProgramCacheKey = () =>
      'storm' +
      (lots ? ':lots' : '') +
      (floats ? ':floats' : '') +
      (sway ? ':sway' : '') +
      (bed ? ':bed' : '')
    material.needsUpdate = true
  }
  /** A fallen house casts no shadow: the same fall, for the shadow pass. */
  const fallen = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  fallen.onBeforeCompile = (shader) => {
    shader.uniforms.uAfter = u.uAfter
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aGone;\nuniform float uAfter;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloat stormGone = aGone < 0.0 ? 0.0 : smoothstep(aGone - 6.0, aGone + 6.0, uAfter);\ntransformed.y = mix(transformed.y, min(transformed.y, 0.6), stormGone);',
      )
  }

  // ── The lots with a demolition permit, and the building drawn on each today, if there is one ──
  const outlined = (lonLat: [number, number][], height: number, area: number) => {
    const ring = lonLat.map((p) => local(p) as XY)
    const bx = ring.map((p) => p[0]),
      bz = ring.map((p) => p[1])
    return {
      ring,
      west: Math.min(...bx),
      east: Math.max(...bx),
      north: Math.min(...bz),
      south: Math.max(...bz),
      height,
      area,
    }
  }
  const footprints = [...assets.island, ...sceneBuildings].map((b) =>
    outlined(b.ring, b.height.eave || b.height.value, b.area),
  )
  // The hospital's wings are drawn by the atlas as a landmark, not as measured blocks: they are lit all the same.
  const wingPrints = wings.map((w) => outlined(w.ring as [number, number][], w.level, w.area))
  const lots = theatre.demolitions.lots.map(([x, z, issued, rebuild]) => {
    let on = footprints.find(
      (f) => x >= f.west && x <= f.east && z >= f.north && z <= f.south && inRing(x, z, f.ring),
    )
    if (!on) {
      let best = 18
      for (const f of footprints) {
        if (x < f.west - 18 || x > f.east + 18 || z < f.north - 18 || z > f.south + 18) continue
        const far = nearRing(x, z, f.ring)
        if (far < best) {
          best = far
          on = f
        }
      }
    }
    return { x, z, issued, rebuild, on }
  })
  const marked = lots.filter((l) => l.on).map((l) => ({ ...l.on!, issued: l.issued }))
  /** Marks the corners of any permitted lot's building in a mesh with the day its permit was issued. */
  function dateLots(mesh: T.Mesh) {
    const position = mesh.geometry.getAttribute('position')
    if (!position || mesh.geometry.getAttribute('aGone')) return
    const gone = new Float32Array(position.count).fill(-1)
    mesh.geometry.computeBoundingBox()
    const box = mesh.geometry.boundingBox!
    const reachable = marked.filter(
      (f) =>
        f.east > box.min.x - 3 &&
        f.west < box.max.x + 3 &&
        f.south > box.min.z - 3 &&
        f.north < box.max.z + 3,
    )
    if (reachable.length)
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          z = position.getZ(i)
        for (const f of reachable) {
          if (x < f.west - 2.6 || x > f.east + 2.6 || z < f.north - 2.6 || z > f.south + 2.6)
            continue
          if (inRing(x, z, f.ring) || nearRing(x, z, f.ring) < 2.6) {
            gone[i] = f.issued
            break
          }
        }
      }
    mesh.geometry.setAttribute('aGone', new T.BufferAttribute(gone, 1))
    mesh.customDepthMaterial = fallen
  }
  /** Readies whatever the atlas has built since the last look. */
  function adopt() {
    let changed = false
    const each = (root: T.Object3D, lotted: boolean) =>
      root.traverse((o) => {
        if (!(o instanceof T.Mesh) || o.userData.storm) return
        o.userData.storm = true
        changed = true
        o.raycast = () => {}
        const lit = [o.material].flat().some((m) => m instanceof T.MeshLambertMaterial)
        // The atlas's plants are instanced meshes in a group it names Greenery. Those round the Village stand among its
        // houses, and are none of them: a house's shadow would take the place of their leaves'.
        const plant = o instanceof T.InstancedMesh && o.parent?.name === 'Greenery'
        const house = lotted && lit && !plant
        if (house) dateLots(o)
        for (const m of [o.material].flat()) soak(m, house, false, plant)
      })
    each(isle.group, true)
    each(around.group, true)
    each(terrain, false)
    each(town, false)
    each(fenceMesh, false)
    return changed
  }
  // The fleet: boats afloat ride the water, boats ashore stay where they stand.
  {
    const fleet = docks.group.getObjectByName('fleet') as T.Mesh | undefined
    if (fleet) {
      const afloat = docks.plan.boats.filter((b) => !b.ashore)
      const ashore = docks.plan.boats.filter((b) => b.ashore)
      const position = fleet.geometry.getAttribute('position')
      const floats = new Float32Array(position.count)
      const nearest = (list: typeof afloat, x: number, z: number) =>
        list.reduce((best, b) => Math.min(best, Math.hypot(b.x - x, b.z - z) / b.length), Infinity)
      // Vertices come a boat at a time, so the answer for one corner is nearly always the answer for the next.
      let last = { x: Infinity, z: Infinity, value: 0 }
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          z = position.getZ(i)
        if (Math.hypot(x - last.x, z - last.z) > 1.5)
          last = { x, z, value: nearest(afloat, x, z) <= nearest(ashore, x, z) ? 1 : 0 }
        floats[i] = last.value
      }
      fleet.geometry.setAttribute('aFloat', new T.BufferAttribute(floats, 1))
      fleet.material = (fleet.material as T.Material).clone()
      fleet.userData.storm = true
      fleet.raycast = () => {}
      soak(fleet.material as T.Material, false, true)
    }
  }
  // What is held on the card stands still once every view has been seen: no form of plant waits for its first plant.
  greenery.steady()
  trees.steady()
  around.steady()
  greenery.detail(false, new T.Vector3(), 0)
  trees.detail(false, new T.Vector3(), 0)
  around.detail(false, false)
  adopt()

  // ── The bay bottom near the island. Illustrative. ──
  const bedAt = (sea: number) => -1.7 - 2.8 * smooth(0, 200, sea)
  {
    const step = 12
    const bed = new Surface()
    const mud = new T.Color('#7d7660'),
      silt = new T.Color('#4f5246')
    const tone = (x: number, z: number, sea: number) =>
      mud
        .clone()
        .lerp(silt, smooth(10, 150, sea) * 0.8 + 0.2 * Math.sin(x * 0.05) * Math.sin(z * 0.043))
    for (let z = bounds.north - 240; z < bounds.south + 240; z += step)
      for (let x = bounds.west - 240; x < bounds.east + 240; x += step) {
        const seas = [
          shore.toLand(x, z),
          shore.toLand(x + step, z),
          shore.toLand(x, z + step),
          shore.toLand(x + step, z + step),
        ]
        if (
          Math.min(...seas) > 230 ||
          (Math.max(...seas) === 0 && shore.toWater(x + step / 2, z + step / 2) > 14)
        )
          continue
        const at = (dx: number, dz: number, sea: number): [number, number, number] => [
          x + dx,
          bedAt(sea),
          z + dz,
        ]
        const colour = tone(x, z, seas[0])
        bed.tri(at(0, 0, seas[0]), at(0, step, seas[2]), at(step, 0, seas[1]), colour)
        bed.tri(at(step, 0, seas[1]), at(0, step, seas[2]), at(step, step, seas[3]), colour)
      }
    const mesh = bed.mesh()
    mesh.name = 'Bay bottom (illustrative)'
    mesh.receiveShadow = true
    mesh.raycast = () => {}
    scene.add(mesh)
    soak(mesh.material, false, false, false, true)
    mesh.userData.storm = true
  }

  // ── The water: the open bay, and a finer sheet over the island and its shore ──
  const waterUniforms = u
  const bay = new T.Mesh(
    new T.PlaneGeometry(88000, 88000).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      vertexShader: glsl.waterVertex,
      fragmentShader: glsl.waterFragment,
      uniforms: waterUniforms,
      defines: { FAR: 1 },
    }),
  )
  bay.frustumCulled = false
  bay.name = 'Bay'
  const sheetGeometry = new T.BufferGeometry()
  {
    const step = 8
    const cols = Math.ceil((bounds.east - bounds.west + 160) / step),
      rows = Math.ceil((bounds.south - bounds.north + 160) / step)
    const index = new Int32Array((cols + 1) * (rows + 1)).fill(-1)
    const positions: number[] = [],
      faces: number[] = []
    const corner = (i: number, j: number) => {
      const key = j * (cols + 1) + i
      if (index[key] < 0) {
        index[key] = positions.length / 3
        positions.push(bounds.west - 80 + i * step, 0, bounds.north - 80 + j * step)
      }
      return index[key]
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = bounds.west - 80 + (i + 0.5) * step,
          z = bounds.north - 80 + (j + 0.5) * step
        if (shore.toLand(x, z) > 62) continue
        const [a, b, c, d] = [
          corner(i, j),
          corner(i + 1, j),
          corner(i, j + 1),
          corner(i + 1, j + 1),
        ]
        faces.push(a, c, b, b, c, d)
      }
    sheetGeometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    sheetGeometry.setIndex(faces)
  }
  const sheet = new T.Mesh(
    sheetGeometry,
    new T.ShaderMaterial({
      vertexShader: glsl.waterVertex,
      fragmentShader: glsl.waterFragment,
      uniforms: waterUniforms,
      transparent: true,
    }),
  )
  sheet.frustumCulled = false
  sheet.renderOrder = 2
  sheet.name = 'Water over the land (modelled)'
  scene.add(bay, sheet)

  // ── The sky ──
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      vertexShader: glsl.skyVertex,
      fragmentShader: glsl.skyFragment,
      uniforms: u,
      side: T.BackSide,
      depthTest: false,
      depthWrite: false,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = -10
  scene.add(dome)
  const mist = new T.FogExp2('#ffffff', 0.00002)
  scene.fog = mist
  const sun = new T.DirectionalLight('#fff2df', 2)
  // Whether the sun casts shadows is the level's to say (`apply`), not the hour's: turning it on
  // and off at dusk and dawn would rebuild every lit material's shader each time.
  sun.castShadow = false
  sun.shadow.camera.near = 500
  sun.shadow.camera.far = 9000
  sun.shadow.bias = -0.00004
  const daylight = new T.HemisphereLight('#f3f7fb', '#e8dcc3', 1)
  scene.add(sun, sun.target, daylight)

  // ── Rain: streaks in a box that travels with the camera, one quad each, drawn in one call. The
  //    shader stretches each along its fall in the wind and lights it by lightning and the lamps. ──
  const drops = 5200
  const rainGeometry = new T.InstancedBufferGeometry()
  {
    // A quad: across (-1 or 1) and along (0 at the head of a streak, 1 at its tail).
    rainGeometry.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3),
    )
    rainGeometry.setIndex([0, 2, 1, 1, 2, 3])
    const drop = new Float32Array(drops * 4)
    let n = 7
    const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
    for (let i = 0; i < drops; i++)
      drop.set([random() * 110, random() * 80, random() * 110, random()], i * 4)
    rainGeometry.setAttribute('aDrop', new T.InstancedBufferAttribute(drop, 4))
    rainGeometry.instanceCount = drops
  }
  // The rain is always close to the eye, so it is drawn through its own near view and over the scene.
  const rain = new T.Mesh(
    rainGeometry,
    new T.ShaderMaterial({
      vertexShader: glsl.rainVertex,
      fragmentShader: glsl.rainFragment,
      uniforms: u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  rain.frustumCulled = false
  rain.renderOrder = 20
  scene.add(rain)
  const rainCamera = new T.PerspectiveCamera(32, 1, 0.5, 400)

  // ── The island's lights: windows on the measured buildings, and lamps along the streets ──
  const lamps: {
    x: number
    y: number
    z: number
    seed: number
    reach: number
    size: number
    weight: number
  }[] = []
  {
    let n = 99
    const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
    for (const f of [...footprints, ...wingPrints]) {
      const cx = (f.west + f.east) / 2,
        cz = (f.north + f.south) / 2
      const at = reach.at(cx, cz)
      let round = 0
      for (let i = 1; i < f.ring.length; i++)
        round += Math.hypot(f.ring[i][0] - f.ring[i - 1][0], f.ring[i][1] - f.ring[i - 1][1])
      const floors = Math.max(1, Math.min(9, Math.floor(f.height / 3.6)))
      const each = f.area > 900 ? 16 : 13
      const count = Math.min(
        90,
        Math.max(2, Math.round((round / each) * (f.area > 900 ? floors * 0.8 : 1))),
      )
      const seed = random()
      for (let k = 0; k < count; k++) {
        // A point along the outline, a hand outside the wall.
        let along = random() * round
        let i = 1
        for (; i < f.ring.length - 1; i++) {
          const side = Math.hypot(f.ring[i][0] - f.ring[i - 1][0], f.ring[i][1] - f.ring[i - 1][1])
          if (along <= side) break
          along -= side
        }
        const [ax, az] = f.ring[i - 1],
          [bx, bz] = f.ring[i]
        const side = Math.hypot(bx - ax, bz - az) || 1
        const x = ax + ((bx - ax) * along) / side,
          z = az + ((bz - az) * along) / side
        const out = Math.hypot(x - cx, z - cz) || 1
        const floor = Math.floor(random() * floors)
        lamps.push({
          x: x + ((x - cx) / out) * 0.25,
          y: 0.5 + 1.7 + floor * 3.5,
          z: z + ((z - cz) / out) * 0.25,
          // A house goes dark as one, give or take a room.
          seed: clamp(seed + (random() - 0.5) * 0.08, 0.001, 0.999),
          reach: at,
          size: 3.4 + random() * 1.8,
          weight: 0.5,
        })
      }
    }
    for (const line of atlas.lines) {
      if (!['residential', 'tertiary', 'secondary', 'primary', 'unclassified'].includes(line.kind))
        continue
      const p = line.p.map(local)
      let carried = 20
      for (let i = 1; i < p.length; i++) {
        const [ax, az] = p[i - 1],
          [bx, bz] = p[i]
        const side = Math.hypot(bx - ax, bz - az)
        for (; carried < side; carried += 46) {
          const way = lamps.length % 2 ? 1 : -1
          const x = ax + ((bx - ax) * carried) / side + ((bz - az) / side) * 5.5 * way,
            z = az + ((bz - az) * carried) / side - ((bx - ax) / side) * 5.5 * way
          if (shore.toWater(x, z) < 2) continue
          lamps.push({
            x,
            y: 0.5 + 7,
            z,
            seed: random(),
            reach: reach.at(x, z),
            size: 7.5,
            weight: 1,
          })
        }
        carried -= side
      }
    }
  }
  const lampGeometry = new T.BufferGeometry()
  lampGeometry.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      lamps.flatMap((l) => [l.x, l.y, l.z]),
      3,
    ),
  )
  lampGeometry.setAttribute(
    'aSeed',
    new T.Float32BufferAttribute(
      lamps.map((l) => l.seed),
      1,
    ),
  )
  lampGeometry.setAttribute(
    'aReach',
    new T.Float32BufferAttribute(
      lamps.map((l) => l.reach),
      1,
    ),
  )
  lampGeometry.setAttribute(
    'aSize',
    new T.Float32BufferAttribute(
      lamps.map((l) => l.size),
      1,
    ),
  )
  const lampMesh = new T.Points(
    lampGeometry,
    new T.ShaderMaterial({
      vertexShader: glsl.lampVertex,
      fragmentShader: glsl.lampFragment,
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  lampMesh.frustumCulled = false
  lampMesh.renderOrder = 6
  lampMesh.name = 'Lights'
  scene.add(lampMesh)
  /** How many lamps burn, of all of them: the county's share out, and every lamp the water has reached. */
  const burning = (out: number, highest: number) =>
    lamps.reduce((n, l) => n + (l.seed > out && l.reach > highest ? 1 : 0), 0)
  let lampState = ''
  /** How many lamps burn, counted when the glow is drawn again (for the checks). */
  let burningNow = lamps.length
  const scratch = new Float32Array(lampData.length)
  /** The warmth the lamps throw on the ground and the water round them, redrawn when lamps go out. */
  function glow(out: number, highest: number) {
    const key = out.toFixed(2) + ':' + highest.toFixed(1)
    if (key === lampState) return
    lampState = key
    burningNow = burning(out, highest)
    const began = probe ? performance.now() : 0
    scratch.fill(0)
    const { width, height } = lampFrame
    for (const l of lamps) {
      const county = 1 - smooth(l.seed - 0.015, l.seed + 0.015, out),
        dry = 1 - smooth(l.reach - 0.3, l.reach + 0.05, highest)
      if (county * dry < 0.01) continue
      const i = Math.floor((l.x - lampFrame.west) / lampCell),
        j = Math.floor((l.z - lampFrame.north) / lampCell)
      if (i < 1 || j < 1 || i >= width - 1 || j >= height - 1) continue
      scratch[j * width + i] += l.weight * county * dry
    }
    // Two passes of a small blur: a lamp lights a few metres round it.
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < height; j++) {
        let before = 0
        for (let i = 0; i < width - 1; i++) {
          const here = scratch[j * width + i]
          scratch[j * width + i] = (before + here * 2 + scratch[j * width + i + 1]) / 4
          before = here
        }
      }
      for (let i = 0; i < width; i++) {
        let before = 0
        for (let j = 0; j < height - 1; j++) {
          const here = scratch[j * width + i]
          scratch[j * width + i] = (before + here * 2 + scratch[(j + 1) * width + i]) / 4
          before = here
        }
      }
    }
    for (let i = 0; i < scratch.length; i++) lampData[i] = Math.min(255, scratch[i] * 900)
    lampMap.needsUpdate = true
    probe?.glow(performance.now() - began)
  }

  // ── The lots, marked on the day each permit was issued ──
  const ringGeometry = new T.RingGeometry(8, 11, 28).rotateX(-Math.PI / 2)
  const innerGeometry = new T.RingGeometry(3.5, 6, 24).rotateX(-Math.PI / 2)
  const postGeometry = new T.CylinderGeometry(0.9, 0.9, 1, 8).translate(0, 0.5, 0)
  const paint = (hex: string) =>
    new T.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
      fog: false,
    })
  const permitRings = new T.InstancedMesh(ringGeometry, paint('#b3593b'), lots.length)
  const permitPosts = new T.InstancedMesh(postGeometry, paint('#b3593b'), lots.length)
  const rebuildRings = new T.InstancedMesh(innerGeometry, paint('#12615b'), lots.length)
  for (const mesh of [permitRings, permitPosts, rebuildRings]) {
    mesh.frustumCulled = false
    mesh.renderOrder = 8
    mesh.raycast = () => {}
    mesh.visible = false
    scene.add(mesh)
  }
  permitRings.name = 'Demolition permits (recorded, by issue date)'
  rebuildRings.name = 'New-house permits (recorded)'
  let lotDay = NaN
  const matrix = new T.Matrix4()
  function markLots(day: number, spread: number) {
    const shown = day >= 0
    permitRings.visible = permitPosts.visible = rebuildRings.visible = shown
    if (!shown || (Math.abs(day - lotDay) < 0.5 && spread === lotSpread)) return
    lotDay = day
    lotSpread = spread
    lots.forEach((lot, i) => {
      const grown = smooth(lot.issued - 4, lot.issued + 8, day)
      const again = lot.rebuild < 0 ? 0 : smooth(lot.rebuild - 4, lot.rebuild + 8, day)
      // From across the island a ring is drawn wider, so a lot can still be told.
      permitRings.setMatrixAt(
        i,
        matrix
          .makeScale(grown * spread || 1e-4, 1, grown * spread || 1e-4)
          .setPosition(lot.x, 1.0, lot.z),
      )
      permitPosts.setMatrixAt(
        i,
        matrix
          .makeScale(
            0.7 * spread * grown || 1e-4,
            grown * 7 * spread || 1e-4,
            0.7 * spread * grown || 1e-4,
          )
          .setPosition(lot.x, 1.0, lot.z),
      )
      rebuildRings.setMatrixAt(
        i,
        matrix
          .makeScale(again * spread || 1e-4, 1, again * spread || 1e-4)
          .setPosition(lot.x, 1.06, lot.z),
      )
    })
    permitRings.instanceMatrix.needsUpdate =
      permitPosts.instanceMatrix.needsUpdate =
      rebuildRings.instanceMatrix.needsUpdate =
        true
  }
  let lotSpread = 1

  // ── The camera: a chosen view flown to, or the reader's own orbit, both eased ──
  let width = 0,
    height = 0
  let pose: Pose = poseOf('overview', 1.6)
  let goal: Pose = { ...pose }
  let flight: { from: Pose; to: Pose; start: number; duration: number } | undefined
  const limit = (p: Pose): Pose => ({
    x: clamp(p.x, bounds.west - 500, bounds.east + 500),
    y: p.y,
    z: clamp(p.z, bounds.north - 500, bounds.south + 500),
    distance: clamp(p.distance, 70, 14000),
    turn: p.turn,
    tilt: clamp(p.tilt, 0.12, 1.5),
  })
  const target = new T.Vector3()
  const passing = new T.Vector3()
  function stand(p: Pose) {
    const flat = Math.sin(p.tilt)
    target.set(p.x, p.y, p.z)
    camera.position.set(
      p.x + p.distance * flat * Math.sin(p.turn),
      p.y + p.distance * Math.cos(p.tilt),
      p.z + p.distance * flat * Math.cos(p.turn),
    )
    camera.lookAt(target)
    // A near plane well out from a high camera keeps the kerbs from flickering through the streets.
    camera.near = Math.max(2, camera.position.y * 0.3)
    camera.far = 90000
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function view(id: ViewId, instant = false) {
    const to = limit(poseOf(id, width / Math.max(1, height)))
    if (instant || reduced.matches) {
      flight = undefined
      pose = { ...to }
      goal = { ...to }
    } else {
      // Fly the short way round.
      const from = { ...pose }
      to.turn = from.turn + wrap(to.turn - from.turn)
      flight = { from, to, start: performance.now(), duration: 2200 }
      goal = { ...to }
    }
    // The canvas still describes the last drawn frame. Until this view has been drawn, a rest
    // check would otherwise see the previous chapter standing still and move on, and the roof
    // squares this view wants would be built only on a later visit.
    canvas.dataset.moving = '1'
    canvas.dataset.roofs = 'waiting'
    // Ask now for the roofs this view will want. A slow flight can skip the places in between.
    if (to.distance < 2100) {
      passing.set(to.x, to.y, to.z)
      isle.want(true, passing, to.distance * 0.75)
      roofsWaiting = true
    }
    poke()
  }
  const pointers = new Map<number, { x: number; y: number }>()
  let pinch = 0
  function onDown(e: PointerEvent) {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    pinch = 0
    flight = undefined
  }
  function onMove(e: PointerEvent) {
    const was = pointers.get(e.pointerId)
    if (!was) return
    const dx = e.clientX - was.x,
      dy = e.clientY - was.y
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size >= 2) {
      // Two fingers: apart to come closer, and together up or down to tilt.
      const [a, b] = [...pointers.values()]
      const gap = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch)
        goal = limit({
          ...goal,
          distance: goal.distance * (pinch / Math.max(1, gap)),
          tilt: goal.tilt - (dy * 0.5) / 260,
        })
      pinch = gap
    } else if (e.shiftKey || e.buttons === 2) {
      // Slide the ground under the pointer.
      const perPixel =
        (2 * goal.distance * Math.tan((camera.fov * degrees) / 2)) / Math.max(1, height)
      const cos = Math.cos(goal.turn),
        sin = Math.sin(goal.turn)
      const up = (dy * perPixel) / Math.max(0.3, Math.cos(goal.tilt))
      goal = limit({
        ...goal,
        x: goal.x - dx * perPixel * cos - up * sin,
        z: goal.z + dx * perPixel * sin - up * cos,
      })
    } else
      goal = limit({
        ...goal,
        turn: goal.turn - dx * 0.0052,
        tilt: e.pointerType === 'touch' ? goal.tilt : goal.tilt - dy * 0.004,
      })
    poke()
  }
  function onUp(e: PointerEvent) {
    pointers.delete(e.pointerId)
    pinch = 0
  }
  function onWheel(e: WheelEvent) {
    // The page scrolls past the picture unless the reader has taken hold of it.
    if (!e.ctrlKey && document.activeElement !== canvas) return
    e.preventDefault()
    flight = undefined
    goal = limit({ ...goal, distance: goal.distance * Math.exp(e.deltaY * 0.0012) })
    poke()
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const step: Partial<Pose> | undefined = {
      ArrowLeft: { turn: goal.turn - 0.14 },
      ArrowRight: { turn: goal.turn + 0.14 },
      ArrowUp: { tilt: goal.tilt - 0.07 },
      ArrowDown: { tilt: goal.tilt + 0.07 },
      '+': { distance: goal.distance / 1.25 },
      '=': { distance: goal.distance / 1.25 },
      '-': { distance: goal.distance * 1.25 },
    }[e.key]
    if (!step) return
    e.preventDefault()
    flight = undefined
    goal = limit({ ...goal, ...step })
    poke()
  }
  const noMenu = (e: Event) => e.preventDefault()
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('keydown', onKey)
  canvas.addEventListener('contextmenu', noMenu)
  // A lost context is asked back (preventDefault). When the browser returns it, three makes its
  // buffers, textures and shaders again from what it holds, and the picture is drawn afresh.
  const lost = (e: Event) => {
    e.preventDefault()
    probe?.contextLost()
    hooks.lost?.()
  }
  const restored = () => {
    probe?.contextRestored()
    shadowKey = ''
    lampState = ''
    resize()
    poke(3)
    hooks.restored?.()
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)

  function resize() {
    width = host.clientWidth
    height = host.clientHeight
    if (!width || !height) return
    camera.aspect = rainCamera.aspect = width / height
    rainCamera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    rescale(1)
    renderer.getDrawingBufferSize(u.uViewport.value)
    poke()
  }
  /** The device pixels to a CSS pixel of a picture at rest: what the level allows, by ratio and by count. */
  const restRatio = () => ratioFor(width, height, window.devicePixelRatio, { pixelRatio: Math.min(levels[quality].pixelRatio, width < 700 ? 1.5 : 1.6), megapixels: levels[quality].megapixels })
  /** Draws with a share of the picture's pixels: fewer while it moves on a machine that needs it, all of them at rest (governor.ts). */
  function rescale(share: number) {
    const ratio = Math.max(0.35, restRatio() * share)
    if (Math.abs(ratio - renderer.getPixelRatio()) < 0.001) return
    renderer.setPixelRatio(ratio)
    renderer.getDrawingBufferSize(u.uViewport.value)
  }
  const sized = new ResizeObserver(resize)
  sized.observe(host)

  /** Parts of the picture left out by the measurements page, to see what each costs. */
  const hidden = new Set<string>()
  const parts: Record<string, () => T.Object3D[]> = {
    sky: () => [dome],
    bay: () => [bay],
    sheet: () => [sheet],
    lamps: () => [lampMesh],
    buildings: () => [isle.group, around.group],
    greenery: () => [greenery.group, trees.group],
    town: () => [town],
    bed: () => scene.children.filter((o) => o.name === 'Bay bottom (illustrative)'),
  }

  // ── A frame ──
  let last = 0,
    // What was moving in the last frame, if it asked for this one: the time between the two is then a frame's time.
    following: Motion | '' = '',
    running = false,
    clock = 0,
    flashAt = 0,
    flashPower = 0,
    nextFlash = 9,
    shadowKey = '',
    shadowAt = -Infinity
  const sunward = new T.Vector3(0.4, 0.8, 0.3)
  const across = new T.Vector3(),
    upward = new T.Vector3(),
    aim = new T.Vector3()
  // What a frame would otherwise make anew each time: the sky's colours, a few fixed colours, the
  // buoys found by name, and the last shadow's settings.
  const look = skyOf(0, 0, 0, 0)
  const white = new T.Color('#ffffff'),
    sand = new T.Color('#e8dcc3'),
    shallow = new T.Color('#4f9f98'),
    shallowMurk = new T.Color('#6d7c68'),
    deep = new T.Color('#1e5d79'),
    deepMurk = new T.Color('#3d4f4c'),
    flashTint = new T.Color(),
    buoys = docks.group.getObjectByName('buoys')
  const shadowWas = [NaN, NaN, NaN, NaN, NaN, NaN],
    shadowNow = [0, 0, 0, 0, 0, 0]
  /** The view the roofs and leaves were last chosen for. */
  const detailWas = { x: NaN, z: NaN, distance: NaN }
  /** The eye the plants are drawn for: far crowns are single masses, as they are on the map from afar. */
  const air: Air = { eye: camera.position, sharp: 1, still: true }
  /** When the plants were last chosen for it. */
  let plantedAt = -Infinity
  /** True where the houses round the Village have their roofs: near them, and once the island's squares are built. */
  let housed = false
  /** True while a close view still has roof squares waiting to be built, one square a frame. */
  let roofsWaiting = false
  /** Frames still to draw with every built roof square shown, so the card uploads them. */
  let uploadFrames = 0
  let frames = 0
  let state: Snapshot | undefined
  // One loop, however often it is poked, from inside a frame or out (storm-loop.ts).
  const loop = frameLoop(frame, () => {
    last = 0
  })
  function poke(frames = 2) {
    loop.poke(frames)
  }
  /** Draws at a level: its pixels, its shadow map, its rain and its detail. */
  function apply(next: number) {
    quality = next
    const level = levels[quality]
    const size = Math.min(level.shadow, innerWidth < 750 ? 1024 : 2048)
    if (size && sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.setScalar(size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    sun.castShadow = size > 0
    shadowKey = ''
    u.uDetail.value = level.detail
    resize()
  }
  /** Draws a frame. True while the weather or the camera needs the next one. */
  function frame(now: number) {
    if (!width || !height) {
      canvas.dataset.drawing = '0'
      return false
    }
    canvas.dataset.drawing = '1'
    // A frame drawn after the loop had come to rest follows nothing: the time since the last is not its cost.
    perf?.frameStart(now, last > 0)
    probe?.frameStart(now, running && last ? now - last : 0)
    const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0
    // A card that cannot keep up draws less, and one with room to spare draws more.
    // Only frames of a playing replay or a moving view are a measure of the card: a still picture
    // draws when it is poked, and the gap then is idle time, not the cost of a frame.
    if (last && following && forced === null && governor.sample(now - last, following)) {
      if (governor.level !== quality) apply(governor.level)
    }
    last = now
    probe?.begin('tick')
    const s = (state = hooks.tick(running ? seconds : 0))
    probe?.end('tick')
    probe?.begin('sky')
    // The flash clock runs while a flash is showing, even if the weather has just been stilled:
    // otherwise a pause mid-flash freezes the glow and the loop never comes to rest.
    const flashing = flashPower > 0 && clock - flashAt >= 0 && clock - flashAt <= 1.2
    if (running || flashing) clock += seconds
    const after = s.after !== null

    // The sky and its light.
    const cityGlow = 0.25 + 0.75 * (1 - s.outage.drawn)
    skyOf(s.sun.elevation, s.cloud, s.rain, cityGlow, look)
    const high = Math.max(s.sun.elevation, 3) * degrees,
      round = s.sun.azimuth * degrees
    // Below the horizon the light keeps the direction of the last of the sun, at no strength.
    sunward
      .set(Math.sin(round) * Math.cos(high), Math.sin(high), -Math.cos(round) * Math.cos(high))
      .normalize()
    u.uSunDir.value
      .set(
        Math.sin(round) * Math.cos(s.sun.elevation * degrees),
        Math.sin(s.sun.elevation * degrees),
        -Math.cos(round) * Math.cos(s.sun.elevation * degrees),
      )
      .normalize()
    u.uSunColor.value.copy(look.sun).multiplyScalar(smooth(-3, 8, s.sun.elevation))
    u.uZenith.value.copy(look.zenith)
    u.uHorizon.value.copy(look.horizon)
    u.uTwilight.value.copy(look.twilight)
    u.uCloudLit.value.copy(look.cloudLit)
    u.uCloudDark.value.copy(look.cloudDark)
    u.uFogColor.value.copy(look.fog)
    u.uCover.value = s.cloud
    u.uShade.value = look.shade
    u.uScud.value = smooth(0.25, 0.8, s.rain)
    u.uMist.value = s.rain
    u.uFogDensity.value = mist.density = 0.000016 + 0.00007 * s.rain + 0.000018 * s.cloud
    mist.color.copy(look.fog)
    u.uNight.value = Math.max(1 - smooth(-6, 3, s.sun.elevation), 0.3 * s.cloud * s.rain)
    u.uTime.value = clock
    fencePaint.emissiveIntensity = 0.5 * u.uNight.value

    // Sheet lightning: seldom, soft, and only inside the storm's rain.
    if (running && !after && s.rain > 0.4 && !reduced.matches) {
      nextFlash -= seconds
      if (nextFlash <= 0) {
        nextFlash = 9 + Math.random() * (26 - 14 * s.rain)
        flashAt = clock
        flashPower = 0.35 + Math.random() * 0.45
        // Toward the storm, a little either way, low in the sky.
        const toward = (s.centre.bearing + (Math.random() - 0.5) * 80) * degrees
        u.uFlashDir.value.set(Math.sin(toward), 0.32, -Math.cos(toward)).normalize()
        hooks.flash?.(flashPower, 1 + Math.random() * 2)
        probe?.flash()
      }
    }
    const since = clock - flashAt
    // One swell and a fainter echo: up in a twentieth of a second, gone in under one.
    const flash =
      flashPower *
      (since < 0 || since > 1.2
        ? 0
        : Math.min(1, since / 0.05) * Math.exp(-since / 0.22) +
          0.45 * smooth(0.16, 0.2, since) * Math.exp(-(since - 0.2) / 0.16))
    u.uFlash.value = flash
    if (flash > 0.002) poke()

    sun.color.copy(look.sun)
    sun.intensity = look.direct
    daylight.color
      .copy(look.zenith)
      .lerp(look.cloudLit, 0.55)
      .lerp(white, 0.35 * look.day)
    daylight.groundColor.copy(look.horizon).lerp(sand, 0.5 * look.day)
    daylight.intensity = look.ambient + flash * 0.5
    renderer.toneMappingExposure = mix(2.3, 1.0, look.day)

    // The wind, the water and the wet.
    const toward = s.windToward * degrees
    const gale = smooth(8, 70, s.wind)
    u.uGale.value = gale
    u.uStorm.value.set(Math.sin(s.centre.bearing * degrees), -Math.cos(s.centre.bearing * degrees))
    u.uWind.value.set(Math.sin(toward), -Math.cos(toward)).multiplyScalar(0.6 + 2.4 * gale)
    u.uChop.value = 0.45 + 1.45 * gale
    u.uMurk.value = Math.max(gale, smooth(4, 6.5, s.highest) * (after ? 0 : 1))
    u.uLevel.value = s.level
    u.uShallow.value.copy(shallow).lerp(shallowMurk, u.uMurk.value * 0.85)
    u.uDeep.value.copy(deep).lerp(deepMurk, u.uMurk.value * 0.85)
    u.uAmbient.value.copy(daylight.color).multiplyScalar(daylight.intensity * 0.62)
    u.uWet.value = s.wet
    u.uSheen.value
      .copy(look.horizon)
      .lerp(look.cloudLit, 0.5 * s.cloud)
      .multiplyScalar(0.95)
      .add(flashTint.setRGB(0.6, 0.68, 0.85).multiplyScalar(flash * 0.4))
    u.uOut.value = s.outage.drawn
    u.uHighest.value = after ? -9 : s.highest
    u.uAfter.value = after ? s.after! : -1
    u.uLift.value = Math.max(bedAt(0) + 0.25, bayHeight(s.level)) - waterLevel
    if (buoys) buoys.position.y = u.uLift.value
    u.uRain.value = 0.26 * s.rain
    rain.visible = s.rain > 0.02 && !hidden.has('rain')
    rainGeometry.instanceCount = Math.round(drops * levels[quality].rain)
    u.uFall.value.set(Math.sin(toward) * s.wind * 0.46, -24, -Math.cos(toward) * s.wind * 0.46)
    u.uTint.value.copy(look.cloudLit).lerp(look.horizon, 0.5).multiplyScalar(1.2)
    probe?.end('sky')
    probe?.begin('glow')
    glow(u.uOut.value, u.uHighest.value)
    probe?.end('glow')
    probe?.begin('detail')

    // The camera.
    let moving = false
    if (flight) {
      const t = clamp((now - flight.start) / flight.duration)
      const k = t * t * t * (t * (6 * t - 15) + 10)
      const { from, to } = flight
      pose = {
        x: mix(from.x, to.x, k),
        y: mix(from.y, to.y, k),
        z: mix(from.z, to.z, k),
        distance: Math.exp(mix(Math.log(from.distance), Math.log(to.distance), k)),
        turn: mix(from.turn, to.turn, k),
        tilt: mix(from.tilt, to.tilt, k),
      }
      if (t >= 1) flight = undefined
      moving = true
    } else {
      const k = 1 - Math.exp(-Math.max(seconds, 1 / 120) / 0.13)
      const next: Pose = {
        x: mix(pose.x, goal.x, k),
        y: mix(pose.y, goal.y, k),
        z: mix(pose.z, goal.z, k),
        distance: mix(pose.distance, goal.distance, k),
        turn: mix(pose.turn, goal.turn, k),
        tilt: mix(pose.tilt, goal.tilt, k),
      }
      moving =
        Math.abs(next.distance - goal.distance) > goal.distance * 0.0005 ||
        Math.abs(next.turn - goal.turn) > 0.0004 ||
        Math.abs(next.tilt - goal.tilt) > 0.0004 ||
        Math.hypot(next.x - goal.x, next.z - goal.z) > goal.distance * 0.0005
      pose = moving ? next : { ...goal }
    }
    stand(pose)
    // A view that is turning may be drawn with fewer pixels, a replay that is only playing with a few fewer, and a still
    // picture is drawn whole (governor.ts). The frame in which the view comes to rest is already whole again.
    const motion: Motion | 'still' = moving || flight ? 'camera' : running ? 'ambient' : 'still'
    rescale(forced === null ? governor.scale(motion) : 1)
    following = motion === 'still' ? '' : motion
    dome.position.copy(camera.position)
    rainCamera.position.copy(camera.position)
    rainCamera.quaternion.copy(camera.quaternion)
    rainCamera.updateMatrixWorld()
    u.uRainView.value.multiplyMatrices(rainCamera.projectionMatrix, rainCamera.matrixWorldInverse)
    u.uScale.value =
      (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * degrees) / 2))
    markLots(after ? s.after! : -1, clamp(pose.distance / 1500, 1, 4.2))

    // Roofs and leaves where the camera is close enough to tell them.
    const span = pose.distance * 0.75
    const close = pose.distance < 2100
    // Chosen again when the view has moved. Roof squares are then built one a frame, so a
    // close view that wants several new squares does not stall the page on a slow machine.
    let changed = false
    if (
      target.x !== detailWas.x ||
      target.z !== detailWas.z ||
      pose.distance !== detailWas.distance
    ) {
      // A slow frame can jump a long way along a flight. Mark every close square the camera
      // passed, not only those near where this frame landed.
      if (Number.isFinite(detailWas.distance)) {
        const spanMove = Math.hypot(target.x - detailWas.x, target.z - detailWas.z)
        const steps = Math.min(24, Math.max(1, Math.ceil(spanMove / 40)))
        for (let i = 0; i <= steps; i++) {
          const u = i / steps
          const distance = detailWas.distance + (pose.distance - detailWas.distance) * u
          if (distance >= 2100) continue
          passing.set(detailWas.x + (target.x - detailWas.x) * u, 0, detailWas.z + (target.z - detailWas.z) * u)
          isle.want(true, passing, distance * 0.75)
        }
      }
      detailWas.x = target.x
      detailWas.z = target.z
      detailWas.distance = pose.distance
      housed = pose.distance < 1500
      roofsWaiting = true
    }
    // The plants go by where the eye is, which a turn of the view moves too. They are chosen a few times a second while it
    // moves, for each choice draws the shadows again, and once more where it comes to rest. The page's own pixels are
    // counted, so a change of the picture's level moves none of them.
    air.sharp = height / (2 * Math.tan((camera.fov * degrees) / 2))
    air.still = !moving
    const leafy = pose.distance < 900
    if (!moving || now - plantedAt > 200) {
      plantedAt = now
      changed = greenery.detail(leafy, target, span, air)
      if (trees.detail(leafy, target, span, air)) changed = true
      if (around.detail(housed, leafy, target, span, air)) changed = true
    }
    if (roofsWaiting) {
      // Built squares are kept, so the leak check sees a count that stands still once every
      // square a tour shows has been drawn, rather than squares let go and built again.
      // On the processor a frame already costs more than a square, so every square the view wants is built at once.
      roofsWaiting = isle.detail(close, target, span, software, true)
      if (adopt()) changed = true
      // A square built while the camera is already leaving is hidden again before it is drawn.
      // Two frames with every built square shown upload those geometries now, not on a later visit.
      if (!roofsWaiting) uploadFrames = 2
    }
    if (!roofsWaiting && uploadFrames > 0) {
      isle.reveal()
      housed = true
      if (around.detail(housed, leafy, target, span, air)) changed = true
      uploadFrames--
    }
    // Fine triangles that are less than a pixel wide are left out, as the map already does.
    // Counted in the pixels of a picture at rest, so a view drawn smaller while it turns keeps every roof it had.
    const sharp = (height * restRatio()) / (2 * Math.tan((camera.fov * degrees) / 2)) / Math.max(1, pose.distance)
    for (const patch of isle.patches) if (patch.userData.thin?.(sharp)) changed = true
    if (changed) probe?.detail()
    probe?.end('detail')
    probe?.begin('shadow')

    // Shadows, drawn again only when the sun or the view has moved enough to show.
    const lit = sun.castShadow && look.direct > 0.12
    if (lit) {
      const extent = Math.pow(2, Math.ceil(Math.log2(clamp(span * 1.25, 180, 3600)) * 3) / 3)
      const texel = (2 * extent) / sun.shadow.mapSize.x
      across.set(0, 1, 0).cross(sunward).normalize()
      upward.copy(sunward).cross(across).normalize()
      const at = aim.copy(target)
      const a = at.dot(across),
        b = at.dot(upward)
      at.addScaledVector(across, Math.round(a / texel) * texel - a).addScaledVector(
        upward,
        Math.round(b / texel) * texel - b,
      )
      const box = sun.shadow.camera
      if (box.right !== extent) {
        box.left = box.bottom = -extent
        box.top = box.right = extent
        box.updateProjectionMatrix()
      }
      sun.target.position.copy(at)
      sun.position.copy(at).addScaledVector(sunward, 4600)
      sun.shadow.normalBias = Math.min(0.45, 0.06 + texel * 0.9)
      sun.shadow.radius = 1.5
      const key = shadowNow
      key[0] = extent
      key[1] = Math.round(at.x)
      key[2] = Math.round(at.z)
      key[3] = Math.round(s.sun.elevation * 1.5)
      key[4] = Math.round(s.sun.azimuth * 1.5)
      key[5] = after ? Math.round(s.after! / 3) : -1
      let moved = shadowKey === ''
      for (let i = 0; i < 6; i++) if (key[i] !== shadowWas[i]) moved = true
      // The sun moves a little every frame of a playing replay: its shadows are drawn again at
      // most ten times a second, and at once when the view or the buildings change.
      if ((moved && now - shadowAt > 100) || changed) {
        for (let i = 0; i < 6; i++) shadowWas[i] = key[i]
        shadowKey = 'drawn'
        shadowAt = now
        renderer.shadowMap.needsUpdate = true
        probe?.shadow()
        perf?.shadow()
      }
    } else {
      sun.position.copy(target).addScaledVector(sunward, 4600)
      sun.target.position.copy(target)
    }
    probe?.end('shadow')
    probe?.begin('render')
    renderer.render(scene, camera)
    probe?.end('render')
    canvas.dataset.frames = String(++frames)
    canvas.dataset.roofs = roofsWaiting || uploadFrames > 0 ? 'waiting' : 'ready'
    canvas.dataset.moving = moving || flight ? '1' : '0'
    canvas.dataset.drawing = '0'
    if (!running || frames % 30 === 0) {
      canvas.dataset.calls = String(renderer.info.render.calls)
      canvas.dataset.burning = String(burningNow)
      canvas.dataset.quality = String(quality)
    }
    probe?.frameEnd()
    perf?.frameEnd()
    if (!primed && frames >= 3 && !roofsWaiting && uploadFrames <= 0) prime()
    return running || moving || roofsWaiting || uploadFrames > 0 || flash > 0.002
  }
  /**
   * Makes ready the shaders of the levels on the other side of the shadows. The levels with a shadow map and those
   * without draw every lit surface with a different shader, and a change from one to the other compiled them all in
   * the frame that changed: a hitch, in a replay that was already running slow. Compiled once the first frames are
   * out, in the browser's own time, the change finds them made.
   */
  let primed = false
  function prime() {
    primed = true
    // The display's own rate, timed once the first frames are out: what the governor aims a turning view at.
    measureDisplay((ms) => governor.display(ms))
    const idle = typeof requestIdleCallback === 'function' ? (run: () => void) => requestIdleCallback(run, { timeout: 2000 }) : (run: () => void) => window.setTimeout(run, 300)
    idle(() => {
      if (gone) return
      const on = sun.castShadow
      sun.castShadow = !on
      void renderer.compileAsync(scene, camera).catch(() => {})
      sun.castShadow = on
      poke()
    })
  }
  let gone = false
  apply(quality)
  view('overview', true)
  probe?.attach(renderer, () => ({
    quality,
    forced,
    tier,
    card,
    governorMs: Math.round(governor.mean * 10) / 10,
    scale: Math.round((renderer.getPixelRatio() / restRatio()) * 100) / 100,
    levelChanges: governor.changes.slice(-6),
    running,
    software,
    lamps: lamps.length,
    rainDrawn: rain.visible ? rainGeometry.instanceCount : 0,
    shadowsOn: sun.castShadow,
    shadowMap: sun.shadow.mapSize.x,
    buffer: [renderer.domElement.width, renderer.domElement.height],
    antialias: renderer.getContextAttributes()?.antialias ?? null,
    distance: Math.round(pose.distance),
  }))

  return {
    view,
    /** Draws a frame or two now: the clock or the view has changed while the replay is still. */
    poke,
    /** Plays or stills the weather. A still replay draws only when it is poked. */
    run(on: boolean) {
      if (on === running) return
      running = on
      last = 0
      if (on) poke()
    },
    zoom(factor: number) {
      flight = undefined
      goal = limit({ ...goal, distance: goal.distance * factor })
      canvas.dataset.moving = '1'
      poke()
    },
    /** The counters of `?perf=1`, when the address asked for them. */
    perf,
    /** Turns and tilts the view by so much, as a drag does. For the thirty second test. */
    nudge(turn: number, tilt = 0) {
      flight = undefined
      goal = limit({ ...goal, turn: goal.turn + turn, tilt: goal.tilt + tilt })
      poke()
    },
    /** Holds a level (for the measurements page), or with null hands it back to the governor. */
    level(next: number | null) {
      forced = next === null ? null : Math.max(0, Math.min(levels.length - 1, Math.round(next)))
      if (forced !== null && forced !== quality) apply(forced)
      poke()
      return quality
    },
    /**
     * Gives the governor `count` frames as if they had been drawn, each taking `ms`, or with a list
     * the time a frame takes at each level. For the checks. The picture is left still afterwards,
     * so the frames drawn to show the new level are not mixed into the governor's reckoning.
     */
    feed(ms: number | number[], count: number) {
      for (let i = 0; i < count; i++) {
        governor.sample(typeof ms === 'number' ? ms : (ms[quality] ?? ms[ms.length - 1]), 'ambient')
        if (forced === null && governor.level !== quality) apply(governor.level)
      }
      poke()
      return quality
    },
    /** Brings the next flash of lightning forward, if the weather makes lightning. For the checks. */
    flashSoon() {
      nextFlash = Math.min(nextFlash, 0.15)
      poke()
    },
    /** Leaves a part of the picture out, or puts it back. For the measurements page. */
    hide(part: string, out: boolean) {
      if (part !== 'rain' && part !== 'detail' && !parts[part]) return false
      if (out) hidden.add(part)
      else hidden.delete(part)
      for (const o of parts[part]?.() ?? []) o.visible = !out
      if (part === 'detail') u.uDetail.value = out ? 0 : levels[quality].detail
      poke()
      return true
    },
    /** What the picture is made of, for the checks. */
    stats() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        quality,
        tier,
        antialias: begin.antialias,
        lamps: lamps.length,
        burning: state ? burningNow : lamps.length,
        lots: lots.length,
        lotsOnBuildings: marked.length,
      }
    },
    destroy() {
      gone = true
      loop.stop()
      sized.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('keydown', onKey)
      canvas.removeEventListener('contextmenu', noMenu)
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      probe?.detach()
      perf?.dispose()
      dispose(scene)
      scene.traverse((o) => {
        if (o instanceof T.Points || o instanceof T.LineSegments || o instanceof T.Mesh) {
          o.geometry.dispose()
          for (const m of [o.material].flat() as T.Material[]) m.dispose()
        }
      })
      for (const map of [lampMap, shoreMap, reachMap, rippleMap, noiseMap]) map.dispose()
      fallen.dispose()
      greenery.dispose()
      trees.dispose()
      around.dispose()
      docks.dispose()
      sun.shadow.dispose()
      // Let the context go now rather than at the next collection: a page holds only so many.
      renderer.forceContextLoss()
      renderer.dispose()
    },
  }
}
export type Engine = ReturnType<typeof start>
