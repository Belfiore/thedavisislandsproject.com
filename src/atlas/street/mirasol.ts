// The Mirasol (city-169177), the hotel of 1926 on the basin, drawn by hand from what is recorded of it.
//
// Plan, levels, roofs, pier, seawall and stairs: USGS lidar of January 2025, every wall fitted on its own. Colors: the
// County's aerials, which lean enough in some years to show whole walls in color: the west front in 2017 and 2020, the
// street front and the south end in 2018. The windows, belts, portal, porch and balconets: Burgert Brothers views of
// 1926 to 1947 (Hillsborough County Public Library, hcplc-4353, 4338, 4365, 9701, 10493 and 10494) and the color
// photograph of the 1960s (gandy-1984, with 1986 and 1987 for the elevator by the pool), checked against the leaning
// aerials wherever a wall shows in both. The photographs were looked at, and are not in the map.
//
// Estimated, because no picture shows it as it is now: the ground floor of the southwest terrace, the west end of the
// north wing, the sheltered sides of the links, the street side of the top floor, and the walls of the covered walk along
// the seawall. The full reading is in data/scene/looks-by-hand-2026.json.
//
// The house stands turned 4.2 degrees to the map. Here `e` runs across it from the basin to the street, `n` along it from
// south to north, both in metres from the middle of the tower, and heights are metres above the ground beside it.
import { glass, type Finish, type Model, type Part, type Provenance, Tools } from './parts'
import { grown, hoop, level, type XY } from './masonry'
import { Side, shaded } from './house'
import type { V } from './route'
import type { Models } from './models'
import type { Tint } from './villa-de-leon'
import { chance } from '../flora'
import { laid } from '../surface'

export const mirasol = 'city-169177'
const measured: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses, roofs and levels from the lidar. Windows and stone from photographs of 1926 to the 1980s and the leaning County aerials of 2017 to 2020.',
}
/** The height of the ground in the scene: y is up. The lidar has it at 1.76 m NAVD88 here. */
const lawn = 0.5
const turn = (4.2 * Math.PI) / 180
const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
/** A place on the house, in the scene: x east and z south. */
export const place = (e: number, n: number): XY => [102 + e * cos - n * sin, -(1063.5 + e * sin + n * cos)]
const frame = (e: number, n: number, up: number): V => {
  const [x, z] = place(e, n)
  return [x, lawn + up, z]
}

/**
 * The tones that are the house's own. White-painted stone and sashes: beside the walls in every aerial since 2017. `skirt`
 * is the gray cover on the slopes of the top floor (aerials of 2018 to 2023), `coat` the white coating of 2023 on its flats
 * and `flat` the older gray roofs of the wings. The terraces are paved in red-brown, the one northeast in flagstones
 * with pale joints, and the porch in a pinker tile.
 */
export const paints = {
  sash: '#eceae2',
  skirt: '#bcc0bc',
  coat: '#f1efe8',
  flat: '#c3bcab',
  ribs: '#a9aaa4',
  brick: '#97765f',
  porch: '#a98a75',
  flags: '#856d5a',
  joint: '#d6cab2',
  door: '#5b4232',
  shade: '#4b4a49',
  iron: '#d9d8d0',
  unit: '#b9bbb8',
  fan: '#3b3f42',
  paving: '#d8cebc',
  concrete: '#c9c0ae',
  boards: '#bdb5a4',
  pile: '#8b7f6d',
  soil: '#5d5a41',
  leaf: '#5f7038',
  steel: '#8f9596',
  cushion: '#b9a68c',
  rim: '#f7f1e4',
  line: '#847c6c',
  edge: '#b9ac97',
}
/** The gray of the glass by day, near black behind a room's shade, and a drawn curtain. */
const panes = { low: '#2a3338', high: '#3b4a51', curtain: '#a3a199' }
const clay = { gap: '#7d5446', pale: '#c7a48f' }

/** What stands where, in metres on the house's own axes: west, east, south, north. */
export const walls = {
  tower: [-7.63, 7.5, -13.53, 13],
  north: [-30.28, 9.3, 19.95, 29.42],
  south: [-9.55, 9.3, -30, -20.55],
} as const
type Box = readonly [w: number, e: number, s: number, n: number]
/** The corners of a box, counter-clockwise from above, from the southwest. */
const ring = ([w, e, s, n]: Box): XY[] => [[w, s], [e, s], [e, n], [w, n]]
/** Heights above the ground: the tops of the two belts, the tile edges, and the roofs over them (lidar, to 0.1 m). */
export const levels = { belt: 6.35, terrace: 5.65, eave: 12.2, crest: 13.42, upper: 19.25, skirt: 22.75, seventh: 26.02, cornice: 26.9, top: 27.82, box: 28.3, elevator: 30.5, chimney: 31.25 }
/** The sills of the five floors of windows over the first belt (lidar on the west front). */
const sills = [6.4, 9.6, 12.8, 16.05, 19.3]

const long = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
const mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
const times = (hex: string, by: number[]) => '#' + by.map((k, i) => Math.round(Math.min(255, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k)).toString(16).padStart(2, '0')).join('')

// ---- Openings.
/** How an opening ends at its top. The windows of the house have shouldered heads, its small ones pointed. */
type Head = 'flat' | 'shoulder' | 'point' | 'ogive' | 'cusp' | 'round'
/** An opening: its middle along the wall, its foot, its width, and its height to the very top. */
type Open = { m: number; z: number; wide: number; high: number; head?: Head; deep?: number; floor?: boolean }
/** Half of a head from the jamb to the middle: the share of the half width, and how far below the top. */
const heads: Record<Head, (half: number) => XY[]> = {
  flat: () => [],
  shoulder: () => [[1, 0.24], [0.62, 0]],
  point: () => [[1, 0.36], [0.52, 0.15], [0, 0]],
  round: (r) => [0, 18, 36, 54, 72, 90].map((a) => [Math.cos((a * Math.PI) / 180), r * (1 - Math.sin((a * Math.PI) / 180))]),
  // Two arcs that meet in a point, a fifth higher than half the width.
  ogive: (r) => {
    const rise = r * 1.5,
      R = (r * r + rise * rise) / (2 * r)
    return [1, 0.94, 0.8, 0.58, 0.32, 0].map((u) => [u, rise - Math.sqrt(R * R - (u * r - r + R) ** 2)])
  },
  // The same with a cusp on each side.
  cusp: (r) => [[1, 1.62], [0.97, 1.3], [0.84, 1.12], [0.62, 1.08], [0.66, 0.78], [0.5, 0.45], [0.2, 0.2], [0, 0]].map(([u, d]) => [u, d * r]),
}
/** The line of an opening's head from its left jamb to its right one. */
function headOf(o: Open): XY[] {
  const r = o.wide / 2,
    top = o.z + o.high,
    half = heads[o.head ?? 'flat'](r)
  if (!half.length) return [[o.m - r, top], [o.m + r, top]]
  const left = half.map(([u, d]): XY => [o.m - u * r, top - d])
  const right = half.map(([u, d]): XY => [o.m + u * r, top - d]).reverse()
  return [...left, ...(half[half.length - 1][0] ? right : right.slice(1))]
}
/** A wall from a to b, left to right as seen from outside, with its openings cut through and the sides of each in shade. */
function pierce(t: Tools, color: string, a: XY, b: XY, foot: number, top: number, opens: Open[] = [], inner = shaded(color, -0.2)): Side {
  const s = new Side(t, a, b)
  const cuts = [0, s.long, ...opens.flatMap((o) => [o.m - o.wide / 2, o.m + o.wide / 2])].sort((p, q) => p - q)
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [p, q] = [cuts[i], cuts[i + 1]]
    if (q - p < 0.004) continue
    const mid = (p + q) / 2
    let z = foot
    for (const o of opens.filter((o) => Math.abs(mid - o.m) < o.wide / 2).sort((g, h) => g.z - h.z)) {
      if (o.z > z + 0.004) s.pane(color, p, q, z, o.z, 0)
      z = o.z + o.high
    }
    if (top > z + 0.004) s.pane(color, p, q, z, top, 0)
  }
  for (const o of opens) {
    const [l, r, apex, d] = [o.m - o.wide / 2, o.m + o.wide / 2, o.z + o.high, -(o.deep ?? 0.18)]
    const line = headOf(o)
    // The corners of the wall over a head that is not flat, and the under side of the head. On the windows the slanted bits of
    // it are a hand wide: their jambs run up behind the corners in place of them.
    const small = o.head === 'shoulder' || o.head === 'point'
    line.forEach(([m, z], i) => {
      const next = line[i + 1]
      if (!next) return
      if (o.head && o.head !== 'flat' && Math.abs(m + next[0] - 2 * o.m) > 0.01) t.quad(color, s.at(m, z), s.at(next[0], next[1]), s.at(m < o.m ? l : r, apex))
      if (!small || z === next[1]) t.quad(inner, s.at(m, z), s.at(next[0], next[1]), s.at(next[0], next[1], d), s.at(m, z, d))
    })
    for (const [m, z] of [line[0], line[line.length - 1]]) {
      // Behind the corner it runs back from the face of the wall, or it shows there as a fine upright line.
      t.quad(shaded(inner, m < o.m ? 0 : 0.06), s.at(m, o.z), s.at(m, z), s.at(m, small ? apex : z, d), s.at(m, o.z, d))
    }
    // What it stands on, where no sill reaches in to the glass: from above one would look past the pane into the ground.
    if (o.floor || (o.deep ?? 0) > 0.2) t.quad(shaded(color, -0.1), s.at(l, o.z), s.at(r, o.z), s.at(r, o.z, d), s.at(l, o.z, d))
  }
  return s
}
/** What fills an opening: a white sash, dark panes, its bars, and a curtain behind some of them. */
function glaze(s: Side, o: Open, leaves = 2, rows = 4, drawn = 0, sash = paints.sash) {
  const d = -(o.deep ?? 0.18),
    b = 0.055
  const [l, r, lo, hi] = [o.m - o.wide / 2, o.m + o.wide / 2, o.z, o.z + o.high]
  const at = (i: number) => lo + b + ((hi - lo - 2 * b) * i) / rows
  s.pane(sash, l, r, lo, hi, d)
  s.pane(panes.low, l + b, r - b, lo + b, at(rows - 1), d + 0.01)
  s.pane(panes.high, l + b, r - b, at(rows - 1), hi - b, d + 0.01)
  if (drawn) s.pane(panes.curtain, l + b, r - b, hi - (hi - lo) * drawn, hi - b, d + 0.016)
  for (let i = 1; i < leaves; i++) s.pane(sash, l + ((r - l) * i) / leaves - 0.024, l + ((r - l) * i) / leaves + 0.024, lo + b, hi - b, d + 0.03)
  for (let i = 1; i < rows; i++) s.pane(sash, l + b, r - b, at(i) - 0.017, at(i) + 0.017, d + 0.024)
}
/** A molded sill under a window or a group of them: its face, and its top all the way in to the glass, for its ends are a hand wide and there are two hundred. */
function ledge(s: Side, l: number, r: number, z: number, color: string, proud = 0.13, tall = 0.13) {
  s.pane(color, l, r, z - tall, z, proud)
  s.t.quad(shaded(color, 0.08), s.at(l, z, proud), s.at(r, z, proud), s.at(r, z, -0.19), s.at(l, z, -0.19))
}
/** The kinds of window, all as wide and tall as the photographs have them beside the lidar's floors. */
const kinds = {
  tall: { wide: 0.98, high: 1.68, up: 0, head: 'shoulder', leaves: 2, rows: 3 },
  lancet: { wide: 0.64, high: 1.55, up: 0.08, head: 'point', leaves: 1, rows: 3 },
  small: { wide: 0.62, high: 1.16, up: 0.4, head: 'point', leaves: 2, rows: 3 },
  slit: { wide: 0.56, high: 0.98, up: 0.42, head: 'flat', leaves: 1, rows: 2 },
  square: { wide: 1, high: 1.7, up: 0, head: 'flat', leaves: 2, rows: 3 },
  slim: { wide: 0.64, high: 1.5, up: 0.08, head: 'flat', leaves: 1, rows: 3 },
  vent: { wide: 0.72, high: 0.42, up: 0, head: 'flat', leaves: 1, rows: 1 },
} as const
/** Windows that stand together over one sill: the middles of each along the wall, the height of the sill, and the kind. */
type Group = { at: number[]; z: number; kind?: keyof typeof kinds; bare?: boolean }

export function drawMirasol(model: Model, id: number, tint: Tint) {
  const { wall, trim, tile } = tint
  const p = paints
  const made: Record<string, Finish> = { [tile]: 'barrel-tile', [p.skirt]: 'membrane', [p.coat]: 'membrane', [p.flat]: 'membrane', [p.ribs]: 'metal-seam', [panes.low]: 'glass', [panes.high]: 'glass', [glass]: 'glass', [p.boards]: 'wood', [p.brick]: 'paver', [p.porch]: 'paver', [p.paving]: 'paver', [p.flags]: 'stone', [p.concrete]: 'concrete', [p.unit]: 'metal', [p.steel]: 'metal', [p.iron]: 'metal' }
  // Walls and stone in all their shades are stucco. Laid tiles that are modeled carry no drawn ones.
  for (const k of [0, -0.04, -0.06, -0.08, -0.1, -0.12, -0.14, -0.16, -0.2, -0.24, -0.28, 0.06]) for (const c of [wall, trim, shaded(wall, -0.2), shaded(trim, -0.2)]) made[shaded(c, k)] ??= 'stucco'
  const parts: Part[] = []
  const tools = (name: string) => {
    const t = new Tools(model, 'Mirasol • ' + name, id, frame)
    t.part.from = measured
    t.part.finish = { ...made }
    parts.push(t.part)
    return t
  }
  const t = tools('walls'),
    stone = tools('stone'),
    tiles = tools('tiles'),
    roofs = tools('roofs')
  const foot = -0.35
  const on = (s: Side, by: Tools) => {
    const side = new Side(by, s.a, s.a)
    return Object.assign(side, { long: s.long, out: s.out, at: s.at.bind(s) })
  }

  /** A wall with rows of windows in it, glazed, each group on its sill. */
  const facade = (a: XY, b: XY, top: number, groups: Group[], more: Open[] = [], color = wall, from = foot) => {
    const all = groups.map(({ at, z, kind = 'tall' }) => at.map((m): Open => ({ m, z: z + kinds[kind].up, wide: kinds[kind].wide, high: kinds[kind].high, head: kinds[kind].head })))
    const s = pierce(t, color, a, b, from, top, [...all.flat(), ...more])
    groups.forEach(({ z, kind = 'tall', bare }, g) => {
      const { leaves, rows, up, wide } = kinds[kind]
      all[g].forEach((o, i) => {
        if (kind === 'vent') return s.pane(p.shade, o.m - o.wide / 2, o.m + o.wide / 2, o.z, o.z + o.high, -0.12)
        const pick = chance(Math.round(o.m * 10), Math.round(z * 10), Math.round((a[0] + a[1] * 3) * 10) + i)
        glaze(s, o, leaves, rows, pick < 0.07 ? 1 : pick < 0.3 ? 0.45 : pick < 0.42 ? 0.25 : 0)
      })
      const [l, r] = [all[g][0].m - wide / 2, all[g][all[g].length - 1].m + wide / 2]
      if (!bare && kind !== 'vent') ledge(s, l - 0.14, r + 0.14, z + up, trim)
      // Those that stand on a belt have its top run in to the glass.
      else s.t.quad(shaded(trim, kind === 'vent' ? -0.2 : 0.08), s.at(l, z + up), s.at(r, z + up), s.at(r, z + up, -0.19), s.at(l, z + up, -0.19))
    })
    return s
  }
  /** The same groups on several floors. */
  const floors = (which: number[], groups: [at: number[], kind?: keyof typeof kinds][]) => which.flatMap((f) => groups.map(([at, kind]): Group => ({ at, z: sills[f], kind, bare: f === 0 || f === 4 })))

  // ---- Stone that several walls share.
  /** A molding round a line: how far out and how high each step is, and how dark. */
  const molding = (line: XY[], steps: [out: number, z: number, dark?: number][], open = true, color = trim) => {
    const rows = steps.map(([out, z]) => ({ line: grown(line, out, open), z }))
    for (let i = 1; i < rows.length; i++) hoop(stone, shaded(color, steps[i][2] ?? 0), rows[i - 1].line, rows[i - 1].z, rows[i].line, rows[i].z, open)
  }
  /** The belt over the ground floor: a round molding, a plain frieze and a shelf that the windows stand on. */
  const belt = (line: XY[], open = true) => molding(line, [[0.005, 5.5], [0.1, 5.6, -0.16], [0.13, 5.7], [0.05, 5.76, -0.06], [0.05, 6.14, -0.04], [0.15, 6.22, -0.2], [0.15, 6.35], [0, 6.36]], open)
  /** Low panels in the frieze of the belt, and a round medallion between two of them (photographs of the 1980s). */
  const friezes = (s: Side, at: number[]) => at.forEach((m) => {
    for (const k of [-0.42, 0.42]) s.block(trim, m + k - 0.06, m + k + 0.06, 5.8, 6.12, 0.085, 0.05)
    plate(s, trim, m, 5.96, 0.24, 0.24, 0.085, 0.05, 8)
  })
  /** A pier of cream stone on the ground floor at a corner of the house. */
  const pier = (s: Side, l: number, r: number) => {
    s.block(trim, l, r, foot, 5.52, 0.06)
    s.block(trim, l - 0.04, r + 0.04, foot, 0.5, 0.1)
    s.block(trim, l - 0.04, r + 0.04, 5.3, 5.52, 0.1)
  }
  /** A round plate standing off a wall. */
  function plate(s: Side, color: string, m: number, z: number, wide: number, tall: number, proud: number, back = 0, n = 10) {
    const at = (i: number, out: number) => s.at(m + (wide / 2) * Math.cos((i * 2 * Math.PI) / n), z + (tall / 2) * Math.sin((i * 2 * Math.PI) / n), out)
    for (let i = 1; i + 1 < n; i += 2) s.t.quad(color, at(0, proud), at(i, proud), at(i + 1, proud), ...(i + 2 < n ? [at(i + 2, proud)] as const : []))
    if (proud - back > 0.04) for (let i = 0; i < n; i++) s.t.quad(shaded(color, -0.14), at(i, back), at(i + 1, back), at(i + 1, proud), at(i, proud))
  }
  /** Balusters under a rail, standing `out` from a wall, on a slab at `z0`. */
  const balusters = (s: Side, l: number, r: number, z0: number, z1: number, out: number, thick = 0.11, slab = 0.14) => {
    s.block(trim, l - 0.05, r + 0.05, z0 - slab, z0, out + 0.05, out - thick - 0.05)
    s.t.quad(shaded(trim, -0.28), s.at(l - 0.05, z0 - slab, out - thick - 0.05), s.at(r + 0.05, z0 - slab, out - thick - 0.05), s.at(r + 0.05, z0 - slab, out + 0.05), s.at(l - 0.05, z0 - slab, out + 0.05))
    s.block(trim, l - 0.03, r + 0.03, z1 - 0.12, z1, out + 0.03, out - thick - 0.03)
    const n = Math.max(2, Math.round((r - l) / 0.24))
    for (let i = 0; i <= n; i++) {
      const m = l + ((r - l) * i) / n,
        w = i % n ? 0.05 : 0.09
      s.pane(i % n ? shaded(trim, -0.04) : trim, m - w, m + w, z0, z1 - 0.12, out)
      s.t.quad(shaded(trim, -0.14), s.at(m + w, z0, out), s.at(m + w, z0, out - thick), s.at(m + w, z1 - 0.12, out - thick), s.at(m + w, z1 - 0.12, out))
      s.t.quad(shaded(trim, -0.14), s.at(m - w, z0, out), s.at(m - w, z0, out - thick), s.at(m - w, z1 - 0.12, out - thick), s.at(m - w, z1 - 0.12, out))
    }
  }
  /** A balconet under a group of windows: its floor a metre below the sill, the rail level with it, and brackets. */
  const balconet = (s: Side, l: number, r: number, sill: number, down = 0.98) => {
    const z0 = sill - down
    s.block(trim, l, r, z0 - 0.14, z0, 0.5)
    s.t.quad(shaded(trim, -0.28), s.at(l, z0 - 0.14), s.at(r, z0 - 0.14), s.at(r, z0 - 0.14, 0.5), s.at(l, z0 - 0.14, 0.5))
    balusters(s, l + 0.06, r - 0.06, z0, sill, 0.44, 0.1, 0.01)
    for (const m of [l + 0.03, r - 0.03]) s.block(trim, m - 0.05, m + 0.05, sill - 0.12, sill, 0.42)
    const n = Math.max(2, Math.round((r - l) / 1.1))
    for (let i = 0; i < n; i++) corbel(s, l + ((r - l) * (i + 0.5)) / n, z0 - 0.14, 0.4, 0.34)
  }
  /** A bracket with its foot cut back to the wall. */
  function corbel(s: Side, m: number, z: number, out: number, tall: number, w = 0.075, color = trim) {
    s.pane(color, m - w, m + w, z - tall * 0.4, z, out)
    s.t.quad(shaded(color, -0.12), s.at(m - w, z - tall * 0.4, out), s.at(m + w, z - tall * 0.4, out), s.at(m + w, z - tall, 0.01), s.at(m - w, z - tall, 0.01))
    for (const k of [m - w, m + w]) s.t.quad(shaded(color, -0.08), s.at(k, z), s.at(k, z, out), s.at(k, z - tall * 0.4, out), s.at(k, z - tall))
  }
  /** A raised molding round the head of an arch, following it at a distance. */
  const hood = (s: Side, o: Open, by: number, wide: number, proud: number, color = trim) => {
    const r = o.wide / 2 + by,
      spring = o.z + o.high - o.wide * 0.75
    const line = headOf({ m: o.m, z: spring - 0.4, wide: 2 * r, high: 0.4 + r * 1.5, head: 'ogive' })
    const outer = headOf({ m: o.m, z: spring - 0.4, wide: 2 * (r + wide), high: 0.4 + (r + wide) * 1.5, head: 'ogive' })
    for (let i = 0; i + 1 < line.length; i++) {
      s.t.quad(color, s.at(...line[i], proud), s.at(...line[i + 1], proud), s.at(...outer[i + 1], proud), s.at(...outer[i], proud))
      s.t.quad(shaded(color, -0.16), s.at(...line[i], 0), s.at(...line[i + 1], 0), s.at(...line[i + 1], proud), s.at(...line[i], proud))
      s.t.quad(shaded(color, -0.06), s.at(...outer[i], 0), s.at(...outer[i + 1], 0), s.at(...outer[i + 1], proud), s.at(...outer[i], proud))
    }
  }
  /** A slender column with its base and capital, standing in or before a wall. */
  const column = (s: Side, m: number, z0: number, z1: number, out: number, r = 0.1) => {
    s.t.rod(trim, s.at(m, z0, out), s.at(m, z1, out), r, r * 0.92, 7)
    s.block(trim, m - r * 1.45, m + r * 1.45, z0, z0 + 0.2, out + r * 1.45, out - r * 1.45)
    s.block(trim, m - r * 1.3, m + r * 1.3, z1 - 0.12, z1 + 0.02, out + r * 1.3, out - r * 1.3)
    s.block(trim, m - r * 1.75, m + r * 1.75, z1 + 0.02, z1 + 0.16, out + r * 1.75, out - r * 1.75)
  }

  // ---- Tiles.
  const crowns = [times(tile, [1.14, 1.11, 1.07]), times(tile, [1.04, 0.99, 0.95]), times(tile, [1.22, 1.2, 1.16]), times(tile, [0.96, 0.89, 0.85])]
  for (const c of [...crowns, clay.gap, clay.pale]) made[c] = 'concrete'
  for (const part of parts) Object.assign(part.finish!, made)
  /** Where a flat roof comes in through a slope of tile, from west to east. */
  type Gap = [w: number, e: number]
  /** The ends of the tiles along an eave from a to b, each under a crown that the roof's shader draws (its rows are counted from the scene's zero). */
  const ends = (a: XY, b: XY, z: number, rise: number, gap?: Gap) => {
    const l = long(a, b),
      pitch = laid['barrel-tile']!.piece[0],
      u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      [[ax, az], [bx, bz]] = [place(...a), place(...b)]
    const start = -(ax * (bx - ax) + az * (bz - az)) / l,
      n = 3
    for (let k = Math.floor((start - l) / pitch) - 1; k * pitch < start; k++) {
      const m = start - pitch * (k + 0.5)
      if (m < 0.1 || m > l - 0.1) continue
      if (gap && a[0] + u[0] * m > gap[0] && a[0] + u[0] * m < gap[1]) continue
      const at = (out: number, i: number): V => {
        const [c, s] = [Math.cos((Math.PI * i) / n), Math.sin((Math.PI * i) / n)]
        return [a[0] + u[0] * (m + 0.42 * pitch * c) + u[1] * out, a[1] + u[1] * (m + 0.42 * pitch * c) - u[0] * out, z - 0.07 - out * rise + 0.135 * s]
      }
      const tone = crowns[Math.floor(chance(k, Math.round(a[0] * 10), 5) * crowns.length)]
      for (let i = 0; i < n; i++) {
        tiles.quad(tone, at(0.08, i), at(0.08, i + 1), at(-0.06, i + 1), at(-0.06, i))
        if (i) tiles.quad(shaded(clay.gap, -0.4), at(0.08, 0), at(0.08, i), at(0.08, i + 1))
      }
    }
  }
  /** Half-round tiles laid one over the next along a hip or a ridge. */
  const ridge = (a: V, b: V, r = 0.13, pace = 0.45) => {
    const flat = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      side: XY = [(b[1] - a[1]) / flat, -(b[0] - a[0]) / flat],
      count = Math.max(1, Math.round(Math.hypot(flat, b[2] - a[2]) / pace))
    for (let k = 0; k < count; k++) {
      const tone = crowns[Math.floor(chance(k, Math.round(a[0] * 10), Math.round(a[1] * 10)) * crowns.length)]
      const at = (along: number, by: number, i: number): V => {
        const [c, s, m] = [Math.cos((Math.PI * i) / 3) * by, Math.sin((Math.PI * i) / 3) * by, along / count]
        return [a[0] + (b[0] - a[0]) * m + side[0] * c, a[1] + (b[1] - a[1]) * m + side[1] * c, a[2] + (b[2] - a[2]) * m + s - 0.02]
      }
      for (let i = 0; i < 3; i++) tiles.quad(tone, at(k, r, i), at(k, r, i + 1), at(k + 1, r * 0.82, i + 1), at(k + 1, r * 0.82, i))
    }
  }
  /** A skirt of tiles round a flat roof, from its eave up to its crest, with laid hips and its edge. On one side, south or north, a gap may be left in it. */
  const skirt = (outer: Box, z0: number, inner: Box, z1: number, crest = true, gap?: { side: 0 | 2; of: Gap }) => {
    const [o, i] = [ring(outer), ring(inner)]
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4,
        run = Math.abs(k % 2 ? o[k][0] - i[k][0] : o[k][1] - i[k][1]),
        open = gap?.side === k ? gap.of : undefined
      ends(o[k], o[j], z0, (z1 - z0) / run, open)
      ridge([...o[k], z0 + 0.02], [...i[k], z1])
      // The slope whole, or in two pieces to the sides of the gap.
      const [p, q] = k ? [open?.[1], open?.[0]] : [open?.[0], open?.[1]]
      const pieces: [XY, XY, XY, XY][] = p === undefined || q === undefined ? [[o[k], o[j], i[j], i[k]]] : [[o[k], [p, o[k][1]], [p, i[k][1]], i[k]], [[q, o[k][1]], o[j], i[j], [q, i[k][1]]]]
      for (const [a, b, c, d] of pieces) {
        tiles.quad(tile, [...a, z0], [...b, z0], [...c, z1], [...d, z1])
        if (crest) ridge([...d, z1], [...c, z1], 0.12, 1.2)
      }
      // The cut ends of the rows of tile stand a hand over the gray roof.
      if (open) for (const e of open) tiles.quad(shaded(clay.gap, -0.12), [e, o[k][1], z0 - 0.15], [e, i[k][1], z1 - 0.15], [e, i[k][1], z1 + 0.05], [e, o[k][1], z0 + 0.03])
    }
    hoop(tiles, shaded(clay.gap, -0.3), o, z0 - 0.07, o, z0)
  }

  // ================ The tower.
  const T = walls.tower
  const [sw, se, ne, nw] = ring(T)
  const soffit = levels.skirt - 0.12
  // The street front: nine axes, pair and single in turn. The middles are read off the square-on view of 1926.
  const pairs = [[1.92, 3.18], [7.2, 8.5], [12.64, 13.9], [18.03, 19.33], [23.35, 24.61]],
    singles = [5.1, 10.57, 15.96, 21.43]
  {
    const parlor: Open[] = [2.55, 7.72, 18.81, 23.98].map((m) => ({ m, z: 1.72, wide: 1.3, high: 2.2, floor: true }))
    const gate: Open = { m: 13.26, z: 0.24, wide: 7.9, high: 5, deep: 0.01 }
    const s = facade(se, ne, soffit, [...floors([0, 1, 2, 3], [...pairs.map((at): [number[], 'tall'] => [at, 'tall']), ...singles.map((m): [number[], 'lancet'] => [[m], 'lancet'])]), ...floors([4], [...pairs.map((at): [number[], 'square'] => [at, 'square']), ...singles.map((m): [number[], 'slim'] => [[m], 'slim'])])], [...parlor, gate])
    const w = on(s, stone)
    for (const o of parlor) {
      glaze(s, o, 2, 4, 0.3)
      // Its white frame, and the small balustrade under it.
      const [l, r, lo, hi] = [o.m - 0.65, o.m + 0.65, o.z, o.z + o.high]
      for (const [a, b, c, d] of [[l - 0.15, l, lo, hi + 0.16], [r, r + 0.15, lo, hi + 0.16], [l, r, hi, hi + 0.16]]) w.block(trim, a, b, c, d, 0.06)
      balusters(w, l - 0.12, r + 0.12, 0.86, 1.72, 0.2)
    }
    for (const m of [5.24, 21.3]) {
      plate(w, trim, m, 3.35, 0.66, 0.8, 0.07, 0, 12)
      plate(w, shaded(trim, -0.06), m, 3.35, 0.36, 0.44, 0.12, 0.07, 8)
    }
    pier(w, 0.04, 0.78)
    pier(w, s.long - 0.78, s.long - 0.04)
    friezes(w, [1.6, 4.15, 6.5, 20.05, 22.4, 24.95])
    for (const [l, r] of [pairs[1], pairs[2], pairs[3]]) balconet(w, l - 0.72, r + 0.72, sills[3])
    balconet(w, pairs[2][0] - 0.72, pairs[2][1] + 0.72, sills[2])
    // The carved surround of the middle pair over the portal, and the pointed hoods of the singles beside it.
    {
      const [l, r] = [pairs[2][0] - 0.68, pairs[2][1] + 0.68]
      for (const m of [l, r]) w.block(trim, m - 0.1, m + 0.1, 6.36, 9.05, 0.12)
      w.block(trim, pairs[2][0] + 0.49, pairs[2][1] - 0.49, 6.36, 8.1, 0.08)
      w.block(trim, l, r, 8.12, 8.95, 0.07)
      w.block(trim, l - 0.16, r + 0.16, 8.95, 9.08, 0.18)
      for (const m of pairs[2]) {
        hood(w, { m, z: 7.1, wide: 0.7, high: 1.62 }, 0, 0.09, 0.13)
        plate(w, shaded(trim, -0.08), m, 8.38, 0.26, 0.26, 0.11, 0.07, 8)
      }
      for (const m of [singles[1], singles[2]]) {
        hood(w, { m, z: 6.5, wide: 0.7, high: 1.62 }, 0.02, 0.1, 0.09)
        for (const k of [-0.43, 0.43]) w.block(trim, m + k - 0.05, m + k + 0.05, 6.36, 7.5, 0.09)
      }
    }
    for (const at of pairs) tracery(w, at, 1)
    for (const m of singles) tracery(w, [m], 0.64)
  }
  /** The cream frame round the windows of the sixth floor: posts from the brackets of the belt to the eave, and pointed fields with a boss over each window. */
  function tracery(s: Side, at: number[], wide: number) {
    const [l, r] = [at[0] - wide / 2 - 0.1, at[at.length - 1] + wide / 2 + 0.1],
      rich = wide > 0.8
    const [head, top] = [sills[4] + (rich ? 1.7 : 1.58), rich ? 22.05 : 21.55]
    s.pane(shaded(trim, -0.04), l, r, head, top, 0.05)
    s.t.quad(shaded(trim, -0.2), s.at(l, head), s.at(r, head), s.at(r, head, 0.05), s.at(l, head, 0.05))
    for (const m of at.slice(1).map((m, i) => (m + at[i]) / 2)) s.block(trim, m - 0.1, m + 0.1, sills[4], head, 0.07)
    for (const m of rich ? [l - 0.02, ...at.slice(1).map((m, i) => (m + at[i]) / 2), r + 0.02] : [l, r]) {
      s.block(trim, m - 0.075, m + 0.075, rich ? 18.3 : sills[4], top, 0.13)
      // The posts stand on brackets that hang under the belt, plain to see in the view of 1926. They step back in two, for a
      // slanted foot is all shade and looked like a row of dark dashes from across the street. Their tops are in the belt.
      if (rich)
        for (const [half, lo, hi, out] of [[0.13, 18.02, 18.32, 0.24], [0.09, 17.72, 18.02, 0.13]]) {
          s.pane(trim, m - half, m + half, lo, hi, out)
          for (const [e, k] of [[m - half, -0.1], [m + half, -0.04]]) s.t.quad(shaded(trim, k), s.at(e, lo, 0), s.at(e, lo, out), s.at(e, hi, out), s.at(e, hi, 0))
        }
    }
    for (const m of at) {
      hood(s, { m, z: head - 1, wide: wide * 0.78, high: 1 + wide * 0.6 }, 0, 0.09, 0.1)
      if (rich) plate(s, trim, m, head + 0.34, 0.34, 0.34, 0.13, 0.05, 8)
    }
    s.block(trim, l - 0.1, r + 0.1, top, top + 0.09, 0.15)
  }
  // The water front: pair, pair, single, four, pair, pair, alike on every floor (aerials of 2017 and 2020).
  {
    const groups = [[1.81, 3.1], [5.87, 7.03], [8.98], [11.14, 12.4, 13.74, 15], [19.06, 20.36], [23.17, 24.37]]
    const s = facade(nw, sw, soffit, [
      ...floors([0, 1, 2, 3], groups.map((at): [number[], 'tall'] => [at, 'tall'])),
      ...floors([4], groups.map((at): [number[], 'square'] => [at, 'square'])),
      ...[groups[0], groups[1], groups[4], groups[5]].map((at): Group => ({ at, z: 2.45 })),
      { at: [19.7, 23.8], z: 0.4, kind: 'vent' },
    ])
    const w = on(s, stone)
    for (const at of [groups[1], groups[3], groups[4]]) balconet(w, at[0] - 0.72, at[at.length - 1] + 0.72, sills[3])
    for (const at of groups) {
      const [l, r] = [at[0] - 0.56, at[at.length - 1] + 0.56]
      for (const m of [l, ...at.slice(1).map((m, i) => (m + at[i]) / 2), r]) w.block(trim, m - 0.06, m + 0.06, 19.25, 21.1, 0.05)
      w.block(trim, l - 0.06, r + 0.06, 21, 21.14, 0.07)
    }
    pier(w, s.long - 0.78, s.long - 0.04)
    friezes(w, [2.45, 6.45, 19.7, 23.75])
  }
  // The two ends: a tall window, a small one, a tall one in the middle, a small one, a tall one. The links stand before the middle ones on two floors.
  for (const [a, b, east] of [[ne, nw, true], [sw, se, false]] as [XY, XY, boolean][]) {
    const at = (m: number) => (east ? m : 15.13 - m)
    const outer: [number[], 'tall'][] = [2.95, 12.2].map((m) => [[at(m)], 'tall']),
      small: [number[], 'slit'][] = [5.6, 9.5].map((m) => [[at(m)], 'slit'])
    const s = facade(a, b, soffit, [...floors([0, 1], outer), ...floors([2, 3], [...outer, ...small, [[at(7.55)], 'tall']]), ...floors([4], [...[2.95, 7.55, 12.2].map((m): [number[], 'square'] => [[at(m)], 'square']), ...small])])
    for (const m of [2.95, 7.55, 12.2]) tracery(on(s, stone), [at(m)], 1)
  }
  belt(ring(T), false)
  molding(ring(T), [[0.005, 18.26], [0.1, 18.34, -0.16], [0.12, 18.46], [0.05, 18.52, -0.08], [0.05, 19.02, -0.04], [0.15, 19.1, -0.2], [0.15, 19.25], [0, 19.26]], false)
  // The eave: boards, a flat molding under them, and brackets a stride apart.
  {
    const out: Box = [-8.2, 8.08, -14.1, 13.67]
    hoop(stone, shaded(trim, -0.24), ring(T), soffit, ring(out), soffit)
    hoop(stone, trim, ring(out), soffit - 0.02, ring(out), levels.skirt - 0.03)
    molding(ring(T), [[0.005, 22.02], [0.07, 22.06, -0.12], [0.07, 22.2]], false)
    for (const [a, b] of [[sw, se], [se, ne], [ne, nw], [nw, sw]]) {
      const s = new Side(stone, a, b),
        n = Math.round(s.long / 0.9)
      for (let i = 0; i < n; i++) corbel(s, (s.long * (i + 0.5)) / n, soffit, 0.5, 0.5, 0.08)
    }
    skirt([-8.25, 8.13, -14.15, 13.72], levels.skirt, [-6.1, 5.95, -12.1, 11.65], 24.05, false)
  }

  // ---- The street portal: three cusped arches on twin columns, under a frieze of small pointed arches.
  {
    const [a, b]: [XY, XY] = [[T[1] + 0.28, T[2] + 9.02], [T[1] + 0.28, T[2] + 17.5]]
    const arches = [1.58, 4.24, 6.9].map((m): Open => ({ m, z: 0.3, wide: 1.66, high: 4.35, head: 'cusp', deep: 0.7 }))
    const s = pierce(stone, trim, a, b, 0.1, 5.5, arches)
    for (const [m, k] of [[0, 1], [s.long, -1]]) stone.quad(shaded(trim, -0.08), s.at(m, 0.1), s.at(m, 0.1, -0.28), s.at(m, 5.5, -0.28), s.at(m + 0 * k, 5.5))
    stone.quad(trim, s.at(0, 5.5), s.at(s.long, 5.5), s.at(s.long, 5.5, -0.28), s.at(0, 5.5, -0.28))
    for (const o of arches) {
      hood(s, { ...o, z: o.z, high: o.high }, 0.05, 0.13, 0.08)
      for (const k of [-1, 1]) column(s, o.m + k * 1.02, 0.3, 2.86, 0.1, 0.095)
      // The doors, glazed above, back in the shade of the arch.
      const d = -0.68
      s.pane(p.door, o.m - 0.83, o.m + 0.83, 0.3, 3.15, d)
      s.pane(panes.low, o.m - 0.83, o.m + 0.83, 3.15, 4.65, d)
      s.pane(p.door, o.m - 0.83, o.m + 0.83, 3.08, 3.2, d + 0.03)
      for (const k of [-0.41, 0.41]) {
        s.pane(panes.low, o.m + k - 0.29, o.m + k + 0.29, 1.2, 2.95, d + 0.02)
        for (const z of [1.75, 2.35]) s.pane(p.door, o.m + k - 0.29, o.m + k + 0.29, z - 0.02, z + 0.02, d + 0.03)
      }
      s.pane(shaded(p.door, -0.4), o.m - 0.012, o.m + 0.012, 0.3, 3.1, d + 0.03)
      s.pane(p.door, o.m - 0.02, o.m + 0.02, 3.2, 4.65, d + 0.03)
    }
    // Shields in the spandrels, and the frieze.
    for (const m of [2.91, 5.57]) plate(s, shaded(trim, -0.05), m, 3.75, 0.3, 0.42, 0.08, 0, 8)
    const n = 20
    for (let i = 0; i <= n; i++) corbel(s, 0.12 + ((s.long - 0.24) * i) / n, 5.4, 0.09, 0.42, 0.045)
    s.block(trim, -0.06, s.long + 0.06, 5.38, 5.52, 0.14, -0.28)
    // The landing before it, one riser up, to the walk. The barrel-shaped canopy of the aerial of 2018 is gone from those of 2022 and 2023 and from the lidar.
    const land = tools('landing')
    const slab = (box: Box, z: number) => land.slab(shaded(p.paving, -0.12), ring(box), -0.2, z, p.paving)
    slab([7.4, 9.3, -5.1, 4.5], 0.3)
    slab([9.3, 9.72, -5.1, 4.5], 0.15)
  }

  // ---- The seventh floor: a cross of white and gray roofs, with later rooms in its corners.
  const pale = shaded(trim, -0.04)
  {
    const from = 22.7
    const face = (a: XY, b: XY, top: number, opens: Group[] = [], color = pale, more: Open[] = []) => facade(a, b, top, opens, more, color, from)
    // The block across the tower, a glazed loggia of pointed openings, two, three and two, toward the street and toward the water.
    const [w0, e0, s0, n0] = [T[0] + 0.02, T[1] - 0.02, -4.25, 3.86]
    for (const [a, b] of [[[e0, s0], [e0, n0]], [[w0, n0], [w0, s0]]] as [XY, XY][]) {
      const at = [0.82, 1.73, 3.1, 4.06, 5.02, 6.38, 7.29].map((m): Open => ({ m, z: 23.85, wide: 0.7, high: 2, head: 'ogive', deep: 0.22 }))
      const s = pierce(t, pale, a, b, from, 26.68, at)
      for (const o of at) glaze(s, o, 1, 3, 0)
      const v = on(s, stone)
      for (const m of [1.275, 3.58, 4.54, 6.835]) v.t.rod(trim, v.at(m, 23.85, 0.06), v.at(m, 25.25, 0.06), 0.07, 0.07, 6)
      for (const [l, r] of [[0.3, 2.25], [2.6, 5.5], [5.86, 7.8]]) {
        v.block(trim, l, r, 23.68, 23.84, 0.12)
        v.block(trim, l + 0.04, r - 0.04, 23.1, 23.62, 0.05)
      }
      for (const m of [0.12, 2.43, 5.68, 7.99]) v.block(trim, m - 0.12, m + 0.12, 23.05, 26.3, 0.09)
      v.block(trim, 0, s.long, 26.2, 26.36, 0.12)
    }
    face([w0, s0], [-4.05, s0], 26.68)
    face([3.1, s0], [e0, s0], 26.68)
    face([e0, n0], [3.05, n0], 26.68)
    face([-2.75, n0], [w0, n0], 26.68)
    // The arms: one window in the north gable, a blind arch and two windows in the south one (1926 and the 1960s).
    const north = face([3.05, 13.02], [-2.75, 13.02], 26.68, [{ at: [1.95], z: 24.1 }], wall)
    const south = face([-4.05, -13.55], [3.1, -13.55], 26.68, [{ at: [5.55], z: 24.1 }], wall, [{ m: 3.55, z: 24.1, wide: 0.9, high: 1.3, head: 'shoulder' }, { m: 1.7, z: 23.8, wide: 1, high: 2, head: 'round', deep: 0.06 }])
    glaze(south, { m: 3.55, z: 24.1, wide: 0.9, high: 1.3 }, 2, 3, 0)
    south.pane(wall, 1.2, 2.2, 23.8, 25.8, -0.06)
    ledge(on(south, stone), 2.95, 4.15, 24.1, trim)
    for (const s of [north, south]) {
      on(s, stone).block(trim, 0, s.long, 23.36, 23.46, 0.06)
      on(s, stone).block(trim, 0, s.long, 26.2, 26.36, 0.08)
    }
    // Their long sides, which stand free of the lower roofs of the corner rooms by half a meter.
    face([-2.75, 13.02], [-2.75, n0], 26.68, [], wall)
    face([3.05, n0], [3.05, 13.02], 26.68, [], wall)
    face([-4.05, -5.7], [-4.05, -13.55], 26.68, [], wall)
    face([3.1, -13.55], [3.1, -4.2], 26.68, [], wall)
    // The rooms in the corners, with pairs of windows. The northern two are flush with the tower, the southern two stand back behind the tiles.
    const three = (l: number): Group[] => [[0.2, 0.36], [0.5, 0.5], [0.8, 0.64]].map(([k], i) => ({ at: [k * l - 0.62 + i * 0, k * l + 0.62], z: 24.02, kind: 'slim' }))
    face([-7.36, 12.86], [-7.36, 3.8], levels.seventh, three(9))
    face([-2.8, 12.86], [-7.36, 12.86], levels.seventh)
    face([7.16, 3.8], [7.16, 12.78], levels.seventh, three(9))
    face([7.16, 12.78], [3, 12.78], levels.seventh)
    face([-6.1, -5.75], [-6.1, -12.05], levels.seventh, three(6.3))
    face([-6.1, -12.05], [-4, -12.05], levels.seventh, [{ at: [1], z: 24.02, kind: 'slim' }])
    face([5.95, -12.05], [5.95, -5.75], levels.seventh, three(6.3))
    face([3, -12.05], [5.95, -12.05], levels.seventh, [{ at: [1.5], z: 24.02, kind: 'slim' }])
    for (const box of [[-7.5, -2.8, 3.8, 13], [3, 7.3, 3.8, 12.92], [-6.24, -4, -12.2, -5.6], [3, 6.1, -12.2, -5.6]] as Box[]) {
      level(roofs, p.coat, ring(box), levels.seventh)
      hoop(roofs, p.coat, ring(box), levels.seventh - 0.16, ring(box), levels.seventh)
    }
    // The gray slopes round the white flats. Each arm runs into the block across.
    const slopes = (outer: Box, inner: Box, sides: number[], arms: Record<number, [number, number]> = {}) => {
      const [o, i] = [ring(outer), ring(inner)]
      for (const k of sides) {
        const j = (k + 1) % 4
        roofs.quad(k % 2 ? p.skirt : shaded(p.skirt, 0.04), [...o[k], levels.cornice], [...o[j], levels.cornice], [...i[j], levels.top], [...i[k], levels.top])
        roofs.quad(trim, [...o[k], levels.cornice - 0.14], [...o[j], levels.cornice - 0.14], [...o[j], levels.cornice], [...o[k], levels.cornice])
        // The white curb along the flat, open where the flat goes on over an arm.
        const [a, b] = [i[k], i[j]]
        const s = new Side(roofs, a, b),
          arm = arms[k]?.map((e) => Math.abs(e - a[0])).sort((p, q) => p - q)
        for (const [l, r] of arm ? [[0, arm[0]], [arm[1], s.long]] : [[0, s.long]]) s.block(p.coat, l, r, levels.top - 0.02, levels.top + 0.07, 0.02, -0.16)
      }
    }
    slopes([-7.95, 7.92, -4.55, 4.15], [-6.45, 6.35, -3, 2.6], [0, 1, 2, 3], { 0: [-2.95, 2], 2: [-1.55, 1.92] })
    slopes([-2.98, 3.32, 2.6, 13.35], [-1.55, 1.92, 2.6, 11.9], [1, 2, 3])
    slopes([-4.35, 3.42, -13.82, -3], [-2.95, 2, -12.35, -3], [0, 1, 3])
    level(roofs, p.coat, [[-1.55, 11.9], [-1.55, 2.6], [-6.45, 2.6], [-6.45, -3], [-2.95, -3], [-2.95, -12.35], [2, -12.35], [2, -3], [6.35, -3], [6.35, 2.6], [1.92, 2.6], [1.92, 11.9]], levels.top)
    for (const box of [[-7.95, 7.92, -4.55, 4.15], [-2.98, 3.32, 2.6, 13.35], [-4.35, 3.42, -13.82, -3]] as Box[]) hoop(roofs, shaded(trim, -0.2), grown(ring(box), -0.32), 26.64, ring(box), 26.76)
    // The four small towers in the corners of the cross, with three narrow openings in the side away from the loggia.
    for (const [w, e, s, n] of [[-5.45, -2.8, 3.65, 5.2], [3.02, 5.82, 3.65, 5.2], [-5.5, -3.9, -5.72, -4.15], [3.08, 5.82, -5.72, -4.15]]) {
      const top = levels.box,
        far = n > 0
      const [a, b]: [XY, XY] = far ? [[e, n], [w, n]] : [[w, s], [e, s]]
      const l = e - w,
        o = l > 2 ? [-0.55, 0, 0.55].map((k): Open => ({ m: l / 2 + k, z: 26.75, wide: 0.32, high: 1.1, head: 'round', deep: 0.14 })) : []
      const f = pierce(t, wall, a, b, 23, top, o)
      for (const h of o) f.pane(p.shade, h.m - 0.16, h.m + 0.16, h.z, h.z + h.high, -0.13)
      if (o.length) ledge(on(f, stone), l / 2 - 0.85, l / 2 + 0.85, 26.75, trim, 0.08, 0.08)
      const c = ring([w, e, s, n])
      c.forEach((q, i) => (c[(i + 1) % 4] !== b || q !== a) && i !== (far ? 2 : 0) && t.quad(wall, [...q, 23], [...c[(i + 1) % 4], 23], [...c[(i + 1) % 4], top], [...q, top]))
      const eaves = grown(c, 0.16),
        mid: V = [(w + e) / 2, (s + n) / 2, top + 0.42]
      eaves.forEach((q, i) => roofs.quad(shaded(p.skirt, i % 2 ? -0.05 : 0.02), [...q, top], [...eaves[(i + 1) % 4], top], mid))
      hoop(roofs, trim, eaves, top - 0.09, eaves, top)
    }
    // The elevator house with its ribbed roof, the last chimney beside it, and the plant on the north arm.
    const house: Box = [-4.05, 0.05, -9.5, -4.72]
    hoop(t, shaded(wall, -0.04), ring(house), 26, ring(house), 30.38)
    const lid = grown(ring(house), 0.14)
    hoop(roofs, trim, lid, 30.28, lid, levels.elevator)
    level(roofs, p.ribs, lid, levels.elevator)
    const door = new Side(roofs, [0.05, -9.5], [0.05, -4.72])
    door.pane(p.steel, 1, 1.95, 27.82, 29.9, 0.02)
    const stack: Box = [-5.62, -4.82, -5.75, -4.95]
    hoop(t, wall, ring(stack), 26, ring(stack), 30.7)
    const cap = grown(ring(stack), 0.08)
    hoop(stone, trim, cap, 30.7, cap, 31)
    level(stone, trim, cap, 31)
    for (const k of [-0.19, 0.19]) stone.box(shaded(clay.gap, -0.1), -5.22 + k, -5.35, 31, 0.24, 0.24, levels.chimney - 31)
    roofs.box(p.unit, 0.2, 9.95, levels.top, 1.55, 2.3, 29.02 - levels.top)
    for (const k of [-0.55, 0.55]) roofs.slab(p.fan, Array.from({ length: 10 }, (_, i) => [0.2 + 0.46 * Math.cos((i * Math.PI) / 5), 9.95 + k + 0.46 * Math.sin((i * Math.PI) / 5)]), 29.02, 29.05)
  }

  // ================ The wings.
  /**
   * The cove under the eave of a wing, its tile skirt, and the flat gray roof behind it. Where the link comes to it the tile was
   * taken off: the link's gray roof goes on up the slope to the wing's own, a little lower than the tile beside it (lidar and
   * the aerial of 2023).
   */
  const crown = (box: Box, outer: Box, inner: Box, side: 0 | 2, of: Gap) => {
    molding(ring(box), [[0.005, 11.62], [0.06, 11.68, -0.12], [0.08, 11.8], [0.2, 11.98, -0.1], [0.42, 12.08, -0.16], [0.56, 12.1, -0.2], [0.58, 12.18]], false)
    skirt(outer, levels.eave, inner, levels.crest, true, { side, of })
    const r = ring(inner),
      [w, e] = of,
      [y0, y1] = side ? [outer[3], inner[3]] : [outer[2], inner[2]],
      low = 0.13
    roofs.quad(p.flat, [w, y0, levels.eave - low], [e, y0, levels.eave - low], [e, y1, levels.crest - low], [w, y1, levels.crest - low])
    // The rim behind the crest, lower where the tile is off.
    r.forEach((a, k) => {
      const b = r[(k + 1) % 4]
      const cuts: [XY, XY, number][] = k === side ? (side ? [[a, [e, y1], 0], [[e, y1], [w, y1], low], [[w, y1], b, 0]] : [[a, [w, y1], 0], [[w, y1], [e, y1], low], [[e, y1], b, 0]]) : [[a, b, 0]]
      for (const [c, d, less] of cuts) roofs.quad(shaded(p.flat, less ? -0.05 : -0.14), [...c, 12.6], [...d, 12.6], [...d, levels.crest - less], [...c, levels.crest - less])
    })
    level(roofs, p.flat, r, 12.8)
  }
  const N = walls.north,
    S = walls.south
  crown(N, [-30.98, 9.98, 19.32, 30.08], [-28.55, 7.55, 21.8, 27.6], 0, [-2.55, 2.55])
  crown(S, [-10.2, 9.98, -30.66, -19.92], [-7.65, 7.6, -28.15, -22.3], 2, [-2.2, 2.15])
  /** The street end of a wing: a pair, a single and a pair on two floors, three windows below, and vents at the foot. */
  const end = (a: XY, b: XY, ground: Group[]) => {
    const s = facade(a, b, 12.05, [...floors([0, 1], [[[1.35, 2.62], 'tall'], [[4.72], 'small'], [[6.85, 8.12], 'tall']]), ...ground])
    const w = on(s, stone)
    pier(w, 0.04, 0.6)
    pier(w, s.long - 0.6, s.long - 0.04)
    friezes(w, [2, 7.45])
    return s
  }
  const three: Group[] = [{ at: [2.52], z: 2.45 }, { at: [4.7], z: 2.45, kind: 'small' }, { at: [6.88], z: 2.45 }, { at: [2.52, 4.7, 6.88], z: 0.35, kind: 'vent' }]
  end([S[1], S[2]], [S[1], S[3]], three)
  end([N[1], N[2]], [N[1], N[3]], three)
  // The west end of the south wing, with the stone frame of one large window on the ground floor (1927). That of the north wing is like it, with a door.
  {
    const s = end([S[0], S[3]], [S[0], S[2]], [{ at: [6.88], z: 2.45 }, { at: [6.88], z: 0.35, kind: 'vent' }])
    const w = on(s, stone)
    const big: Open = { m: 3.4, z: 2, wide: 1.5, high: 2.6, head: 'ogive', deep: 0 }
    w.pane(trim, 2.35, 4.45, 1.85, 5.2, 0.05)
    w.pane(panes.low, big.m - 0.72, big.m + 0.72, 2.15, 3.7, 0.07)
    hood(w, { ...big, wide: 1.44, high: 2.55, z: 2.15 }, 0, 0.14, 0.16)
    for (const k of [-0.72, 0, 0.72]) w.block(trim, big.m + k - 0.06, big.m + k + 0.06, 2.05, 3.72, 0.13)
    ledge(w, 2.2, 4.6, 2.05, trim, 0.24, 0.2)
  }
  {
    const s = end([N[0], N[3]], [N[0], N[2]], [{ at: [6.88], z: 2.45 }])
    leaf(s, 2.95, 1.12)
    const g = tools('west step')
    g.slab(shaded(p.concrete, -0.1), ring([-31.7, N[0], 25.3, 27.7]), -0.2, 1.1, p.concrete)
    for (let k = 0; k < 5; k++) g.slab(shaded(p.concrete, -0.1), ring([-31.7, -30.5, 25.3 - 0.3 * (k + 1), 25.3 - 0.3 * k]), -0.2, 1.1 - 0.2 * (k + 1), p.concrete)
  }
  /** An outside door of the wings: its frame, a dark leaf and a light in it. */
  function leaf(s: Side, m: number, z: number, wide = 1) {
    const w = on(s, stone)
    w.block(trim, m - wide / 2 - 0.12, m + wide / 2 + 0.12, z, z + 2.3, 0.05)
    w.pane(p.door, m - wide / 2, m + wide / 2, z, z + 2.18, 0.065)
    w.pane(panes.low, m - wide / 2 + 0.16, m + wide / 2 - 0.16, z + 0.95, z + 2, 0.075)
  }
  // The long side of the north wing toward the lots beside it, forty metres of it, as the view of 1926 has it from the corner. Seen from outside, left is the street.
  {
    const rows: [number[], 'tall' | 'small'][] = [[[1.2, 2.45], 'tall'], [[4.4], 'small'], [[6.45, 7.4], 'small'], [[9.9], 'tall'], [[12, 12.95], 'small'], [[15.05], 'small'], [[17.05, 18.3], 'tall'], [[21.6, 22.85], 'tall'], [[25.35], 'small'], [[27.35], 'small'], [[29.65], 'tall'], [[31.55], 'small'], [[33.5], 'small'], [[36.4, 37.65], 'tall']]
    const s = facade([N[1], N[3]], [N[0], N[3]], 12.05, [...floors([0, 1], rows), ...rows.filter(([at]) => at[0] !== 9.9 && at[0] !== 29.65).map(([at, kind]): Group => ({ at, z: 2.45, kind }))])
    const w = on(s, stone)
    pier(w, 0.04, 0.6)
    pier(w, s.long - 0.6, s.long - 0.04)
    friezes(w, [3.4, 8.6, 13.9, 19.9, 24.1, 28.5, 32.5, 35])
    // Two stairs that come down to both sides of a landing, with the doors behind them. The one near the street has a small tiled roof over it.
    const g = tools('north stairs')
    for (const [m, l, r, roofed] of [[10.05, 8.8, 11.3, 1], [29.7, 28.5, 30.95, 0]]) {
      leaf(s, m, 1.52)
      const f = new Side(g, [N[1], N[3]], [N[0], N[3]])
      const step = (a: number, b: number, z: number) => {
        f.block(shaded(p.concrete, -0.1), a, b, -0.2, z, 1.3)
        g.quad(p.concrete, f.at(a, z + 0.004), f.at(b, z + 0.004), f.at(b, z + 0.004, 1.3), f.at(a, z + 0.004, 1.3))
      }
      step(l, r, 1.52)
      for (let k = 0; k < 7; k++) for (const [from, way] of [[l, -1], [r, 1]]) step(Math.min(from + way * 0.27 * k, from + way * 0.27 * (k + 1)), Math.max(from + way * 0.27 * k, from + way * 0.27 * (k + 1)), 1.52 - 0.19 * (k + 1))
      rail(g, [f.at(l - 1.9, 0, 1.25), f.at(l, 1.52, 1.25), f.at(r, 1.52, 1.25), f.at(r + 1.9, 0, 1.25)])
      if (!roofed) continue
      const [a, b]: XY[] = [f.at(l - 0.05, 0, 1.75).slice(0, 2) as XY, f.at(r + 0.05, 0, 1.75).slice(0, 2) as XY]
      tiles.quad(tile, [...a, 3.98], [...b, 3.98], f.at(r + 0.05, 4.7), f.at(l - 0.05, 4.7))
      ends(a, b, 3.98, 0.41)
      stone.quad(shaded(trim, -0.2), [...a, 3.88], [...b, 3.88], f.at(r + 0.05, 3.88), f.at(l - 0.05, 3.88))
      hoop(stone, trim, [a, b], 3.86, [a, b], 3.98, true)
      for (const k of [l + 0.1, r - 0.1]) corbel(new Side(stone, [N[1], N[3]], [N[0], N[3]]), k, 3.88, 1.4, 1.1, 0.06)
    }
    // Rain pipes.
    for (const m of [0.75, 20.1, s.long - 0.75]) w.t.rod(shaded(wall, -0.1), w.at(m, 0.1, 0.14), w.at(m, 11.7, 0.14), 0.06, 0.06, 6)
  }
  /** A light metal rail along a line of places on its foot: posts, a rail, and a bar halfway. */
  function rail(g: Tools, line: V[], tall = 0.92, color = p.iron) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]]
      const run = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.round(run / 0.9))
      const at = (k: number, z: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + z]
      for (const z of [tall, tall * 0.52, 0.12]) g.rod(color, at(0, z), at(1, z), z === tall ? 0.028 : 0.014, undefined, 4)
      for (let k = i ? 1 : 0; k <= n; k++) g.rod(color, at(k / n, 0), at(k / n, tall), 0.018, 0.018, 4)
    }
  }
  // The pool side of the north wing: two pairs, the elevator, singles and pairs, the terrace. Seen from outside, left is the basin.
  {
    const west: [number[], 'tall'][] = [[[1.6, 2.85], 'tall'], [[5.35, 6.6], 'tall']],
      mid: [number[], 'tall'][] = [[[13], 'tall'], [[16.3, 17.55], 'tall'], [[20.4, 21.65], 'tall']],
      over: [number[], 'tall'][] = [[[24.7, 25.95], 'tall'], [[34.6, 35.85], 'tall'], [[38.1], 'tall']]
    const s = facade([N[0], N[2]], [N[1], N[2]], 12.05, [...floors([0, 1], [...west, ...mid, ...over]), ...[...west, ...mid].map(([at]): Group => ({ at, z: 2.45 }))])
    const w = on(s, stone)
    pier(w, 0.04, 0.6)
    friezes(w, [2.2, 6, 14.6, 19])
    leaf(s, 11.95, 2.1, 0.85)
  }
  // The court side of the south wing: a pair and a group of three each side of the link.
  {
    const s = facade([S[1], S[3]], [S[0], S[3]], 12.05, floors([0, 1], [[[1.3, 2.55], 'tall'], [[4.1, 5.1], 'small'], [[12.9, 13.9, 14.9], 'small'], [[16.5, 17.75], 'tall']]))
    void s
  }
  // The side toward the car park (the color photograph of the 1960s): seven axes, tall and small, and a bay with two pointed arches.
  {
    const rows: [number[], 'tall' | 'small'][] = [[[2.2], 'tall'], [[4.55], 'small'], [[6.35, 7.3], 'small'], [[9.45], 'tall'], [[11.55, 12.5], 'small'], [[14], 'small'], [[16.75], 'tall']]
    const s = facade([S[0], S[2]], [S[1], S[2]], 12.05, [...floors([0, 1], rows), { at: [1.8], z: 2.45 }, { at: [3.9], z: 2.45 }, { at: [13.35, 14.6], z: 2.45 }, { at: [16.75], z: 2.45 }])
    const w = on(s, stone)
    pier(w, 0.04, 0.6)
    pier(w, s.long - 0.6, s.long - 0.04)
    friezes(w, [2.9, 15.4, 17.7])
    for (const m of [0.75, s.long - 0.75]) w.t.rod(shaded(wall, -0.1), w.at(m, 0.1, 0.14), w.at(m, 11.7, 0.14), 0.06, 0.06, 6)
    const [bw, be, out] = [-3.2, 3.2, -31.65]
    const arches = [2.45, 3.95].map((m): Open => ({ m, z: 1.75, wide: 1.02, high: 2.9, head: 'cusp', deep: 0.3 }))
    const f = pierce(t, wall, [bw, out], [be, out], foot, 5.55, arches)
    const v = on(f, stone)
    for (const o of arches) {
      f.pane(panes.low, o.m - 0.51, o.m + 0.51, o.z, o.z + o.high, -0.28)
      for (const z of [2.4, 3.05, 3.7]) f.pane(p.sash, o.m - 0.51, o.m + 0.51, z - 0.02, z + 0.02, -0.265)
      f.pane(p.sash, o.m - 0.02, o.m + 0.02, o.z, o.z + o.high, -0.262)
      hood(v, o, 0.03, 0.1, 0.08)
    }
    for (const m of [1.8, 3.2, 4.6]) column(v, m, 1.75, 3.35, 0.05, 0.075)
    v.block(trim, 1.55, 4.85, 1.45, 1.72, 0.14)
    for (const m of [1.6, 4.8]) v.block(trim, m - 0.07, m + 0.07, 1.72, 5.05, 0.05)
    v.block(trim, 1.53, 4.87, 5.05, 5.2, 0.09)
    pierce(t, wall, [bw, S[2]], [bw, out], foot, 5.55)
    const cheek = pierce(t, wall, [be, out], [be, S[2]], foot, 5.55)
    leaf(cheek, 0.85, 0.05, 0.85)
    belt([[bw, S[2]], [bw, out], [be, out], [be, S[2]]])
    terrace([bw, be, out, S[2]], levels.terrace, p.flat, [0, 1, 3])
    // The low room west of the bay.
    const low = tools('low room')
    low.slab(wall, ring([-8, -3.25, -31.7, S[2] + 0.05]), foot, 2.28, p.flat)
  }
  /** A terrace on a roof behind a parapet: its floor, the top of the parapet and its inner face, on the sides that are open (0 is south, then counter-clockwise). */
  function terrace(box: Box, floor: number, color: string, sides: number[], thick = 0.32) {
    const r = ring(box)
    level(roofs, color, r, floor)
    for (const k of sides) {
      const s = new Side(stone, r[k], r[(k + 1) % 4])
      stone.quad(trim, s.at(0, levels.belt + 0.012), s.at(s.long, levels.belt + 0.012), s.at(s.long, levels.belt + 0.012, -thick), s.at(0, levels.belt + 0.012, -thick))
      stone.quad(shaded(trim, -0.12), s.at(0, floor, -thick), s.at(s.long, floor, -thick), s.at(s.long, levels.belt + 0.012, -thick), s.at(0, levels.belt + 0.012, -thick))
    }
  }

  // ================ Between them.
  // The links, three stories now, with a flat roof between narrow edges of tile.
  for (const [s0, n0] of [[T[3], N[2]], [S[3], T[2]]]) {
    const north = s0 > 0,
      l = n0 - s0
    const at = north ? [1.25, 3.2, 5.2] : [1.3, 3.3, 5.6]
    const rows = floors([0, 1], at.map((m): [number[], 'small'] => [[m], 'small'])).map((g) => ({ ...g, bare: false }))
    facade([2.75, s0], [2.75, n0], 11.95, rows, [], wall, 5.6)
    facade([-2.75, n0], [-2.75, s0], 11.95, rows.map((g) => ({ ...g, at: g.at.map((m) => l - m) })), [], wall, 5.6)
    level(roofs, p.flat, ring(north ? [-2.95, 2.75, s0, 19.32] : [-2.95, 2.75, -19.92, n0]), 12.21)
    // Between the edges of tile it passes under the eave of the wing.
    level(roofs, p.flat, ring(north ? [-2.55, 2.55, 19.32, 19.66] : [-2.2, 2.15, -20.26, -19.92]), 12.21)
    for (const [a, b, c, d] of [[[3.36, s0], [3.36, n0], [2.75, n0], [2.75, s0]], [[-3.52, n0], [-3.52, s0], [-2.95, s0], [-2.95, n0]]] as [XY, XY, XY, XY][]) {
      tiles.quad(tile, [...a, 12.02], [...b, 12.02], [...c, 12.3], [...d, 12.3])
      ends(a, b, 12.02, 0.45)
      stone.quad(shaded(trim, -0.2), [...a, 11.95], [...b, 11.95], [...c, 11.95], [...d, 11.95])
      hoop(tiles, shaded(clay.gap, -0.3), [a, b], 11.95, [a, b], 12.02, true)
    }
  }
  /**
   * An arcade of three pointed arches on slender columns between the tower and a wing, with a room's depth of shade
   * behind it: balustrades in two of its openings, and a stair in the third where there is one.
   */
  const arcade = (a: XY, b: XY, at: number[], floor: number, stair = -1) => {
    const opens = at.map((m): Open => ({ m, z: floor, wide: 1.62, high: 4.55 - floor, head: 'ogive', deep: 0.34 }))
    const s = pierce(t, wall, a, b, foot, 5.55, opens)
    const w = on(s, stone)
    opens.forEach((o, i) => {
      hood(w, o, 0.02, 0.12, 0.06)
      if (i !== stair && floor < 1) balusters(w, o.m - 0.76, o.m + 0.76, floor + 0.02, floor + 0.82, -0.06, 0.1, 0.02)
    })
    const between = [...at.slice(1).map((m, i) => (m + at[i]) / 2)]
    for (const m of between) column(w, m, floor, 3.2, -0.16, 0.12)
    // The back of the arcade: a wall in shade with a door in it, its floor and its ceiling.
    const back = 2.35
    s.pane(shaded(wall, -0.24), 0, s.long, floor, 5.4, -back)
    s.pane(p.door, at[1] - 0.6, at[1] + 0.6, floor, floor + 2.3, -back + 0.02)
    s.pane(panes.low, at[1] - 0.42, at[1] + 0.42, floor + 0.9, floor + 2.1, -back + 0.03)
    for (const [z, tone] of [[floor, shaded(p.paving, -0.12)], [5.4, shaded(wall, -0.28)]] as [number, string][]) t.quad(tone, s.at(0, z), s.at(s.long, z), s.at(s.long, z, -back), s.at(0, z, -back))
    if (stair < 0) return s
    const g = tools('stair'),
      m = at[stair]
    const f = new Side(g, a, b)
    for (let k = 0; k < 5; k++) {
      f.block(shaded(p.paving, -0.14), m - 1.15, m + 1.15, -0.2, floor - (floor * (k + 1)) / 6, 0.33 * (k + 1), 0.33 * k)
      g.quad(p.paving, f.at(m - 1.15, floor - (floor * (k + 1)) / 6 + 0.004, 0.33 * k), f.at(m + 1.15, floor - (floor * (k + 1)) / 6 + 0.004, 0.33 * k), f.at(m + 1.15, floor - (floor * (k + 1)) / 6 + 0.004, 0.33 * (k + 1)), f.at(m - 1.15, floor - (floor * (k + 1)) / 6 + 0.004, 0.33 * (k + 1)))
    }
    for (const k of [-1.25, 1.25]) {
      for (const by of [-0.1, 0.1]) g.quad(trim, f.at(m + k + by, -0.2), f.at(m + k + by, -0.2, 1.75), f.at(m + k + by, 0.32, 1.75), f.at(m + k + by, floor + 0.3))
      g.quad(trim, f.at(m + k - 0.1, floor + 0.3), f.at(m + k + 0.1, floor + 0.3), f.at(m + k + 0.1, 0.32, 1.75), f.at(m + k - 0.1, 0.32, 1.75))
      g.quad(trim, f.at(m + k - 0.1, -0.2, 1.75), f.at(m + k + 0.1, -0.2, 1.75), f.at(m + k + 0.1, 0.32, 1.75), f.at(m + k - 0.1, 0.32, 1.75))
    }
    return s
  }
  arcade([7.1, T[3]], [7.1, N[2]], [1.25, 3.25, 5.3], 0.96, 1)
  arcade([6.9, S[3]], [6.9, T[2]], [1.7, 3.75, 5.75], 0.96, 1)
  arcade([-7.1, N[2]], [-7.1, T[3]], [1.4, 3.4, 5.4], 1.04)
  belt([[7.1, T[3]], [7.1, N[2]]])
  belt([[6.9, S[3]], [6.9, T[2]]])
  belt([[-7.1, N[2]], [-7.1, T[3]]])
  terrace([-7.1, -2.75, T[3], N[2]], levels.terrace, times(p.brick, [0.86, 0.8, 0.8]), [3])
  terrace([2.75, 6.9, S[3], T[2]], levels.terrace, p.brick, [1])
  terrace([2.75, 7.1, T[3], N[2]], levels.terrace, p.flags, [1])
  // Its flagstones: broken pieces with pale joints between them, seen from above in 2023.
  {
    const [w, e, s, n] = [2.8, 6.75, T[3], N[2]]
    const node = (i: number, j: number): XY => [w + ((e - w) * i) / 5 + (i % 5 ? (chance(i, j, 71) - 0.5) * 0.5 : 0), s + ((n - s) * j) / 8 + (j % 8 ? (chance(i, j, 72) - 0.5) * 0.5 : 0)]
    for (let i = 0; i <= 5; i++)
      for (let j = 0; j <= 8; j++) {
        if (i < 5 && j % 8 && chance(i, j, 73) < 0.86) roofs.line(p.joint, ...node(i, j), ...node(i + 1, j), 0.07, levels.terrace + 0.015)
        if (j < 8 && i % 5 && chance(i, j, 74) < 0.86) roofs.line(p.joint, ...node(i, j), ...node(i, j + 1), 0.07, levels.terrace + 0.015)
      }
  }
  // The southwest terrace, carried out later over a ground floor of its own.
  {
    const [w, s0, n0] = [-12.5, -20.9, -12.95]
    facade([w, n0], [w, s0], 5.55, [{ at: [1.8, 3.05], z: 2.45 }, { at: [5, 6.25], z: 2.45 }])
    facade([T[0], n0], [w, n0], 5.55, [{ at: [1.8, 3.05], z: 2.45 }])
    facade([w, s0], [S[0], s0], 5.55, [])
    belt([[T[0], n0], [w, n0], [w, s0], [S[0], s0]])
    terrace([w, -2.75, s0, n0], levels.terrace - 0.08, p.brick, [3])
    for (const [a, b] of [[[T[0], n0], [w, n0]], [[w, s0], [S[0], s0]]] as [XY, XY][]) {
      const s = new Side(stone, a, b)
      s.block(trim, 0, s.long, 5.5, levels.belt + 0.012, 0, -0.32)
      s.pane(shaded(trim, -0.12), 0, s.long, 5.5, levels.belt, -0.32)
    }
    // The pale strip across it, and the wall of the tower that stands on it between the terrace and the link.
    roofs.quad(shaded(p.flat, 0.1), [-7.75, s0, 5.585], [-6.3, s0, 5.585], [-6.3, n0 - 0.6, 5.585], [-7.75, n0 - 0.6, 5.585])
  }

  // ---- The porch on the water front: white, one story, three cusped arches between columns, glazed now, and a terrace on top.
  {
    const [w, s0, n0] = [-13.05, -5.2, 4.95]
    const arches = [2.45, 5.06, 7.7].map((m): Open => ({ m, z: 0.42, wide: 1.66, high: 4.2, head: 'cusp', deep: 0.4 }))
    const s = pierce(stone, trim, [w, n0], [w, s0], foot, 5.5, arches)
    arches.forEach((o, i) => {
      s.pane(panes.low, o.m - 0.83, o.m + 0.83, o.z, o.z + 2.6, -0.38)
      s.pane(panes.high, o.m - 0.83, o.m + 0.83, o.z + 2.6, o.z + o.high, -0.38)
      const bars = i === 1 ? [-0.8, -0.03, 0.03, 0.8] : [-0.8, -0.27, 0.27, 0.8]
      for (const k of bars) s.pane(p.sash, o.m + k - 0.035, o.m + k + 0.035, o.z, o.z + o.high, -0.36)
      for (const z of i === 1 ? [0.1, 0.9, 2.6] : [0.06, 0.8, 1.7, 2.6]) s.pane(p.sash, o.m - 0.83, o.m + 0.83, o.z + z - 0.05, o.z + z + 0.05, -0.355)
      hood(s, o, 0.06, 0.13, 0.08)
      for (const k of [-1, 1]) column(s, o.m + k * 1.02, 0.42, 2.92, 0.1, 0.1)
    })
    for (const m of [3.75, 6.38]) plate(s, shaded(trim, -0.05), m, 3.85, 0.34, 0.46, 0.08, 0, 8)
    for (const m of [0.36, s.long - 0.36]) {
      s.block(trim, m - 0.32, m + 0.32, foot, 5.4, 0.1)
      s.block(trim, m - 0.36, m + 0.36, foot, 0.62, 0.15)
    }
    for (let i = 0; i <= 18; i++) corbel(s, 0.9 + ((s.long - 1.8) * i) / 18, 5.42, 0.09, 0.42, 0.045)
    for (const [a, b] of [[[T[0], n0], [w, n0]], [[w, s0], [T[0], s0]]] as [XY, XY][]) {
      const side = pierce(stone, trim, a, b, foot, 5.5, [{ m: 2.7, z: 1.4, wide: 1.4, high: 3, head: 'ogive', deep: 0.3 }])
      glaze(side, { m: 2.7, z: 1.4, wide: 1.4, high: 3, deep: 0.3 }, 3, 4)
      hood(side, { m: 2.7, z: 1.4, wide: 1.4, high: 3 }, 0.03, 0.12, 0.07)
    }
    belt([[T[0], n0], [w, n0], [w, s0], [T[0], s0]])
    terrace([w, T[0], s0, n0], 5.84, p.porch, [0, 2, 3], 0.55)
  }

  // ---- The elevator that stands outside the north wing: open in front, its cab between two fins, on a block of stone with a pointed niche.
  {
    const [w, e, s0, n0] = [-21.9, -19, 17.5, N[2]]
    const flank = pierce(t, wall, [w, n0], [w, s0], foot, 12.4, sills.slice(0, 2).concat(2.45).map((z): Open => ({ m: 1.25, z: z + 0.2, wide: 0.5, high: 1.3, head: 'shoulder', floor: true })))
    for (const z of [...sills.slice(0, 2), 2.45]) glaze(flank, { m: 1.25, z: z + 0.2, wide: 0.5, high: 1.3 }, 1, 4)
    pierce(t, wall, [e, s0], [e, n0], foot, 12.4)
    const f = new Side(t, [w, s0], [e, s0])
    for (const [l, r] of [[0, 0.42], [f.long - 0.42, f.long]]) {
      f.pane(trim, l, r, foot, 12.4, 0.02)
      const inner = l ? l : r
      t.quad(shaded(wall, -0.14), f.at(inner, 2.2, 0.02), f.at(inner, 2.2, -1.5), f.at(inner, 12.4, -1.5), f.at(inner, 12.4, 0.02))
    }
    f.pane(shaded(wall, -0.2), 0.42, f.long - 0.42, 2.2, 12.4, -1.5)
    for (const z of [2.3, 6.4, 9.6]) f.pane(shaded(p.steel, 0.2), 0.85, f.long - 0.85, z, z + 2.15, -1.47)
    for (const m of [0.52, f.long - 0.52]) t.rod(p.fan, f.at(m, 2.2, -0.25), f.at(m, 12.3, -0.25), 0.045, 0.045, 5)
    f.pane(shaded(wall, -0.24), 0.42, f.long - 0.42, 12.1, 12.4, 0)
    // The cab, with glass on three sides, standing at the second floor.
    const cab = new Side(t, [w + 0.6, s0 - 0.1], [e - 0.6, s0 - 0.1])
    cab.block(shaded(trim, -0.06), 0, cab.long, 6.35, 7.2, 0, -1.3)
    cab.block(panes.high, 0.02, cab.long - 0.02, 7.2, 8.45, -0.02, -1.28)
    cab.block(shaded(trim, -0.06), 0, cab.long, 8.45, 8.85, 0, -1.3)
    for (const m of [0.04, cab.long / 2, cab.long - 0.04]) cab.pane(p.sash, m - 0.035, m + 0.035, 7.2, 8.45, 0.005)
    // Its foot.
    const base = pierce(stone, trim, [-22.05, 16.55], [-18.85, 16.55], -0.2, 2.22, [{ m: 1.6, z: 0.75, wide: 0.86, high: 1.25, head: 'ogive', deep: 0.3 }])
    base.pane(shaded(trim, -0.16), 1.1, 2.1, 0.75, 2, -0.29)
    hood(base, { m: 1.6, z: 0.75, wide: 0.86, high: 1.25 }, 0.03, 0.1, 0.06)
    base.block(trim, -0.03, base.long + 0.03, -0.2, 0.72, 0.05)
    for (const [a, b] of [[[-22.05, 17.5], [-22.05, 16.55]], [[-18.85, 16.55], [-18.85, 17.5]]] as [XY, XY][]) new Side(stone, a, b).pane(trim, 0, 0.95, -0.2, 2.22, 0)
    level(stone, trim, ring([-22.05, -18.85, 16.55, 17.6]), 2.22)
    // Its own cap of tiles.
    const [o, i]: Box[] = [[-22.55, -18.35, 16.98, 20.4], [-21.75, -19.15, 17.75, 20.4]]
    const [a, b] = [ring(o), ring(i)]
    for (const k of [0, 1, 3]) {
      const j = (k + 1) % 4
      tiles.quad(tile, [...a[k], 12.52], [...a[j], 12.52], [...b[j], 12.95], [...b[k], 12.95])
      ends(a[k], a[j], 12.52, 0.54)
      stone.quad(shaded(trim, -0.16), [...a[k], 12.42], [...a[j], 12.42], [...b[j], 12.4], [...b[k], 12.4])
    }
    for (const k of [0, 1]) ridge([...a[k], 12.54], [...b[k], 12.95])
    hoop(tiles, shaded(clay.gap, -0.3), a, 12.42, a, 12.52)
    level(roofs, p.flat, b, 12.72)
    hoop(roofs, shaded(p.flat, -0.14), b, 12.72, b, 12.95)
    // In the corner beside it steps wind down to the basement, under a quarter-round frame of curved slats on spokes, open to
    // the sky: both new between the aerials of 2022 and 2023. The lidar of 2025 has the frame at 2 to 2.25 m and, through it,
    // seven steps down to a floor a meter under the paving. The ground of the map cannot be cut, so the steps lie on the
    // paving as rings, each a little darker than the last: by day the sun falls through the slats, and on the aerial the steps are
    // nearly as pale as the paving round them. The two thin posts are estimated.
    const g = tools('basement steps'),
      n = 8
    const rim = (r: number, k: number, z: number): V => [-22.02 - r * Math.sin((k * Math.PI) / 2 / n), N[2] - 0.02 - r * Math.cos((k * Math.PI) / 2 / n), z]
    const band = (color: string, r0: number, r1: number, z: (r: number) => number) => {
      for (let k = 0; k < n; k++) g.quad(color, rim(r0, k, z(r0)), rim(r1, k, z(r1)), rim(r1, k + 1, z(r1)), rim(r0, k + 1, z(r0)))
    }
    for (let q = 0; q < 7; q++) band(shaded(p.paving, -0.03 - 0.035 * q), q < 6 ? 2.6 - 0.22 * q : 0.02, 2.82 - 0.22 * q, () => 0.165)
    const over = (r: number) => 2.27 - 0.08 * r
    for (let q = 0; q < 9; q++) band(q === 8 ? trim : shaded(trim, -0.05), 0.36 + 0.33 * q, 0.53 + 0.33 * q, over)
    for (const k of [0.12, 2, 4, 6, 7.88]) {
      const [a, b] = [rim(0.1, k, over(0.1) - 0.02), rim(3.16, k, over(3.16) - 0.02)]
      g.rod(trim, a, b, 0.05, 0.05, 4)
    }
    for (const k of [1.4, 6.6]) g.rod(p.iron, rim(3.06, k, 0), rim(3.06, k, 2.02), 0.035, 0.035, 5)
  }

  // ---- What stands on the flat roofs of the wings (lidar and the aerial of 2023).
  {
    const unit = (e: number, n: number, z = 12.8) => {
      roofs.box(p.unit, e, n, z + 0.12, 0.74, 0.74, 0.68)
      // The dark round of its fan, laid on it as a flat disk of eight sides.
      const rim = Array.from({ length: 8 }, (_, i): V => [e + 0.29 * Math.cos((i * Math.PI) / 4), n + 0.29 * Math.sin((i * Math.PI) / 4), z + 0.82])
      for (const k of [1, 3, 5]) roofs.quad(p.fan, rim[0], rim[k], rim[k + 1], rim[k + 2])
    }
    for (const [e, n] of [[-26.7, 25.6], [-25.6, 25.6], [-24.7, 25.8], [-15.5, 24], [-14.3, 24.2], [-13.1, 23.9], [-7.7, 24.8], [-6.65, 24.8], [-5.6, 24.9], [3.5, 24.5], [4.6, 24.6], [6.25, 24.4], [-6.5, -24.9], [-5.1, -24.8], [-3.75, -24.8], [4.5, -26.65], [5.45, -26.8], [6.6, -26.65]]) unit(e, n)
    // The white domes of the stair lights and two hatches.
    for (const [e, n] of [[-19.3, 24.4], [-1.65, 24.4], [0, -24.95]]) {
      roofs.rod(p.coat, [e, n, 12.7], [e, n, 13.15], 0.52, 0.5, 8)
      roofs.rod(p.coat, [e, n, 13.15], [e, n, 13.4], 0.5, 0.2, 8)
    }
    for (const [e, n] of [[-19.6, 26.7], [0.25, -27.4]]) roofs.box(p.coat, e, n, 12.7, 0.9, 0.9, 0.35)
    roofs.quad(p.coat, [-7.7, 22.3, 12.815], [-4.6, 22.3, 12.815], [-4.6, 24.2, 12.815], [-7.7, 24.2, 12.815])
    roofs.rod(p.unit, [-26, 20.4, 12.5], [-26, 20.4, 13.6], 0.11, 0.11, 6)
  }
  belt(ring(N), false)
  belt(ring(S), false)

  grounds(tools, trim, rail)
  lamps(tools)
  basin(tools)
  for (const part of parts) part.finish = Object.fromEntries([...new Set(part.faces.map(([c]) => c))].flatMap((c) => (made[c] ? [[c, made[c]]] : [])))
}

type Make = (name: string) => Tools
/** The middle of the half round of steps and planters at the street end of the pool, and its radius. */
const round: { at: XY; r: number } = { at: [-17.57, 12.02], r: 3.5 }

/** The terrace a metre up between the pool and the tower, its steps and planters, the low walls, and what stands about the pool. */
function grounds(tools: Make, trim: string, rail: (g: Tools, line: V[], tall?: number) => void) {
  const t = tools('terraces'),
    p = paints
  const up = 1.04
  const [[ce, cn], r] = [round.at, round.r]
  const arc = (a: number, by = r): XY => [ce + by * Math.cos((a * Math.PI) / 180), cn + by * Math.sin((a * Math.PI) / 180)]
  const curve = Array.from({ length: 9 }, (_, i) => arc(49.6 - (99.2 * i) / 8))
  t.slab(shaded(trim, -0.06), [[-7.6, 5.05], [-7.6, 13], [-7.1, 13], [-7.1, 19.95], [-17, 19.95], [-17, 17.2], [-15.3, 17.2], ...curve, [-15.3, 5.05]], -0.2, up, p.paving)
  // Five risers down the middle of the half round, planters stepping down on either side of them, and a flight at each end.
  for (const [k, e] of [-16.05, -15.72, -15.4, -15.07, -14.75].entries()) t.slab(shaded(p.paving, -0.12), ring([e, ce + r + 0.05, 10.75, 13.3]), -0.2, 0.1 + 0.16 * (k + 1), shaded(p.paving, 0.12))
  for (const way of [1, -1])
    for (const [k, e] of [-17.05, -16.5, -15.95, -15.4].entries()) {
      const edge = (at: number) => Math.sqrt(Math.max(0, (r - 0.12) ** 2 - (at - ce) ** 2))
      const [a, b] = [e, e + 0.55]
      const box: XY[] = [[a, cn + way * 1.42], [b, cn + way * 1.42], [b, cn + way * Math.max(1.5, edge(b))], [a, cn + way * Math.max(1.5, edge(a))]]
      const z = 0.24 + 0.2 * k
      t.slab(trim, way > 0 ? box : [...box].reverse(), -0.2, z, trim)
      const soil = (way > 0 ? box : [...box].reverse()).map((q) => mix(q, [(a + b) / 2, cn + way * ((1.42 + edge((a + b) / 2)) / 2)], 0.17))
      t.slab(p.soil, soil, z, z + 0.05, p.soil)
      // Low plants in them.
      for (let i = 0; i < 4; i++) t.rod(i % 2 ? p.leaf : shaded(p.leaf, 0.16), [(a + b) / 2, mix(soil[0], soil[2], 0.16 + i * 0.22)[1], z + 0.04], [(a + b) / 2, mix(soil[0], soil[2], 0.16 + i * 0.22)[1], z + 0.28], 0.19, 0.08, 4)
    }
  for (const [s0, n0] of [[6.2, 8.5], [15.55, 17.15]]) for (let k = 0; k < 5; k++) t.slab(shaded(p.paving, -0.12), ring([-16.9 + 0.32 * k, -15.28, s0, n0]), -0.2, 0.1 + 0.16 * (k + 1), shaded(p.paving, 0.08))
  rail(t, [49, 40, 31, 24].map((a) => [...arc(a, r + 0.1), up]))
  rail(t, [-24, -31, -40, -49].map((a) => [...arc(a, r + 0.1), up]))
  rail(t, [[-16.85, 6.15, 0.1], [-15.35, 6.15, up], [-15.35, 5.3, up]])
  // The wall between this terrace and the porch, and the floor before the porch.
  t.slab(trim, ring([-15.6, -7.7, 4.8, 5.08]), -0.2, 2.05)
  t.slab(shaded(p.paving, -0.1), ring([-15.6, -13, -5.15, 4.8]), -0.2, 0.28, p.paving)
  t.slab(shaded(p.paving, -0.1), ring([-13.65, -13, -1.6, 1.4]), 0.2, 0.42, p.paving)
  // The planter with a clipped top beside the pool.
  t.slab(trim, ring([-23.4, -19.15, 4.1, 5.05]), -0.2, 0.72)
  t.slab(p.leaf, ring([-23.2, -19.35, 4.24, 4.91]), 0.72, 1.14, shaded(p.leaf, 0.08))
  // Loungers, where the lidar found them.
  const lounger = (e: number, n: number, turned: number) => {
    const [c, s] = [Math.cos((turned * Math.PI) / 180), Math.sin((turned * Math.PI) / 180)]
    const at = (u: number, v: number, z: number): V => [e + u * c - v * s, n + u * s + v * c, z]
    for (const v of [-0.3, 0.3]) t.quad(p.steel, at(-0.95, v, 0.28), at(0.95, v, 0.28), at(0.95, v, 0.34), at(-0.95, v, 0.34))
    t.quad(p.cushion, at(-0.95, -0.3, 0.35), at(0.3, -0.3, 0.35), at(0.3, 0.3, 0.35), at(-0.95, 0.3, 0.35))
    t.quad(shaded(p.cushion, 0.1), at(0.3, -0.3, 0.35), at(0.92, -0.3, 0.74), at(0.92, 0.3, 0.74), at(0.3, 0.3, 0.35))
    t.quad(p.steel, at(-0.95, -0.3, 0), at(-0.95, 0.3, 0), at(-0.95, 0.3, 0.34), at(-0.95, -0.3, 0.34))
    t.quad(p.steel, at(0.9, -0.3, 0), at(0.9, 0.3, 0), at(0.92, 0.3, 0.74), at(0.92, -0.3, 0.74))
  }
  for (const [e, n, a] of [[-22.9, 6.1, 90], [-22, 6.1, 90], [-21.1, 6.1, 90], [-19.95, 6.1, 90], [-21.2, 3.1, 8], [-21.2, 1.85, 8], [-21.2, 0.65, 8], [-20, -2.7, 20], [-19.8, -3.6, 20], [-19.6, -4.6, 20], [-35.9, 12.9, 0], [-35.9, 11.6, 0], [-35.9, 10.6, 0]]) lounger(e, n, a)
  // The rim of the pool: pale stone half a meter wide round its straight sides, with a dark line of tile outside it, square
  // where the rounded end toward the basin begins, and that end in a duller stone. The ladder and the rope across the water are
  // too fine to see from the map.
  const water: XY[] = [[-29.83, 8.91], [-17.13, 9.12], [-17.2, 15], [-29.64, 14.87]]
  const notch: [XY, XY] = [[-29.67, 13.69], [-29.76, 10.57]]
  for (const [color, wide, z] of [[p.line, 0.6, 0.165], [p.rim, 0.47, 0.19]] as const) {
    const [[w0, s0], [e0, s1], [e1, n1], [w1, n0]] = water
    const stone = (at: XY[]) => t.slab(color, at, 0, z)
    stone([[w0 - wide, s0 - wide], [e0 + 0.35, s1 - wide], [e0 + 0.35, s1], [w0 - wide, s0]])
    stone([[w1 - wide, n0], [e1 + 0.35, n1], [e1 + 0.35, n1 + wide], [w1 - wide, n0 + wide]])
    const past = wide - 0.47
    stone([[w1 - wide, notch[0][1] - past], [notch[0][0], notch[0][1] - past], [w1, n0], [w1 - wide, n0]])
    stone([[w0 - wide, s0], [w0, s0], [notch[1][0], notch[1][1] + past], [w0 - wide, notch[1][1] + past]])
  }
  const bow: XY[] = [notch[0], [-30.28, 13.7], [-30.81, 13.3], [-31.08, 12.6], [-30.92, 11.79], [-30.42, 11.06], notch[1]]
  const wider = bow.map(([e, n]): XY => [-29.7 + (e + 29.7) * 1.2, 12.15 + (n - 12.15) * 1.17])
  for (let i = 0; i + 1 < bow.length; i++) t.slab(p.edge, [bow[i], wider[i], wider[i + 1], bow[i + 1]], 0, 0.155)
  covered(tools, trim)
}

/** Where the covered walk along the seawall runs: its water side and its yard side, from the south wing round to the south (lidar). */
export const walk: { water: XY[]; yard: XY[] } = {
  water: [[-9.55, -29.35], [-20.6, -29.35], [-21.1, -30.4], [-22.2, -33], [-24, -36.1], [-26.2, -39], [-28.8, -41.5], [-32, -43.8], [-36.6, -46.9]],
  yard: [[-9.55, -32.2], [-17.6, -32.2], [-17.9, -32.9], [-19, -35], [-20.4, -37.3], [-22.3, -39.8], [-24.5, -42.2], [-28.2, -45.4], [-34.9, -49.8]],
}
/** The covered walk: a flat roof with a white lip, a wall along the seawall and posts toward the yard. Its roof is measured, its sides are the ordinary make of such a thing. */
function covered(tools: Make, trim: string) {
  const t = tools('covered walk'),
    p = paints
  const { water, yard } = walk
  for (let i = 0; i + 1 < water.length; i++) {
    t.quad(p.flat, [...water[i], 2.88], [...water[i + 1], 2.88], [...yard[i + 1], 2.88], [...yard[i], 2.88])
    t.quad(shaded(trim, -0.24), [...water[i], 2.62], [...yard[i], 2.62], [...yard[i + 1], 2.62], [...water[i + 1], 2.62])
    const wall = new Side(t, water[i + 1], water[i]),
      open = new Side(t, yard[i], yard[i + 1])
    // Outside is on the right of a line: the water lies to the right going back north along it, the yard to the right going south.
    wall.pane(shaded(trim, -0.05), 0, wall.long, -0.3, 2.62, 0)
    for (const s of [wall, open]) s.block(trim, 0, s.long, 2.6, 3.06, 0.05, -0.16)
    const n = Math.max(1, Math.round(open.long / 2.7))
    for (let k = 0; k < n; k++) open.block(trim, (open.long * k) / n - 0.11, (open.long * k) / n + 0.11, -0.2, 2.62, 0, -0.22)
  }
  // It goes on as a wall alone in front of the low room beside the bay.
  new Side(t, [-9.55, -32.05], [-2.65, -32.05]).block(trim, 0, 6.9, -0.2, 2.95, 0.1, -0.1)
}

/** The two lamp posts of the parking lots: the foot of each, and how far its two arms reach from there, in metres of the scene east and south (lidar). */
const posts: { at: XY; arm: XY }[] = [
  { at: [102.35, -1012.95], arm: [3.2, -0.3] },
  { at: [44.2, -1084.75], arm: [3, -0.4] },
]
function lamps(tools: Make) {
  const t = tools('lamps')
  const spot = (x: number, z: number, up: number): V => {
    const [a, b] = [x - 102, -z - 1063.5]
    return [a * cos + b * sin, -a * sin + b * cos, up]
  }
  for (const { at: [x, z], arm: [ax, az] } of posts) {
    t.rod(paints.steel, spot(x, z, -0.1), spot(x, z, 8.6), 0.1, 0.06, 6)
    t.rod('#b9b5aa', spot(x, z, -0.1), spot(x, z, 0.55), 0.26, 0.26, 8)
    for (const k of [-1, 1]) {
      t.rod(paints.steel, spot(x, z, 8.4), spot(x + ax * k * 0.8, z + az * k * 0.8, 8.68), 0.04, 0.035, 4)
      t.rod('#cfcfc8', spot(x + ax * k * 0.78, z + az * k * 0.78, 8.66), spot(x + ax * k, z + az * k, 8.66), 0.16, 0.13, 6)
    }
  }
}

/** How high the pier and the quay stand: three quarters of a metre under the terrace (lidar). */
export const pierTop = -0.76
type Run = { from: XY; to: XY; wide: number }
/** The pier: its long arm, the head across its end and four short fingers, each by the line down its middle (lidar). */
export const pier: Run[] = [
  { from: [-27.6, -6.65], to: [-51.3, -20.45], wide: 1.9 },
  { from: [-59.38, -10.05], to: [-47, -31.65], wide: 2.05 },
  { from: [-35.6, -9.8], to: [-37.75, -6.35], wide: 1.12 },
  { from: [-44, -14.6], to: [-46.2, -11.25], wide: 1 },
  { from: [-34.6, -11.5], to: [-32.55, -14.8], wide: 1.18 },
  { from: [-43, -16.5], to: [-41.05, -19.75], wide: 1.12 },
]
/** The quay at the head of the pier, on the same level, counter-clockwise from above. */
export const quay: XY[] = [[-31.85, -0.65], [-25.35, -11.35], [-21.55, -9.2], [-28.2, 1.65]]
/** The piles beside it and out in the basin, and how high each stands (lidar). */
export const piles: [e: number, n: number, top: number][] = [
  [-60.3, -10.52, 0.39], [-58.76, -13.22, 0.4], [-58.76, -9.68, 0.41], [-56.62, -29.73, 0.69], [-53.66, -22.12, 0.4], [-52.77, -19.49, 0.32], [-51.74, -21.2, 0.37], [-49.56, -16.39, 0.61], [-47.09, -20.21, 0.68], [-46.41, -31.36, 0.43], [-45.75, -11.08, 0.36], [-44.72, -14.96, 0.25], [-43.69, -14.35, 0.26], [-42.62, -16.11, 0.28], [-41.72, -19.85, 0.19], [-40.65, -11.19, 0.65], [-38.31, -15.11, 0.68], [-38.15, -6.82, 0.35], [-36.16, -10.03, 0.3], [-35.93, -1.11, 0.64], [-35.12, -11.77, 0.32], [-35.11, -9.44, 0.27], [-34.09, -11.17, 0.3], [-33.17, -15, 0.32], [-32.18, -14.4, 0.31], [-30.25, -10.38, 0.65], [-27.33, -15.14, 0.68], [-32.9, -6.4, 0.6], [-44.1, -5.95, 0.6], [-52.9, -11.2, 0.6], [-45, -25.3, 0.6], [-63.4, -19.3, 0.6],
]
/** The eight boats the lidar of January 2025 found at it: the middle of each, the way its bow points in degrees from the house's east toward its north, and its length. For marina.ts, which draws boats. */
export const berths: { at: XY; bow: number; length: number }[] = [
  { at: [-35.9, -5.5], bow: 122.5, length: 7.4 },
  { at: [-41.2, -6.5], bow: 122.4, length: 9.5 },
  { at: [-49.9, -11.5], bow: 119.5, length: 11.6 },
  { at: [-59.3, -17.5], bow: 122.5, length: 11.6 },
  { at: [-52.8, -29], bow: 119, length: 11.4 },
  { at: [-47.3, -25.6], bow: -58.4, length: 11.9 },
  { at: [-37.8, -20], bow: 117.8, length: 10.2 },
  { at: [-34.3, -17.6], bow: -56.1, length: 10.2 },
]
/** The line of the seawall along the basin, from the northwest round by the quay to the south (lidar). */
export const seawall: XY[][] = [
  [[-59.4, 10.75], [-57, 11.45], [-53.5, 12.05], [-50, 12.1], [-46.5, 11.85], [-42, 10.95], [-39.9, 10.15], [-37.5, 8.95], [-34.4, 7.2], [-32.2, 5.7], [-30.5, 4.2], [-29, 2.6], [-28.2, 1.6]],
  [[-21.5, -9.2], [-20.8, -11.5], [-20.3, -14], [-20.1, -17], [-20.2, -20], [-20.5, -23], [-21.2, -26.4], [-22, -29], [-23.3, -32], [-25.1, -35], [-27.2, -38], [-29.7, -40.8], [-32.4, -43], [-36.8, -45.8]],
]
/** The pier, its piles, the quay and the seawall with its cap. */
function basin(tools: Make) {
  const p = paints
  const t = tools('pier')
  /** Under the water, where nobody sees a foot end. */
  const bed = -3.4
  const deck = ({ from, to, wide }: Run) => {
    const s = new Side(t, from, to),
      w = wide / 2
    t.quad(p.boards, s.at(0, pierTop, -w), s.at(s.long, pierTop, -w), s.at(s.long, pierTop, w), s.at(0, pierTop, w))
    for (const k of [-1, 1]) t.quad(shaded(p.boards, -0.3), s.at(0, pierTop - 0.24, w * k), s.at(s.long, pierTop - 0.24, w * k), s.at(s.long, pierTop, w * k), s.at(0, pierTop, w * k))
    t.quad(shaded(p.boards, -0.3), s.at(s.long, pierTop - 0.24, -w), s.at(s.long, pierTop - 0.24, w), s.at(s.long, pierTop, w), s.at(s.long, pierTop, -w))
    // Boards lie across it, a gap's shadow at every few, and a beam runs under each edge.
    const n = Math.round(s.long / 0.8)
    for (let i = 1; i < n; i++) t.quad(shaded(p.boards, i % 3 ? -0.16 : -0.3), s.at((s.long * i) / n - 0.012, pierTop + 0.006, -w), s.at((s.long * i) / n + 0.012, pierTop + 0.006, -w), s.at((s.long * i) / n + 0.012, pierTop + 0.006, w), s.at((s.long * i) / n - 0.012, pierTop + 0.006, w))
    for (let m = 1.6; m < s.long; m += 3.6) for (const k of [-1, 1]) t.rod(shaded(p.pile, -0.2), s.at(m, bed, k * (w - 0.14)), s.at(m, pierTop - 0.2, k * (w - 0.14)), 0.12, 0.12, 5)
  }
  pier.forEach(deck)
  for (const [e, n, top] of piles) {
    t.rod(p.pile, [e, n, bed], [e, n, top - 0.12], 0.15, 0.135, 5)
    t.rod('#d8d5cb', [e, n, top - 0.14], [e, n, top + 0.06], 0.17, 0.03, 5)
  }
  // The box of meters where the second pair of fingers leaves the pier, and a stand for power and water at each other berth.
  t.box('#d3d3cc', -43.75, -15.95, pierTop, 0.85, 0.55, 0.95)
  for (const [e, n] of [[-34.9, -10.1], [-50.6, -19.3], [-56.6, -13.2], [-48.9, -29.8]]) t.box('#e4e3dc', e, n, pierTop, 0.24, 0.24, 0.95)
  // The quay: a slab of concrete in the water with a raised curb, and four steps up to the terrace between two rails.
  t.slab(p.concrete, quay, bed, pierTop + 0.02, p.concrete)
  for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) {
    const s = new Side(t, quay[i], quay[j])
    s.block(shaded(p.concrete, 0.12), 0, s.long, pierTop, pierTop + 0.16, 0.02, -0.28)
    s.pane(shaded(p.concrete, -0.22), 0, s.long, -1.5, -1.05, 0.012)
  }
  const flight = new Side(t, [-26.05, -4.55], [-24.95, -6.35])
  for (let k = 0; k < 4; k++) flight.block(k % 2 ? p.concrete : shaded(p.concrete, 0.08), 0, flight.long, pierTop - 0.05, pierTop + 0.19 * (k + 1), -0.3 * k - 0.1, -1.6)
  // The wall that holds the ground, set where the lidar has the edge of the land: the map's own shore cuts these curves short.
  // Behind the quay it goes on, and the terrace comes up to it there too: the lidar has no water between the two.
  for (const line of [...seawall, [quay[3], quay[2]]]) {
    // From north to south the land is on the left, so the water is on the right of the line drawn the other way.
    const land = grown(line, -0.5, true),
      apron = grown(line, -2.4, true)
    hoop(t, p.concrete, line, bed, line, 0.06, true)
    hoop(t, shaded(p.concrete, -0.26), grown(line, 0.012, true), -1.5, grown(line, 0.012, true), -1.02, true)
    hoop(t, shaded(p.concrete, 0.2), line, 0.06, land, 0.06, true)
    hoop(t, p.paving, land, 0.03, apron, 0.03, true)
  }
}

export const models: Models = { [mirasol]: (model, id, tint) => drawMirasol(model, id, tint) }
