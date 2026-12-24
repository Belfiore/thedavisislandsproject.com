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
const clay = { white: '#f4f2ea', paver: '#d6b9ae', slab: '#cfcabb', rail: '#5d625f', glass: '#eceae2', plank: '#8f7360' }
function drawTennis(model: Model, id: number, tint: Tint) {
  const at = turned(254.6, -1296.1, 25.3)
  const [half, w, n] = [5.45, 13.35, 10.35]
  const [floor, deck, coping, eave, ridge, sky] = [1.15, 5.12, 5.42, 5.78, 7.74, 4.85]
  const trim = shaded(tint.trim, 0.1)
  const wallOf: Record<string, Finish> = { [tint.wall]: 'stucco', [trim]: 'stucco', [clay.white]: 'membrane', [clay.glass]: 'metal' }

  // The roof: eight slopes to one place in the middle, their valleys at the four inner corners.
  const roof = open(model, id, at, 'Tennis clubhouse • roof', seen('Ridges, eaves and valleys read off the lidar.'), { [tint.tile]: 'barrel-tile', [trim]: 'stucco' })
  const mid: V = [0, 0, ridge]
  for (const a of [1, -1])
    for (const b of [1, -1]) {
      const along: V[] = [[a * w, 0, ridge], [a * w, b * half, eave], [a * half, b * half, eave]]
      const up: V[] = [[a * half, b * half, eave], [a * half, b * n, eave], [0, b * n, ridge]]
      for (const [p, q, r] of [along, up]) a * b > 0 ? roof.quad(tint.tile, mid, p, q, r) : roof.quad(tint.tile, mid, r, q, p)
      cap(roof, shaded(tint.tile, -0.12), mid, [a * half, b * half, eave + 0.02], 0.06)
    }
  const crest = shaded(tint.tile, 0.06)
  cap(roof, crest, [-w, 0, ridge], [w, 0, ridge], 0.12)
  cap(roof, crest, [0, -n, ridge], [0, n, ridge], 0.12)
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
  const inside = open(model, id, at, 'Tennis clubhouse • porches', guessed('Each porch is as deep as its canopy in the County record. The glazed wall behind it is estimated.'), { ...wallOf, [clay.slab]: 'concrete' })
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
    inside.quad(clay.slab, back.at(0, floor + 0.01), back.at(s.long, floor + 0.01), back.at(s.long, floor + 0.01, -deep), back.at(0, floor + 0.01, -deep))
    inside.quad(shaded(tint.wall, -0.08), back.at(0, sky), back.at(s.long, sky), back.at(s.long, sky, -deep), back.at(0, sky, -deep))
    for (const k of [0, s.long]) inside.quad(shaded(tint.wall, -0.1), back.at(k, floor), back.at(k, floor, -deep), back.at(k, sky, -deep), back.at(k, sky))
    back.pane(shaded(tint.wall, -0.06), 0, s.long, floor, sky, -deep)
    doors(back, m, floor, 1.9, 2.3, -deep + 0.03, { kind: 'glass', leaf: clay.glass, frame: clay.glass, leaves: 2 })
    pane(back, m, floor + 2.3, 1.9, 0.5, -deep + 0.03, { frame: clay.glass, border: 0.07, leaves: 2, tone: panes.room })
    for (const k of [-1, 1]) pane(back, m + k * 2.75, floor + 0.85, 2.5, 1.45, -deep + 0.03, { frame: clay.glass, border: 0.07, leaves: 3, tone: panes.room, sky: 0.25 })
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

  // On the flat roofs: a round vent in the northwest corner, two small boxes in the southern ones.
  const plant = open(model, id, at, 'Tennis clubhouse • on the roof', seen('Seen in the aerial and the lidar.'), { '#b4b7b6': 'metal' })
  plant.rod('#b4b7b6', [-6.2, 6.1, deck], [-6.2, 6.1, deck + 0.55], 0.2, 0.2, 8)
  plant.rod('#b4b7b6', [-6.2, 6.1, deck + 0.55], [-6.2, 6.1, deck + 0.85], 0.36, 0.2, 8)
  for (const x of [-5.9, 5.75]) plant.box('#b4b7b6', x, -6.5, deck, 0.55, 0.9, 0.45)

  // The terraces, all on one level: pink pavers in a concrete edge.
  const ground = open(model, id, at, 'Tennis clubhouse • terraces', seen('Levels of every terrace, step and ramp read off the lidar at 1 m.'), { [clay.paver]: 'paver', [clay.slab]: 'concrete', [clay.plank]: 'wood', [clay.rail]: 'metal' })
  const step = 0.385
  // North and south, over the courts: three long steps to sit on, and a stair between two low walls in the middle.
  for (const k of [1, -1]) {
    const y = (v: number) => k * v
    const turn = (ring: XY[]) => (k > 0 ? ring : [...ring].reverse())
    level(ground, clay.slab, turn([[-5.95, y(9.9)], [5.95, y(9.9)], [5.95, y(14.4)], [-5.95, y(14.4)]].reverse() as XY[]), floor)
    level(ground, clay.paver, turn([[-5.2, y(10)], [5.2, y(10)], [5.2, y(13.75)], [-5.2, y(13.75)]].reverse() as XY[]), floor + 0.012)
    const edge = k > 0 ? new Side(ground, [5.95, 14.4], [-5.95, 14.4]) : new Side(ground, [-5.95, -14.4], [5.95, -14.4])
    for (const [l, r] of [[0, 4.6], [7.3, 11.9]]) descend(edge, l, r, floor, 3, step, 0.82, clay.slab)
    // The stair starts a little back in the terrace and ends with the last long step.
    const stair = new Side(ground, edge.at(4.85, 0).slice(0, 2) as XY, edge.at(7.05, 0).slice(0, 2) as XY)
    descend(stair, 0, 2.2, floor, 7, floor / 7, 0.3, clay.slab)
    for (const m of [4.6, 7.05]) {
      ground.quad(clay.slab, edge.at(m, floor + 0.14), edge.at(m + 0.25, floor + 0.14), edge.at(m + 0.25, 0.3, 2.15), edge.at(m, 0.3, 2.15))
      for (const at of [m, m + 0.25]) ground.quad(shaded(clay.slab, -0.1), edge.at(at, 0), edge.at(at, 0, 2.15), edge.at(at, 0.3, 2.15), edge.at(at, floor + 0.14))
      edge.pane(clay.slab, m, m + 0.25, 0, 0.3, 2.15)
      rail(ground, clay.rail, [edge.at(m + 0.12, floor + 0.12, -0.9), edge.at(m + 0.12, floor + 0.12, 0), edge.at(m + 0.12, 0.28, 2.1)], { high: 0.86, post: 1.4 })
    }
    // The sides of the terrace, and a rail on each.
    for (const a of [1, -1]) {
      ground.quad(shaded(clay.slab, -0.08), [a * 5.95, y(12.1), 0], [a * 5.95, y(14.4), 0], [a * 5.95, y(14.4), floor], [a * 5.95, y(12.1), floor])
      rail(ground, clay.rail, [[a * 5.85, y(12.25), floor], [a * 5.85, y(14.35), floor]], { post: 1.1 })
      picnic(ground, clay.plank, [k > 0 ? a * 2.8 - 0.5 : a * 3.05 - 0.35, y(12.6)], floor + 0.012)
    }
  }
  // East, along the walk by the channel: a landing with a rail, and steps at its north end.
  level(ground, clay.slab, [[12.5, -5.5], [14.7, -5.5], [14.7, 5.4], [12.5, 5.4]], floor)
  ground.quad(shaded(clay.slab, -0.08), [14.7, -5.5, -0.2], [14.7, 5.4, -0.2], [14.7, 5.4, floor], [14.7, -5.5, floor])
  ground.quad(shaded(clay.slab, -0.08), [12.5, -5.5, 0], [14.7, -5.5, 0], [14.7, -5.5, floor], [12.5, -5.5, floor])
  descend(new Side(ground, [14.6, 5.4], [12.7, 5.4]), 0, 1.9, floor, 4, floor / 4, 0.32, clay.slab)
  rail(ground, clay.rail, [[12.95, -5.4, floor], [14.62, -5.4, floor], [14.62, 5.35, floor]], { rows: [0.25, 0.5, 0.75] })
  // West: a platform over the round lawn, with a half round cut out of it and two steps down all along.
  const bowl = (r: number, x: number): XY[] => [[-12.9, 6.1], [x, 6.1], [x, r - 0.1], ...arc([-22.5, -0.1], r, 90, -90, 16).filter(([u]) => u > x), [x, -r - 0.1], [x, -6.1], [-12.9, -6.1]]
  for (const [k, r, x] of [[2, 2.4, -22.5], [1, 3.35, -21.55], [0, 4.3, -20.6]] as [number, number, number][]) {
    const line = bowl(r, x),
      z = floor - step * k
    level(ground, clay.slab, line, z)
    hoop(ground, shaded(clay.slab, -0.14), line, z - step, line, z, true)
  }
  level(ground, clay.paver, [[-13, 5.3], [-19.6, 5.3], ...arc([-22.5, -0.1], 5.5, 62, -62, 14), [-19.6, -5.3], [-13, -5.3]], floor + 0.012)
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
}

// ---- The marina's building of 2005 on the point: a hipped roof of barrel tile over pale stucco, a flat roof on white
// posts and blue beams along the front, and at the back two more on either side of a walled room with a machine on it.
export const marinaHouse = 'city-33666'
const harbor = { white: '#eeede8', beam: '#4a74a0', pale: '#a9bccb', roof: '#d8cfbd', slat: '#c3d2da', frame: '#f1f0ec', stone: '#cfcabb', red: '#a5363c', navy: '#33466f', mast: '#f1f1ee' }
function drawMarina(model: Model, id: number, tint: Tint) {
  const at = turned(407.35, -977.4, 51.5)
  const [w, d, eave, ridge] = [9.4, 5.25, 4.08, 7.02]
  const paints: Record<string, Finish> = { [tint.wall]: 'stucco', [tint.tile]: 'barrel-tile', [harbor.white]: 'stucco', [harbor.beam]: 'wood', [harbor.slat]: 'wood', [harbor.roof]: 'metal-seam', [harbor.stone]: 'concrete' }
  const roof = open(model, id, at, 'Marina building • roof', seen('Eaves, ridge and the small gable at the back read off the lidar.'), paints)
  hip(roof, tint.tile, shaded(tint.wall, -0.12), [[-w, -d], [w, -d], [w, d], [-w, d]], eave, ridge, [1, 1], 0.57)
  // The small gable that runs out of the back slope over the walled room.
  const [g0, g1, tip]: V[] = [[-3.3, 5.85, 4.1], [3.5, 5.85, 4.1], [0.1, 5.85, 5.7]]
  roof.quad(tint.tile, tip, [0.1, 2.6, 5.7], g0)
  roof.quad(tint.tile, [0.1, 2.6, 5.7], tip, g1)
  roof.quad(tint.wall, g1, tip, g0)
  cap(roof, shaded(tint.tile, 0.08), tip, [0.1, 2.6, 5.7], 0.09)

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
  const room: XY[] = [[-1.7, 5.3], [2.3, 5.3], [2.3, 10.45], [-1.7, 10.45]]
  const rearDoor: Hole = { m: 2, z: 0.05, wide: 1.1, high: 2.15, deep: 0.1 }
  room.forEach((p, i) => {
    const q = room[(i + 1) % 4]
    if (!i) return
    const s = wall(walls, tint.wall, p, q, 0, 3.77, i === 2 ? [rearDoor] : [])
    if (i === 2) doors(s, rearDoor.m, rearDoor.z, rearDoor.wide, rearDoor.high, -0.09, { kind: 'slab', leaf: harbor.pale, frame: shaded(harbor.pale, -0.12) })
  })
  level(walls, harbor.roof, room, 3.35)
  parapet(walls, room, 3.35, 3.77, harbor.white, tint.wall, 0.3, false)
  walls.box('#e2e3df', -0.2, 7.3, 3.45, 2.1, 2.5, 1.27)
  walls.rod('#34373a', [-0.3, 7.9, 4.72], [-0.3, 7.9, 4.79], 0.42, 0.42, 10)

  // The three flat roofs on posts. The photograph of 2015 has blue beams across white posts with molded heads;
  // the aerial of 2023 and the lidar of 2025 show a pale sheet laid over them, its slats run on past the edge.
  const shade = open(model, id, at, 'Marina building • roofs on posts', seen('Edges and levels read off the lidar, posts and beams from a photograph of 2015.'), paints)
  const cover = ([x0, x1]: XY, [y0, y1]: XY, [z0, z1]: XY, posts: XY[], slats: 'ends' | 'edge', beam: string) => {
    // z0 at the wall, z1 at the outer edge.
    shade.quad(harbor.roof, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1])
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
  cover([2.45, 7.55], [5.35, 9.9], [3.36, 3.33], [[7.3, 9.6]], 'edge', harbor.slat)
  cover([-6.3, -1.85], [5.35, 9.9], [3.36, 3.33], [[-6.1, 9.6]], 'edge', harbor.slat)
  // More slats along the two outer ends, over the walks.
  for (let i = 0; i < 8; i++) for (const [x, far] of [[7.9, 1], [-6.65, -1]] as const) shade.box(harbor.slat, x, 5.9 + i * 0.6, 3.27, 1.1 * Math.abs(far), 0.09, 0.12)
  // The strip of tile at the north corner, on two posts.
  shade.quad(tint.tile, [9.9, 5.8, 2.28], [9.9, 10.95, 2.28], [8.5, 10.95, 2.76], [8.5, 5.8, 2.76])
  shade.quad(shaded(tint.tile, -0.3), [9.9, 5.8, 2.2], [9.9, 10.95, 2.2], [9.9, 10.95, 2.28], [9.9, 5.8, 2.28])
  shade.box(harbor.white, 9.55, 8.4, 2.0, 0.16, 5, 0.22)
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
const club = { white: '#f3f3ef', plank: '#a49a8b', slab: '#c9c4b6', dim: '#5e6467', tray: '#e9eae6', chair: '#eeeeea', tank: '#ecedea', yard: '#77756c' }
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
function drawYachtClub(model: Model, id: number, tint: Tint) {
  const at = turned(698.6, 1573.4, -26.8)
  const [cx, cy] = crown.middle
  const [low, knee, peak] = crown.z
  const [ground, main] = [0.15, 3.55]
  const post = shaded(tint.wall, 0.35)
  const paints: Record<string, Finish> = { [tint.wall]: 'siding', [post]: 'wood', [tint.tile]: 'shingle', [club.plank]: 'wood', [club.slab]: 'concrete', [club.white]: 'metal', [club.tray]: 'membrane', [club.yard]: 'concrete' }

  // The roof. Its corner to the northeast is missing: there the two eaves run in as far as the knee.
  const roof = open(model, id, at, 'Yacht club • roof', seen('Eaves, the line where the slope changes, the lantern and the kitchen well read off the lidar; the small vents seen in the aerial.'), paints)
  const [e, k, q] = [crown.eave, crown.knee, crown.top]
  const [sx, sy] = [11.75, 12]
  const at2 = (u: number, v: number, z: number): V => [cx + u, cy + v, z]
  const lowAt = (r: number) => low + ((knee - low) * (e - r)) / (e - k)
  const tile = tint.tile
  // West, south, then what is left of the north and the east.
  roof.quad(tile, at2(-e, e, low), at2(-e, -e, low), at2(-k, -k, knee), at2(-k, k, knee))
  roof.quad(tile, at2(-e, -e, low), at2(e, -e, low), at2(k, -k, knee), at2(-k, -k, knee))
  roof.quad(tile, at2(1.1, e, low), at2(-e, e, low), at2(-k, k, knee), at2(1.1, k, knee))
  roof.quad(tile, at2(e, -e, low), at2(e, -1.5, low), at2(k, -1.5, knee), at2(k, -k, knee))
  const [zx, zy] = [lowAt(sx - cx), lowAt(sy - cy)]
  roof.quad(tile, at2(sx - cx, -1.5, zx), at2(sx - cx, sx - cx, zx), at2(k, k, knee), at2(k, -1.5, knee))
  roof.quad(tile, at2(sx - cx, sx - cx, zx), at2(sy - cy, sy - cy, zy), at2(1.1, sy - cy, zy), at2(1.1, k, knee), )
  roof.quad(tile, at2(sx - cx, sx - cx, zx), at2(1.1, k, knee), at2(k, k, knee))
  // The steeper upper slopes. The kitchen's well is cut into the northern one.
  const upper = (r: number) => knee + ((peak - knee) * (k - r)) / (k - q)
  roof.quad(tile, at2(-k, k, knee), at2(-k, -k, knee), at2(-q, -q, peak), at2(-q, q, peak))
  roof.quad(tile, at2(-k, -k, knee), at2(k, -k, knee), at2(q, -q, peak), at2(-q, -q, peak))
  roof.quad(tile, at2(k, -k, knee), at2(k, k, knee), at2(q, q, peak), at2(q, -q, peak))
  const [w0, w1, v0, v1] = [-0.45, 3.3, 6.3, 10.35]
  roof.quad(tile, at2(w0, k, knee), at2(-k, k, knee), at2(-v0, v0, upper(v0)), at2(w0, v0, upper(v0)))
  roof.quad(tile, at2(k, k, knee), at2(w1, k, knee), at2(w1, v0, upper(v0)), at2(v0, v0, upper(v0)))
  roof.quad(tile, at2(v0, v0, upper(v0)), at2(-v0, v0, upper(v0)), at2(-q, q, peak), at2(q, q, peak))
  roof.quad(tile, at2(w1, k, knee), at2(w0, k, knee), at2(w0, v1, upper(v1)), at2(w1, v1, upper(v1)))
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
  const crest = shaded(tile, -0.1)
  for (const [a, b] of [[-1, 1], [-1, -1], [1, -1]]) cap(roof, crest, at2(a * e, b * e, low), at2(a * k, b * k, knee), 0.09)
  for (const [a, b] of [[-1, 1], [-1, -1], [1, -1], [1, 1]]) cap(roof, crest, at2(a * k, b * k, knee), at2(a * q, b * q, peak), 0.09)
  const edge: XY[] = [[cx - e, cy - e], [cx + e, cy - e], [cx + e, cy - 1.5], [sx, cy - 1.5], [sx, sy], [cx + 1.1, sy], [cx + 1.1, cy + e], [cx - e, cy + e]]
  const lip = [low, low, low, zx, zx, zy, low, low]
  edge.forEach((p, i) => {
    const j = (i + 1) % edge.length
    const [z0, z1] = i === 2 ? [low, zx] : i === 5 ? [zy, low] : i === 4 ? [zy, zy] : [lip[i], lip[j]]
    roof.quad(post, [...p, Math.min(low, z0) - 0.24], [...edge[j], Math.min(low, z1) - 0.24], [...edge[j], z1], [...p, z0])
  })
  level(roof, shaded(tint.wall, -0.08), edge, low - 0.2)
  // The small white vents in rows at the knee of each slope.
  for (const [u, v] of [[-5.6, 9.95], [-10.7, 6.6], [-10.7, 3.2], [-10.7, -0.2], [-10.65, -3.6], [-10.6, -6.9], [-7.3, -10.4], [-4, -10.4], [-0.6, -10.4], [2.9, -10.4], [6.2, -10.4], [9.7, -6.9], [9.7, -0.1], [9.7, 3.3], [9.6, 6.6]] as XY[]) {
    const r = Math.max(Math.abs(u - cx), Math.abs(v - cy))
    roof.box(club.white, u, v, upper(r) - 0.05, 0.32, 0.32, 0.26)
  }

  // The walls. Behind the verandas a pair of glass doors or a wide window in every bay, on both floors.
  const walls = open(model, id, at, 'Yacht club • walls', guessed('Two storeys of siding, as the County records them. Doors, windows and tones are the ordinary ones of 2004: no photograph shows them.'), paints)
  const glaze = { frame: tint.trim, border: 0.07, tone: panes.room, sky: 0.25 }
  const W = 11.5
  const upperRing: XY[] = [[-W, -W], [W, -W], [W, 11.8], [-W, 11.8]]
  const ceiling = low - 0.2
  const lay = (a: XY, b: XY, foot: number, top: number, floor: number, doorsAt: (i: number, n: number) => boolean, open_ = true) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(long / 3.85)
    const holes = Array.from({ length: n }, (_, i): Hole => {
      const m = (long * (i + 0.5)) / n
      return doorsAt(i, n) ? { m, z: floor, wide: 1.9, high: 2.4, deep: 0.12 } : open_ ? { m, z: floor + 0.75, wide: 2.3, high: 1.65, deep: 0.12 } : { m, z: floor + 1, wide: 1.3, high: 1.4, deep: 0.12 }
    })
    const s = wall(walls, tint.wall, a, b, foot, top, holes)
    for (const h of holes) {
      if (h.high > 2) doors(s, h.m, h.z, h.wide, h.high, -0.11, { kind: 'glass', leaf: tint.trim, frame: tint.trim, leaves: 2 })
      else pane(s, h.m, h.z, h.wide, h.high, -0.11, { ...glaze, leaves: h.wide > 2 ? 3 : 2 })
      casing(s, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.11, post, 0.03)
    }
    return s
  }
  upperRing.forEach((p, i) => lay(p, upperRing[(i + 1) % 4], main, i === 1 || i === 2 ? 7.9 : ceiling + 0.02, main, (k) => (i === 0 || i === 3 ? k % 2 === 0 : false), i === 0 || i === 3))
  // Below, only the east half is closed: the County has an open undercroft of 225 square metres beside it.
  const lowerRing: XY[] = [[-2.6, -W], [W, -W], [W, 11.8], [-2.6, 11.8]]
  lowerRing.forEach((p, i) => lay(p, lowerRing[(i + 1) % 4], 0, main, ground, (k, n) => (i === 2 ? k === n - 1 : i === 3 ? k % 2 === 1 : i === 0 && k % 2 === 0), i !== 1))
  // The edge of the upper floor shows as a band round the closed sides.
  for (const [a, b] of [[upperRing[1], upperRing[2]], [upperRing[2], [1.2, 11.8] as XY]]) new Side(walls, a, b).block(post, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), main - 0.35, main - 0.05, 0.05)
  // A flat hood over the way in from the parking.
  const door = new Side(walls, [W, 11.8], [-2.6, 11.8])
  door.block(post, 8.2, 12.1, 2.85, 3.02, 1.5)
  for (const m of [8.4, 11.9]) walls.rod(post, door.at(m, 0, 1.35), door.at(m, 2.86, 1.35), 0.08, 0.08, 6)

  // The verandas: a floor on posts 4 m deep round the south and west, and as far as the missing corner on the others.
  const porch = open(model, id, at, 'Yacht club • verandas', seen('As deep as the areas in the County record make them, inside the eave of the lidar. Posts and rails estimated.', 'interpreted'), paints)
  const P = 15.6
  const outer: XY[] = [[W, -2], [P, -2], [P, -P], [-P, -P], [-P, P], [0.6, P], [0.6, 11.8]]
  const around: XY[] = [[W, -2], [W, -W], [-W, -W], [-W, 11.8], [0.6, 11.8]]
  const floorRing = [...outer.slice(0, 6), ...[...around].reverse()].reverse()
  level(porch, club.plank, floorRing, main - 0.02)
  level(porch, shaded(tint.wall, -0.14), floorRing, main - 0.34)
  level(porch, club.slab, [[-P, -P], [P, -P], [P, -2], [W, -2], [W, 11.8], [0.6, 11.8], [0.6, P], [-P, P]], ground)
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

  // The terrace of planks from 2021 over the lawn, with its rail and its six white tables, and the stair at its end.
  const deck = open(model, id, at, 'Yacht club • terrace', seen('Outline and level read off the lidar and the aerial; the County dates it to 2021.'), paints)
  const boards: XY[] = [[-14.35, -15.6], [-13.9, -23.55], [-2.6, -23.7], [-2.5, -21.9], [-0.2, -21.9], [-0.2, -18.9], [-1.1, -15.6]]
  deck.slab(shaded(club.plank, -0.2), boards, 0, 0.3, club.plank)
  rail(deck, club.plank, boards.slice(0, 4).map(([u, v]): V => [u, v, 0.3]), { high: 0.95, rows: [0.33, 0.66], post: 2 })
  rail(deck, club.plank, [[-0.2, -20.6, 0.3], [-0.2, -18.9, 0.3], [-1.1, -15.7, 0.3]], { high: 0.95, rows: [0.33, 0.66], post: 2 })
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
  yard.rod(club.tank, [-20.6, 8.9, 0.75], [-19.6, 11.2, 0.75], 0.5, 0.5, 10)
  for (const k of [0.25, 0.75]) yard.box(club.yard, -20.6 + k, 8.9 + 2.3 * k, 0, 0.9, 0.2, 0.4)

  // By the pool: the white awning over the bar, and tables on the pavers.
  const poolside = open(model, id, at, 'Yacht club • beside the pool', seen('Awning and tables seen in the aerial.'), paints)
  poolside.quad(club.white, [-18.6, -17.2, 2.5], [-18, -21.3, 2.35], [-16.05, -21, 2.35], [-16.6, -16.9, 2.5])
  hoop(poolside, shaded(club.white, -0.08), [[-18.6, -17.2], [-18, -21.3], [-16.05, -21], [-16.6, -16.9]], 2.25, [[-18.6, -17.2], [-18, -21.3], [-16.05, -21], [-16.6, -16.9]], 2.5)
  for (const p of [[-18.5, -17.3], [-17.9, -21.2], [-16.15, -20.9], [-16.7, -17]] as XY[]) poolside.rod(club.white, [...p, 0], [...p, 2.4], 0.05, 0.05, 5)
  poolside.box(club.plank, -17.2, -19.2, 0, 0.7, 2.8, 1.05)
  ;([[-34.7, 2.85], [-18.4, 2.25], [-33.6, -12.4], [-19.1, -9.5], [-19.5, -13.7], [-30.1, -21.6], [-21.2, -8]] as XY[]).forEach((p, i) => table(poolside, p, 0.05, i * 23))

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
/** Broken rock along the shore, from a little over the lawn down to the water: each a lump of five faces with its top askew, over a bed that hides the cap and the wall the map gives every shore. */
function boulders(t: Tools) {
  const roll = (n: number, k: number) => {
    const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453
    return v - Math.floor(v)
  }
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
        const [size, turn] = [0.58 + 0.62 * roll(n, 3), roll(n, 4) * 3.14]
        const color = rubble[off < -1.5 ? 4 : Math.min(3, Math.floor(roll(n, 5) * 3.4) + (off < 0.4 ? 1 : 0))]
        const corner = (j: number, r: number, z: number): V => [x + Math.cos(turn + j * 1.571 + (roll(n, 10 + j) - 0.5) * 0.7) * size * r, y + Math.sin(turn + j * 1.571 + (roll(n, 10 + j) - 0.5) * 0.7) * size * r, z]
        const lid = [0, 1, 2, 3].map((j) => corner(j, 0.72 + 0.2 * roll(n, 20 + j), top + (roll(n, 30 + j) - 0.5) * 0.4)),
          foot = [0, 1, 2, 3].map((j) => corner(j, 1.12, top - 0.62))
        t.quad(color, lid[0], lid[1], lid[2], lid[3])
        for (let j = 0; j < 4; j++) t.quad(color, foot[j], foot[(j + 1) % 4], lid[(j + 1) % 4], lid[j])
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
  hip(t, tint.tile, shaded(tint.wall, -0.15), [[-w, -d], [w, -d], [w, d], [-w, d]], 2.62, 3.5, [1, 1], 0.55)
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
  water: '#92ccd4',
  shoal: '#a1d7dc',
  line: '#3d7d8c',
  rim: '#e6d3bf',
  band: '#6f959b',
  iron: '#4b4f50',
  steel: '#d5dad9',
  white: '#f2f1ec',
  roof: '#c9cdc8',
  stair: '#7d6d62',
  brick: '#b08a72',
  room: '#3b3a37',
  soil: '#8a7a62',
  salmon: '#eab79d',
  cover: '#3f6fa6',
  lounge: '#cdbfa9',
  shed: '#a9adab',
}
const lidoOf: Record<string, Finish> = {
  [lido.wall]: 'stucco', [lido.trim]: 'stucco', [lido.coping]: 'concrete', [lido.deck]: 'concrete', [lido.tile]: 'barrel-tile', [lido.beam]: 'wood', [lido.water]: 'pool', [lido.shoal]: 'pool', [lido.line]: 'pool',
  [lido.rim]: 'concrete', [lido.iron]: 'metal', [lido.steel]: 'metal', [lido.white]: 'metal', [lido.roof]: 'membrane', [lido.stair]: 'concrete', [lido.brick]: 'brick', [lido.shed]: 'metal',
}
/** A tiled roof over four posts or piers, with the ends of its rafters under the eave. `top` is its peak, or its ridge along the first side of the ring. */
function belfry(t: Tools, ring: XY[], eave: number, top: number, over: number, pace = 0.42) {
  hip(t, lido.tile, lido.beam, ring, eave, top, [1, 1], over)
  const under = grown(ring, 0.02),
    lip = grown(ring, over - 0.06)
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
  play: [[-21.2, -4.5], [-16.9, -4.5], [-16.7, -6], [-10.4, -6], [-9.8, -5.75], [-9.5, -5.2], [-9.5, 5.2], [-9.8, 5.75], [-10.4, 6], [-16.7, 6], [-16.9, 4.5], [-21.2, 4.5]],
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
  for (const k of [1, -1]) for (const r of [0.55, 0.95, 1.35]) arc([-9.7, k * 5.7], r, 100 * k + 82, 180 * k + (k > 0 ? 82 : 98), 5).forEach((p, i, all) => i && wade.line(shaded(lido.rim, 0.05), ...all[i - 1], ...p, 0.08, over))
  // A sprinkler with six arms, one with a dish, and a hoop to run through.
  const jet = (u: number, v: number) => wade.rod(lido.steel, [u, v, deck - 0.1], [u, v, deck + 1.9], 0.07, 0.05, 6)
  jet(-12.3, 2.2)
  for (let i = 0; i < 6; i++) {
    const [p, q] = [arc([-12.3, 2.2], 0.62, i * 60, i * 60, 1)[0], arc([-12.3, 2.2], 1.15, i * 60, i * 60, 1)[0]]
    wade.rod(lido.steel, [-12.3, 2.2, deck + 1.85], [...p, deck + 2.02], 0.035, 0.05, 4)
    wade.rod(lido.steel, [...p, deck + 2.02], [...q, deck + 1.78], 0.09, 0.03, 4)
  }
  jet(-12.3, -2.3)
  wade.rod(lido.steel, [-12.3, -2.3, deck + 1.85], [-12.3, -2.3, deck + 2.05], 0.95, 0.12, 10)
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
  // The hall behind the gate, under the deck: brick underfoot, and the light of the two stairs at its back.
  level(face, lido.brick, [[19.95, -2.6], [28.2, -2.0], [28.2, 1.9], [19.95, 2.6]], 0.06)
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
      face.slab(lido.wall, k > 0 ? [[east, y(a)], [27.3, y(a)], [27.3, y(a) + 0.25], [east, y(a) + 0.25]] : [[east, y(a) - 0.25], [27.3, y(a) - 0.25], [27.3, y(a)], [east, y(a)]], 0, top, lido.coping)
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
      stairs.quad(lido.stair, [20.05, y, z], [21.85, y, z], [21.85, y - k * tread, z], [20.05, y - k * tread, z])
      stairs.quad(shaded(lido.stair, -0.2), [20.05, y, z], [21.85, y, z], [21.85, y, z + 0.175], [20.05, y, z + 0.175])
    }
    for (const u of [20.05, 21.85]) stairs.quad(shaded(lido.wall, -0.18), [u, k * 2.5, 0], [u, k * 8.1, 0], [u, k * 8.1, deck], [u, k * 2.5, deck])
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
    s.block(lido.white, 0.25, s.long - 0.25, 5.55, 5.72, 1.25)
  })
  level(stairs, lido.roof, block, 7.06)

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

  // Low sheds against the foot of the north wall.
  const shedOf = open(model, poolWays.main, at, 'Roy Jenkins Pool • sheds', seen('Three low roofs along the foot of the north wall, in the lidar and the aerial. What they are made of is estimated.'), lidoOf)
  for (const [a, b, out, z] of [[-18, -12.4, 1.55, 2.5], [-11.2, -2.6, 1.55, 2.5], [20.9, 24.4, 1.2, 4.05]]) {
    shedOf.slab(lido.trim, [[a + 0.1, north], [b - 0.1, north], [b - 0.1, north + out - 0.1], [a + 0.1, north + out - 0.1]], 0, z - 0.05)
    shed(shedOf, lido.shed, [[b, north + out], [a, north + out]], z, [[b, north], [a, north]], z + 0.32)
  }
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
