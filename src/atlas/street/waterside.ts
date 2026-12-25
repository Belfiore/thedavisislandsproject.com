// The tennis clubhouse, the Roy Jenkins Pool, the yacht club and the marina's buildings, drawn by hand.
//
// Plans and heights: USGS lidar of January 2025, every roof, terrace, step and ramp read on its own, and the County
// aerial of January 2023. What the walls are made of and what stands under which roof: the County's property records.
// The pool's entrance: Burgert Brothers views of 1930 and 1932 (Hillsborough County Public Library, hcplc-4606,
// hcplc-4617 and hcplc-17296). The marina's pergola and doors: a photograph of 2015. The pictures were looked at, and
// are not in the map. The full reading, part by part with its source, is in data/scene/looks-by-hand-2026.json.
//
// No photograph shows the walls of the clubhouse, of the tennis building or of the pool today. Where the lidar looked
// through an opening, the opening stands where it did; the other doors and windows are the ordinary ones of their
// age, and the parts they are in say that they are estimated. No source shows the words of a sign, so there is none.
//
// Each building stands in a frame of its own, turned with it: metres along its first axis, along its second, and up
// from the ground beside it.
import { type Finish, type Model, type Provenance, Tools } from './parts'
import { cap, casing, doors, grown, hip, hoop, level, pane, panes, parapet, shed, wall, type Hole, type XY } from './masonry'
import { Side, shaded } from './house'
import { condenser, exhaust } from './rooftop'
import type { V } from './route'
import type { Models } from './models'
import type { Tint } from './villa-de-leon'

/** The height of the lawn in the scene: y is up. */
const lawn = 0.5
/** A frame turned `deg` counter-clockwise from east about a place of the scene. */
export const turned = (x: number, z: number, deg: number) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  return (u: number, v: number, h: number): V => [x + u * c - v * s, lawn + h, z - (u * s + v * c)]
}
type Frame = ReturnType<typeof turned>
const seen = (basis: string, confidence: Provenance['confidence'] = 'measured'): Provenance => ({ source: 'USGS lidar 2025, County aerial 2023', date: '2025-01', confidence, basis })
const guessed = (basis: string): Provenance => ({ source: 'default', date: '2026-12', confidence: 'estimated', basis })
const open = (model: Model, id: number, at: Frame, name: string, from: Provenance, finish: Record<string, Finish>) => {
  const t = new Tools(model, name, id, at)
  t.part.from = from
  t.part.finish = finish
  return t
}

// ---- Pieces that several of them share.
/** Turns round those faces of the colors given that look down, for tops that the sky reaches. The sun's shadows are set off along the way a face looks, so a top that looks down comes out gray and striped from far off. */
function skyward(t: Tools, ...colors: string[]) {
  t.part.faces = t.part.faces.map((face) => {
    const [color, a, b, c, d] = face
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const up = uz * vx - ux * vz
    if (!colors.includes(color) || up > -0.3 * Math.hypot(uy * vz - uz * vy, up, ux * vy - uy * vx)) return face
    return d ? [color, d, c, b, a] : [color, c, b, a]
  })
}
/** A rail along a line in the air: a bar on top, `rows` of others at shares of its height, posts, and thin bars where `pace` asks for them. */
function rail(t: Tools, color: string, line: V[], { high = 1, rows = [0.5], post = 1.7, r = 0.025, pace = 0 }: { high?: number; rows?: number[]; post?: number; r?: number; pace?: number } = {}) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.05) continue
    const at = (k: number, up: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + up]
    for (const row of [1, ...rows]) t.rod(color, at(0, high * row), at(1, high * row), r, r, 4)
    const n = Math.max(1, Math.round(long / post))
    for (let k = i ? 1 : 0; k <= n; k++) t.rod(color, at(k / n, 0), at(k / n, high), r * 1.15, r * 1.15, 4)
    if (!pace) continue
    const m = Math.round(long / pace),
      w = 0.011 / long
    for (let k = 1; k < m; k++) t.quad(color, at(k / m - w, 0.08), at(k / m + w, 0.08), at(k / m + w, high), at(k / m - w, high))
  }
}
/**
 * A slope of half-round tile, whose rows run from the ridge down to the eave: a pale crown and a darker pan side by side.
 * `a` and `b` are the ends of its eave, counter-clockwise from above, and `top` leads from over `b` back to over `a`.
 * The tile that the map lays over a whole slope runs in wide courses along it instead, which reads as shingles from the usual height.
 */
function ribbed(t: Tools, [crown, pan]: [string, string], a: V, b: V, top: V[], pitch = 0.32, share = 0.6) {
  const of = (p: V, q: V): V => [q[0] - p[0], q[1] - p[1], q[2] - p[2]]
  const dot = (p: V, q: V) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const long = Math.hypot(...of(a, b)),
    along = of(a, b).map((n) => n / long) as V
  const far = of(a, top[0]),
    rise = far.map((n, i) => n - along[i] * dot(far, along)) as V,
    up = rise.map((n) => n / Math.hypot(...rise)) as V
  // The upper edge of the slope, told by how far along the eave and how far up it lies.
  const line = [a, ...[...top].reverse(), b].map((p): XY => [dot(of(a, p), along), dot(of(a, p), up)])
  const at = (m: number, h: number): V => [0, 1, 2].map((i) => a[i] + along[i] * m + up[i] * h) as V
  const n = Math.max(1, Math.round(long / pitch))
  const from = t.part.faces.length
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]]
    if (q[0] - p[0] < 0.001) continue
    const high = (m: number) => p[1] + ((q[1] - p[1]) * (m - p[0])) / (q[0] - p[0])
    for (let k = Math.floor((p[0] * n) / long); k <= (q[0] * n) / long; k++)
      for (const [color, k0, k1] of [[crown, k, k + share], [pan, k + share, k + 1]] as [string, number, number][]) {
        const [m0, m1] = [Math.max(p[0], (long * k0) / n), Math.min(q[0], (long * k1) / n)]
        if (m1 - m0 < 0.004) continue
        const [h0, h1] = [high(m0), high(m1)]
        if (h0 < 0.01 && h1 < 0.01) continue
        if (h0 < 0.01) t.quad(color, at(m0, 0), at(m1, 0), at(m1, h1))
        else if (h1 < 0.01) t.quad(color, at(m0, 0), at(m1, 0), at(m0, h0))
        else t.quad(color, at(m0, 0), at(m1, 0), at(m1, h1), at(m0, h0))
      }
  }
  // Each row is a sliver, and lies as the whole slope does.
  t.look(from, a, [along[1] * up[2] - along[2] * up[1], along[2] * up[0] - along[0] * up[2], along[0] * up[1] - along[1] * up[0]])
}
/** Steps down from the line of a side: each a riser and a tread, with its ends. */
function descend(s: Side, l: number, r: number, top: number, n: number, rise: number, tread: number, color: string, riser = shaded(color, -0.14)) {
  for (let k = 0; k < n; k++) {
    const [z, out] = [top - rise * k, tread * k]
    s.pane(riser, l, r, z - rise, z, out)
    if (k) s.t.quad(color, s.at(l, z, out - tread), s.at(r, z, out - tread), s.at(r, z, out), s.at(l, z, out))
    if (k) for (const m of [l, r]) s.t.quad(riser, s.at(m, -0.05, out - tread), s.at(m, -0.05, out), s.at(m, z, out), s.at(m, z, out - tread))
  }
}
/** A square post with a foot and a head. */
function column(t: Tools, color: string, [x, y]: XY, foot: number, top: number, wide: number, head = 0.09) {
  t.box(color, x, y, foot, wide, wide, top - foot)
  if (!head) return
  t.box(color, x, y, foot, wide + head, wide + head, 0.2)
  t.box(color, x, y, top - 0.16, wide + head, wide + head, 0.16)
}
/** The points of an arc about a place, from one bearing to another in degrees from the first axis. */
const arc = ([x, y]: XY, r: number, from: number, to: number, n: number): XY[] =>
  Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(((from + ((to - from) * i) / n) * Math.PI) / 180), y + r * Math.sin(((from + ((to - from) * i) / n) * Math.PI) / 180)])
/** A bench of planks on two legs, along the first axis or across it. */
function bench(t: Tools, color: string, [x, y]: XY, foot: number, long: number, across = false) {
  const size = (a: number, b: number): [number, number] => (across ? [b, a] : [a, b])
  t.box(color, x, y, foot + 0.42, ...size(long, 0.4), 0.05)
  for (const k of [-1, 1]) t.box(color, across ? x : x + (k * long) / 3, across ? y + (k * long) / 3 : y, foot, ...size(0.08, 0.36), 0.42)
}
/** A picnic table with its two benches. */
function picnic(t: Tools, color: string, [x, y]: XY, foot: number, long = 1.8) {
  t.box(color, x, y, foot + 0.7, long, 0.75, 0.05)
  for (const k of [-1, 1]) {
    t.box(color, x, y + k * 0.72, foot + 0.42, long, 0.26, 0.05)
    t.box(shaded(color, -0.25), x + k * long * 0.32, y, foot, 0.09, 1.5, 0.42)
    t.box(shaded(color, -0.25), x + k * long * 0.32, y, foot + 0.42, 0.09, 0.5, 0.28)
  }
}

// ---- The tennis clubhouse of 1988 at the courts: two gabled roofs of barrel tile that cross, a white flat block in
// each corner, and an open porch in each gable. It stands 1.15 m over the courts on terraces: to the west, over a round
// lawn, with two ramps round it; to the north and the south with three long steps to sit on over the courts.
export const tennisClub = 'city-134427'
/** One color on its way to another: nothing of it at 0, all of it at 1. */
const mingled = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
/** A color with its red, green and blue each made stronger or weaker. */
const tinged = (hex: string, ...by: [number, number, number]) => '#' + by.map((k, i) => Math.round(Math.min(250, parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) * k)).toString(16).padStart(2, '0')).join('')
const clay = { white: '#f4f2ea', paver: '#d6b9ae', brick: '#c48b7c', shade: '#77756c', slab: '#cfcabb', rail: '#5d625f', glass: '#eceae2', plank: '#8f7360' }
function drawTennis(model: Model, id: number, tint: Tint) {
  const at = turned(254.6, -1296.1, 25.3)
  const [half, w, n] = [5.45, 13.35, 10.35]
  const [floor, deck, coping, eave, ridge, sky] = [1.15, 5.12, 5.42, 5.78, 7.74, 4.85]
  const trim = shaded(tint.trim, 0.1)
  const wallOf: Record<string, Finish> = { [tint.wall]: 'stucco', [trim]: 'stucco', [clay.white]: 'membrane', [clay.glass]: 'metal' }

  // The roof: eight slopes to one place in the middle, their valleys at the four inner corners. It is laid in smooth half-round
  // tile, whose runs show as fine even ribs down the slopes of the north and the south wing. Each slope has the tone of the
  // aerial: pale where it lies toward the southeast, a duller brown with faint courses toward the northwest.
  const tones = { sun: tinged(tint.tile, 1.22, 1.31, 1.37), sunLow: tinged(tint.tile, 1.17, 1.25, 1.3), shade: tinged(tint.tile, 0.97, 0.98, 0.98), crown: tinged(tint.tile, 1.22, 1.3, 1.33), pan: tinged(tint.tile, 0.97, 0.95, 0.91) }
  const roof = open(model, id, at, 'Tennis clubhouse • roof', seen('Ridges, eaves and valleys read off the lidar.'), { [trim]: 'stucco', [tones.shade]: 'flat-tile', ...Object.fromEntries([tones.sun, tones.sunLow, tones.crown, tones.pan].map((c) => [c, 'metal' as Finish])) })
  const mid: V = [0, 0, ridge]
  const pitch = 0.33
  for (const a of [1, -1])
    for (const b of [1, -1]) {
      const facing = (color: string, ...ring: [V, V, V, V]) => (a * b > 0 ? roof.quad(color, ...ring) : roof.quad(color, ring[3], ring[2], ring[1], ring[0]))
      const fall = (r: number) => ridge - ((ridge - eave) * r) / half
      // The slope over the gable to the east or the west: its ribs run from the ridge down to the eave, or to the valley.
      const slope = (color: string, u0: number, u1: number) => {
        const [r, q] = [Math.min(half, u0), Math.min(half, u1)]
        facing(color, [a * u0, 0, ridge], [a * u1, 0, ridge], [a * u1, b * q, fall(q)], [a * u0, b * r, fall(r)])
      }
      if (b > 0) for (const [u0, u1] of [[0, half], [half, w]]) slope(tones.shade, u0, u1)
      else for (let k = 0, m = Math.round(w / pitch); k < m; k++) (slope(tones.sun, (w * k) / m, (w * (k + 0.62)) / m), slope(tones.sunLow, (w * (k + 0.62)) / m, (w * (k + 1)) / m))
      // And over the gable to the north or the south, where the light falls along the slope and every rib shows.
      for (let k = 0, m = Math.round(n / pitch); k < m; k++)
        for (const [color, from, to] of [[tones.crown, 0, 0.6], [tones.pan, 0.6, 1]] as [string, number, number][]) {
          const [v0, v1] = [(n * (k + from)) / m, (n * (k + to)) / m]
          const [r, q] = [Math.min(half, v0), Math.min(half, v1)]
          facing(color, [0, b * v0, ridge], [a * r, b * v0, fall(r)], [a * q, b * v1, fall(q)], [0, b * v1, ridge])
        }
    }
  cap(roof, tones.sun, [-w, 0, ridge], [w, 0, ridge], 0.12)
  cap(roof, tones.crown, [0, -n, ridge], [0, n, ridge], 0.08)
  // Behind the long ridge the ends of its tiles stand over the slope like teeth, dark under them.
  const dim = tinged(tint.tile, 0.62, 0.52, 0.53)
  const back = (v: number) => ridge - ((ridge - eave) * v) / half + 0.02
  roof.quad(dim, [-w, 0.08, back(0.08)], [w, 0.08, back(0.08)], [w, 0.3, back(0.3)], [-w, 0.3, back(0.3)])
  for (let u = -w + 0.05; u < w - 0.2; u += pitch) roof.quad(dim, [u, 0.3, back(0.3)], [u + 0.18, 0.3, back(0.3)], [u + 0.18, 0.42, back(0.42)], [u, 0.42, back(0.42)])
  // Under the end of each gable the boards of its overhang. Without them the sun came in between the tiles and the wall, and laid a
  // stripe of light into the shadow of the roof.
  const under = shaded(trim, -0.14)
  for (const k of [1, -1])
    for (const b of [1, -1]) {
      const low = (r: number) => ridge - ((ridge - eave) * r) / half - 0.05
      const board = (...ring: V[]) => (k * b > 0 ? roof.quad(under, ring[3], ring[2], ring[1], ring[0]) : roof.quad(under, ring[0], ring[1], ring[2], ring[3]))
      board([k * (w - 1.2), 0, low(0)], [k * w, 0, low(0)], [k * w, b * half, low(half)], [k * (w - 1.2), b * half, low(half)])
      const flat = (...ring: V[]) => (k * b < 0 ? roof.quad(under, ring[3], ring[2], ring[1], ring[0]) : roof.quad(under, ring[0], ring[1], ring[2], ring[3]))
      flat([0, k * (n - 1.2), low(0)], [0, k * n, low(0)], [b * half, k * n, low(half)], [b * half, k * (n - 1.2), low(half)])
    }
  // The verges of the four gables, and the ends of the tiles along the eaves.
  for (const k of [1, -1]) {
    for (const b of [1, -1]) {
      roof.quad(trim, [k * w, 0, ridge - 0.02], [k * w, b * half, eave - 0.02], [k * w, b * half, eave - 0.24], [k * w, 0, ridge - 0.24])
      roof.quad(trim, [0, k * n, ridge - 0.02], [b * half, k * n, eave - 0.02], [b * half, k * n, eave - 0.24], [0, k * n, ridge - 0.24])
      roof.quad(shaded(tint.tile, -0.3), [k * half, b * half, eave], [k * w, b * half, eave], [k * w, b * half, eave - 0.1], [k * half, b * half, eave - 0.1])
      roof.quad(shaded(tint.tile, -0.3), [k * half, b * half, eave], [k * half, b * n, eave], [k * half, b * n, eave - 0.1], [k * half, b * half, eave - 0.1])
    }
  }

  // The walls under the gables: a tall arched opening between two wide ones, as the lidar looked through them.
  const walls = open(model, id, at, 'Tennis clubhouse • walls', seen('The three openings in each gable, and their heights, are where the lidar looked through.'), wallOf)
  const inside = open(model, id, at, 'Tennis clubhouse • porches', guessed('Each porch is as deep as its canopy in the County record. The glazed wall behind it is estimated.'), { ...wallOf, [clay.paver]: 'paver', [clay.plank]: 'wood', [shaded(clay.slab, 0.1)]: 'concrete' })
  const face = 0.4,
    broad = half - 0.4
  const gable = (a: XY, b: XY) => {
    const s = new Side(walls, a, b),
      m = s.long / 2
    const holes: Hole[] = [{ m, z: floor, wide: 1.65, high: 2.6, arch: 0.75, deep: 0.35 }, ...[-1, 1].map((k) => ({ m: m + k * 2.75, z: floor, wide: 2.6, high: 2.25, deep: 0.35 }))]
    wall(walls, tint.wall, a, b, 0, eave - 0.1, holes)
    // The gable over it, with a round vent, and a band at the height of the flat roofs beside it.
    const rise = (ridge - eave) * (broad / half)
    walls.quad(tint.wall, s.at(0, eave - 0.1), s.at(s.long, eave - 0.1), s.at(m, eave - 0.1 + rise))
    s.block(trim, 0, s.long, deck - 0.1, deck + 0.1, 0.05)
    // Behind the openings, the porch: its floor, its ceiling and the wall at its back.
    const back = new Side(inside, a, b)
    const deep = 2.6
    inside.quad(shaded(clay.slab, 0.1), back.at(0, floor + 0.01), back.at(s.long, floor + 0.01), back.at(s.long, floor + 0.01, -deep), back.at(0, floor + 0.01, -deep))
    // The pavers of the terrace run on into it, a panel for each opening.
    for (const [k, half] of [[-2.75, 1.25], [0, 1.15], [2.75, 1.25]]) inside.quad(clay.paver, back.at(m + k - half, floor + 0.022, 0.2), back.at(m + k + half, floor + 0.022, 0.2), back.at(m + k + half, floor + 0.022, -deep + 0.25), back.at(m + k - half, floor + 0.022, -deep + 0.25))
    inside.quad(shaded(tint.wall, -0.08), back.at(0, sky), back.at(s.long, sky), back.at(s.long, sky, -deep), back.at(0, sky, -deep))
    for (const k of [0, s.long]) inside.quad(shaded(tint.wall, -0.1), back.at(k, floor), back.at(k, floor, -deep), back.at(k, sky, -deep), back.at(k, sky))
    back.pane(shaded(tint.wall, 0.3), 0, s.long, floor, sky, -deep)
    // Glass doors in the middle, and on either side glass as wide as the opening and down to the floor, in white frames.
    doors(back, m, floor, 1.9, 2.3, -deep + 0.03, { kind: 'glass', leaf: clay.glass, frame: clay.glass, leaves: 2 })
    pane(back, m, floor + 2.3, 1.9, 0.5, -deep + 0.03, { frame: clay.glass, border: 0.07, leaves: 2, tone: panes.room })
    for (const k of [-1, 1]) {
      pane(back, m + k * 2.75, floor + 0.08, 2.4, 2.3, -deep + 0.03, { frame: clay.glass, border: 0.08, leaves: 3, tone: panes.room, sky: 0.25 })
      // A bench under the glass.
      const [p, q] = [back.at(m + k * 2.75 - 0.8, 0, -deep + 0.75), back.at(m + k * 2.75 + 0.8, 0, -deep + 0.75)]
      inside.slab(clay.plank, box4([p[0], p[1]], [q[0], q[1]], 0.42), floor + 0.36, floor + 0.44)
      for (const e of [0.12, 0.88]) inside.box(clay.rail, p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e, floor, 0.12, 0.12, 0.36)
    }
  }
  gable([-w + face, broad], [-w + face, -broad])
  gable([w - face, -broad], [w - face, broad])
  gable([-broad, -n + face], [broad, -n + face])
  gable([broad, n - face], [-broad, n - face])
  // The sides of the gabled wings stand over the flat roofs, a strip of wall under the eaves.
  for (const a of [1, -1])
    for (const b of [1, -1]) {
      walls.quad(tint.wall, [a * broad, b * broad, deck - 0.3], [a * (w - face), b * broad, deck - 0.3], [a * (w - face), b * broad, eave], [a * broad, b * broad, eave])
      walls.quad(tint.wall, [a * broad, b * broad, deck - 0.3], [a * broad, b * (n - face), deck - 0.3], [a * broad, b * (n - face), eave], [a * broad, b * broad, eave])
    }

  // The four flat blocks. Their doors and high windows are estimated.
  const blocks = open(model, id, at, 'Tennis clubhouse • corner blocks', seen('Outlines, decks and parapets read off the lidar. Doors and windows estimated.'), { ...wallOf, [shaded(tint.wall, -0.1)]: 'stucco' })
  const block = (x0: number, y0: number, x1: number, y1: number, a: number, b: number) => {
    // Counter-clockwise from above, whichever corner it stands in.
    const ring: XY[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    if (a * b < 0) ring.reverse()
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4]
      const outer = Math.abs((p[0] + q[0]) / 2) > 11 || Math.abs((p[1] + q[1]) / 2) > 11.5
      if (!outer) return void wall(blocks, tint.wall, p, q, 0, coping)
      const long = Math.hypot(q[0] - p[0], q[1] - p[1])
      const side = Math.abs((p[1] + q[1]) / 2) < 11
      const holes: Hole[] = [0.28, 0.72].map((k) => ({ m: long * k, z: floor + 2, wide: 1.2, high: 0.6, deep: 0.12 }))
      if (side) holes[a > 0 ? 0 : 1] = { m: long * (a > 0 ? 0.28 : 0.72), z: 0, wide: 1, high: 2.15, deep: 0.1 }
      const s = wall(blocks, tint.wall, p, q, 0, coping, holes)
      for (const h of holes) {
        if (h.high > 1) doors(s, h.m, h.z, h.wide, h.high, -0.09, { kind: 'slab', leaf: shaded(tint.trim, -0.25), frame: tint.trim })
        else pane(s, h.m, h.z, h.wide, h.high, -0.1, { frame: clay.glass, border: 0.05, leaves: 2, tone: panes.room })
      }
      s.block(trim, 0, long, 0, 0.32, 0.04)
      // A scupper through the parapet over a short downpipe.
      s.block(shaded(tint.wall, -0.1), long * 0.5 - 0.12, long * 0.5 + 0.12, deck - 0.22, deck + 0.02, 0.12)
    })
    level(blocks, clay.white, ring, deck)
    parapet(blocks, ring, deck, coping, trim, clay.white, 0.24, false)
  }
  for (const a of [1, -1]) for (const b of [1, -1]) block(a * 4.95, b * 5.05, a * 12.38, b * 12.12, a, b)

  /** A place of the scene in this frame. */
  const spot = (x: number, z: number): XY => {
    const [c, k] = [Math.cos((25.3 * Math.PI) / 180), Math.sin((25.3 * Math.PI) / 180)]
    const [e, north] = [x - 254.6, -1296.1 - z]
    return [e * c + north * k, north * c - e * k]
  }
  // On the flat roofs: a round vent in the northwest corner, two small boxes in the southern ones.
  const plant = open(model, id, at, 'Tennis clubhouse • on the roof', seen('Seen in the aerial and the lidar.'), { '#b4b7b6': 'metal' })
  plant.rod('#b4b7b6', [-6.2, 6.1, deck], [-6.2, 6.1, deck + 0.55], 0.2, 0.2, 8)
  plant.rod('#b4b7b6', [-6.2, 6.1, deck + 0.55], [-6.2, 6.1, deck + 0.85], 0.36, 0.2, 8)
  for (const x of [-5.9, 5.75]) plant.box('#b4b7b6', x, -6.5, deck, 0.55, 0.9, 0.45)
  // Small dark vents near the middle of each, with the stain the rain draws round them.
  for (const [u, v] of [[8.5, 9.7], [8, 8.9], [8.9, 8.8], [-8.5, 8.2], [-9, 8], [-8.9, -8.3], [-8.1, -8.5], [-9.6, -7.2], [8.2, -8.9]] as XY[]) {
    level(plant, '#dedbd1', arc([u, v], 0.42, 0, 324, 9), deck + 0.012)
    plant.rod('#7d7a72', [u, v, deck], [u, v, deck + 0.24], 0.08, 0.08, 6)
    plant.rod('#7d7a72', [u, v, deck + 0.24], [u, v, deck + 0.31], 0.14, 0.09, 6)
  }
  // Two large gray machines side by side in the fenced strip to the southwest.
  const cooling = open(model, id, turned(254.6, -1296.1, 25.3), 'Tennis clubhouse • machines', seen('Two, side by side, with their round fans: seen in the aerial.'), { '#b4b7b6': 'metal', [clay.slab]: 'concrete' })
  for (const [u, v] of [spot(244.8, -1273), spot(246.4, -1273.6)]) {
    cooling.box(clay.slab, u, v, 0, 1.5, 1.5, 0.1)
    condenser(cooling, square(u, v, 1.15), 0.1, 1.25)
  }

  // The terraces, all on one level: pink pavers in a concrete edge.
  const ground = open(model, id, at, 'Tennis clubhouse • terraces', seen('Levels of every terrace, step and ramp read off the lidar at 1 m.'), { [clay.paver]: 'paver', [clay.brick]: 'concrete', [clay.shade]: 'concrete', [clay.slab]: 'concrete', [shaded(clay.slab, 0.16)]: 'concrete', [shaded(shaded(clay.slab, 0.16), -0.1)]: 'concrete', [clay.plank]: 'wood', [clay.rail]: 'metal' })
  const step = 0.385
  // North and south, over the courts: three long steps to sit on, and a stair between two low walls in the middle. The lidar has the
  // edge of the southern terrace half a meter farther out than that of the northern one.
  for (const k of [1, -1]) {
    const y = (v: number) => k * v
    const turn = (ring: XY[]) => (k > 0 ? ring : [...ring].reverse())
    const [end, red] = k > 0 ? [14.55, 13.85] : [15.1, 13]
    level(ground, clay.slab, turn([[-5.95, y(9.9)], [5.95, y(9.9)], [5.95, y(end)], [-5.95, y(end)]].reverse() as XY[]), floor)
    level(ground, clay.paver, turn([[-5.2, y(10)], [5.2, y(10)], [5.2, y(red)], [-5.2, y(red)]].reverse() as XY[]), floor + 0.012)
    // Before the southern seats the red pavers go on as five narrow rows on either side of the stair, with concrete between them.
    if (k < 0) for (let i = 0; i < 5; i++) for (const [l, r] of [[-5.6, -1.55], [1.55, 5.6]]) level(ground, clay.brick, [[l, -13.27 - 0.24 * i], [r, -13.27 - 0.24 * i], [r, -13.13 - 0.24 * i], [l, -13.13 - 0.24 * i]], floor + 0.012)
    const edge = k > 0 ? new Side(ground, [5.95, end], [-5.95, end]) : new Side(ground, [-5.95, -end], [5.95, -end])
    for (const [l, r] of [[0, 4.6], [7.3, 11.9]]) {
      descend(edge, l, r, floor, 3, step, 0.82, clay.slab)
      // The rise of each long step leans out by a hand, so that it is seen from above: dark on the north side, which has no sun, pale on the south.
      for (let i = 0; i < 3; i++) ground.quad(k > 0 ? clay.shade : shaded(clay.slab, -0.16), edge.at(l, floor - step * (i + 1) + 0.006, 0.82 * i + 0.2), edge.at(r, floor - step * (i + 1) + 0.006, 0.82 * i + 0.2), edge.at(r, floor - step * i + 0.004, 0.82 * i), edge.at(l, floor - step * i + 0.004, 0.82 * i))
    }
    // The stair ends with the last long step.
    const stair = new Side(ground, edge.at(4.85, 0).slice(0, 2) as XY, edge.at(7.05, 0).slice(0, 2) as XY)
    descend(stair, 0, 2.2, floor, 7, floor / 7, 0.27, clay.slab)
    for (const m of [4.6, 7.05]) {
      ground.quad(clay.slab, edge.at(m, floor + 0.14), edge.at(m + 0.25, floor + 0.14), edge.at(m + 0.25, 0.3, 1.95), edge.at(m, 0.3, 1.95))
      for (const at of [m, m + 0.25]) ground.quad(shaded(clay.slab, -0.1), edge.at(at, 0), edge.at(at, 0, 1.95), edge.at(at, 0.3, 1.95), edge.at(at, floor + 0.14))
      edge.pane(clay.slab, m, m + 0.25, 0, 0.3, 1.95)
      rail(ground, clay.rail, [edge.at(m + 0.12, floor + 0.12, -0.9), edge.at(m + 0.12, floor + 0.12, 0), edge.at(m + 0.12, 0.28, 1.9)], { high: 0.86, post: 1.4 })
    }
    // The sides of the terrace, and a rail on each.
    for (const a of [1, -1]) {
      ground.quad(shaded(clay.slab, -0.08), [a * 5.95, y(12.1), 0], [a * 5.95, y(end), 0], [a * 5.95, y(end), floor], [a * 5.95, y(12.1), floor])
      rail(ground, clay.rail, [[a * 5.85, y(12.25), floor], [a * 5.85, y(end - 0.05), floor]], { post: 1.1 })
      picnic(ground, clay.plank, [k > 0 ? a * 2.8 - 0.5 : a * 3.05 - 0.35, y(12.6)], floor + 0.012)
    }
  }
  // East, along the walk by the channel: a landing with a rail, and steps at its north end.
  level(ground, clay.slab, [[12.5, -5.5], [14.7, -5.5], [14.7, 5.4], [12.5, 5.4]], floor)
  ground.quad(shaded(clay.slab, -0.08), [14.7, -5.5, -0.2], [14.7, 5.4, -0.2], [14.7, 5.4, floor], [14.7, -5.5, floor])
  ground.quad(shaded(clay.slab, -0.08), [12.5, -5.5, 0], [14.7, -5.5, 0], [14.7, -5.5, floor], [12.5, -5.5, floor])
  descend(new Side(ground, [14.6, 5.4], [12.7, 5.4]), 0, 1.9, floor, 4, floor / 4, 0.32, clay.slab)
  rail(ground, clay.rail, [[12.95, -5.4, floor], [14.62, -5.4, floor], [14.62, 5.35, floor]], { rows: [0.25, 0.5, 0.75] })
  // West: a platform over the round lawn with a half round cut out of it. All along its edge it comes down in two low steps, straight
  // on three sides and round in the cut: the lidar has the three levels on every side, and in the aerial they are all so pale that
  // only the round ones, which lie in their own shade there, are seen at once.
  const cut: XY = [-22.5, -0.3]
  const tiers: { z: number; x: number; r: number; north: number; south: number }[] = [
    { z: floor - 2 * step, x: -22.5, r: 2.25, north: 6.15, south: -6.85 },
    { z: floor - step, x: -21.6, r: 3.12, north: 5.7, south: -6.45 },
    { z: floor, x: -20.75, r: 3.92, north: 5.25, south: -6.05 },
  ]
  const pale = shaded(clay.slab, 0.16)
  for (const { z, x, r, north, south } of tiers) {
    const reach = Math.sqrt(r * r - (x - cut[0]) ** 2),
      turn = (Math.asin(reach / r) * 180) / Math.PI
    const line: XY[] = [[-16.4, north], [x, north], ...arc(cut, r, turn, -turn, 18), [x, south], [-16.6, south]]
    level(ground, pale, line, z)
    // Their risers lean out by a hand and are a shade darker: an upright step this low throws a shadow narrower than the map's
    // shadows are fine, and it broke into dots.
    hoop(ground, shaded(pale, -0.1), grown(line, 0.2), z - step, line, z, true)
  }
  level(ground, pale, [[-16.4, 5.25], [-16.6, 5.25], [-16.6, -5.5], [-12.9, -5.5], [-12.9, 5.25]], floor)
  // The red pavers lie to within a step of the edge.
  level(ground, clay.paver, [[-13, 4.95], [-20.15, 4.95], ...arc(cut, 4.6, 59, -59, 14), [-20.15, -5.5], [-13, -5.5]], floor + 0.012)
  // A low bench of concrete across the way in, and a dark square bin at its end.
  ground.box(pale, -16.75, -0.45, floor, 0.45, 2.4, 0.33)
  ground.box(clay.rail, -16.75, 1.12, floor, 0.45, 0.45, 0.6)
  // The two ramps: the walk round the lawn climbs to the terrace on either side, between a low curb and a rail.
  const center: XY = [-28.13, -0.1]
  for (const k of [1, -1]) {
    const n = 16,
      [from, to] = [90 * k, 24.5 * k]
    const [inner, outer] = [arc(center, 13, from, to, n), arc(center, 15.5, from, to, n)]
    const up = (i: number) => 0.03 + ((floor - 0.03) * i) / n
    const curb = (line: XY[], more: XY[], i: number) => {
      const [a, b, c, d] = [line[i], line[i + 1], more[i + 1], more[i]]
      ground.quad(shaded(clay.slab, 0.06), [...a, up(i) + 0.15], [...b, up(i + 1) + 0.15], [...c, up(i + 1) + 0.15], [...d, up(i) + 0.15])
      for (const [p, q] of [[a, b], [d, c]]) ground.quad(shaded(clay.slab, -0.06), [...p, 0], [...q, 0], [...q, up(i + 1) + 0.15], [...p, up(i) + 0.15])
    }
    const [rim, lip] = [arc(center, 12.78, from, to, n), arc(center, 15.7, from, to, n)]
    for (let i = 0; i < n; i++) {
      ground.quad(clay.slab, [...inner[i], up(i)], [...outer[i], up(i)], [...outer[i + 1], up(i + 1)], [...inner[i + 1], up(i + 1)])
      curb(rim, inner, i)
      curb(outer, lip, i)
    }
    for (const line of [inner, outer]) rail(ground, clay.rail, line.map((p, i): V => [...p, up(i)]).filter((_, i) => i % 2 === 0), { high: 0.95, post: 2.6 })
  }
  skyward(ground, clay.slab, shaded(clay.slab, 0.06))
}

// ---- The marina's building of 2005 on the point: a hipped roof of barrel tile over pale stucco, a flat roof on white
// posts and blue beams along the front, and at the back two more on either side of a walled room with a machine on it.
export const marinaHouse = 'city-33666'
const harbor = { white: '#eeede8', beam: '#4a74a0', pale: '#a9bccb', roof: '#d8cfbd', slat: '#c3d2da', flat: '#b3ad9e', frame: '#f1f0ec', stone: '#cfcabb', red: '#a5363c', navy: '#33466f', mast: '#f1f1ee' }
/**
 * The edge of the marina's land, from the west dock's gangway round to the northeast one: places of the scene. The seawall
 * is one smooth bend in the aerial. The outline of the land that the map has for every year goes round it in straight
 * pieces up to 25 m long, so this line runs along the outer corners of those pieces and bends between them.
 */
export const marinaEdge: XY[] = [[347.4, -988.5], [352.2, -981.9], [356.7, -975.5], [360, -970.8], [364.5, -965.3], [369.3, -959.7], [374.2, -954], [379.2, -948.9], [387.6, -945.4], [396.4, -942.9], [404.6, -941.3], [414, -942], [423.1, -944.7], [430, -949.3], [434.9, -954.8], [437.3, -962.9], [437.9, -971.4], [436.6, -980.1], [432.6, -988.8], [428.6, -997.4], [424.6, -1006]]
/** A smooth line through all the points given, in steps of about `pace`. */
export function bend(line: XY[], pace: number): XY[] {
  const out: XY[] = [line[0]]
  for (let i = 0; i + 1 < line.length; i++) {
    const [b, c] = [line[i], line[i + 1]]
    const [a, d] = [line[i - 1] ?? b, line[i + 2] ?? c]
    const long = Math.hypot(c[0] - b[0], c[1] - b[1])
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]) || long,
      after = Math.hypot(d[0] - c[0], d[1] - c[1]) || long
    // How the line runs at the two points, for a piece of this length.
    const at = (k: 0 | 1) => (((c[k] - b[k]) / long) * before + ((b[k] - a[k]) / before) * long) / (before + long),
      to = (k: 0 | 1) => (((d[k] - c[k]) / after) * long + ((c[k] - b[k]) / long) * after) / (after + long)
    const n = Math.max(1, Math.round(long / pace))
    for (let j = 1; j <= n; j++) {
      const t = j / n
      const [p, q, r, s] = [2 * t ** 3 - 3 * t ** 2 + 1, (t ** 3 - 2 * t ** 2 + t) * long, 3 * t ** 2 - 2 * t ** 3, (t ** 3 - t ** 2) * long]
      out.push([b[0] * p + at(0) * q + c[0] * r + to(0) * s, b[1] * p + at(1) * q + c[1] * r + to(1) * s])
    }
  }
  return out
}
/** The beds of shell along the walk: the stretch of the marina's edge each lies behind, and the edge of the lawn on its other side. */
const shellBeds: { from: XY; to: XY; lawn: XY[] }[] = [
  { from: [371.6, -957], to: [396.6, -942.9], lawn: [[375.6, -962], [377.6, -960.6], [380.6, -957.2], [384.4, -954.2], [389, -951.6], [393.5, -950.1], [397.3, -949.6]] },
  { from: [400.4, -942.1], to: [437.4, -963.6], lawn: [[400.2, -949.6], [409.4, -949.4], [415.5, -949.8], [420, -951.2], [424.6, -954.3], [427.6, -957.7], [429.5, -961.5], [430.3, -964.8]] },
  { from: [437.8, -967.4], to: [434.8, -984], lawn: [[431.2, -966.9], [431.2, -969.8], [431.1, -973], [429.9, -976.6], [428.4, -980], [427.2, -982.6]] },
  { from: [431.6, -991], to: [427.5, -999.8], lawn: [[423.2, -987.8], [421.4, -991.6], [420.9, -995.4], [420, -1000.2]] },
]
/** The gates over the heads of the gangways: where a gangway starts, a point farther down it, and how long a cage of the same mesh stands behind the gate. */
const gates: { head: XY; to: XY; cage?: [XY, XY] }[] = [
  { head: [356.9, -977.2], to: [365.6, -960] },
  { head: [398.4, -944.1], to: [404.5, -938.4], cage: [[396.4, -948.2], [398, -948.3]] },
  { head: [436.4, -964.3], to: [443, -962.6], cage: [[435.8, -969.2], [434.4, -968.5]] },
  { head: [430.9, -989.5], to: [439.3, -993.1] },
]
const quay = { cap: '#f1ecdf', wall: '#d9d1be', wet: '#a49b88', walk: '#d1d1c6', shell: '#dcddd6', joint: '#b9b7ab', mesh: '#7ba6c1', rock: ['#a39b8b', '#8f8778', '#b4ac9b', '#6f695d'] }
/** The seawall round the marina with its walk, the rock at its foot, and the gates. */
function drawQuay(model: Model, id: number) {
  // A frame whose axes are east and north, about the middle of the building.
  const [ox, oz] = [407.35, -977.4]
  const at = turned(ox, oz, 0)
  const put = ([x, z]: XY, h: number): V => [x - ox, oz - z, h]
  const line = bend(marinaEdge, 1.1)
  // The way out from the land at each point of the line, which runs with the water on its right.
  const out = line.map((_, i): XY => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long]
  })
  const off = (i: number, d: number): XY => [line[i][0] + out[i][0] * d, line[i][1] + out[i][1] * d]
  const wall = open(model, id, at, 'Marina • seawall and walk', seen('The bend of the wall and its pale cap: aerial of 2023. Its height: lidar. It covers the straight pieces of the outline all years share, up to 1.5 m outside the wall itself.', 'interpreted'), { [quay.cap]: 'concrete', [quay.wall]: 'concrete', [quay.wet]: 'concrete', [quay.walk]: 'concrete', [quay.shell]: 'gravel', [quay.joint]: 'concrete' })
  const walk = 3.8,
    level = 0.19
  for (let i = 0; i + 1 < line.length; i++) {
    const strip = (color: string, d0: number, h0: number, d1: number, h1: number) => wall.quad(color, put(off(i, d0), h0), put(off(i + 1, d0), h0), put(off(i + 1, d1), h1), put(off(i, d1), h1))
    strip(quay.walk, -walk - 1.9, 0.113, -walk, level)
    strip(quay.walk, -walk, level, -0.5, level)
    strip(quay.cap, -0.5, level + 0.03, 0.06, level + 0.03)
    strip(quay.wall, -0.5, level, -0.5, level + 0.03)
    strip(quay.cap, 0.06, level + 0.03, 0.06, -0.08)
    strip(quay.wall, 0.03, -0.08, 0.03, -1.02)
    strip(quay.wet, 0.03, -1.02, 0.03, -2.2)
    // A joint across the walk every third step.
    if (i % 3 === 0) {
      const [a, b] = [off(i, -walk), off(i, -0.5)]
      const [u, v] = [-out[i][1] * 0.02, out[i][0] * 0.02]
      wall.quad(quay.joint, put([a[0] - u, a[1] - v], level + 0.01), put([a[0] + u, a[1] + v], level + 0.01), put([b[0] + u, b[1] + v], level + 0.01), put([b[0] - u, b[1] - v], level + 0.01))
    }
  }
  skyward(wall, quay.walk, quay.cap)
  // The beds of pale crushed shell between the walk and the lawns, where the palms stand. Each is laid between a stretch of the walk and the edge of a lawn.
  const nearest = ([x, z]: XY) => line.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(line[best][0] - x, line[best][1] - z) ? i : best), 0)
  for (const { from, to, lawn: edge } of shellBeds) {
    const [i, j] = [nearest(from), nearest(to)]
    const inner = bend(edge, 0.9)
    const n = j - i
    const lip = (k: number): XY => {
      const at = (k / n) * (inner.length - 1),
        a = Math.min(inner.length - 2, Math.floor(at))
      return [inner[a][0] + (inner[a + 1][0] - inner[a][0]) * (at - a), inner[a][1] + (inner[a + 1][1] - inner[a][1]) * (at - a)]
    }
    for (let k = 0; k < n; k++) {
      wall.quad(quay.shell, put(off(i + k, -walk), level), put(off(i + k + 1, -walk), level), put(lip(k + 1), 0.135), put(lip(k), 0.135))
      wall.quad(quay.wall, put(lip(k), 0.135), put(lip(k + 1), 0.135), put(lip(k + 1), 0), put(lip(k), 0))
    }
  }
  // Where the path from the flag comes out between two beds, the walk is one with it: this covers the joint of the straight walk under it.
  wall.quad(quay.walk, put([431.1, -964.4], 0.136), put([432.1, -964.4], 0.136), put([432.1, -967.4], 0.136), put([431.1, -967.4], 0.136))
  // Rock along the foot of the southwest wall, from the west gangway to the south one, its tops just out of the water.
  const rocks = open(model, id, at, 'Marina • rock at the foot of the wall', seen('A band of rock a meter or two wide at the southwest wall: aerial of 2023, its tops in the lidar. Which rock lies where is dressing.', 'interpreted'), Object.fromEntries(quay.rock.map((c) => [c, 'concrete'])))
  line.forEach((p, i) => {
    if (p[0] < 357 || p[0] > 398) return
    for (let k = 0; k < 4; k++) {
      const n = i * 4 + k
      const d = 0.25 + k * 0.42 + (roll(n, 2) - 0.5) * 0.4
      if (k === 3 && roll(n, 9) < 0.45) continue
      const [x, z] = off(i, d)
      const along = (roll(n, 1) - 0.5) * 0.9
      lump(rocks, n, x - out[i][1] * along - ox, oz - z - out[i][0] * along, -0.98 - k * 0.13 + (roll(n, 6) - 0.5) * 0.24, 0.3 + 0.3 * roll(n, 3), quay.rock[Math.floor(roll(n, 5) * 4)])
    }
  })
  // The gates: panels of pale blue mesh as high as the lidar has them, with a wing out over the water on each side.
  const mesh = open(model, id, at, 'Marina • gates', { source: 'Photograph of 2015, County aerial 2023, USGS lidar 2025', date: '2025-01', confidence: 'interpreted', basis: 'Pale blue mesh in the photograph, where each stands with its wings and its cage in the aerial, 3.1 m high in the lidar. How the frames are made is estimated.' }, { [quay.mesh]: 'metal' })
  const panel = (a: XY, b: XY, low = 0.2, high = 3.1) => {
    for (const h of [low, (low + high) / 2, high]) mesh.rod(quay.mesh, put(a, h), put(b, h), 0.03, 0.03, 4)
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const n = Math.max(2, Math.round(long / 0.14))
    const at = (k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    for (let k = 1; k < n; k++) mesh.quad(quay.mesh, put(at(k / n - 0.009 / long), low), put(at(k / n + 0.009 / long), low), put(at(k / n + 0.009 / long), high), put(at(k / n - 0.009 / long), high))
  }
  const post = (p: XY, low = 0) => mesh.rod(quay.mesh, put(p, low), put(p, 3.16), 0.05, 0.05, 4)
  for (const { head, to, cage } of gates) {
    const long = Math.hypot(to[0] - head[0], to[1] - head[1])
    const [ux, uz] = [(to[0] - head[0]) / long, (to[1] - head[1]) / long]
    const p = (along: number, side: number): XY => [head[0] + ux * along - uz * side, head[1] + uz * along + ux * side]
    const [l, r] = [p(0, -0.85), p(0, 0.85)]
    post(l)
    post(r)
    // The leaf, and the mesh over it.
    panel(p(0, -0.78), p(0, 0.78), 0.18, 2.2)
    panel(l, r, 2.3)
    for (const k of [-1, 1]) {
      const tip = p(0.75, k * 2.25)
      panel(p(0, k * 0.85), tip, 0.3)
      post(tip, 0.2)
    }
    if (!cage) continue
    // The cage starts at whichever post is nearer to each of its corners.
    const [near, far] = Math.hypot(cage[0][0] - l[0], cage[0][1] - l[1]) + Math.hypot(cage[1][0] - r[0], cage[1][1] - r[1]) < Math.hypot(cage[0][0] - r[0], cage[0][1] - r[1]) + Math.hypot(cage[1][0] - l[0], cage[1][1] - l[1]) ? [l, r] : [r, l]
    panel(near, cage[0])
    panel(far, cage[1])
    for (const c of cage) post(c)
    mesh.rod(quay.mesh, put(cage[0], 3.1), put(cage[1], 3.1), 0.03, 0.03, 4)
    mesh.rod(quay.mesh, put([(near[0] + cage[0][0]) / 2, (near[1] + cage[0][1]) / 2], 3.1), put([(far[0] + cage[1][0]) / 2, (far[1] + cage[1][1]) / 2], 3.1), 0.03, 0.03, 4)
  }
}
/** The gray working vessel, 20 m long, that lay at the south arm of the northeast dock in January 2023 and again in January 2025. */
function drawWorkboat(model: Model, id: number) {
  const at = turned(455.2, -975.8, 204.9)
  const [gray, plate, dark, white] = ['#a9aaa6', '#bcbbb4', '#3c4347', '#dddcd6']
  const t = open(model, id, at, 'Marina • working vessel', seen('Length, beam, decks and house read off the lidar, its gray and the place of the house from the aerial: it lay there on both days. Windows and mast are estimated.', 'interpreted'), { [gray]: 'metal', [plate]: 'metal', [dark]: 'metal', [white]: 'metal' })
  // Station by station from the stern: how far along, half the beam, and the height of the rail over the lawn. The water is 1.4 m under it.
  const water = -1.4
  const stations: [number, number, number][] = [[-10, 2.5, -0.25], [-6, 2.8, -0.2], [-1, 2.9, 0], [3.5, 2.75, 0.25], [6.8, 2.05, 0.5], [8.8, 1.05, 0.72], [10, 0.08, 0.85]]
  const deckAt = (h: number) => h - 0.35
  stations.forEach(([u, b, h], i) => {
    const next = stations[i + 1]
    if (!next) return
    const [v, c, k] = next
    for (const w of [-1, 1]) {
      // The side in two bands, each corner drawn in more the nearer it is to the bow: a dark one at the water, then the gray.
      const side = (n: number, half: number, top: number, up: number): V => [n, w * half * (1 - (1 - up) * (0.1 + 0.4 * ((n + 10) / 20) ** 2)), water - 0.4 + (top - water + 0.4) * up]
      const [m0, m1] = [0.62 / (h - water + 0.4), 0.62 / (k - water + 0.4)]
      t.quad(dark, side(u, b, h, 0), side(v, c, k, 0), side(v, c, k, m1), side(u, b, h, m0))
      t.quad(gray, side(u, b, h, m0), side(v, c, k, m1), side(v, c, k, 1), side(u, b, h, 1))
      t.quad(white, [u, w * b, h], [v, w * c, k], [v, w * (c - 0.12), k], [u, w * (b - 0.12), h])
      t.quad(shaded(gray, -0.15), [u, w * (b - 0.12), h], [v, w * Math.max(0, c - 0.12), k], [v, w * Math.max(0, c - 0.12), deckAt(k)], [u, w * (b - 0.12), deckAt(h)])
    }
    t.quad(plate, [u, -b + 0.12, deckAt(h)], [v, -Math.max(0, c - 0.12), deckAt(k)], [v, Math.max(0, c - 0.12), deckAt(k)], [u, b - 0.12, deckAt(h)])
  })
  t.quad(gray, [-10, -2.25, water - 0.4], [-10, 2.25, water - 0.4], [-10, 2.5, -0.25], [-10, -2.5, -0.25])
  // The house: low aft, higher and narrower at the wheelhouse, with a band of windows round it.
  const block = (u0: number, u1: number, w0: number, w1: number, foot: number, top: number, rake = 0) => {
    const low: XY[] = [[u0, -w0], [u1, -w1], [u1, w1], [u0, w0]],
      high: XY[] = [[u0, -w0], [u1 - rake, -w1], [u1 - rake, w1], [u0, w0]]
    t.quad(white, ...(high.map((q): V => [...q, top]) as [V, V, V, V]))
    low.forEach((q, i) => t.quad(gray, [...q, foot], [...low[(i + 1) % 4], foot], [...high[(i + 1) % 4], top], [...high[i], top]))
    return { low, high }
  }
  block(-4.2, 0.6, 2, 2.1, -0.5, 1.5)
  const { low, high } = block(0.6, 5.9, 2.1, 1.7, -0.4, 2.75, 0.7)
  low.forEach((q, i) => {
    if (i === 3) return
    const j = (i + 1) % 4
    const along = (k: number, z: number): V => {
      const m = (z + 0.4) / 3.15
      const x = q[0] + (low[j][0] - q[0]) * k,
        y = q[1] + (low[j][1] - q[1]) * k
      const X = high[i][0] + (high[j][0] - high[i][0]) * k,
        Y = high[i][1] + (high[j][1] - high[i][1]) * k
      const out = i === 1 ? [0.03, 0] : [0, i === 0 ? -0.03 : 0.03]
      return [x + (X - x) * m + out[0], y + (Y - y) * m + out[1], z]
    }
    const n = i === 1 ? 3 : 4
    for (let k = 0; k < n; k++) t.quad(panes.room, along((k + 0.1) / n, 1.7), along((k + 0.9) / n, 1.7), along((k + 0.9) / n, 2.4), along((k + 0.1) / n, 2.4))
  })
  // Hatches on the after deck, the mast with its yard, and a rail round the bow.
  for (const [u, v] of [[-6.2, -1], [-6.2, 1], [-8.2, 0.9]] as XY[]) t.box(dark, u, v, -0.56, 1.3, 1.1, 0.18)
  t.box(white, -8.3, -1.1, -0.56, 1.2, 0.9, 0.7)
  t.rod(white, [1.4, 0, 2.75], [1.4, 0, 5.2], 0.07, 0.05, 6)
  t.rod(white, [1.4, -0.9, 4.2], [1.4, 0.9, 4.2], 0.04, 0.04, 4)
  t.box(white, 2.4, 0, 2.75, 0.7, 1.2, 0.3)
  for (const w of [-1, 1]) rail(t, white, [[3.5, w * 2.65, 0.25], [6.8, w * 1.98, 0.5], [8.8, w * 1, 0.72], [9.9, w * 0.08, 0.85]], { high: 0.75, rows: [0.5], post: 1.6, r: 0.022 })
  skyward(t, white)
}
function drawMarina(model: Model, id: number, tint: Tint) {
  const at = turned(407.35, -977.4, 51.5)
  const [w, d, eave, ridge] = [9.4, 5.25, 4.08, 7.02]
  const clays = { water: tinged(tint.tile, 1.15, 1.25, 1.36), west: tinged(tint.tile, 1.12, 1.18, 1.22), east: tinged(tint.tile, 1.08, 1.12, 1.1), back: tinged(tint.tile, 1.02, 1.03, 1), crest: tinged(tint.tile, 0.66, 0.56, 0.54) }
  // The crown and the pan of a row of tile on each slope: hardly told apart where the sun lies along them, toward the water.
  const row = (tone: string, light: number, dim: number): [string, string] => [shaded(tone, light), shaded(tone, -dim)]
  const rows = { water: row(clays.water, 0.04, 0.03), west: row(clays.west, 0.09, 0.14), east: row(clays.east, 0.09, 0.15), back: row(clays.back, 0.08, 0.13) }
  const paints: Record<string, Finish> = { [tint.wall]: 'stucco', [harbor.white]: 'stucco', [harbor.beam]: 'wood', [harbor.slat]: 'wood', [harbor.roof]: 'metal-seam', [harbor.stone]: 'concrete', [harbor.flat]: 'membrane', ...Object.fromEntries(Object.values(rows).flat().map((tone) => [tone, 'metal' as Finish])) }
  const roof = open(model, id, at, 'Marina building • roof', seen('Eaves, ridge and the small gable at the back read off the lidar.'), paints)
  // Fine, even rows of tile, each slope in the tone of the aerial: almost plain and a pale salmon toward the water, a brown
  // toward the northwest. Along the ridge and down the hips run dark red-brown caps, and dark lines where the small gable meets the slope.
  const over = 0.57
  const [a, b, c, e4]: V[] = [[-w - over, -d - over, eave], [w + over, -d - over, eave], [w + over, d + over, eave], [-w - over, d + over, eave]]
  const [p, q]: V[] = [[-w + d, 0, ridge], [w - d, 0, ridge]]
  ribbed(roof, rows.water, a, b, [q, p])
  ribbed(roof, rows.back, c, e4, [p, q])
  ribbed(roof, rows.west, e4, a, [p])
  ribbed(roof, rows.east, b, c, [q])
  const edge = (by: number, z: number): V[] => [[-w - by, -d - by, z], [w + by, -d - by, z], [w + by, d + by, z], [-w - by, d + by, z]]
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    roof.quad(shaded(tint.tile, -0.3), edge(over, eave - 0.07)[i], edge(over, eave - 0.07)[j], edge(over, eave)[j], edge(over, eave)[i])
  }
  // One ceiling under the whole of it, out to the eaves. With a board along each wall alone the sun came in at the joint, and drew
  // thin lines of light into the shadow on the pavement.
  const [e0, e1, e2, e3] = edge(over - 0.02, eave - 0.05)
  roof.quad(shaded(tint.wall, -0.12), e3, e2, e1, e0)
  // The small gable that runs out of the back slope over the walled room.
  const [g0, g1, tip, root]: V[] = [[-3.3, 5.85, 4.1], [3.5, 5.85, 4.1], [0.1, 5.85, 5.7], [0.1, 2.6, 5.7]]
  // Its rows fall to either side from the ridge, and end where it meets the great slope.
  ribbed(roof, rows.west, g0, [g0[0], 2.6, g0[2]], [root, tip])
  ribbed(roof, rows.east, [g1[0], 2.6, g1[2]], g1, [tip, root])
  roof.quad(tint.wall, g1, tip, g0)
  cap(roof, clays.crest, p, q, 0.15)
  for (const [from, to] of [[a, p], [e4, p], [b, q], [c, q]]) cap(roof, clays.crest, from, to, 0.13)
  cap(roof, clays.crest, tip, root, 0.09)
  for (const g of [g0, g1]) cap(roof, clays.crest, [g[0], g[1], g[2] + 0.02], [root[0], root[1], root[2] + 0.02], 0.05)

  const walls = open(model, id, at, 'Marina building • walls', seen('The French doors along the front, and the pale blue windows and door of the southwest wall: photograph of 2015. The other two walls are estimated.', 'interpreted'), { ...paints, [harbor.pale]: 'wood' })
  // The front, toward the water: French doors with white bars under the flat roof.
  const front: Hole[] = [-6.2, -3.1, 0, 3.1, 6.2].map((u) => ({ m: u + w, z: 0.12, wide: 1.9, high: 2.35, deep: 0.16 }))
  const f = wall(walls, tint.wall, [-w, -d], [w, -d], 0, eave, front)
  for (const h of front) {
    doors(f, h.m, h.z, h.wide, h.high, -0.15, { kind: 'glass', leaf: harbor.frame, frame: harbor.frame, leaves: 2 })
    for (const k of [1, 2, 3]) f.pane(harbor.frame, h.m - 0.86, h.m + 0.86, h.z + 0.2 + k * 0.5, h.z + 0.23 + k * 0.5, -0.12)
  }
  // The southwest wall: a band of windows in pale blue frames, and a pale blue pair of doors.
  const band: Hole = { m: 4.3, z: 1.35, wide: 4.4, high: 1.25, deep: 0.12 },
    pair: Hole = { m: 8.6, z: 0.05, wide: 1.8, high: 2.45, deep: 0.1 }
  const e = wall(walls, tint.wall, [-w, d], [-w, -d], 0, eave, [band, pair])
  pane(e, band.m, band.z, band.wide, band.high, -0.11, { frame: harbor.pale, border: 0.09, leaves: 4, tone: panes.room, sky: 0.3 })
  doors(e, pair.m, pair.z, pair.wide, pair.high, -0.09, { kind: 'slab', leaf: harbor.pale, frame: shaded(harbor.pale, -0.12), leaves: 2 })
  // The northeast wall and the back.
  const ends: Hole[] = [{ m: 2.6, z: 1, wide: 1.5, high: 1.5, deep: 0.12 }, { m: 5.25, z: 0.05, wide: 1, high: 2.3, deep: 0.1 }, { m: 8, z: 1, wide: 1.5, high: 1.5, deep: 0.12 }]
  const n = wall(walls, tint.wall, [w, -d], [w, d], 0, eave, ends)
  for (const h of ends) h.high > 2 ? doors(n, h.m, h.z, h.wide, h.high, -0.09, { kind: 'glass', leaf: harbor.pale, frame: harbor.pale }) : pane(n, h.m, h.z, h.wide, h.high, -0.11, { frame: harbor.pale, border: 0.08, leaves: 2, tone: panes.room, sky: 0.3 })
  const rear: Hole[] = [{ m: w - 5, z: 0.12, wide: 1.9, high: 2.35, deep: 0.12 }, { m: w + 4.7, z: 0.12, wide: 1.9, high: 2.35, deep: 0.12 }]
  const back = wall(walls, tint.wall, [w, d], [-w, d], 0, eave, rear)
  for (const h of rear) doors(back, h.m, h.z, h.wide, h.high, -0.11, { kind: 'glass', leaf: harbor.frame, frame: harbor.frame, leaves: 2 })
  // The room behind: plain walls to a coping, its flat roof, and the machine that stands on it.
  const room: XY[] = [[-1.8, 5.3], [2.25, 5.3], [2.25, 10.6], [-1.8, 10.6]]
  const rearDoor: Hole = { m: 2, z: 0.05, wide: 1.1, high: 2.15, deep: 0.1 }
  room.forEach((p, i) => {
    const q = room[(i + 1) % 4]
    if (!i) return
    const s = wall(walls, tint.wall, p, q, 0, 4.2, i === 2 ? [rearDoor] : [])
    if (i === 2) doors(s, rearDoor.m, rearDoor.z, rearDoor.wide, rearDoor.high, -0.09, { kind: 'slab', leaf: harbor.pale, frame: shaded(harbor.pale, -0.12) })
  })
  level(walls, harbor.flat, room, 3.12)
  parapet(walls, room, 3.12, 4.2, harbor.white, tint.wall, 0.33, false)
  // On that flat gray roof: a pale box bent round a corner, with a dark fan in its top, a second dark fan low on the roof
  // behind it, and the pipes between them, by the aerial of 2023 and the lidar of 2025.
  walls.slab('#e2e3df', [[-1.36, 7.04], [-0.5, 7.04], [-0.5, 5.86], [0.88, 5.86], [0.88, 8.43], [-1.36, 8.43]], 3.12, 4.5)
  for (const [x, y, z, r] of [[-0.91, 7.73, 4.5, 0.34], [-0.09, 9.85, 3.12, 0.37]]) {
    walls.rod(shaded('#e2e3df', -0.2), [x, y, z], [x, y, z + 0.1], r + 0.05, r + 0.05, 12)
    walls.rod('#34373a', [x, y, z + 0.1], [x, y, z + 0.13], r, r, 12)
  }
  const pipe = '#8d8f8b'
  walls.rod(pipe, [-0.4, 8.4, 3.24], [-0.4, 8.95, 3.24], 0.07, 0.07, 6)
  walls.rod(pipe, [-0.4, 8.95, 3.24], [-0.09, 9.55, 3.24], 0.07, 0.07, 6)
  walls.rod('#d9dad5', [-1.47, 9.43, 3.2], [1.92, 9.43, 3.2], 0.05, 0.05, 6)
  walls.rod('#d9dad5', [0.24, 9.18, 3.12], [0.24, 9.18, 3.5], 0.08, 0.08, 6)

  // The three flat roofs on posts. The photograph of 2015 has blue beams across white posts with molded heads;
  // the aerial of 2023 and the lidar of 2025 show a pale sheet laid over them, its slats run on past the edge.
  const shade = open(model, id, at, 'Marina building • roofs on posts', seen('Edges and levels read off the lidar, posts and beams from a photograph of 2015.'), paints)
  const cover = ([x0, x1]: XY, [y0, y1]: XY, [z0, z1]: XY, posts: XY[], slats: 'ends' | 'edge', beam: string) => {
    // z0 at the wall, z1 at the outer edge.
    shade.quad(harbor.roof, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1])
    skyward(shade, harbor.roof)
    shade.quad(shaded(harbor.roof, -0.2), [x0, y0, z0 - 0.06], [x1, y0, z0 - 0.06], [x1, y1, z1 - 0.06], [x0, y1, z1 - 0.06])
    const out = Math.sign(y1 - y0)
    for (const x of [x0, x1]) shade.box(beam, x, (y0 + y1) / 2, z1 - 0.34, 0.12, Math.abs(y1 - y0), 0.3)
    for (const y of [y1 - out * 0.12, y1 - out * 0.5]) shade.box(beam, (x0 + x1) / 2, y, z1 - 0.36, x1 - x0 + 0.5, 0.09, 0.3)
    const n = Math.round((x1 - x0) / 0.62)
    if (slats === 'ends') for (let i = 0; i <= n; i++) shade.box(shaded(beam, 0.14), x0 + ((x1 - x0) * i) / n, y1 + out * 0.12, z1 - 0.13, 0.07, 0.5, 0.16)
    else for (let i = 0; i <= n; i++) shade.box(harbor.slat, x0 + ((x1 - x0) * i) / n, y1 + out * 0.32, z1 - 0.06, 0.09, 1.1, 0.12)
    for (const p of posts) column(shade, harbor.white, p, 0, z1 - 0.36, 0.4, 0.12)
  }
  cover([-6.5, 6.9], [-5.4, -9.05], [3.55, 3.46], [-6.1, -2, 2.2, 6.4].map((u): XY => [u, -8.8]), 'ends', harbor.beam)
  cover([2.45, 6.8], [5.35, 9.9], [3.36, 3.33], [[7.25, 9.6]], 'edge', harbor.slat)
  cover([-5.6, -1.85], [5.35, 9.9], [3.36, 3.33], [[-6.1, 9.6]], 'edge', harbor.slat)
  // The two outer ends are open: rafters over a beam, which on the northeast lie over the upper third of the strip of tile, and a white board across their back.
  for (const [x, long, beam] of [[7.3, 1.35, 6.86], [-6.4, 1.7, -6.1]]) {
    for (let i = 0; i < 8; i++) shade.box(harbor.white, x, 6.38 + i * 0.5, 3.27, long, 0.12, 0.13)
    shade.box(harbor.slat, beam, 7.9, 3.0, 0.12, 4.7, 0.27)
  }
  for (const [x0, x1] of [[2.25, 9.05], [-7.1, -1.8]]) shade.box(harbor.white, (x0 + x1) / 2, 10.36, 3.33, x1 - x0, 0.46, 0.1)
  // The strip of tile at the north corner, on two posts: it falls outward from the edge of the pale roof, on under the rafters, 3 m deep in the aerial, and as steep as the lidar has it.
  ribbed(shade, rows.east, [9.85, 5.8, 2.28], [9.85, 10.75, 2.28], [[6.8, 10.75, 2.93], [6.8, 5.8, 2.93]])
  shade.quad(shaded(tint.tile, -0.3), [9.85, 5.8, 2.2], [9.85, 10.75, 2.2], [9.85, 10.75, 2.28], [9.85, 5.8, 2.28])
  shade.quad(shaded(tint.tile, -0.3), [9.85, 10.75, 2.18], [6.8, 10.75, 2.83], [6.8, 10.75, 2.93], [9.85, 10.75, 2.28])
  shade.quad(shaded(harbor.white, -0.2), [9.85, 10.75, 2.18], [9.85, 5.8, 2.18], [6.8, 5.8, 2.83], [6.8, 10.75, 2.83])
  shade.box(harbor.white, 9.55, 8.4, 1.96, 0.16, 5, 0.22)
  for (const y of [6.1, 10.6]) column(shade, harbor.white, [9.55, y], 0, 2.1, 0.3)

  // The mast on the lawn before it, with its yard, and the flag of the United States: aerial of 2023, lidar of 2025.
  const mast = open(model, id, at, 'Marina building • mast', seen('Height, yard and flag read off the lidar.'), { [harbor.mast]: 'metal' })
  const [mx, my] = [-0.7, -17.15]
  mast.rod(harbor.mast, [mx, my, 0], [mx, my, 11], 0.09, 0.05, 8)
  mast.rod(harbor.mast, [mx, my, 11], [mx, my, 11.16], 0.1, 0.1, 6)
  mast.rod(harbor.mast, [mx - 1.5, my, 6.35], [mx + 1.5, my, 6.35], 0.045, 0.045, 6)
  for (const k of [-1, 1]) mast.quad('#c9c9c4', [mx + k * 1.48, my, 6.33], [mx + k * 1.5, my, 6.36], [mx + 0.01, my, 9.6], [mx - 0.01, my, 9.6])
  const fly = (k: number, z: number): V => [mx - 0.08 - 2.3 * k, my + 0.22 * Math.sin(k * 5), 8.35 + z * 1.65 - k * (0.75 + 0.25 * z)]
  const stripes = 7
  for (let i = 0; i < stripes; i++)
    for (let j = 0; j < 4; j++) {
      const c = i >= 3 && j < 2 ? harbor.navy : i % 2 ? harbor.frame : harbor.red
      mast.quad(c, fly(j / 4, i / stripes), fly((j + 1) / 4, i / stripes), fly((j + 1) / 4, (i + 1) / stripes), fly(j / 4, (i + 1) / stripes))
    }
  drawQuay(model, id)
  drawWorkboat(model, id)
}

// ---- The yacht club of 2004 at the south end: a square house under one great hipped roof that grows flatter over the
// verandas, with a lantern on its top. The County lists a veranda of 315 square metres on each of its two floors, an
// open undercroft and the kitchen's exhaust; the lidar gives the roof. No photograph shows a wall, so the tones of the
// siding and the frames are the defaults of their age, and the bays of doors behind the verandas are estimated.
export const yachtClub = 'city-272510',
  yachtPool = 'city-114962',
  boatShed = 'osm-477368821',
  gearSheds = 'osm-477368822',
  tipHut = 'osm-477368815'
const club = { white: '#f3f3ef', plank: '#a49a8b', boards: '#b8b8b1', slab: '#c9c4b6', dim: '#5e6467', tray: '#e9eae6', chair: '#eeeeea', tank: '#ecedea', yard: '#77756c', deck: '#d8cbb2', floor: '#d3c9b8', coping: '#e2dccd', stair: '#96c6c4', line: '#4b858f', counter: '#8d7a66' }
/** Where the roof of the clubhouse grows flatter, and how high it is there, at its eave and under the lantern: metres from its middle and from the ground. */
const crown = { middle: [-0.1, -0.35] as XY, eave: 16.65, knee: 10.95, top: 1.75, z: [7.15, 8.65, 12.45] as const }
/** A round table with four chairs. */
function table(t: Tools, [x, y]: XY, foot: number, turn = 0) {
  const ring = arc([x, y], 0.58, turn, turn + 315, 7)
  t.slab(club.chair, ring, foot + 0.68, foot + 0.73)
  t.rod(club.dim, [x, y, foot], [x, y, foot + 0.68], 0.05, 0.05, 4)
  for (const [u, v] of arc([x, y], 0.98, turn + 45, turn + 315, 3)) {
    t.box(club.chair, u, v, foot + 0.38, 0.46, 0.46, 0.07)
    const [a, b] = [x + (u - x) * 1.22, y + (v - y) * 1.22]
    const [p, q] = [(-(v - y) / 0.98) * 0.23, ((u - x) / 0.98) * 0.23]
    t.quad(club.chair, [a - p, b - q, foot + 0.05], [a + p, b + q, foot + 0.05], [a + p, b + q, foot + 0.85], [a - p, b - q, foot + 0.85])
  }
}
/** The water of the club's pool, in metres east and north of the clubhouse's place: its corners off the aerial of 2023, the one to the east and the one inside it round. The grounds draw the same outline. */
export const yachtWater: XY[] = [[-28.3, 12.9], [-32.2, 7.95], [-32.5, 7.2], [-32.95, -4], [-32.6, -4.35], [-28.05, -5.8], [-27.6, -5.5], [-26.3, -2.6], [-24, 2.9], [-23.6, 3.4], [-23.05, 3.65], [-21.4, 4.1], [-20.75, 4.4], [-20.4, 4.95], [-20.45, 5.7], [-21.9, 10.8], [-22.35, 11.45], [-23.1, 11.8], [-27.7, 13.1]]
/** A lounger with its back up: where its foot lies and the way it points, in degrees. */
function lounger(t: Tools, color: string, [x, y]: XY, deg: number, foot: number) {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  const on = (a: number, b: number, z: number): V => [x + a * c - b * s, y + a * s + b * c, foot + z]
  const under = shaded(color, -0.18)
  t.quad(color, on(0, -0.33, 0.34), on(1.25, -0.33, 0.34), on(1.25, 0.33, 0.34), on(0, 0.33, 0.34))
  t.quad(color, on(1.25, -0.33, 0.34), on(1.85, -0.33, 0.72), on(1.85, 0.33, 0.72), on(1.25, 0.33, 0.34))
  t.quad(under, on(1.85, -0.33, 0.72), on(1.85, 0.33, 0.72), on(1.6, 0.33, 0), on(1.6, -0.33, 0))
  t.quad(under, on(0, -0.33, 0.34), on(0, 0.33, 0.34), on(0, 0.33, 0.1), on(0, -0.33, 0.1))
  for (const b of [-0.33, 0.33]) t.quad(under, on(0, b, 0.22), on(1.25, b, 0.22), on(1.25, b, 0.34), on(0, b, 0.34))
}
function drawYachtClub(model: Model, id: number, tint: Tint) {
  const at = turned(698.6, 1573.4, -26.8)
  const [cx, cy] = crown.middle
  const [low, knee, peak] = crown.z
  const [ground, main] = [0.15, 3.55]
  const post = shaded(tint.wall, 0.35)
  // Each slope of the roof has the tone it shows in the aerial, where the sun stood in the southeast: palest to the east, dullest
  // toward the pool. Its courses are fine and even there, without the speckle of the island's older shingles.
  const slopes = { pool: tinged(tint.tile, 1.0, 1.0, 1.0), bay: tinged(tint.tile, 1.2, 1.21, 1.24), east: tinged(tint.tile, 1.15, 1.16, 1.2), north: tinged(tint.tile, 1.06, 1.07, 1.1) }
  const paints: Record<string, Finish> = { [tint.wall]: 'siding', [post]: 'wood', ...Object.fromEntries(Object.values(slopes).map((tone) => [tone, 'siding' as Finish])), [club.boards]: 'wood', [club.plank]: 'wood', [club.floor]: 'wood', [club.deck]: 'paver', [club.slab]: 'concrete', [club.white]: 'metal', [club.tray]: 'membrane', [club.yard]: 'concrete' }

  // The roof. Its corner to the northeast is missing: there the two eaves run in as far as the knee.
  const roof = open(model, id, at, 'Yacht club • roof', seen('Eaves, the line where the slope changes, the lantern and the kitchen well read off the lidar; the small vents seen in the aerial.'), paints)
  const [e, k, q] = [crown.eave, crown.knee, crown.top]
  const [sx, sy] = [11.75, 12]
  const at2 = (u: number, v: number, z: number): V => [cx + u, cy + v, z]
  const lowAt = (r: number) => low + ((knee - low) * (e - r)) / (e - k)
  const { pool: west, bay: south, east, north } = slopes
  // West, south, then what is left of the north and the east.
  roof.quad(west, at2(-e, e, low), at2(-e, -e, low), at2(-k, -k, knee), at2(-k, k, knee))
  roof.quad(south, at2(-e, -e, low), at2(e, -e, low), at2(k, -k, knee), at2(-k, -k, knee))
  roof.quad(north, at2(1.1, e, low), at2(-e, e, low), at2(-k, k, knee), at2(1.1, k, knee))
  roof.quad(east, at2(e, -e, low), at2(e, -1.5, low), at2(k, -1.5, knee), at2(k, -k, knee))
  const [zx, zy] = [lowAt(sx - cx), lowAt(sy - cy)]
  roof.quad(east, at2(sx - cx, -1.5, zx), at2(sx - cx, sx - cx, zx), at2(k, k, knee), at2(k, -1.5, knee))
  roof.quad(north, at2(sx - cx, sx - cx, zx), at2(sy - cy, sy - cy, zy), at2(1.1, sy - cy, zy), at2(1.1, k, knee), )
  roof.quad(north, at2(sx - cx, sx - cx, zx), at2(1.1, k, knee), at2(k, k, knee))
  // The steeper upper slopes. The kitchen's well is cut into the northern one.
  const upper = (r: number) => knee + ((peak - knee) * (k - r)) / (k - q)
  roof.quad(west, at2(-k, k, knee), at2(-k, -k, knee), at2(-q, -q, peak), at2(-q, q, peak))
  roof.quad(south, at2(-k, -k, knee), at2(k, -k, knee), at2(q, -q, peak), at2(-q, -q, peak))
  roof.quad(east, at2(k, -k, knee), at2(k, k, knee), at2(q, q, peak), at2(q, -q, peak))
  const [w0, w1, v0, v1] = [-0.45, 3.3, 6.3, 10.35]
  roof.quad(north, at2(w0, k, knee), at2(-k, k, knee), at2(-v0, v0, upper(v0)), at2(w0, v0, upper(v0)))
  roof.quad(north, at2(k, k, knee), at2(w1, k, knee), at2(w1, v0, upper(v0)), at2(v0, v0, upper(v0)))
  roof.quad(north, at2(v0, v0, upper(v0)), at2(-v0, v0, upper(v0)), at2(-q, q, peak), at2(q, q, peak))
  roof.quad(north, at2(w1, k, knee), at2(w0, k, knee), at2(w0, v1, upper(v1)), at2(w1, v1, upper(v1)))
  const well = 8.95
  level(roof, club.tray, [[w0, v0], [w1, v0], [w1, v1], [w0, v1]].map(([u, v]): XY => [cx + u, cy + v]), well)
  roof.quad(club.tray, at2(w0, v0, well), at2(w1, v0, well), at2(w1, v0, upper(v0) + 0.1), at2(w0, v0, upper(v0) + 0.1))
  for (const u of [w0, w1]) roof.quad(club.tray, at2(u, v0, well), at2(u, v1, well - 0.05), at2(u, v1, upper(v1) + 0.1), at2(u, v0, upper(v0) + 0.1))
  exhaust(roof, [0.7, 7.9], 0.42, well, well + 0.9)
  // The lantern: a small roof of ribbed white metal on four posts, with glass between them.
  const cupola = open(model, id, at, 'Yacht club • lantern', seen('The cap and its height read off the lidar, which saw nothing between it and the roof: posts and glass there are estimated.'), paints)
  const cap0 = 1.95,
    [cut, tip] = [14.42, 15.7]
  for (let i = 0; i < 4; i++) {
    const c = (j: number, r: number): XY => [cx + r * [1, -1, -1, 1][j % 4], cy + r * [1, 1, -1, -1][j % 4]]
    const [a, b] = [c(i, cap0), c(i + 1, cap0)]
    cupola.quad(club.white, [...a, cut], [...b, cut], [cx, cy, tip])
    cupola.quad(shaded(club.white, -0.1), [...a, cut - 0.18], [...b, cut - 0.18], [...b, cut], [...a, cut])
    const [g, h] = [c(i, 1.6), c(i + 1, 1.6)]
    cupola.quad(panes.sky, [...g, peak + 0.35], [...h, peak + 0.35], [...h, cut - 0.1], [...g, cut - 0.1])
    cupola.quad(post, [...c(i, 1.63), peak - 0.1], [...c(i + 1, 1.63), peak - 0.1], [...c(i + 1, 1.63), peak + 0.4], [...c(i, 1.63), peak + 0.4])
    cupola.box(post, ...c(i, 1.6), peak - 0.1, 0.2, 0.2, cut - peak)
    const mid: XY = [(g[0] + h[0]) / 2, (g[1] + h[1]) / 2]
    cupola.box(post, ...mid, peak + 0.3, 0.09, 0.09, cut - peak - 0.4)
  }
  // Hips, the board along the eaves and the ceiling of the veranda under them.
  const crest = shaded(slopes.north, -0.06)
  for (const [a, b] of [[-1, 1], [-1, -1], [1, -1]]) cap(roof, crest, at2(a * e, b * e, low), at2(a * k, b * k, knee), 0.09)
  for (const [a, b] of [[-1, 1], [-1, -1], [1, -1], [1, 1]]) cap(roof, crest, at2(a * k, b * k, knee), at2(a * q, b * q, peak), 0.09)
  const edge: XY[] = [[cx - e, cy - e], [cx + e, cy - e], [cx + e, cy - 1.5], [sx, cy - 1.5], [sx, sy], [cx + 1.1, sy], [cx + 1.1, cy + e], [cx - e, cy + e]]
  const lip = [low, low, low, zx, zx, zy, low, low]
  edge.forEach((p, i) => {
    const j = (i + 1) % edge.length
    const [z0, z1] = i === 2 ? [low, zx] : i === 5 ? [zy, low] : i === 4 ? [zy, zy] : [lip[i], lip[j]]
    roof.quad(post, [...p, z0 - 0.24], [...edge[j], z1 - 0.24], [...edge[j], z1], [...p, z0])
    // Where the roof ends at the missing corner the board climbs with it, and under the board the end of the roof lies in its shade.
    if (Math.max(z0, z1) > low) roof.quad(i === 2 || i === 5 ? shaded(tint.wall, -0.45) : tint.wall, [...p, low - 0.24], [...edge[j], low - 0.24], [...edge[j], z1 - 0.24], [...p, z0 - 0.24])
  })
  level(roof, shaded(tint.wall, -0.08), edge, low - 0.2)
  // The small white vents in rows at the knee of each slope.
  for (const [u, v] of [[-5.6, 9.95], [-10.7, 6.6], [-10.7, 3.2], [-10.7, -0.2], [-10.65, -3.6], [-10.6, -6.9], [-7.3, -10.4], [-4, -10.4], [-0.6, -10.4], [2.9, -10.4], [6.2, -10.4], [9.7, -6.9], [9.7, -0.1], [9.7, 3.3], [9.6, 6.6]] as XY[]) {
    const r = Math.max(Math.abs(u - cx), Math.abs(v - cy))
    roof.box(club.white, u, v, upper(r) - 0.05, 0.32, 0.32, 0.26)
  }

  // The walls. Behind the verandas every bay has glass doors, on both floors. The eave reaches five meters out over them, so that
  // from the usual height only the lowest half meter of a wall is seen: their glass goes down to a low sill, in broad white frames.
  const walls = open(model, id, at, 'Yacht club • walls', guessed('Two storeys of siding, as the County records them. Doors, windows and tones are the ordinary ones of 2004: no photograph shows them.'), paints)
  const glaze = { frame: tint.trim, border: 0.07, tone: panes.room, sky: 0.25 }
  const W = 11.5
  const upperRing: XY[] = [[-W, -W], [W, -W], [W, 11.8], [-W, 11.8]]
  const ceiling = low - 0.2
  /** A wall from one corner to the next, a wide opening in each bay where `under` says that a veranda is before it, a window elsewhere. */
  const lay = (a: XY, b: XY, foot: number, top: number, floor: number, under: (m: number) => boolean) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(long / 3.85)
    const holes = Array.from({ length: n }, (_, i): Hole => {
      const m = (long * (i + 0.5)) / n
      return under(m) ? { m, z: floor, wide: 3.1, high: 2.45, deep: 0.12 } : { m, z: floor + 1, wide: 1.3, high: 1.4, deep: 0.12 }
    })
    const s = wall(walls, tint.wall, a, b, foot, top, holes)
    for (const h of holes) {
      casing(s, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.13, post, 0.03)
      if (h.high < 2) {
        pane(s, h.m, h.z, h.wide, h.high, -0.11, { ...glaze, leaves: 2 })
        continue
      }
      // Four leaves, the two in the middle a pair of doors that slide behind the others.
      const l = h.m - h.wide / 2
      s.pane(post, l, l + h.wide, h.z, h.z + h.high, -0.11)
      for (let k = 0; k < 4; k++) {
        const [p, q] = [l + 0.09 + (k * (h.wide - 0.18)) / 4, l + 0.09 + ((k + 1) * (h.wide - 0.18)) / 4]
        s.pane(k === 1 || k === 2 ? panes.room : panes.deep, p + 0.05, q - 0.05, h.z + 0.1, h.z + h.high - 0.55, -0.095)
        s.pane(panes.sky, p + 0.05, q - 0.05, h.z + h.high - 0.45, h.z + h.high - 0.09, -0.095)
      }
      for (const k of [-0.07, 0.07]) s.pane(club.dim, h.m + k - 0.015, h.m + k + 0.015, h.z + 0.95, h.z + 1.25, -0.08)
    }
    return s
  }
  // The verandas run along the whole of the two sides toward the bay and the pool, and as far as the missing corner on the others.
  const sheltered = [() => true, (m: number) => m < W - 2, (m: number) => m > W - 0.6, () => true]
  upperRing.forEach((p, i) => lay(p, upperRing[(i + 1) % 4], main, i === 1 || i === 2 ? 7.9 : ceiling + 0.02, main, sheltered[i]))
  // Below, only the east half is closed: the County has an open undercroft of 225 square metres beside it.
  const lowerRing: XY[] = [[-2.6, -W], [W, -W], [W, 11.8], [-2.6, 11.8]]
  lowerRing.forEach((p, i) => lay(p, lowerRing[(i + 1) % 4], 0, main, ground, sheltered[i]))
  // The edge of the upper floor shows as a band round the closed sides.
  for (const [a, b] of [[upperRing[1], upperRing[2]], [upperRing[2], [1.2, 11.8] as XY]]) new Side(walls, a, b).block(post, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), main - 0.35, main - 0.05, 0.05)

  // The verandas: a floor on posts 4 m deep round the south and west, and as far as the missing corner on the others.
  const porch = open(model, id, at, 'Yacht club • verandas', seen('As deep as the areas in the County record make them, inside the eave of the lidar. Posts and rails estimated.', 'interpreted'), paints)
  const P = 15.6
  const outer: XY[] = [[W, -2], [P, -2], [P, -P], [-P, -P], [-P, P], [0.6, P], [0.6, 11.8]]
  const around: XY[] = [[W, -2], [W, -W], [-W, -W], [-W, 11.8], [0.6, 11.8]]
  const floorRing = [...outer.slice(0, 6), ...[...around].reverse()].reverse()
  level(porch, club.floor, floorRing, main - 0.02)
  // Its boards run along the walls, every second course a shade darker: from the usual height only this floor is seen under the
  // eave and none of the glass behind it, and one even gray looked like a wall without a door.
  const course = shaded(club.floor, -0.17)
  for (let d = W + 0.3; d < P - 0.3; d += 0.8) {
    const [l, r] = [d, d + 0.4]
    porch.quad(course, [-r, -r, main - 0.012], [r, -r, main - 0.012], [l, -l, main - 0.012], [-l, -l, main - 0.012])
    porch.quad(course, [-r, r, main - 0.012], [-r, -r, main - 0.012], [-l, -l, main - 0.012], [-l, l, main - 0.012])
    porch.quad(course, [r, -r, main - 0.012], [r, -2.05, main - 0.012], [l, -2.05, main - 0.012], [l, -l, main - 0.012])
    porch.quad(course, [0.55, r, main - 0.012], [-r, r, main - 0.012], [-l, l, main - 0.012], [0.55, l, main - 0.012])
  }
  level(porch, shaded(tint.wall, -0.14), floorRing, main - 0.34)
  level(porch, club.slab, [[-P, -P], [P, -P], [P, -2], [W, -2], [W, 11.8], [0.6, 11.8], [0.6, P], [-P, P]], ground)
  // The pavers of the pool deck run on under the upper floor to the closed rooms, as far as an edge of concrete.
  level(porch, club.deck, [[-P + 0.4, -P + 0.4], [P - 0.4, -P + 0.4], [P - 0.4, -W - 0.05], [-2.65, -W - 0.05], [-2.65, 11.85], [0.2, 11.85], [0.2, P - 0.4], [-P + 0.4, P - 0.4]], ground + 0.012)
  // Bands of concrete from post to post divide it.
  for (let v = -11.7; v < 12; v += 3.9) porch.line(club.slab, -P + 0.4, v, -2.7, v, 0.26, ground + 0.024)
  for (let u = -11.7; u < 12; u += 3.9) porch.line(club.slab, u, -P + 0.4, u, -W - 0.1, 0.26, ground + 0.024)
  for (const u of [-11.7, -7.2]) porch.line(club.slab, u, -W, u, 11.7, 0.26, ground + 0.03)
  hoop(porch, shaded(club.slab, -0.12), outer, 0, outer, ground, true)
  hoop(porch, post, outer, main - 0.38, outer, main, true)
  hoop(porch, shaded(tint.wall, -0.1), outer, ceiling - 0.3, outer, ceiling, true)
  for (let i = 1; i + 1 < outer.length - 1; i++) {
    const [a, b] = [outer[i], outer[i + 1]]
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.9)
    for (let j = i === 1 ? 0 : 1; j <= n; j++) {
      const p: XY = [a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]
      const inward: XY = [p[0] - Math.sign(p[0]) * (Math.abs(p[0]) > P - 0.1 ? 0.12 : 0), p[1] - Math.sign(p[1]) * (Math.abs(p[1]) > P - 0.1 ? 0.12 : 0)]
      column(porch, post, inward, ground, main - 0.3, 0.28)
      column(porch, post, inward, main, ceiling - 0.02, 0.22)
    }
  }
  rail(porch, post, outer.slice(0, 7).map(([u, v]): V => [u, v, main]), { high: 1.05, rows: [0.09], post: 3.9, pace: 0.14, r: 0.03 })
  // The posts of the undercroft under the walls of the upper floor.
  for (const u of [-11.3, -7]) for (const v of [-11.3, -5.6, 0.2, 5.9, 11.6]) porch.box(post, u, v, ground, 0.36, 0.36, main - ground - 0.3)
  // Two stairs: from the veranda down to the pool, and down to the terrace on the bay.
  const steps = (a: XY, b: XY) => {
    const s = new Side(porch, a, b)
    const n = 18,
      rise = (main - ground) / n
    for (let i = 1; i < n; i++) {
      const [z, out] = [main - rise * i, 0.28 * (i - 1)]
      s.t.quad(club.plank, s.at(0, z, out), s.at(s.long, z, out), s.at(s.long, z, out + 0.28), s.at(0, z, out + 0.28))
      s.pane(shaded(club.plank, -0.25), 0, s.long, z - rise, z, out + 0.28)
    }
    for (const m of [0, s.long]) {
      s.t.quad(post, s.at(m, main - 0.36, 0), s.at(m, main, 0), s.at(m, ground + 0.36, 0.28 * n), s.at(m, ground, 0.28 * n))
      rail(porch, post, [s.at(m, main - 0.06, 0), s.at(m, ground + 0.1, 0.28 * (n - 1))], { high: 0.95, rows: [0.12], post: 2.5, pace: 0.16 })
    }
  }
  steps([-P, -14], [-P, -15.6])
  skyward(porch, club.plank)
  // What stands on a club's veranda: tables on both floors, and a counter with stools before the closed rooms on the pool side.
  const under = open(model, id, at, 'Yacht club • under the verandas', guessed('No photograph looks under this roof. Tables, counter and stools are the ordinary furniture of a club by the water.'), paints)
  for (const v of [-9.6, -5.7, -1.9, 1.9, 5.7, 9.6]) table(under, [-13.65, v], main, v * 40)
  for (const u of [-7.8, -3.9, 0, 3.9, 7.8, 11.4]) table(under, [u, -13.7], main, u * 40)
  for (const v of [-7.6, -3.7, 0.1, 3.9, 7.8]) table(under, [-13.4, v], ground, v * 50)
  for (const [u, v] of [[-9.4, -8.2], [-9.4, 8.6], [-3.9, -13.7], [0, -13.7], [3.9, -13.7], [7.8, -13.7]]) table(under, [u, v], ground, u * 50)
  under.box(club.counter, -6.6, 1, ground, 0.75, 7.4, 1.02)
  under.box(club.white, -6.75, 1, ground + 1.02, 1.15, 7.7, 0.07)
  for (let k = 0; k < 7; k++) {
    under.rod(club.dim, [-7.9, -2 + k, ground], [-7.9, -2 + k, ground + 0.72], 0.04, 0.04, 4)
    under.box(club.chair, -7.9, -2 + k, ground + 0.72, 0.4, 0.4, 0.07)
  }

  // The terrace of weathered planks from 2021 over the lawn, with its rail and its six white tables, and the stair at its end.
  const deck = open(model, id, at, 'Yacht club • terrace', seen('Outline and level read off the lidar and the aerial; the County dates it to 2021.'), paints)
  const boards: XY[] = [[-14.35, -15.6], [-13.9, -23.55], [-2.6, -23.7], [-2.5, -21.9], [-0.2, -21.9], [-0.2, -18.9], [-1.1, -15.6]]
  deck.slab(shaded(club.boards, -0.25), boards, 0, 0.3, club.boards)
  rail(deck, club.boards, boards.slice(0, 4).map(([u, v]): V => [u, v, 0.3]), { high: 0.95, rows: [0.33, 0.66], post: 2 })
  rail(deck, club.boards, [[-0.2, -20.6, 0.3], [-0.2, -18.9, 0.3], [-1.1, -15.7, 0.3]], { high: 0.95, rows: [0.33, 0.66], post: 2 })
  ;([[-11.3, -18.4], [-8.2, -18.5], [-4.9, -18.2], [-10.8, -21.7], [-7.3, -21.7], [-3.6, -20.8]] as XY[]).forEach((p, i) => table(deck, p, 0.3, i * 31))
  for (const u of [-3.4, -2.5]) deck.box(club.dim, u, -17.3, 0.3, 0.7, 0.5, 0.95)

  // The yard of the air conditioners behind its white wall, on the east side.
  const yard = open(model, id, at, 'Yacht club • machines', seen('The wall, nine machines and the white tank by the parking are in the aerial, the height of the wall in the lidar.'), paints)
  const fence: XY[] = [[11.75, -0.2], [15.75, -0.2], [15.75, 9.9], [11.75, 9.9]]
  fence.slice(0, 3).forEach((p, i) => yard.slab(tint.wall, box4(p, fence[i + 1], 0.16), 0, 2, post))
  level(yard, club.yard, fence, 0.04)
  for (const [u, v] of [[12.4, 7.9], [13.9, 7.9], [12.4, 6.2], [13.9, 6.2], [12.4, 4.5], [13.9, 4.5]]) condenser(yard, square(u, v, 0.92), 0.06, 1.05)
  for (const [u, v] of [[12.6, 2.6], [14.1, 2.5]]) condenser(yard, square(u, v, 1.15), 0.06, 1.35)
  yard.box(club.dim, 12.6, 0.9, 0.06, 1.3, 0.7, 1.1)
  yard.rod(club.tank, [-20.5, 8.75, 0.75], [-20.42, 11.2, 0.75], 0.56, 0.56, 12)
  for (const v of [9.35, 10.6]) yard.box(club.yard, -20.46, v, 0, 0.9, 0.2, 0.4)

  // By the pool: the white awning over the bar, and tables on the pavers.
  const poolside = open(model, id, at, 'Yacht club • beside the pool', seen('Awning and tables seen in the aerial.'), paints)
  poolside.quad(club.white, [-18.6, -17.2, 2.5], [-18, -21.3, 2.35], [-16.05, -21, 2.35], [-16.6, -16.9, 2.5])
  hoop(poolside, shaded(club.white, -0.08), [[-18.6, -17.2], [-18, -21.3], [-16.05, -21], [-16.6, -16.9]], 2.25, [[-18.6, -17.2], [-18, -21.3], [-16.05, -21], [-16.6, -16.9]], 2.5)
  for (const p of [[-18.5, -17.3], [-17.9, -21.2], [-16.15, -20.9], [-16.7, -17]] as XY[]) poolside.rod(club.white, [...p, 0], [...p, 2.4], 0.05, 0.05, 5)
  poolside.box(club.plank, -17.2, -19.2, 0, 0.7, 2.8, 1.05)
  ;([[-34.7, 2.85], [-18.4, 2.25], [-33.6, -12.4], [-19.1, -9.5], [-19.5, -13.7], [-30.1, -21.6]] as XY[]).forEach((p, i) => table(poolside, p, 0.05, i * 23))

  // Round the water: a wide pale edge, three long steps down along the northeast side, the dark line on the floor before the
  // deep end, twelve white loungers and one chair on its own, in a frame that lies with the map.
  const water = open(model, id, turned(698.6, 1573.4, 0), 'Yacht club • round the water', seen('Edge, steps, line and loungers seen in the aerial; the rails of the ladders estimated.'), { ...paints, [club.coping]: 'concrete', [club.stair]: 'pool', [club.line]: 'pool' })
  const ledge = grown(yachtWater, 0.62)
  hoop(water, club.coping, ledge, 0.135, yachtWater, 0.135, false)
  hoop(water, shaded(club.coping, -0.22), ledge, 0.05, ledge, 0.135, false)
  const inner = (by: number) => grown(yachtWater, -by)
  for (const [k, by] of [1.45, 0.95, 0.45].entries()) {
    // Each step from the corner by the parking to the round one: the higher it lies, the paler.
    const tone = shaded(club.stair, 0.09 * k)
    const [near, far] = [inner(0.02), inner(by)]
    const z = 0.172 + 0.004 * k
    for (let i = 13; i < 16; i++) water.quad(tone, [...far[i], z], [...near[i], z], [...near[i + 1], z], [...far[i + 1], z])
    for (let i = 13; i < 16; i++) water.line(shaded(club.line, 0.25), ...far[i], ...far[i + 1], 0.07, 0.186)
  }
  water.line(club.line, -32.65, 3.25, -24.75, 0.95, 0.19, 0.176)
  for (const [u, v, w] of [[-32.95, 3.9, 0], [-33.1, -1.1, 0]])
    for (const k of [0, 0.55]) {
      water.rod(club.white, [u - 0.45 + w, v + k, 0.13], [u - 0.35 + w, v + k, 0.95], 0.03, 0.03, 4)
      water.rod(club.white, [u - 0.35 + w, v + k, 0.95], [u + 0.2 + w, v + k, 0.7], 0.03, 0.03, 4)
      water.rod(club.white, [u + 0.2 + w, v + k, 0.7], [u + 0.25 + w, v + k, 0.1], 0.03, 0.03, 4)
    }
  for (const [x, z, deg] of [[-35.4, 0.7, 170], [-35.3, -0.65, 172], [-35.6, -1.6, 168], [-35.9, -2.65, 171], [-32.1, -9, 70], [-31, -9.35, 72], [-29.9, -9.75, 68], [-28.9, -10.2, 71], [-19.6, 2.6, 158], [-19.7, 1.6, 156], [-21.6, -2.6, 62], [-22.35, -3, 64]]) lounger(water, club.white, [x, z], deg, 0.06)
  water.box(club.chair, -22.7, 2.2, 0.4, 0.5, 0.5, 0.07)
  water.quad(club.chair, [-22.5, 1.95, 0.1], [-22.5, 2.45, 0.1], [-22.45, 2.45, 0.92], [-22.45, 1.95, 0.92])

  // Outside the fence eleven sailing dinghies under their covers, the first of them blue, and the bank of broken rock
  // between the lawn and the bay. Both in a frame that lies with the map.
  const flat = turned(698.6, 1573.4, 0)
  const fleet = open(model, id, flat, 'Yacht club • dinghies', seen('Eleven in a row along the fence in the aerial, one blue. Their number and place are those of that day.', 'interpreted'), paints)
  for (let i = 0; i < 11; i++) hull(fleet, [-40.7 + 1.45 * i, -9.2 - 0.6 * i], 69 + 4 * Math.sin(i * 2.4), 4.2, 1.45, 0.28, i ? shaded('#dedde2', 0.05 * Math.sin(i * 1.9)) : '#5d86ad', 0.3)
  boulders(open(model, id, flat, 'Yacht club • rocks on the shore', seen('A bank of broken rock and concrete six metres wide along the bay, seen in the aerial. Which rock lies where is dressing.', 'interpreted'), Object.fromEntries(rubble.map((c) => [c, 'concrete']))))
}
const rubble = ['#cdc6b6', '#bfb7a6', '#aca492', '#968f7e', '#7d7966']
/** Where the land of the club ends at the bay, round its west point and along the south: places of the scene on the shore line of the map. */
export const rockyShore: XY[] = [[606, 1537.6], [596, 1536.7], [584, 1541.3], [580.1, 1544.5], [579.4, 1549.4], [594.4, 1563.4], [618.4, 1574.1], [653.5, 1599.3], [684.9, 1609.4], [728.1, 1625.3], [755.6, 1626.5], [801.5, 1637]]
/** A number from 0 to 1 that is the same on every visit: the `k`th of the `n`th thing. */
const roll = (n: number, k: number) => {
  const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}
/** A lump of rock of five faces, its top askew. */
function lump(t: Tools, n: number, x: number, y: number, top: number, size: number, color: string) {
  const turn = roll(n, 4) * 3.14
  const corner = (j: number, r: number, z: number): V => [x + Math.cos(turn + j * 1.571 + (roll(n, 10 + j) - 0.5) * 0.7) * size * r, y + Math.sin(turn + j * 1.571 + (roll(n, 10 + j) - 0.5) * 0.7) * size * r, z]
  const lid = [0, 1, 2, 3].map((j) => corner(j, 0.72 + 0.2 * roll(n, 20 + j), top + (roll(n, 30 + j) - 0.5) * 0.4)),
    foot = [0, 1, 2, 3].map((j) => corner(j, 1.12, top - 0.62))
  t.quad(color, lid[0], lid[1], lid[2], lid[3])
  for (let j = 0; j < 4; j++) t.quad(color, foot[j], foot[(j + 1) % 4], lid[(j + 1) % 4], lid[j])
}
/** Broken rock along the shore, from a little over the lawn down to the water: each a lump of five faces with its top askew, over a bed that hides the cap and the wall the map gives every shore. */
function boulders(t: Tools) {
  const pace = 1.5
  let n = 0
  for (let i = 0; i + 1 < rockyShore.length; i++) {
    const [a, b] = [rockyShore[i], rockyShore[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    // Narrower on the north of the point, and east of the club, where it is half under bushes.
    const wide = i < 3 || i > 8 ? 4.4 : 5.8
    const bed = (d: number, z: number, along: number): V => [a[0] + ux * along + uz * d - 698.6, 1573.4 - (a[1] + uz * along - ux * d), z]
    t.quad(rubble[3], bed(-0.05, 0.26, 0), bed(-0.05, 0.26, long), bed(1.4, 0.26, long), bed(1.4, 0.26, 0))
    t.quad(rubble[4], bed(-3, -1.8, -0.8), bed(-3, -1.8, long + 0.8), bed(-0.05, 0.26, long), bed(-0.05, 0.26, 0))
    for (let s = 0; s < long; s += pace)
      for (let d = -2.4; d < wide; d += d < 0.4 ? 1.1 : pace, n++) {
        if (d > wide - pace && roll(n, 9) < 0.35) continue
        const [along, off] = [s + (roll(n, 1) - 0.5) * 0.9, d + (roll(n, 2) - 0.5) * 0.8]
        const [x, y] = [a[0] + ux * along + uz * off - 698.6, 1573.4 - (a[1] + uz * along - ux * off)]
        const top = off < 0.2 ? 0.52 + (off - 0.2) * 0.62 : 0.56 - 0.36 * (off / wide)
        lump(t, n, x, y, top, 0.58 + 0.62 * roll(n, 3), rubble[off < -1.5 ? 4 : Math.min(3, Math.floor(roll(n, 5) * 3.4) + (off < 0.4 ? 1 : 0))])
      }
  }
}
/**
 * The keelboats that stand on trailers in the club's yard, as the aerial shows them: the middle of each in the scene, the
 * bearing of its bow, and its length. For the harbor's plan (marina.ts), which draws them.
 */
export const clubAshore: { at: XY; bearing: number; long: number }[] = [
  // Bows to the aisle, on the grass between the two halves of the parking lot.
  [753.6, 1561.8, 112, 7], [752.5, 1565.4, 110, 7.2], [751, 1568.6, 110, 7.4], [750.6, 1571.6, 112, 6.8], [749, 1574.8, 112, 7.6], [749, 1578.1, 113, 7.6], [747.2, 1581.3, 114, 7.8], [745.8, 1584.6, 113, 7.8], [745, 1587.8, 113, 7.2], [743.9, 1590.9, 112, 6.6],
  // Bows to the west, on the grass before the boat shed and at the mangroves.
  [767, 1571.4, 292, 7.2], [765.7, 1576.6, 294, 6.8], [762.9, 1586.1, 292, 7.8], [760, 1596.2, 291, 7], [773.2, 1558.6, 292, 7], [772.2, 1561.8, 294, 6.8], [772.6, 1565.8, 296, 8],
  // Along the road, bows to it.
  [722, 1601.8, 35, 7.8], [724.4, 1606, 23, 8], [728.6, 1604.6, 12, 8], [732.4, 1606.2, 3, 7.8], [736, 1606.4, 354, 8], [742.3, 1612.3, 14, 8], [745.8, 1613.4, 7, 8], [749.4, 1614.4, 4, 8], [752.9, 1613, 4, 8], [756.6, 1613.3, 3, 7.8], [760.2, 1613, 3, 7.4], [774.8, 1616, 4, 6.6],
].map(([x, z, bearing, long]) => ({ at: [x, z], bearing, long }))
/** The four corners of a thin wall along a line. */
function box4(a: XY, b: XY, thick: number): XY[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [u, v] = [((b[0] - a[0]) / long) * (thick / 2), ((b[1] - a[1]) / long) * (thick / 2)]
  return [[a[0] - u + v, a[1] - v - u], [b[0] + u + v, b[1] + v - u], [b[0] + u - v, b[1] + v + u], [a[0] - u - v, a[1] - v + u]]
}
const square = (u: number, v: number, w: number): XY[] => [[u - w / 2, v - w / 2], [u + w / 2, v - w / 2], [u + w / 2, v + w / 2], [u - w / 2, v + w / 2]]
/** The house of 1960 at the club's pool: low stucco walls under a hipped roof of pale ribbed metal. */
function drawPoolHouse(model: Model, id: number, tint: Tint) {
  const at = turned(673.8, 1551.9, -19)
  const paints: Record<string, Finish> = { [tint.wall]: 'stucco', [tint.tile]: 'metal-seam', [club.white]: 'metal', [club.slab]: 'concrete' }
  const t = open(model, id, at, 'Yacht club pool house', seen('Outline, eave and ridge read off the lidar. Doors and windows estimated.'), paints)
  const [w, d] = [6.05, 2.95]
  // Its roof is of off-white sheets with strong ribs, two hands apart, that throw a shade beside them.
  const furrow = shaded(tint.tile, -0.2)
  paints[furrow] = 'metal'
  hip(t, tint.tile, shaded(tint.wall, -0.15), [[-w, -d], [w, -d], [w, d], [-w, d]], 2.62, 3.5, [1, 1], 0.55)
  const [W, D] = [w + 0.55, d + 0.55]
  for (const [half, deep, on] of [[W, D, 0], [D, W, 1]] as const) {
    // Along each eave from one corner to the other: how far a rib runs up from there before it meets a hip or the ridge.
    const n = Math.round((2 * half) / 0.42)
    for (const side of [1, -1])
      for (let i = 0; i < n; i++) {
        const [s0, s1] = [-half + (2 * half * (i + 0.36)) / n, -half + (2 * half * (i + 0.72)) / n]
        const up = (m: number) => Math.min(half - Math.abs(m), D)
        const place = (m: number, k: number): V => {
          const v = side * (deep - k)
          return on ? [v, m, 2.635 + (0.88 * k) / D] : [m, v, 2.635 + (0.88 * k) / D]
        }
        t.quad(furrow, place(s0, 0), place(s1, 0), place(s1, up(s1)), place(s0, up(s0)))
      }
  }
  // Toward the pool two doors under a roof on posts, and high windows between them.
  const front: Hole[] = [{ m: 2.6, z: 0.05, wide: 0.95, high: 2.1, deep: 0.1 }, { m: 4.9, z: 1.5, wide: 1.2, high: 0.6, deep: 0.1 }, { m: 7.2, z: 0.05, wide: 0.95, high: 2.1, deep: 0.1 }, { m: 9.5, z: 1.5, wide: 1.2, high: 0.6, deep: 0.1 }]
  const s = wall(t, tint.wall, [-w, -d + 0.9], [w, -d + 0.9], 0, 2.62, front)
  for (const h of front) h.high > 1 ? doors(s, h.m, h.z, h.wide, h.high, -0.09, { kind: 'slab', leaf: tint.trim, frame: shaded(tint.trim, 0.2) }) : pane(s, h.m, h.z, h.wide, h.high, -0.09, { frame: club.white, border: 0.05, leaves: 2, tone: panes.room })
  for (const [a, b, n] of [[[w, -d + 0.9], [w, d], 1], [[w, d], [-w, d], 4], [[-w, d], [-w, -d + 0.9], 1]] as [XY, XY, number][]) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const holes = Array.from({ length: n }, (_, i): Hole => ({ m: (long * (i + 0.5)) / n, z: 1.5, wide: 1.1, high: 0.6, deep: 0.1 }))
    const r = wall(t, tint.wall, a, b, 0, 2.62, holes)
    for (const h of holes) pane(r, h.m, h.z, h.wide, h.high, -0.09, { frame: club.white, border: 0.05, leaves: 2, tone: panes.room })
  }
  for (const u of [-6.1, -2, 2, 6.1]) t.rod(club.white, [u, -d - 0.15, 0], [u, -d - 0.15, 2.6], 0.06, 0.06, 6)
  t.box('#b4b7b6', 0.7, -0.9, 3.2, 0.5, 0.3, 0.6)
  skyward(t, furrow)
}
/** The open boat shed of 1995: a gabled roof of white ribbed metal on steel posts, without walls. */
function drawBoatShed(model: Model, id: number) {
  const at = turned(779, 1592.3, -10.5)
  const steel = '#c4c7c5',
    sheet = '#f0f1ee'
  const t = open(model, id, at, 'Yacht club boat shed', seen('Eaves and ridge read off the lidar, which sees no walls; the County calls it a canopy. Posts and frames estimated.'), { [sheet]: 'metal-seam', [steel]: 'metal', [club.white]: 'metal' })
  const [w, d, eave, ridge] = [9.35, 7.8, 3.42, 7.28]
  t.quad(sheet, [-w, -d, eave], [w, -d, eave], [w, 0, ridge], [-w, 0, ridge])
  t.quad(sheet, [w, d, eave], [-w, d, eave], [-w, 0, ridge], [w, 0, ridge])
  for (const y of [-d, d]) t.quad(shaded(sheet, -0.1), [-w, y, eave - 0.2], [w, y, eave - 0.2], [w, y, eave], [-w, y, eave])
  cap(t, sheet, [-w, 0, ridge], [w, 0, ridge], 0.12)
  for (let i = 0; i <= 4; i++) {
    const x = -w + 0.2 + ((2 * w - 0.4) * i) / 4
    for (const k of [-1, 1]) {
      t.box(steel, x, k * (d - 0.25), 0, 0.22, 0.3, eave - 0.1)
      // The frame leans up to the ridge and thickens at its knee.
      t.quad(steel, [x, k * (d - 0.1), eave - 0.08], [x, 0, ridge - 0.06], [x, 0, ridge - 0.42], [x, k * (d - 0.4), eave - 0.75])
    }
  }
  for (const k of [-1, 1]) for (const f of [0.35, 0.7]) t.quad(shaded(steel, -0.2), [-w, k * d * (1 - f), eave + (ridge - eave) * f - 0.1], [w, k * d * (1 - f), eave + (ridge - eave) * f - 0.1], [w, k * d * (1 - f), eave + (ridge - eave) * f - 0.24], [-w, k * d * (1 - f), eave + (ridge - eave) * f - 0.24])
  // The lidar has things about 2 m high standing under it: covered boats, estimated.
  for (const [u, v] of [[-6.4, 2.4], [-2.6, 2.6], [1.4, 2.4], [5.6, 2.6], [-5, -3.6], [4.6, -3.8]]) hull(t, [u, v], 88 + u, 5.2, 1.9, 0.55, shaded('#cfd6da', u > 0 ? -0.12 : 0.05), 0.7)
}
/** A small boat under its cover: a pointed plan, sides that lean in to the keel, and a cover with a ridge. */
function hull(t: Tools, [x, y]: XY, deg: number, long: number, wide: number, foot: number, cover: string, high = 0.35, side = club.white) {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
  const on = (a: number, b: number, z: number): V => [x + a * long * c - b * wide * s, y + a * long * s + b * wide * c, z]
  const plan: XY[] = [[-0.5, -0.36], [-0.1, -0.5], [0.25, -0.36], [0.5, 0], [0.25, 0.36], [-0.1, 0.5], [-0.5, 0.36]]
  plan.forEach(([a, b], i) => {
    const [p, q] = plan[(i + 1) % plan.length]
    t.quad(side, on(a * 0.86, b * 0.3, foot), on(p * 0.86, q * 0.3, foot), on(p, q, foot + 0.55), on(a, b, foot + 0.55))
    t.quad(cover, on(a, b, foot + 0.55), on(p, q, foot + 0.55), on(Math.max(-0.42, Math.min(0.42, p)), 0, foot + 0.55 + high * (p > 0.4 ? 0.3 : 1)), on(Math.max(-0.42, Math.min(0.42, a)), 0, foot + 0.55 + high * (a > 0.4 ? 0.3 : 1)))
  })
}
/** The two sheds behind the boat shed, wall to wall: a gabled one of shingle and a low one of white metal. */
function drawGearSheds(model: Model, id: number, tint: Tint) {
  const at = turned(774.8, 1576.1, -28)
  const wood = tint.wall
  const t = open(model, id, at, 'Yacht club sheds', seen('Roofs read off the lidar and the aerial; the County calls them sheds of wood. Doors estimated.'), { [wood]: 'siding', [tint.tile]: 'shingle', [club.white]: 'metal-seam' })
  const gable = (x0: number, x1: number, y0: number, y1: number, eave: number, ridge: number) => {
    const mid = (y0 + y1) / 2,
      o = 0.18
    t.quad(tint.tile, [x0 - o, y0 - o, eave - 0.05], [x1 + o, y0 - o, eave - 0.05], [x1 + o, mid, ridge], [x0 - o, mid, ridge])
    t.quad(tint.tile, [x1 + o, y1 + o, eave - 0.05], [x0 - o, y1 + o, eave - 0.05], [x0 - o, mid, ridge], [x1 + o, mid, ridge])
    for (const [a, b] of [[[x1, y0], [x1, y1]], [[x0, y1], [x0, y0]]] as [XY, XY][]) {
      wall(t, wood, a, b, 0, eave)
      t.quad(wood, [...a, eave], [...b, eave], [a[0], mid, ridge - 0.03])
    }
    wall(t, wood, [x0, y0], [x1, y0], 0, eave)
    wall(t, wood, [x1, y1], [x0, y1], 0, eave)
  }
  gable(-3, 2.95, -2.05, 2.75, 2.55, 3.32)
  const west = new Side(t, [-3, 2.75], [-3, -2.05])
  doors(west, 2.4, 0.05, 1.8, 2.05, 0.02, { kind: 'plank', leaf: shaded(wood, -0.12), frame: shaded(wood, 0.3), leaves: 2 })
  // The white one beside it.
  const low: XY[] = [[2.95, -2.95], [6.75, -2.45], [6.3, 0.75], [2.55, 0.15]]
  low.forEach((p, i) => wall(t, wood, p, low[(i + 1) % 4], 0, i === 0 || i === 3 ? [3.6, i ? 3.6 : 3.6] : [3.45, 3.3]))
  t.quad(club.white, [2.75, -3.15, 3.8], [6.95, -2.6, 3.8], [6.45, 0.95, 3.4], [2.35, 0.3, 3.4])
}
/** The square hut on the club's west point, under a pyramid of gray ribbed metal, with a landing before its door. */
function drawTipHut(model: Model, id: number, tint: Tint) {
  const at = turned(602.8, 1551.9, -13)
  const gray = '#a9adad'
  const t = open(model, id, at, 'Hut on the point', seen('Roof read off the lidar and the aerial, with the landing on its east side. Walls, windows and door estimated.'), { [tint.wall]: 'siding', [gray]: 'metal-seam', [club.plank]: 'wood', [club.white]: 'metal' })
  const [r, w, eave, tip] = [2.35, 1.95, 2.94, 4]
  for (let i = 0; i < 4; i++) {
    const c = (j: number, k: number): XY => [k * [-1, 1, 1, -1][j % 4], k * [-1, -1, 1, 1][j % 4]]
    t.quad(gray, [...c(i, r), eave], [...c(i + 1, r), eave], [0, 0, tip])
    t.quad(shaded(gray, -0.2), [...c(i, r), eave - 0.12], [...c(i + 1, r), eave - 0.12], [...c(i + 1, r), eave], [...c(i, r), eave])
    cap(t, shaded(gray, 0.15), [...c(i, r), eave], [0, 0, tip], 0.05)
    const hole: Hole = i === 1 ? { m: 2, z: 0.35, wide: 0.95, high: 2.1, deep: 0.08 } : { m: 1.95, z: 1.2, wide: 2.3, high: 1.15, deep: 0.08 }
    const s = wall(t, tint.wall, c(i, w), c(i + 1, w), 0, eave, [hole])
    if (i === 1) doors(s, hole.m, hole.z, hole.wide, hole.high, -0.07, { kind: 'glass', leaf: club.white, frame: club.white })
    else pane(s, hole.m, hole.z, hole.wide, hole.high, -0.07, { frame: club.white, border: 0.07, leaves: 3, tone: panes.room, sky: 0.3 })
  }
  t.slab(club.plank, [[1.95, -1], [3.35, -1], [3.35, 1], [1.95, 1]], 0, 0.33)
  rail(t, club.white, [[2, 1, 0.33], [3.3, 1, 0.33]], { post: 1.3 })
  rail(t, club.white, [[2, -1, 0.33], [3.3, -1, 0.33]], { post: 1.3 })
  // On the grass round it, in a frame that lies with the map.
  const lawns = open(model, id, turned(602.8, 1551.9, 0), 'Tables on the point', seen('Six picnic tables and a low white platform, seen in the aerial.', 'interpreted'), { [club.plank]: 'wood', [club.white]: 'metal' })
  for (const [x, z] of [[598.4, 1548], [605.9, 1548.1], [612.6, 1548.4], [623.8, 1550.2], [606.4, 1559.1], [613.4, 1563.7]]) picnic(lawns, club.plank, [x - 602.8, 1551.9 - z], 0, 1.7)
  lawns.slab(shaded(club.white, -0.12), [[15.3, -3.6], [18.5, -3.5], [18.4, 1.2], [15.2, 1.1]], 0.12, 0.62, club.white)
}

// ---- The small flat building by the marina's basin, between the street and the seawall: white parapets, hatches in the
// roof and a hood of barrel tile over the middle of each long side. No source at hand says what it is for.
export const basinHouse = 'osm-522963222'
function drawBasinHouse(model: Model, id: number, tint: Tint) {
  const at = turned(311.45, -871.2, -50.5)
  const felt = '#8d8a83',
    coping = '#f1f0ec',
    clayTile = '#c0a186'
  const t = open(model, id, at, 'Flat house by the basin', seen('Outline, deck, parapet, hatches and tiled hoods from the lidar and the aerial. Doors and wall tone estimated.'), { [tint.wall]: 'stucco', [felt]: 'membrane', [coping]: 'metal', [clayTile]: 'barrel-tile' })
  const [w, d, deck, top] = [7.85, 2.35, 4.2, 4.62]
  const ring: XY[] = [[-w, -d], [w, -d], [w, d], [-w, d]]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4],
      long = i % 2 ? 2 * d : 2 * w
    const holes: Hole[] = i === 0 ? [{ m: 4, z: 0.05, wide: 1.8, high: 2.2, deep: 0.1 }, { m: 11.5, z: 0.05, wide: 1, high: 2.2, deep: 0.1 }] : i === 2 ? [{ m: 3.2, z: 2.3, wide: 1.4, high: 0.7, deep: 0.1 }, { m: 12.4, z: 2.3, wide: 1.4, high: 0.7, deep: 0.1 }] : []
    const s = wall(t, tint.wall, p, q, 0, top, holes)
    for (const h of holes) h.high > 1 ? doors(s, h.m, h.z, h.wide, h.high, -0.09, { kind: 'slab', leaf: tint.trim, frame: shaded(tint.trim, -0.15), leaves: h.wide > 1.5 ? 2 : 1 }) : pane(s, h.m, h.z, h.wide, h.high, -0.09, { frame: shaded(tint.trim, -0.2), border: 0.05, leaves: 1, rows: 4, tone: '#8f928e' })
    // The hood over the middle of each long side, its ends run up into a low gable over the parapet.
    if (i % 2) return
    const m = long / 2
    t.quad(clayTile, s.at(m - 2.7, top - 0.1, 0.75), s.at(m, top + 0.2, 0.75), s.at(m, top + 1, -0.35), s.at(m - 2.7, top + 0.15, -0.35))
    t.quad(clayTile, s.at(m, top + 0.2, 0.75), s.at(m + 2.7, top - 0.1, 0.75), s.at(m + 2.7, top + 0.15, -0.35), s.at(m, top + 1, -0.35))
    for (const k of [-1, 1]) {
      t.quad(shaded(clayTile, -0.35), s.at(m + k * 2.7, top - 0.18, 0.75), s.at(m, top + 0.12, 0.75), s.at(m, top + 0.2, 0.75), s.at(m + k * 2.7, top - 0.1, 0.75))
      t.quad(tint.wall, s.at(m + k * 2.6, top, -0.34), s.at(m, top, -0.34), s.at(m, top + 0.96, -0.34), s.at(m + k * 2.6, top + 0.14, -0.34))
      s.block(coping, m + k * 2.3 - 0.12, m + k * 2.3 + 0.12, top - 0.75, top - 0.25, 0.5)
    }
  })
  level(t, felt, ring, deck)
  parapet(t, ring, deck, top, coping, coping, 0.22, false)
  for (const [u, v, a, b] of [[-3.9, 0.3, 1, 0.9], [-0.9, -0.3, 1.3, 0.9], [-1.4, 1.2, 0.7, 0.6], [2, -0.6, 1.4, 0.9], [4.9, 0.4, 1, 0.9]]) t.box('#d3d4cf', u, v, deck, a, b, 0.32)
}

// ---- The Roy Jenkins Pool of 1929: a deck on walls, 3.3 m over the street, with two basins in it. At its front a wall
// with an arched gate stands between two open towers, and an open pavilion closes the other end. It is a landmark of the
// map (pool.ts), so it is drawn from here whole and not as an ordinary building: `poolToday` below.
export const poolDecks = ['lid--199-001', 'lid--206+015']
export const poolWays = { pavilion: 775139314, south: 775139316, north: 775139317, main: 775139318, play: 775139319 }
const lido = {
  wall: '#ece3cb',
  trim: '#e2d8bf',
  coping: '#f0e9d9',
  deck: '#eae1d0',
  tile: '#b8937d',
  beam: '#6d5140',
  // Midway between the County's photograph, where the water is pale, and the federal one a month later, where it is turquoise.
  water: '#84cbd3',
  shoal: '#b4d8de',
  deep: '#468a9a',
  edge: '#4d7787',
  line: '#3d7d8c',
  rim: '#e6d3bf',
  band: '#6f959b',
  iron: '#4b4f50',
  steel: '#d5dad9',
  white: '#f2f1ec',
  roof: '#c9cdc8',
  stair: '#b7a591',
  brick: '#ccb399',
  joint: '#8e6f58',
  room: '#3b3a37',
  soil: '#b09a80',
  salmon: '#eab79d',
  cover: '#3f6fa6',
  lounge: '#cdbfa9',
  shed: '#a9adab',
  pit: '#362b2a',
  tank: '#8d9793',
  hut: '#dbd8cc',
}
const lidoOf: Record<string, Finish> = {
  [lido.wall]: 'stucco', [lido.trim]: 'stucco', [lido.coping]: 'concrete', [lido.deck]: 'concrete', [lido.tile]: 'barrel-tile', [lido.beam]: 'wood', [lido.water]: 'pool', [lido.shoal]: 'pool', [lido.line]: 'pool',
  [lido.rim]: 'concrete', [lido.iron]: 'metal', [lido.steel]: 'metal', [lido.white]: 'metal', [lido.roof]: 'membrane', [lido.stair]: 'concrete', [lido.brick]: 'paver', [lido.shed]: 'metal-seam', [lido.soil]: 'gravel',
}
/**
 * The crown and the pan of a row of tile, by the way a slope looks. In the aerial those toward the front and the alley are pale and
 * nearly even, and on the two behind the ridge the pans are brown lines.
 */
const clayOf: Record<'front' | 'street' | 'far' | 'alley', [string, string]> = { front: ['#d8bfa4', '#c6a98c'], alley: ['#d6bca2', '#b89a80'], street: ['#d0ad92', '#8c6b56'], far: ['#cca88c', '#86654f'] }
for (const rows of Object.values(clayOf)) for (const tone of rows) lidoOf[tone] = 'metal'
/** A tiled roof over four posts or piers, with the ends of its rafters under the eave. `top` is its peak, or its ridge along the first side of the ring. */
function belfry(t: Tools, ring: XY[], eave: number, top: number, over: number, pace = 0.42) {
  const under = grown(ring, 0.02),
    lip = grown(ring, over - 0.06),
    corner = grown(ring, over).map((p): V => [...p, eave])
  // Four slopes to a peak, or to a ridge along the first side, each in the tones it has in the aerial: rows as fine as a hand is long.
  const [a, b] = corner
  const [long, wide] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(corner[2][0] - b[0], corner[2][1] - b[1])]
  const inward = (p: V, q: V, other: V): V => {
    // From the middle of a short side half as far in as the roof is wide.
    const [m, k]: XY[] = [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [(other[0] - p[0]) / long, (other[1] - p[1]) / long]]
    return [m[0] + (k[0] * wide) / 2, m[1] + (k[1] * wide) / 2, top]
  }
  const peaks = [inward(a, corner[3], b), inward(b, corner[2], a)]
  corner.forEach((p, i) => {
    const q = corner[(i + 1) % 4]
    // Which way the slope looks along the pool: toward the front, the street, the far end or the alley.
    const way = Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? (q[1] > p[1] ? 'front' : 'far') : q[0] < p[0] ? 'street' : 'alley'
    const head = long - wide < 0.01 ? [peaks[0]] : i === 0 ? [peaks[1], peaks[0]] : i === 1 ? [peaks[1]] : i === 2 ? [peaks[0], peaks[1]] : [peaks[0]]
    ribbed(t, clayOf[way], p, q, head)
    t.quad(shaded(lido.tile, -0.3), [p[0], p[1], eave - 0.07], [q[0], q[1], eave - 0.07], q, p)
    cap(t, clayOf[way][0], p, peaks[long - wide < 0.01 ? 0 : i === 0 || i === 3 ? 0 : 1], 0.09)
  })
  if (long - wide > 0.01) cap(t, clayOf.front[1], peaks[0], peaks[1], 0.1)
  hoop(t, lido.beam, grown(ring, over - 0.02), eave - 0.05, under, eave - 0.05)
  under.forEach((a, i) => {
    const [b, c, d] = [under[(i + 1) % 4], lip[i], lip[(i + 1) % 4]]
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / pace)
    for (let k = 0; k <= n; k++) {
      const [p, q]: XY[] = [[a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], [c[0] + ((d[0] - c[0]) * k) / n, c[1] + ((d[1] - c[1]) * k) / n]]
      t.quad(lido.beam, [...p, eave - 0.18], [...q, eave - 0.16], [...q, eave - 0.05], [...p, eave - 0.05])
    }
  })
}
/** The two basins as they lie in the deck, counter-clockwise from above. */
const basins: { main: XY[]; play: XY[] } = {
  main: [[-6.4, -7.6], [-2.1, -7.6], [-2.1, -6.7], [1.6, -6.7], [2.4, -6.1], [16, -6.1], [16.8, -5.7], [17.2, -4.9], [17.2, 4.9], [16.8, 5.7], [16, 6.1], [2.4, 6.1], [1.6, 6.7], [-2.1, 6.9], [-2.1, 7.6], [-6.4, 7.6]],
  play: [[-20.7, -4.3], [-16.25, -4.3], [-16.25, -5.8], [-10, -5.8], [-9.55, -5.65], [-9.3, -5.4], [-9.2, -5], [-9.2, 5.8], [-9.3, 6.2], [-9.55, 6.45], [-10, 6.6], [-15, 6.6], [-15.55, 6.45], [-15.95, 6.1], [-16.15, 5.6], [-16.25, 5], [-20.7, 5]],
}
/** What lies of a ring between two distances along its first axis. */
const between = (ring: XY[], u0: number, u1: number): XY[] => {
  const cut = (r: XY[], u: number, k: 1 | -1) =>
    r.flatMap((a, i): XY[] => {
      const b = r[(i + 1) % r.length]
      const on = (a[0] - u) * k >= 0
      const cross: XY[] = (a[0] - u) * (b[0] - u) < 0 ? [[u, a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0])]] : []
      return on ? [a, ...cross] : cross
    })
  return cut(cut(ring, u0, 1), u1, -1)
}
export function drawPool(model: Model) {
  const at = turned(324, -806.9, -39)
  const [deck, high, thick] = [3.3, 4.5, 0.45]
  const [west, east, front] = [-24.3, 25.95, 25.4]
  const [south, north] = [-12.3, 12.45]
  const shade = shaded(lido.wall, -0.12)

  // The deck with its two basins and its two stairs cut out of it.
  const floor = open(model, poolWays.main, at, 'Roy Jenkins Pool • deck', seen('Level and outline read off the lidar, the basins off the aerial and OpenStreetMap.'), lidoOf)
  const wells = [-1, 1].map((k): XY[] => [[20.05, k * 2.5], [21.85, k * 2.5], [21.85, k * 8.1], [20.05, k * 8.1]])
  const kerb = { main: grown(basins.main, 0.34), play: grown(basins.play, 0.34) }
  level(floor, lido.deck, [[west + 0.3, south + 0.3], [front, south + 0.3], [front, north - 0.3], [west + 0.3, north - 0.3]], deck, [kerb.main, kerb.play, ...wells])
  const basin = (id: number, name: string, ring: XY[], kerb_: XY[], water: string) => {
    const t = open(model, id, at, name, seen('Outline from the aerial and OpenStreetMap; its water was let out of the lidar, its rim was not.'), lidoOf)
    hoop(t, shaded(lido.rim, -0.12), kerb_, deck, kerb_, deck + 0.12)
    hoop(t, lido.rim, kerb_, deck + 0.12, ring, deck + 0.12)
    hoop(t, lido.band, ring, deck + 0.12, ring, deck - 0.12)
    level(t, water, ring, deck - 0.1)
    return t
  }
  const lap = basin(poolWays.main, 'Roy Jenkins Pool • swimming pool', basins.main, kerb.main, lido.water)
  const over = deck - 0.085
  // The floor falls toward the front, and the water grows darker with it: hardly at first, then all at once under the far wall.
  const depth = (u: number) => (u < 14.6 ? mingled(shaded(lido.water, 0.16), mingled(lido.water, lido.deep, 0.42), Math.max(0, (u + 4) / 18.6) ** 1.5) : mingled(lido.water, lido.deep, 0.42 + 0.58 * Math.min(1, (u - 14.6) / 1.5)))
  const slices = [-6.4, -3, 0, 2, 4, 6, 8, 9.5, 11, 12.2, 13.4, 14.6, 15, 15.4, 15.8, 16.2, 17.2]
  slices.slice(1).forEach((u, i) => {
    const tone = depth((slices[i] + u) / 2)
    lap.part.finish = { ...lap.part.finish, [tone]: 'pool' }
    level(lap, tone, between(basins.main, slices[i], u), deck - 0.094)
  })
  // The band of shade under the edge of the front and of the south side.
  level(lap, lido.edge, [[2.4, -6.1], [16, -6.1], [16.8, -5.7], [17.2, -4.9], [17.2, 4.9], [16.85, 5.6], [16.75, 4.9], [16.75, -4.6], [16.4, -5.4], [15.7, -5.72], [2.4, -5.72]], deck - 0.09)
  // Five dark lines with a bar at each end, the lines of floats between them, and a block to start from at the head of each.
  for (const v of [4.1, 2.04, -0.1, -2.2, -4.3]) {
    lap.line(lido.line, -3.8, v, 15.6, v, 0.26, over)
    for (const u of [-3.8, 15.6]) lap.line(lido.line, u, v - 0.5, u, v + 0.5, 0.26, over + 0.004)
    lap.box(lido.white, 17.95, v, deck + 0.12, 0.5, 0.45, 0.45)
    lap.box(lido.white, 17.9, v, deck + 0.57, 0.62, 0.55, 0.1)
  }
  for (const v of [1, -1.15, -3.3]) for (let k = 0; k < 13; k++) lap.line(k % 2 ? lido.white : lido.rim, -5.9 + 1.75 * k, v, -5.9 + 1.75 * (k + 1), v, 0.13, over + 0.012)
  // The wide steps down into the shallow end.
  for (let k = 0; k < 4; k++) lap.line(shaded(lido.rim, 0.05), -6.3, -7.2 + 0.42 * k, -2.3 + 0.15 * k, -7.2 + 0.42 * k, 0.09, over)
  // Ladders with bent rails at both sides of the deep end and of the middle.
  for (const [u, v] of [[14.6, 1], [14.6, -1], [3.2, 1]] as XY[])
    for (const k of [0, 0.5]) {
      const line: V[] = [[u + k, v * 6.7, deck + 0.1], [u + k, v * 6.55, deck + 0.9], [u + k, v * 6, deck + 0.95], [u + k, v * 5.8, deck - 0.1]]
      line.slice(1).forEach((q, i) => lap.rod(lido.steel, line[i], q, 0.028, 0.028, 4))
    }
  const wade = basin(poolWays.play, 'Roy Jenkins Pool • play pool', basins.play, kerb.play, lido.shoal)
  // The west part is shallower still, a line of small floats marks where it ends, and shade lies under the edge toward the lap pool.
  level(wade, shaded(lido.shoal, 0.3), [[-20.7, -4.3], [-16.3, -4.3], [-16.3, 5], [-20.7, 5]], over - 0.006)
  level(wade, lido.edge, [[-9.65, -5.55], [-9.3, -5.4], [-9.2, -5], [-9.2, 5.8], [-9.3, 6.2], [-9.7, 6]], over)
  level(wade, mingled(lido.shoal, lido.edge, 0.55), [[-16.25, -5.8], [-10, -5.8], [-9.7, -5.62], [-16.25, -5.58]], over)
  for (const v of [-3.2, -1.8, -0.6, 0.5, 1.6, 3, 4.2]) wade.box(lido.white, -16.3, v, over - 0.03, 0.13, 0.13, 0.09)
  // Round steps in the two corners toward the lap pool, each a pale quarter ring with a dark edge.
  for (const [cv, from] of [[6.5, 180], [-5.7, 90]] as [number, number][])
    [1.5, 1.05, 0.6].forEach((r, i) => {
      level(wade, shaded(lido.shoal, 0.25 + 0.2 * i), [[-9.27, cv], ...arc([-9.27, cv], r, from, from + 90, 7)], over + 0.008 + 0.006 * i)
      arc([-9.27, cv], r, from, from + 90, 7).forEach((p, j, all) => j && wade.line(lido.band, ...all[j - 1], ...p, 0.07, over + 0.012 + 0.006 * i))
    })
  // A sprinkler with six arms, a slim pole with a narrow loop for its head, and a hoop to run through: the shadows in the aerial draw all three.
  const jet = (u: number, v: number) => wade.rod(lido.steel, [u, v, deck - 0.1], [u, v, deck + 1.9], 0.07, 0.05, 6)
  jet(-12.7, 2.35)
  for (let i = 0; i < 6; i++) {
    const [p, q] = [arc([-12.7, 2.35], 0.62, i * 60, i * 60, 1)[0], arc([-12.7, 2.35], 1.15, i * 60, i * 60, 1)[0]]
    wade.rod(lido.steel, [-12.7, 2.35, deck + 1.85], [...p, deck + 2.02], 0.035, 0.05, 4)
    wade.rod(lido.steel, [...p, deck + 2.02], [...q, deck + 1.78], 0.09, 0.03, 4)
  }
  const lean = (h: number): [number, number] => [-12.7 - 0.1 * h, -2.35 + 0.06 * h]
  wade.rod(lido.salmon, [...lean(0), deck - 0.1], [...lean(1.75), deck + 1.65], 0.06, 0.045, 6)
  const loop = [[0, 1.7], [0.13, 1.95], [0.15, 2.2], [0.08, 2.4], [0, 2.45], [-0.08, 2.4], [-0.15, 2.2], [-0.13, 1.95], [0, 1.7]].map(([d, h]): V => [lean(h)[0], lean(h)[1] + d, deck + h - 0.1])
  loop.slice(1).forEach((q, i) => wade.rod(lido.salmon, loop[i], q, 0.035, 0.035, 4))
  const ring = arc([2, deck - 0.1], 1.02, 0, 180, 9)
  ring.slice(1).forEach(([v, h], i) => wade.rod(lido.steel, [-18.5, ring[i][0], deck - 0.1 + (ring[i][1] - deck + 0.1) * 1.55], [-18.5, v, deck - 0.1 + (h - deck + 0.1) * 1.55], 0.05, 0.05, 5))

  // The walls under the deck, with the solid parapet that stands on them and a pier at every lamp.
  const walls = open(model, poolWays.main, at, 'Roy Jenkins Pool • walls', seen('Walls, parapet and piers read off the lidar. No photograph shows their color today, so it is the usual one of their age. The small barred windows are estimated.', 'interpreted'), lidoOf)
  const lamps = { north: [-17.4, -12.5, -1.2, 15, 20], south: [-17.6, -12.6, -1.4, 3.7, 14.8, 19.8] }
  const flank = (a: XY, b: XY, holes: Hole[] = []) => {
    const s = wall(walls, lido.wall, a, b, 0, high - 0.1, holes)
    for (const h of holes) {
      s.pane(lido.room, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, -0.2)
      for (let k = 1; k < 5; k++) s.pane(lido.iron, h.m - h.wide / 2 + (h.wide * k) / 5 - 0.015, h.m - h.wide / 2 + (h.wide * k) / 5 + 0.015, h.z, h.z + h.high, -0.06)
    }
    s.block(lido.trim, 0, s.long, 0, 0.35, 0.05)
    s.block(lido.trim, 0, s.long, deck - 0.12, deck, 0.05)
    s.block(lido.coping, 0, s.long, high - 0.1, high, 0.05, -thick - 0.05)
    s.pane(shade, 0, s.long, deck, high - 0.1, -thick)
    s.pane(lido.coping, 0, s.long, high - 0.1, high, -thick - 0.05)
    for (const m of [0, s.long]) walls.quad(lido.wall, s.at(m, 0), s.at(m, high - 0.1), s.at(m, high - 0.1, -thick), s.at(m, 0, -thick))
    return s
  }
  const vents = (from: number, long: number, posts: number[], sign: number): Hole[] => {
    const all: Hole[] = []
    for (let m = 2.4; m < long - 2; m += 3.6) if (!posts.some((u) => Math.abs((u - from) * sign - m) < 0.75)) all.push({ m, z: 1.75, wide: 0.9, high: 0.6, deep: 0.2 })
    return all
  }
  flank([west, south], [24.8, south], vents(west, 49.1, lamps.south, 1))
  flank([24.6, north], [west, north], vents(24.6, 48.9, lamps.north, -1))
  flank([west, north], [west, 8.3])
  flank([west, -7.6], [west, south])
  const lights = open(model, poolWays.main, at, 'Roy Jenkins Pool • lamps', seen('Eleven poles on the piers of the parapet, 9.6 m high, in the lidar; the shape of the lamps is estimated.'), lidoOf)
  for (const [line, v, k] of [[lamps.north, north - 0.2, -1], [lamps.south, south + 0.2, 1]] as [number[], number, number][])
    for (const u of line) {
      walls.box(lido.wall, u, v, 0, 0.6, 0.8, high + 0.05)
      walls.box(lido.coping, u, v, high + 0.05, 0.7, 0.9, 0.09)
      lights.rod(lido.steel, [u, v, high], [u, v, 9.4], 0.09, 0.055, 6)
      lights.rod(lido.steel, [u - 0.55, v, 9.25], [u + 0.55, v, 9.25], 0.035, 0.035, 4)
      for (const d of [-0.42, 0.42]) {
        lights.quad(lido.white, [u + d - 0.24, v + k * 0.2, 9.1], [u + d + 0.24, v + k * 0.2, 9.1], [u + d + 0.24, v + k * 0.32, 9.55], [u + d - 0.24, v + k * 0.32, 9.55])
        lights.quad(lido.iron, [u + d - 0.24, v, 9.15], [u + d + 0.24, v, 9.15], [u + d + 0.24, v + k * 0.32, 9.57], [u + d - 0.24, v + k * 0.32, 9.57])
      }
    }

  // The front: the wall with its low arch, the scored joints over it, and two rows of square holes on either side, whose light still falls on the deck.
  const face = open(model, poolWays.north, at, 'Roy Jenkins Pool • front wall', { source: 'hcplc-4606, hcplc-4617, USGS lidar 2025, County aerial 2023', date: '2025-01', confidence: 'interpreted', basis: 'The arch, the poles and the height of the wall are in the lidar, the holes of the parapet in the shadow they cast; their pattern, the joints and the small windows as photographed in 1930 and 1932.' }, lidoOf)
  const [from, to] = [-8.2, 7.9]
  const mid = -from - 0.1
  const squares: Hole[] = [-7.1, -4.55, 4.55, 7.1].flatMap((v) => (Math.abs(v) > 7 ? [-0.4, 0, 0.4] : [-0.6, -0.2, 0.2, 0.6]).flatMap((d) => [3.62, 3.99].map((z) => ({ m: mid + v + d - (Math.abs(v) > 7 ? Math.sign(v) * 0.35 : 0), z, wide: 0.27, high: 0.25, deep: east - front }))))
  const gate: Hole = { m: mid, z: 0, wide: 3.4, high: 2.4, arch: 0.34, deep: 0.6 }
  const small: Hole[] = [-6.9, -4.6, 4.6, 6.9].map((v) => ({ m: mid + v, z: 2.35, wide: 0.42, high: 0.55, deep: 0.25 }))
  const f = wall(face, lido.wall, [east, from], [east, to], 0, high - 0.27, [gate, ...squares, ...small])
  const back = wall(face, shade, [front, to], [front, from], deck, high - 0.27, squares.map((h) => ({ ...h, m: f.long - h.m, deep: 0.002 })))
  f.block(lido.coping, 0, f.long, high - 0.27, high - 0.17, 0.06, front - east - 0.06)
  back.pane(lido.coping, 0, back.long, high - 0.27, high - 0.17, 0.06)
  f.block(lido.trim, 0, mid - 2.35, deck - 0.05, deck + 0.05, 0.04)
  f.block(lido.trim, mid + 2.35, f.long, deck - 0.05, deck + 0.05, 0.04)
  for (const h of small) {
    f.pane(lido.room, h.m - 0.21, h.m + 0.21, h.z, h.z + h.high, -0.25)
    for (const d of [-0.1, 0, 0.1]) f.pane(lido.iron, h.m + d - 0.014, h.m + d + 0.014, h.z, h.z + h.high, -0.05)
  }
  // Joints scored in the stucco: a frame round the gate, and the stones of a flat arch leaning over it.
  const joint = shaded(lido.wall, -0.2)
  for (const m of [mid - 2.35, mid + 2.35]) f.pane(joint, m - 0.02, m + 0.02, 0.1, high - 0.27, 0.012)
  for (const [low_, up] of [[-1.35, -1.75], [-0.8, -1], [-0.27, -0.3], [0.27, 0.3], [0.8, 1], [1.35, 1.75]]) {
    const z = 2.4 + 0.34 * Math.sqrt(1 - (low_ / 1.7) ** 2) + 0.03
    face.quad(joint, f.at(mid + low_ - 0.02, z, 0.012), f.at(mid + low_ + 0.02, z, 0.012), f.at(mid + up + 0.02, 3.95, 0.012), f.at(mid + up - 0.02, 3.95, 0.012))
  }
  // The hall behind the gate, under the deck, with pale brick underfoot that runs out between the garden walls. It is flat: the lidar of 2025 has the street's own level there. The light of the two stairs falls in at its back.
  level(face, lido.brick, [[19.95, -2.6], [25.9, -2.6], [25.9, 2.6], [19.95, 2.6]], 0.06)
  // Before the gate, between the garden walls, lies a mottled orange-brown pavement like broken flagstones, half of it darker in the
  // aerial, and the concrete of the walk begins beyond it. It may look like a small roof from above: the lidar has the bare ground there.
  level(face, lido.joint, [[25.9, -2.45], [27.5, -2.25], [27.5, 1.95], [25.9, 1.95]], 0.05)
  const flags = [9, 3]
  const knot = (i: number, j: number): XY => {
    const inner = (n: number, m: number) => (n && n < m ? 1 : 0)
    const seed = i * 7 + j * 3
    return [25.92 + (1.56 * j) / flags[1] + 0.13 * (roll(seed, 1) - 0.5) * 2 * inner(j, flags[1]), -2.35 + (4.28 * i) / flags[0] + 0.14 * (roll(seed, 2) - 0.5) * 2 * inner(i, flags[0])]
  }
  for (let i = 0; i < flags[0]; i++)
    for (let j = 0; j < flags[1]; j++) {
      const stone = grown([knot(i, j), knot(i, j + 1), knot(i + 1, j + 1), knot(i + 1, j)], -0.022)
      const tone = ['#c39a78', '#d2ae88', '#b68a68', '#caa27c'][Math.floor(roll(i * 5 + j, 3) * 4)]
      level(face, i < 4 ? shaded(tone, -0.26) : tone, stone, 0.066)
    }
  for (const k of [-1, 1]) face.quad(shade, [front, k * 2.4 - 0.1, 0], [21.85, k * 2.6, 0], [21.85, k * 2.6, deck], [front, k * 2.4 - 0.1, deck])
  face.quad(shaded(lido.wall, -0.2), [19.95, -2.6, 0], [19.95, 2.6, 0], [19.95, 2.6, deck], [19.95, -2.6, deck])
  face.quad(shaded(lido.wall, -0.3), [front, -2.6, 2.95], [19.95, -2.6, 2.95], [19.95, 2.6, 2.95], [front, 2.6, 2.95])
  // Iron gates, folded back against the walls of the hall.
  for (const k of [-1, 1]) rail(face, lido.iron, [[east - 0.7, k * 1.72 - 0.1, 0.08], [east - 2.3, k * 2.1 - 0.1, 0.08]], { high: 2.2, rows: [0.45], post: 1.7, pace: 0.16, r: 0.022 })
  // Two poles for flags on the wall beside the gate.
  for (const v of [-3.1, 2.9]) {
    face.box(lido.trim, east - 0.12, v, 3.05, 0.7, 0.28, 0.2)
    face.rod(lido.white, [east + 0.12, v, 3.2], [east + 0.12, v, 10.2], 0.06, 0.035, 6)
    face.rod(lido.white, [east + 0.12, v, 10.2], [east + 0.12, v, 10.34], 0.08, 0.02, 6)
  }
  // The garden walls that fall in three steps from each tower toward the gate, with the beds behind them.
  for (const k of [-1, 1]) {
    const y = (v: number) => k * v - 0.1
    for (const [a, b, top] of [[5.5, 7.9, 2.8], [3.75, 5.5, 2.25], [2.15, 3.75, 1.55]]) {
      face.slab(lido.wall, k > 0 ? [[27.3, y(a)], [27.6, y(a)], [27.6, y(b)], [27.3, y(b)]] : [[27.3, y(b)], [27.6, y(b)], [27.6, y(a)], [27.3, y(a)]], 0, top - 0.07)
      face.slab(lido.coping, k > 0 ? [[27.25, y(a) - 0.04], [27.66, y(a) - 0.04], [27.66, y(b)], [27.25, y(b)]] : [[27.25, y(b)], [27.66, y(b)], [27.66, y(a) + 0.04], [27.25, y(a) + 0.04]], top - 0.07, top)
      // Between one bed and the next only a thin edge, which hardly shows from above.
      const end = a === 2.15
      face.slab(lido.wall, k > 0 ? [[east, y(a)], [27.3, y(a)], [27.3, y(a) + (end ? 0.25 : 0.1)], [east, y(a) + (end ? 0.25 : 0.1)]] : [[east, y(a) - (end ? 0.25 : 0.1)], [27.3, y(a) - (end ? 0.25 : 0.1)], [27.3, y(a)], [east, y(a)]], 0, top - (end ? 0 : 0.26), end ? lido.coping : lido.soil)
      // Low growth in it, in two rows, up to the coping.
      for (const [row, from_] of [[26.38, 0.22], [26.92, 0.4]])
        for (let g = a + from_; g < b - 0.12; g += 0.36) {
          const seed = Math.round(g * 40 + row * 9) + (k > 0 ? 0 : 7)
          lump(face, seed, row + 0.1 * roll(seed, 1), y(g), top - 0.1 + 0.14 * roll(seed, 2), 0.24, ['#7f8658', '#9a9561', '#8a7f56'][Math.floor(roll(seed, 3) * 3)])
        }
      level(face, lido.soil, [[east, y(a)], [27.3, y(a)], [27.3, y(b)], [east, y(b)]], top - 0.3)
    }
  }

  // The towers: closed below but for two narrow windows, open above between four broad piers.
  for (const [id, v, name] of [[poolWays.north, 9.7, 'north'], [poolWays.south, -10.1, 'south']] as [number, number, string][]) {
    const t = open(model, id, at, `Roy Jenkins Pool • ${name} tower`, { source: 'hcplc-4606, hcplc-4617, USGS lidar 2025, County aerial 2023', date: '2025-01', confidence: 'interpreted', basis: 'Roof, eave and floor from the lidar, the tiles from the aerial. Openings and windows as photographed in 1930 and 1932.' }, lidoOf)
    const [r, u, eave] = [1.88, 26.7, 5.82]
    const box: XY[] = [[u - r, v - r], [u + r, v - r], [u + r, v + r], [u - r, v + r]]
    box.forEach((p, i) => {
      const q = box[(i + 1) % 4]
      // The side toward the pool is open down to the deck, for that is the way in.
      const inner = i === 3
      const look: Hole = { m: r, z: inner ? deck : 4.35, wide: 1.9, high: inner ? 2.3 : 1.25, deep: 0.42 }
      const slits: Hole[] = i === 1 ? [-0.82, 0.82].map((d) => ({ m: r + d, z: 1.4, wide: 0.5, high: 1.1, deep: 0.25 })) : i === (v > 0 ? 0 : 2) ? [{ m: i ? 0.55 : 2 * r - 0.55, z: 1.4, wide: 0.5, high: 1.1, deep: 0.25 }] : []
      const s = wall(t, lido.wall, p, q, inner ? deck : 0, eave - 0.1, [look, ...slits])
      for (const h of slits) {
        s.pane(lido.room, h.m - 0.25, h.m + 0.25, h.z, h.z + h.high, -0.25)
        for (const d of [-0.12, 0, 0.12]) s.pane(lido.beam, h.m + d - 0.02, h.m + d + 0.02, h.z, h.z + h.high, -0.05)
      }
      if (!inner) s.block(lido.trim, 0, s.long, 0, 0.35, 0.05)
      if (!inner) s.block(lido.coping, r - 1.05, r + 1.05, 4.27, 4.35, 0.07, -0.42)
      // The inner face of the piers and of the sill, and the beam over the opening.
      const [l, e] = [0.42, s.long - 0.42]
      s.pane(shade, l, r - 0.95, deck, eave - 0.1, -0.42)
      s.pane(shade, r + 0.95, e, deck, eave - 0.1, -0.42)
      if (!inner) s.pane(shade, r - 0.95, r + 0.95, deck, 4.35, -0.42)
      s.pane(lido.beam, r - 1.05, r + 1.05, eave - 0.26, eave - 0.1, 0.01)
    })
    level(t, lido.deck, box, deck + 0.01)
    level(t, shaded(lido.beam, -0.2), box, eave - 0.06)
    belfry(t, box, eave, 6.8, 0.44)
  }

  // The pavilion at the far end: a long tiled roof on turned posts between two solid ends, open to the pool.
  const loggia = open(model, poolWays.pavilion, at, 'Roy Jenkins Pool • pavilion', { source: 'hcplc-17296, USGS lidar 2025, County aerial 2023', date: '2025-01', confidence: 'interpreted', basis: 'Roof and floor from the lidar, the tiles from the aerial. Posts, benches and the open back as photographed about 1930.' }, lidoOf)
  const [v0, v1, u0, u1, plate] = [-7.35, 8.3, -27.85, -23.85, 6.05]
  const stand = deck + 0.18
  const hall: XY[] = [[u1, v0], [u1, v1], [u0, v1], [u0, v0]]
  level(loggia, lido.deck, hall, stand)
  const lip = new Side(loggia, [u1, v0], [u1, v1])
  lip.pane(lido.trim, 0, lip.long, deck, stand, 0)
  const rear = wall(loggia, lido.wall, [u0, v1], [u0, v0], 0, stand + 1.05, vents(0, v1 - v0, [], 1))
  for (const h of vents(0, v1 - v0, [], 1)) rear.pane(lido.room, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, -0.2)
  rear.block(lido.trim, 0, rear.long, 0, 0.35, 0.05)
  rear.block(lido.coping, 0, rear.long, stand + 1.05, stand + 1.15, 0.05, -0.35)
  rear.pane(shade, 0, rear.long, stand, stand + 1.05, -0.3)
  for (const [a, b, k] of [[v0, v0 + 1.5, 0], [v1 - 1.5, v1, 1]] as [number, number, number][]) {
    // The solid ends stand forward a pier's width, front and back.
    loggia.slab(lido.wall, [[u0, k ? v1 - 0.4 : v0], [u1, k ? v1 - 0.4 : v0], [u1, k ? v1 : v0 + 0.4], [u0, k ? v1 : v0 + 0.4]], 0, plate)
    for (const u of [u0, u1 - 0.4]) loggia.slab(lido.wall, [[u, a], [u + 0.4, a], [u + 0.4, b], [u, b]], u === u0 ? 0 : deck, plate)
  }
  for (const u of [u0 + 0.2, u1 - 0.2]) {
    loggia.box(lido.beam, u, (v0 + v1) / 2, plate - 0.26, 0.24, v1 - v0 - 2.9, 0.26)
    for (let k = 1; k <= 5; k++) {
      const v = v0 + 1.5 + ((v1 - v0 - 3) * k) / 6
      loggia.rod(lido.beam, [u, v, stand], [u, v, plate - 0.26], 0.1, 0.085, 6)
      loggia.box(lido.beam, u, v, stand, 0.26, 0.26, 0.22)
      loggia.box(lido.beam, u, v, plate - 0.42, 0.2, 0.95, 0.16)
    }
  }
  for (const v of [-4.4, -1.1, 2.1, 5.3]) bench(loggia, lido.beam, [u0 + 0.8, v], stand, 2.2, true)
  belfry(loggia, hall, 6.15, 7.18, 0.42, 0.6)

  // The two stairs down from the deck to the hall, with a rail round each well and on both sides of the flight.
  const stairs = open(model, poolWays.main, at, 'Roy Jenkins Pool • stairs', seen('Both flights, their wells and the block between them read off the lidar.'), lidoOf)
  for (const k of [-1, 1]) {
    const n = 17,
      tread = 5.6 / n
    for (let i = 0; i < n; i++) {
      const [y, z] = [k * (8.1 - tread * i), deck - (i + 1) * 0.175]
      // Both flights face the same way up, whichever side they are on, so that the light finds the steps of either.
      const [l, r] = k > 0 ? [21.85, 20.05] : [20.05, 21.85]
      // The light falls on the topmost steps alone: from the air each well is a dark brown shaft.
      const lit = Math.max(0, 1 - i / 4.5) ** 1.3
      const [step, riser] = [mingled(lido.pit, shaded(lido.stair, -0.12), 0.12 + 0.88 * lit), mingled(lido.pit, shaded(lido.stair, -0.45), lit)]
      stairs.quad(step, [r, y, z], [r, y - k * tread, z], [l, y - k * tread, z], [l, y, z])
      stairs.quad(riser, [r, y, z], [l, y, z], [l, y, z + 0.175], [r, y, z + 0.175])
      stairs.quad(shaded(step, 0.16 + 0.14 * lit), [r, y - k * (tread - 0.06), z + 0.004], [r, y - k * tread, z + 0.004], [l, y - k * tread, z + 0.004], [l, y - k * (tread - 0.06), z + 0.004])
    }
    // Its walls lie in their own shade, deeper with every step down, and its foot is dark where it opens to the hall.
    const bands: [number, number, string][] = [[0, 1.5, lido.pit], [1.5, 2.4, mingled(lido.pit, lido.wall, 0.12)], [2.4, 2.95, mingled(lido.pit, lido.wall, 0.3)], [2.95, deck, mingled(lido.pit, lido.wall, 0.58)]]
    for (const [z0, z1, tone] of bands) {
      for (const u of [20.05, 21.85]) stairs.quad(tone, [u, k * 2.5, z0], [u, k * 8.1, z0], [u, k * 8.1, z1], [u, k * 2.5, z1])
      if (z0) stairs.quad(tone, [20.05, k * 2.5, z0], [21.85, k * 2.5, z0], [21.85, k * 2.5, z1], [20.05, k * 2.5, z1])
    }
    stairs.quad(lido.pit, [20.05, k * 2.5, 0.14], [21.85, k * 2.5, 0.14], [21.85, k * 3, 0.14], [20.05, k * 3, 0.14])
    // A low curb round the well under its rail.
    const well: V[] = [[19.95, k * 8.1, deck], [19.95, k * 2.4, deck], [21.95, k * 2.4, deck], [21.95, k * 8.1, deck]]
    well.slice(1).forEach((q, i) => stairs.slab(lido.wall, box4([well[i][0], well[i][1]], [q[0], q[1]], 0.18), deck, deck + 0.22, lido.coping))
    rail(stairs, lido.iron, well.map(([u, v, z]): V => [u, v, z + 0.22]), { high: 0.8, rows: [0.5], post: 1.5 })
  }
  // Between them a square block under a flat roof, with a hood over its door. Its place and height suit a lift, which no source names.
  const block: XY[] = [[19.1, -1.65], [22.15, -1.65], [22.15, 1.4], [19.1, 1.4]]
  block.forEach((p, i) => {
    const q = block[(i + 1) % 4]
    const s = wall(stairs, lido.wall, p, q, deck, 7, i === 1 ? [{ m: 1.52, z: deck, wide: 1.3, high: 2.15, deep: 0.14 }] : [])
    s.block(lido.trim, 0, s.long, 6.86, 7.12, 0.07, -0.12)
    if (i !== 1) return
    doors(s, 1.52, deck, 1.3, 2.15, -0.12, { kind: 'slab', leaf: lido.steel, frame: lido.iron, leaves: 2 })
    // The hood is of slats, whose shade lies on the deck in stripes.
    for (let m = 0.25; m < s.long - 0.2; m += 0.36) s.block(lido.white, m, m + 0.16, 5.55, 5.67, 1.25)
    s.block(lido.steel, 0.2, s.long - 0.2, 5.52, 5.6, 1.3, 1.22)
  })
  level(stairs, lido.roof, block, 7.06)

  // Behind the pavilion, in its shade, the works of the pool: a round tank, a pair of square machines side by side and a rack of
  // pipes, behind a low white fence. The aerial of 2022 and the lidar of 2025 have them all; what each of them is for is not known.
  const works = open(model, poolWays.main, at, 'Roy Jenkins Pool • works', seen('The tank, the twin machines, the fence and the pipes are where the lidar and the aerial have them. Their colors were read in the shade.'), { [lido.tank]: 'metal', [lido.steel]: 'metal', [lido.iron]: 'metal', [lido.coping]: 'concrete', [lido.white]: 'wood' })
  works.slab(lido.coping, [[-32.4, -4.85], [-29.1, -4.85], [-29.1, -0.5], [-32.4, -0.5]], 0, 0.16)
  works.rod(lido.tank, [-31.1, -1.7, 0.16], [-31.1, -1.7, 1.55], 0.8, 0.8, 16)
  works.rod(shaded(lido.tank, 0.16), [-31.1, -1.7, 1.55], [-31.1, -1.7, 1.78], 0.8, 0.42, 16)
  works.rod(shaded(lido.tank, -0.2), [-31.1, -1.7, 1.78], [-31.1, -1.7, 1.86], 0.2, 0.2, 8)
  works.box(lido.steel, -30.85, -4.05, 0.16, 1.4, 0.85, 1.55)
  for (const u of [-31.2, -30.5]) {
    works.rod(shaded(lido.steel, 0.2), [u, -4.05, 1.71], [u, -4.05, 1.75], 0.32, 0.32, 10)
    works.rod(lido.iron, [u, -4.05, 1.75], [u, -4.05, 1.77], 0.26, 0.26, 10)
  }
  for (const v of [-0.75, -1.35]) works.rod(lido.steel, [-29.5, v, 0], [-29.5, v, 2.9], 0.09, 0.09, 6)
  works.rod(lido.steel, [-29.5, -1.7, 2.45], [-29.5, -0.5, 2.45], 0.07, 0.07, 6)
  works.rod(lido.steel, [-30.35, -1.7, 1.2], [-29.5, -1.35, 1.2], 0.07, 0.07, 6)
  works.slab(lido.white, [[-32.6, -5.5], [-29.35, -5.5], [-29.35, -5.42], [-32.6, -5.42]], 0.05, 1.66)
  for (let u = -32.6; u <= -29.3; u += 0.81) works.box(lido.white, u, -5.4, 0, 0.1, 0.1, 1.72)

  // Across the alley, at the corner of the apartments with the gray roof, two small buildings stand almost corner to corner under flat
  // off-white roofs, both 2.7 m high by the lidar. No picture shows their walls: plain stucco and a door to the alley are the usual make.
  const alley = open(model, 0, at, 'Alley by the pool • two outbuildings', seen('Outlines, height and roofs read off the lidar and the aerial. Their walls and doors are estimated.', 'interpreted'), { [lido.hut]: 'membrane', [lido.wall]: 'stucco', [lido.steel]: 'metal', [lido.trim]: 'stucco', [lido.shed]: 'metal' })
  for (const [corners, door] of [[[[-15.35, -23.35], [-12.15, -23.8], [-11.5, -18.75], [-14.7, -18.3]], 1.6], [[[-11.15, -22.85], [-7.1, -22.85], [-7.1, -18.1], [-11.15, -18.1]], 2.6]] as [XY[], number][]) {
    corners.forEach((p, i) => {
      const s = wall(alley, lido.wall, p, corners[(i + 1) % 4], -0.2, 2.62, i === 2 ? [{ m: door, z: -0.05, wide: 1.1, high: 2.1, deep: 0.1 }] : [])
      if (i === 2) doors(s, door, -0.05, 1.1, 2.1, -0.09, { kind: 'slab', leaf: lido.shed, frame: lido.trim })
    })
    alley.slab(lido.trim, grown(corners, 0.09), 2.52, 2.7, lido.hut)
  }

  // What stands on the deck.
  const things = open(model, poolWays.main, at, 'Roy Jenkins Pool • on the deck', seen('Shades, loungers, covers and the fenced hatch are where the aerial and the lidar have them.'), { ...lidoOf, [lido.cover]: 'plain' })
  const shadeOver = (u: number, v: number, r: number, z: number, color: string, n: number, pole = true) => {
    const rim = arc([u, v], r, 22, 382, n)
    for (let i = 0; i < n; i++) {
      things.quad(i % 2 ? color : shaded(color, -0.05), [...rim[i], z], [...rim[i + 1], z], [u, v, z + r * 0.32])
      things.quad(shaded(color, -0.12), [...rim[i], z - 0.12], [...rim[i + 1], z - 0.12], [...rim[i + 1], z], [...rim[i], z])
    }
    if (pole) things.rod(lido.white, [u, v, deck], [u, v, z + r * 0.3], 0.04, 0.03, 5)
  }
  shadeOver(-1.6, 8.7, 2.15, deck + 2.35, lido.salmon, 8)
  // The guards' chairs on tall white frames, each under a small shade.
  for (const [u, v, k] of [[-13.9, 8.2, -1], [-13.9, -7.6, 1], [7.4, 7.7, -1], [4.6, -7.7, 1]]) {
    for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) things.rod(lido.white, [u + a * 1.3, v + b * 1.3, deck], [u + a * 0.75, v + b * 0.75, deck + 1.75], 0.03, 0.03, 4)
    for (const h of [0.55, 1.1]) for (const a of [-0.5, 0.5]) things.rod(lido.white, [u + a, v - 0.5, deck + h], [u + a, v + 0.5, deck + h], 0.022, 0.022, 4)
    things.box(lido.white, u, v, deck + 1.72, 0.75, 0.7, 0.06)
    things.quad(lido.white, [u - 0.37, v - k * 0.32, deck + 1.75], [u + 0.37, v - k * 0.32, deck + 1.75], [u + 0.37, v - k * 0.42, deck + 2.45], [u - 0.37, v - k * 0.42, deck + 2.45])
    shadeOver(u, v, 1.15, deck + 2.9, lido.white, 6, false)
    things.rod(lido.white, [u, v - k * 0.4, deck + 1.7], [u, v - k * 0.4, deck + 3.1], 0.025, 0.025, 4)
  }
  // Loungers, folded together in rows along the parapets.
  const lounger = (u: number, v: number, k: number) => {
    things.quad(lido.lounge, [u - 0.3, v, deck + 0.34], [u + 0.3, v, deck + 0.34], [u + 0.3, v + k * 1.25, deck + 0.36], [u - 0.3, v + k * 1.25, deck + 0.36])
    things.quad(shaded(lido.lounge, -0.08), [u - 0.3, v + k * 1.25, deck + 0.36], [u + 0.3, v + k * 1.25, deck + 0.36], [u + 0.3, v + k * 1.75, deck + 0.85], [u - 0.3, v + k * 1.75, deck + 0.85])
    for (const d of [0.1, 1.2]) things.quad(lido.white, [u - 0.3, v + k * d, deck], [u + 0.3, v + k * d, deck], [u + 0.3, v + k * d, deck + 0.34], [u - 0.3, v + k * d, deck + 0.34])
  }
  for (const [a, b, v, k] of [[-22, -14.5, south + 2.3, -1], [12.4, 17.6, south + 2.3, -1], [-3.6, 2.2, north - 2.3, 1], [9.6, 13.9, north - 2.3, 1]]) for (let u = a; u <= b; u += 0.95) lounger(u, v, k)
  // The blue covers of the pool, rolled up along the north parapet.
  for (const [v, z] of [[11.55, 0.24], [11.05, 0.24], [11.3, 0.62]]) things.rod(lido.cover, [-23.2, v, deck + z], [-13.6, v, deck + z], 0.23, 0.23, 8)
  for (const u of [-23.2, -18.4, -13.6]) things.box(lido.steel, u, 11.3, deck, 0.1, 1.1, 0.1)
  // The raised hatch over the works, inside its rail.
  things.slab(lido.coping, [[5.9, -11.5], [11.8, -11.5], [11.8, -8.9], [5.9, -8.9]], deck, deck + 0.38)
  for (const u of [7.4, 10.2]) things.slab(lido.roof, [[u - 1, -11.1], [u + 1, -11.1], [u + 1, -9.3], [u - 1, -9.3]], deck + 0.38, deck + 0.43)
  rail(things, lido.iron, [[5.95, -11.6, deck + 0.38], [5.95, -8.95, deck + 0.38], [11.75, -8.95, deck + 0.38], [11.75, -11.6, deck + 0.38]], { high: 0.85, rows: [0.5], post: 1.5 })

  // At the foot of the north wall: where the path comes up from the street a small peaked canopy before a door, a roof on posts to
  // either side of it, then a long narrow store in sections, and a box as high as the deck beside the tower.
  const shedOf = open(model, poolWays.main, at, 'Roy Jenkins Pool • along the north wall', seen('Roofs, their heights and the peak of the canopy read off the lidar and the aerial, where they lie in the shade of the wall. Door, posts and panels are estimated.'), lidoOf)
  const pale = shaded(lido.shed, 0.35)
  const lean2 = (a: number, b: number, out: number, z: number, z1: number) => {
    shedOf.quad(pale, [a, north, z1], [b, north, z1], [b, north + out, z], [a, north + out, z])
    shedOf.quad(shaded(lido.shed, -0.1), [a, north + out, z - 0.12], [b, north + out, z - 0.12], [b, north + out, z], [a, north + out, z])
    for (const u of [a, b]) shedOf.quad(shaded(lido.shed, -0.1), [u, north, z1 - 0.12], [u, north + out, z - 0.12], [u, north + out, z], [u, north, z1])
  }
  lean2(-16.75, -13.05, 1.1, 2.5, 2.74)
  for (const u of [-16.65, -13.15]) shedOf.rod(lido.white, [u, north + 1, 0], [u, north + 1, 2.42], 0.05, 0.05, 6)
  const way = new Side(shedOf, [-13.9, north + 0.01], [-15.5, north + 0.01])
  casing(way, 0.2, 1.4, 0, 2.15, 0.12, lido.coping, 0.05)
  doors(way, 0.8, 0, 1.2, 2.15, 0.03, { kind: 'slab', leaf: lido.beam, frame: lido.trim, leaves: 1 })
  // The canopy: two small slopes with a white gable to the street, on two posts beside the path.
  for (const k of [-1, 1]) {
    const [eaveU, z] = [-14.7 + k * 1.1, 2.62]
    shedOf.quad(shaded(pale, 0.4), [-14.7, north, 3.3], [-14.7, north + 1.6, 3.3], [eaveU, north + 1.6, z], [eaveU, north, z])
    shedOf.quad(lido.white, [eaveU, north + 1.6, z], [-14.7, north + 1.6, 3.3], [-14.7, north + 1.6, 3.16], [eaveU, north + 1.6, z - 0.14])
    shedOf.quad(shaded(lido.white, -0.12), [eaveU, north, z], [eaveU, north + 1.6, z], [eaveU, north + 1.6, z - 0.14], [eaveU, north, z - 0.14])
    shedOf.rod(lido.white, [-14.7 + k, north + 1.5, 0], [-14.7 + k, north + 1.5, z - 0.1], 0.055, 0.055, 6)
    // A white post on either side of the path, where it leaves the lawn.
    shedOf.box(lido.white, -14.85 + k * 1.2, north + 2.55, 0, 0.22, 0.22, 0.75)
  }
  // The store: nine sections, each with a panel of its own between two posts, and a break in the roof where its two halves meet.
  for (const [a, b] of [[-11.5, -7.35], [-7.25, -2.1]]) {
    const n = Math.round((b - a) / 1.05)
    lean2(a, b, 1.12, 2.45, 2.68)
    const front_ = new Side(shedOf, [b - 0.05, north + 1.02], [a + 0.05, north + 1.02])
    front_.pane(shaded(lido.shed, -0.35), 0, front_.long, 0, 2.36, 0)
    for (const u of [a + 0.05, b - 0.05]) shedOf.quad(shaded(lido.shed, -0.2), [u, north, 0], [u, north + 1.02, 0], [u, north + 1.02, 2.36], [u, north, 2.55])
    for (let i = 0; i <= n; i++) {
      const m = (front_.long * i) / n
      front_.block(lido.white, Math.max(0, m - 0.045), Math.min(front_.long, m + 0.045), 0, 2.36, 0.05)
      if (i < n) front_.pane(shaded(lido.shed, 0.1), m + 0.12, m + front_.long / n - 0.12, 0.12, 2.2, 0.03)
      // The bars across the roof between the sections.
      const u = a + ((b - a) * i) / n
      shedOf.quad(lido.white, [u - 0.035, north, 2.695], [u + 0.035, north, 2.695], [u + 0.035, north + 1.12, 2.465], [u - 0.035, north + 1.12, 2.465])
    }
  }
  // The box: its roof at the level of the deck in two parts, a paler lid and a duller one.
  shedOf.slab(lido.trim, [[20.95, north], [25.2, north], [25.2, north + 0.65], [20.95, north + 0.65]], 0, 4.02, lido.shed)
  shedOf.slab(lido.white, [[21, north], [22.85, north], [22.85, north + 0.6], [21, north + 0.6]], 4.02, 4.09)
  for (const m of [0.7, 2.9]) {
    const s = new Side(shedOf, [25.2, north + 0.65], [20.95, north + 0.65])
    doors(s, m + 0.3, 0, 1, 2.1, 0.03, { kind: 'slab', leaf: lido.shed, frame: lido.coping })
  }
  for (const t of [walls, face, stairs, things, shedOf, works, alley]) skyward(t, lido.coping, lido.trim, lido.white, lido.steel, lido.lounge, shaded(lido.lounge, -0.08), shaded(pale, 0.4))
}
/** Everything of the pool as it stands today, or nothing where the map no longer has the five forms it goes by. */
export function poolToday(ways: Iterable<number>): Model | undefined {
  const known = new Set(ways)
  if (Object.values(poolWays).some((way) => !known.has(way))) return
  const model: Model = []
  drawPool(model)
  return model
}

export const models: Models = {
  [tennisClub]: drawTennis,
  [marinaHouse]: drawMarina,
  [yachtClub]: drawYachtClub,
  [yachtPool]: drawPoolHouse,
  [boatShed]: drawBoatShed,
  [gearSheds]: drawGearSheds,
  [tipHut]: drawTipHut,
  [basinHouse]: drawBasinHouse,
  // The lidar read the deck of the pool as two roofs. They are part of the pool.
  [poolDecks[0]]: () => {},
  [poolDecks[1]]: () => {},
}
