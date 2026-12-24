// Tier 1 landmarks drawn from the masses the lidar measured and the openings the photographs
// show (data/scene/looks-by-hand-2026.json). Villa de Leon keeps its own model. Present day only.
import looks from '../../../data/scene/looks-by-hand-2026.json'
import { local } from '../geo'
import { casement, cornice, grown, hip, hoop, level, parapet, shed, wall, type Hole, type XY } from './masonry'
import { glass, type Model, type Provenance, Tools } from './parts'
import { street } from './route'
import { balcony, Side, shaded, styleOf } from './house'
import type { SceneBuilding } from '../../content/scene'
import type { Tint } from './villa-de-leon'

export type Mass = {
  ring: [number, number][]
  base: number
  eave: number
  top: number
  roof: string
  open?: boolean
  overhang?: number
}

type Hand = {
  masses?: { value: Mass[] }
  wall?: { value: string }
  trim?: { value: string }
  roof?: { value: string }
  storeys?: { value: number }
  era?: { value: string }
  front?: { value: number }
  description?: { value: { part: string; face: string; says: string }[] }
}

const hand = looks.buildings as unknown as Record<string, Hand>
const lawn = -0.26

const area = (ring: XY[]) => ring.reduce((n, [x, y], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * y, 0) / 2

/** A WGS84 ring in the street's metres, counter-clockwise, without a repeated last corner. */
export function streetRing(ring: [number, number][]): XY[] {
  const pts = ring.map((p) => street(...(local(p) as [number, number])) as XY)
  const clean = pts.filter(([s, d], i) => {
    const [u, v] = pts[(i + pts.length - 1) % pts.length]
    return Math.hypot(s - u, d - v) > 0.04
  })
  return area(clean) < 0 ? clean.reverse() : clean
}
/** The wall of a WGS84 ring whose middle lies farthest east, in street metres. */
export function eastWall(ring: [number, number][]): [XY, XY] {
  const scene = ring.map((p) => local(p) as [number, number])
  const streeted = streetRing(ring)
  let best = 0,
    east = -Infinity
  const n = Math.min(scene.length, streeted.length)
  for (let i = 0; i < n; i++) {
    const a = scene[i],
      b = scene[(i + 1) % scene.length]
    const mid = (a[0] + b[0]) / 2
    if (mid > east) [east, best] = [mid, i]
  }
  return [streeted[best % streeted.length], streeted[(best + 1) % streeted.length]]
}

export const reading = (id: string) => hand[id]
export const massesOf = (id: string): Mass[] =>
  (hand[id]?.masses?.value ?? []).map((m) => ({ ...m, ring: m.ring.map((p) => [p[0], p[1]] as [number, number]) }))

const fromOf = (id: string, basis: string): Provenance => ({
  source: 'USGS lidar 2025; looks-by-hand-2026; owner, December 2026',
  date: '2026-12',
  confidence: 'interpreted',
  basis,
})

function holesOn(ring: XY[], i: number, base: number, eave: number, storeys: number, era: string, skipGround = false): Hole[] {
  const a = ring[i],
    b = ring[(i + 1) % ring.length]
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (long < 2.2) return []
  const style = styleOf({ look: { era } } as SceneBuilding)
  const floors = Math.max(1, Math.min(storeys, Math.round((eave - base) / 2.9)))
  const rise = (eave - base) / floors
  const holes: Hole[] = []
  for (let f = 0; f < floors; f++) {
    if (skipGround && f === 0) continue
    const n = Math.max(1, Math.floor((long - 0.8) / style.pace))
    const bay = (long - 0.6) / n
    for (let k = 0; k < n; k++) {
      const m = 0.3 + bay * (k + 0.5)
      const wide = Math.min(style.size[0] * (k % 2 === 0 ? 1 : 0.82), bay - 0.45)
      const high = Math.min(style.size[1], rise - style.sill - 0.35)
      if (wide < 0.5 || high < 0.55) continue
      holes.push({ m, z: base + f * rise + style.sill, wide, high, arch: style.arched > 0.2 && f === floors - 1 ? Math.min(wide / 2, 0.45) : 0, deep: 0.18 })
    }
  }
  return holes
}

function glazeWall(t: Tools, a: XY, b: XY, holes: Hole[], trim: string, era: string) {
  const s = new Side(t, a, b)
  const style = styleOf({ look: { era } } as SceneBuilding)
  for (const h of holes) {
    casement(s, h, trim, style.panes[0], style.panes[1], 0, Math.max(0.05, style.border))
    if (style.ledge) s.block(shaded(trim, -0.08), h.m - h.wide / 2 - 0.1, h.m + h.wide / 2 + 0.1, h.z - 0.1, h.z, 0.12)
  }
}

function roofOf(t: Tools, mass: Mass, ring: XY[], tint: Tint, z0: number) {
  const eave = z0 + mass.eave,
    top = z0 + mass.top
  const tile = tint.tile,
    deck = tint.deck
  if (mass.roof === 'hip' || mass.roof === 'gable') {
    if (ring.length === 4) hip(t, tile, tint.wall, ring, eave, top, mass.roof === 'gable' ? [0, 0] : [1, 1], mass.overhang ?? 0.36)
    else {
      level(t, tile, grown(ring, 0.28), eave)
      cornice(t, tint.trim, ring, eave, 0.28)
    }
    return
  }
  if (mass.roof === 'cone') {
    const c: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
    const lip = grown(ring, 0.22)
    for (let i = 0; i < lip.length; i++) t.quad(tile, [...lip[i], eave], [...lip[(i + 1) % lip.length], eave], [...c, top])
    hoop(t, shaded(tile, -0.25), lip, eave - 0.08, lip, eave)
    return
  }
  if (mass.roof === 'shed') {
    const low = ring.slice(0, Math.ceil(ring.length / 2))
    const high = ring.slice(Math.floor(ring.length / 2)).reverse()
    if (low.length >= 2 && high.length >= 2) shed(t, tile, low, eave, high, top)
    else level(t, deck, ring, eave)
    return
  }
  if (mass.roof === 'skirt') {
    const inner = grown(ring, -1.15)
    hoop(t, tile, grown(ring, 0.32), eave, grown(ring, -0.05), top)
    level(t, deck, inner.length >= 3 ? inner : ring, eave)
    cornice(t, tint.trim, ring, eave, 0.3)
    return
  }
  if (mass.roof === 'parapet') {
    level(t, deck, grown(ring, -0.22), eave)
    parapet(t, ring, eave, top, tint.trim, tint.wall, 0.26, false)
    return
  }
  level(t, deck, ring, eave)
  if (top - eave > 0.12) parapet(t, ring, eave, top, tint.trim, tint.wall, 0.22, false)
}

function posts(t: Tools, ring: XY[], foot: number, top: number, color: string) {
  for (const [x, y] of ring) t.box(color, x, y, foot, 0.18, 0.18, top - foot)
}

/** Battlements along a parapet: merlons with gaps, taller at the corners. */
export function battlements(t: Tools, ring: XY[], z: number, color: string, tall = 0.85) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const n = Math.max(2, Math.round(long / 1.15))
    for (let k = 0; k < n; k++) {
      if (k % 2) continue
      const u0 = k / n,
        u1 = Math.min(1, (k + 0.72) / n)
      const p: XY = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0]
      const q: XY = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1]
      const h = k === 0 || k === n - 1 ? tall + 0.25 : tall
      t.quad(color, [...p, z], [...q, z], [...q, z + h], [...p, z + h])
    }
  }
}

/** A pointed or round arch arcade along one wall. */
export function arcadeOn(t: Tools, a: XY, b: XY, foot: number, high: number, n: number, paint: string, trim: string) {
  const s = new Side(t, a, b)
  const bay = s.long / n
  const holes: Hole[] = Array.from({ length: n }, (_, k) => {
    const wide = bay * 0.62
    return { m: bay * (k + 0.5), z: foot, wide, high: high * 0.72, arch: wide / 2, deep: 0.28 }
  })
  wall(t, paint, a, b, foot, foot + high, holes)
  for (const h of holes) casement(s, { ...h, z: foot + 0.08, wide: h.wide * 0.82, high: high * 0.62, arch: h.wide * 0.38 }, trim, 2, 2)
  for (let i = 0; i <= n; i++) {
    const p = s.at(bay * i, foot, 0.08)
    t.box(trim, p[0], p[1], foot, 0.28, 0.28, high)
  }
}

export type DrawOpts = {
  storeys?: number
  era?: string
  skip?: (mass: Mass, index: number) => boolean
  windows?: boolean
  arcadeGround?: boolean
}

/** Draws every measured mass of a landmark, with era windows on the walls. */
export function drawMasses(model: Model, id: number, building: string, tint: Tint, opts: DrawOpts = {}) {
  const list = massesOf(building)
  const era = opts.era ?? hand[building]?.era?.value ?? 'mediterranean-1920s'
  const storeys = opts.storeys ?? hand[building]?.storeys?.value ?? 2
  const t = new Tools(model, 'Landmark • ' + building, id)
  t.part.from = fromOf(building, 'Masses from the 2025 lidar. Openings, trim and roofs from photographs and the owner, December 2026.')
  t.part.finish = { [tint.wall]: 'stucco', [tint.tile]: 'barrel-tile', [tint.deck]: 'membrane' }
  list.forEach((mass, index) => {
    if (opts.skip?.(mass, index)) return
    const ring = streetRing(mass.ring)
    if (ring.length < 3) return
    const base = lawn + mass.base
    if (mass.open) {
      posts(t, ring, lawn, lawn + mass.eave, tint.trim)
      roofOf(t, mass, ring, tint, lawn)
      return
    }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      const holes = opts.windows === false ? [] : holesOn(ring, i, base, lawn + mass.eave, Math.max(1, Math.round((mass.eave - mass.base) / 3.05) || storeys), era, opts.arcadeGround)
      wall(t, tint.wall, a, b, base, lawn + mass.eave, holes)
      glazeWall(t, a, b, holes, tint.trim, era)
    }
    roofOf(t, mass, ring, tint, lawn)
  })
  return t
}

/** Site wall as a low stucco run with a coping. */
export function siteWall(t: Tools, line: XY[], foot: number, high: number, wall: string, trim: string) {
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i],
      b = line[i + 1]
    t.quad(wall, [...a, foot], [...b, foot], [...b, foot + high], [...a, foot + high])
    t.quad(trim, [...a, foot + high], [...b, foot + high], [...b, foot + high + 0.08], [...a, foot + high + 0.08])
  }
}

export function balconyOn(t: Tools, a: XY, b: XY, m: number, floor: number, wide: number, tint: Tint) {
  balcony(new Side(t, a, b), m, floor, wide, 1.15, { slab: tint.trim, rail: tint.trim })
}

export { lawn, glass }
