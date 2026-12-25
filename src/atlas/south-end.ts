// What stands and lies about at the south end of the island today: the posts along the shore road, the signs, tables, bins and
// shelters of the beaches and the dog park, the boat ramp with its grooves and the wet the trailers carry up, the wall in the
// water before it, the old ramp of the seaplanes, the gate where the road ends, the yard and the quay of the yacht club, and
// what is fastened to the docks there and at the ramp, whose decks are the harbour's (marina.ts). All of it was read off the County's aerial of December 2022, with heights from the
// lidar of January 2025 where that shows the thing (data/scene/south-end-2026.json, which says of each what is measured and what
// is estimated). No sign has a word on it that no source shows: most are plain plates.
//
// What stands is one mesh, what is stained is one film over the ground (wear.ts) and what shows through the water is another. Each is drawn in patches from near and the
// standing things once more as a whole from afar, and what is finer than a pixel is left out of either (patches.ts). The empty
// trailers at the ramp (trailers.ts) are in the same mesh. Today only.
import * as T from 'three'
import record from '../../data/scene/south-end-2026.json'
import { furnish } from './bays'
import { gone } from './docks'
import { chance } from './flora'
import { local } from './geo'
import { lampGlow, type Lamp } from './lamps'
import { afloat, club, fixed, rampDocks, strip } from './marina'
import { patched, thinned } from './patches'
import { aside, number, Sheet, type P, type XY } from './sheet'
import { slopeAt } from './shore'
import type { Finish } from './street/parts'
import { graining, surfaced } from './surface'
import { trailerLot } from './trailers'
import { waterLevel } from './water'
import { Film, filmed, marks as wears, type Mark } from './wear'
import { laidAs } from './yards'

export const lawn = 0.5
/** The levels of what is laid flat: a slab over the yard, paint on a road, and the stains over everything. */
const levels = { slab: 0.655, paint: 0.665, film: 0.672, dug: 0.56, road: 0.646, ramp: 0.68, apron: 0.68, wet: 0.686 }

export type Thing = { id: string; kind: string; at: XY; turn: number; long: number; wide: number; high: number; color: string }
type Row = { id: string; kind: string; at: number[]; turn: number; size: number[]; color: string }
const spot = (p: number[]) => local(p as [number, number]) as XY
const things = (rows: Row[]): Thing[] => rows.map(({ id, kind, at, turn, size, color }) => ({ id, kind, at: spot(at), turn, long: size[0], wide: size[1], high: size[2], color }))

/** Everything of the record in scene meters. */
export const south = {
  posts: record.posts.rows.map(({ id, at }) => ({ id, at: at.map(spot) })),
  things: things(record.things.rows as Row[]),
  yard: things(record.club.things.rows as Row[]),
  gate: { walls: record.gate.walls.map((l) => l.map(spot)), strip: record.gate.strip.map(spot), leaf: record.gate.leaf.map(spot) },
  words: record.words.rows.map((w) => ({ ...w, at: spot(w.at) })),
  rails: [...record.rails.rows, ...record.club.walls.rows].map((r) => ({ ...r, line: r.line.map(spot) })),
  ramp: { asphalt: record.ramp.asphalt.map(spot), edge: record.ramp.edge.map(spot), bend: record.ramp.bend.map(spot), water: record.ramp.water.map(spot), abutments: record.ramp.abutments.rows.map((r) => r.ring.map(spot)), lanes: record.ramp.lanes.map((l) => ({ ...l, line: l.line.map(spot) })) },
  wash: record.wash.ring.map(spot),
  flats: record.club.flats.rows.map((f) => ({ ...f, ring: f.ring.map(spot) })),
  arcs: record.club.arcs.rows.map((a) => ({ ...a, at: spot(a.at) })),
  low: record.club.low.at.map(spot),
  prams: record.club.prams.at.map(([x, z, turn]) => ({ at: spot([x, z]), turn })),
  rack: record.club.rack.at.map(spot),
  trailers: (record.club.trailers.rows as [number, number, number, number, number, string?][]).map(([a, b, c, d, guards, body]) => ({ tongue: spot([a, b]), tail: spot([c, d]), guards, body })).filter((t) => !gone([(t.tongue[0] + t.tail[0]) / 2, (t.tongue[1] + t.tail[1]) / 2])),
  fingers: record.club.fingers.rows.map(([a, b, c, d]) => ({ root: spot([a, b]), tip: spot([c, d]) })),
  steps: (record.club.steps.rows as { id: string; from: number[]; to: number[]; width: number; top: Level; foot: Level; treads: number }[]).map((r) => ({ ...r, from: spot(r.from), to: spot(r.to) })),
  quay: { edge: record.club.quay.edge.map(spot), blocks: record.club.quay.blocks.map((b) => ({ ring: b.ring.map(spot), high: b.high })) },
  fittings: { posts: record.club.fittings.posts.map(spot), boxes: record.club.fittings.boxes.map(([a, b, turn, long, wide, high]) => ({ at: spot([a, b]), turn, long, wide, high })), dashes: record.club.fittings.dashes.line.map(spot) },
  seaplane: {
    apron: record.seaplane.apron.ring.map(spot),
    top: record.seaplane.fall.top.map(spot),
    bend: record.seaplane.fall.bend.map(spot),
    water: record.seaplane.fall.water.map(spot),
    joints: record.seaplane.joints.map((l) => l.map(spot)),
    cracks: record.seaplane.cracks.map((l) => l.map(spot)),
    strip: record.seaplane.strip.ring.map(spot),
    walk: record.seaplane.walk.line.map(spot),
    piers: record.seaplane.piers.rows.map((r) => ({ ...r, line: r.line.map(spot) as [XY, XY] })),
    beam: record.seaplane.beam.line.map(spot),
    brush: (record.seaplane.brush.at as [number, number, number, number, string][]).map(([a, b, wide, high, kind]) => ({ at: spot([a, b]), wide, high, dead: kind === 'dead' })),
  },
  foam: record.breakwater.foam.map(([a, b, size]) => ({ at: spot([a, b]), size })),
}
type Level = 'quay' | 'landing' | 'dock'

/** A color made darker or paler by so much. */
const toned = (hex: string, by: number) => '#' + new T.Color(hex).multiplyScalar(by).getHexString()
const [wood, concrete, metal, plain, stucco] = (['wood', 'concrete', 'metal-seam', 'plain', 'stucco'] as Finish[]).map(number)
const [steel, galvanized, rubber, white] = ['#8d918f', '#a9aeac', '#26292b', '#ece9e1']

/** A place on the ground with a way it points: `a` runs along that way and `b` to the right of it. */
function frame([x, z]: XY, bearing: number) {
  const t = (bearing * Math.PI) / 180
  const [ux, uz, rx, rz] = [Math.sin(t), -Math.cos(t), Math.cos(t), Math.sin(t)]
  return (a: number, b: number, y: number): P => [x + ux * a + rx * b, y, z + uz * a + rz * b]
}
type At = ReturnType<typeof frame>
/** A post in the water with a plate: where it stands, the way the plate faces, its top over the water, and whether there is one on its back as well. */
type Plate = [at: XY, turn: number, high: number, two?: true]
/** Six more of them, that the second audit found on the photograph of December 2022. Their tops are taken as high as those of the others, which the lidar has. */
const plates: Plate[] = [
  [[433.2, 1497.1], 187, 4.6],
  [[551, 1535.1], 184, 4.6, true],
  [[1022.6, 1409], 113, 4.6, true],
  [[1032.8, 1332], 132, 4.6, true],
  [[993.3, 1461.6], 122, 4.6, true],
  [[960.4, 1513.5], 132, 4.6, true],
]
/** A block between two places along, two across and two heights: its sides and its top. */
function block(s: Sheet, at: At, [a0, a1]: XY, [b0, b1]: XY, [y0, y1]: XY, hex: string, made = 0, top = hex) {
  // Its top is wound to face up, or its own shadow would lie on it in stripes.
  s.quad(at(a0, b1, y1), at(a1, b1, y1), at(a1, b0, y1), at(a0, b0, y1), top, made)
  const round: XY[] = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]
  round.forEach(([a, b], i) => {
    const [c, d] = round[(i + 1) % 4]
    s.quad(at(a, b, y0), at(c, d, y0), at(c, d, y1), at(a, b, y1), hex, made)
  })
}
/** A round thing standing up: rings of so many corners, each with its reach and its height, and a lid on the last. */
function turned(s: Sheet, at: At, rings: [reach: number, y: number, hex: string][], sides: number, lid?: string, made = 0) {
  const on = (k: number, r: number, y: number) => at(Math.cos((k * 2 * Math.PI) / sides) * r, Math.sin((k * 2 * Math.PI) / sides) * r, y)
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < sides; k++) s.quad(on(k, rings[i][0], rings[i][1]), on(k + 1, rings[i][0], rings[i][1]), on(k + 1, rings[i + 1][0], rings[i + 1][1]), on(k, rings[i + 1][0], rings[i + 1][1]), rings[i][2], made)
  const [r, y] = rings[rings.length - 1]
  if (lid) for (let k = 0; k < sides; k++) s.tri(at(0, 0, y), on(k, r, y), on(k + 1, r, y), lid, made)
}

/** One of the posts of timber beside the road: square, sawn off with its edges taken down. */
function post(s: Sheet, p: XY, id: number) {
  const { height, width, color } = record.posts
  const high = lawn + height * (0.94 + 0.12 * chance(id, 1)),
    half = width / 2
  const at = frame(p, 12 * (chance(id, 2) - 0.5) + 18)
  const hex = toned(color, 0.86 + 0.28 * chance(id, 3))
  const round: XY[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  round.forEach(([a, b], i) => {
    const [c, d] = round[(i + 1) % 4]
    s.quad(at(a * half, b * half, lawn), at(c * half, d * half, lawn), at(c * half, d * half, high - 0.05), at(a * half, b * half, high - 0.05), hex, wood)
    s.quad(at(a * half, b * half, high - 0.05), at(c * half, d * half, high - 0.05), at(c * half * 0.6, d * half * 0.6, high), at(a * half * 0.6, b * half * 0.6, high), toned(hex, 1.12), wood)
  })
  s.quad(at(-half * 0.6, -half * 0.6, high), at(half * 0.6, -half * 0.6, high), at(half * 0.6, half * 0.6, high), at(-half * 0.6, half * 0.6, high), toned(hex, 1.22), wood)
}

/** A picnic table: the boards of its top, a bench on either side and the crossed legs. */
function table(s: Sheet, at: At, { long, wide, high, color }: Thing) {
  const [half, top] = [long / 2, lawn + high]
  for (const k of [-1.5, -0.5, 0.5, 1.5]) block(s, at, [-half, half], [k * 0.185 - 0.085, k * 0.185 + 0.085], [top - 0.05, top], toned(color, 1 - 0.05 * Math.abs(k % 1)), wood)
  for (const side of [-1, 1]) {
    const b = side * (wide / 2 - 0.14)
    block(s, at, [-half, half], [b - 0.13, b + 0.13], [lawn + 0.41, lawn + 0.46], toned(color, 0.95), wood)
    for (const a of [-half * 0.72, half * 0.72]) s.bar(at(a, side * 0.18, top - 0.05), at(a, side * (wide / 2 - 0.22), lawn), 0.09, toned(color, 0.72), wood)
  }
  for (const a of [-half * 0.72, half * 0.72]) s.bar(at(a, -wide / 2 + 0.08, lawn + 0.38), at(a, wide / 2 - 0.08, lawn + 0.38), 0.08, toned(color, 0.72), wood)
}
/** A bench: the narrow ones are a board on two legs, the wide ones have a back. */
function bench(s: Sheet, at: At, { long, wide, high, color }: Thing) {
  const half = long / 2,
    seat = lawn + Math.min(0.45, high)
  const deep = wide > 0.5 ? 0.44 : wide
  const front = wide / 2
  for (const k of [0, 1]) block(s, at, [-half, half], [front - deep + (k * deep) / 2 + 0.01, front - deep + ((k + 1) * deep) / 2 - 0.01], [seat - 0.05, seat], toned(color, 1 - 0.04 * k), wood)
  for (const a of [-half * 0.74, half * 0.74]) block(s, at, [a - 0.05, a + 0.05], [front - deep + 0.04, front - 0.04], [lawn, seat - 0.05], toned(color, 0.62))
  if (wide <= 0.5) return
  const back = lawn + high
  for (const [lo, hi] of [[seat + 0.1, seat + 0.2], [back - 0.13, back]]) s.quad(at(-half, front - deep - 0.02 - (lo - seat) * 0.3, lo), at(half, front - deep - 0.02 - (lo - seat) * 0.3, lo), at(half, front - deep - 0.02 - (hi - seat) * 0.3, hi), at(-half, front - deep - 0.02 - (hi - seat) * 0.3, hi), color, wood)
  for (const a of [-half * 0.74, half * 0.74]) s.bar(at(a, front - deep, lawn), at(a, front - deep - 0.14, back), 0.06, toned(color, 0.62))
}
/** A small roof with two slopes on four posts. What it shelters no source shows. */
function shelter(s: Sheet, at: At, { long, wide, high, color }: Thing) {
  const [a, b] = [long / 2, wide / 2],
    ridge = lawn + high,
    eave = ridge - wide * 0.24
  for (const i of [-1, 1])
    for (const j of [-1, 1]) block(s, at, [i * (a - 0.24) - 0.06, i * (a - 0.24) + 0.06], [j * (b - 0.26) - 0.06, j * (b - 0.26) + 0.06], [lawn, eave + 0.05], '#7c6c58', wood)
  for (const j of [-1, 1]) {
    s.quad(at(-a, 0, ridge), at(a, 0, ridge), at(a, j * b, eave), at(-a, j * b, eave), color, number('shingle'))
    s.quad(at(-a, j * b, eave), at(a, j * b, eave), at(a, j * b, eave - 0.1), at(-a, j * b, eave - 0.1), toned(color, 0.7), wood)
  }
  s.bar(at(-a, 0, ridge + 0.01), at(a, 0, ridge + 0.01), 0.09, toned(color, 0.86))
  for (const i of [-1, 1]) s.tri(at(i * a, 0, ridge), at(i * a, -b, eave), at(i * a, b, eave), toned(color, 0.72), wood)
}
/** A stone, broken and not round: a foot, a shoulder and a crown of six corners, each a little off. */
function rock(s: Sheet, at: At, { long, wide, high, color }: Thing, id: number) {
  const n = 7
  const ring = (reach: number, y: number, k: number) =>
    Array.from({ length: n }, (_, i): P => {
      const [t, r] = [((i + 0.5 * chance(id, i + k * 9)) / n) * 2 * Math.PI, reach * (0.82 + 0.3 * chance(id, i + k * 9 + 40))]
      return at((Math.cos(t) * r * long) / 2, (Math.sin(t) * r * wide) / 2, lawn + y * (0.85 + 0.3 * chance(id, i + k * 9 + 80)))
    })
  const [foot, shoulder, crown] = [ring(1, 0, 0), ring(0.92, high * 0.55, 1), ring(0.5, high, 2)]
  for (const [low, up, tone] of [[foot, shoulder, 0.82], [shoulder, crown, 0.98]] as [P[], P[], number][])
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const hex = toned(color, tone * (0.93 + 0.14 * chance(id, i + 120)))
      s.tri(low[i], low[j], up[j], hex, number('stone'))
      s.tri(low[i], up[j], up[i], hex, number('stone'))
    }
  for (let i = 1; i + 1 < n; i++) s.tri(crown[0], crown[i], crown[i + 1], toned(color, 1.05), number('stone'))
}
/** A pole for a floodlight: three feet that spread, the pole, an arm across and a lamp at either end of it. */
function mast(s: Sheet, at: At, { high, color }: Thing) {
  const top = lawn + high
  turned(s, at, [[0.09, lawn, color], [0.06, top, color]], 6, color)
  for (let k = 0; k < 3; k++) s.bar(at(Math.cos(k * 2.094) * 1.05, Math.sin(k * 2.094) * 1.05, lawn + 0.06), at(0, 0, lawn + 1.2), 0.08, white)
  s.bar(at(0, -0.75, top - 0.12), at(0, 0.75, top - 0.12), 0.08, color)
  for (const b of [-0.6, 0.6]) {
    block(s, at, [-0.02, 0.3], [b - 0.2, b + 0.2], [top - 0.08, top + 0.14], '#6f7474')
    s.quad(at(0.31, b - 0.17, top - 0.05), at(0.31, b + 0.17, top - 0.05), at(0.31, b + 0.17, top + 0.11), at(0.31, b - 0.17, top + 0.11), '#f1efe4')
  }
}
/** A plate on one post, blank on both sides: `long` is how wide the plate is and `wide` how high. */
function sign(s: Sheet, at: At, { long, wide, high, color }: Thing, corner = false) {
  const top = lawn + high
  block(s, at, [-0.03, 0.03], [-0.03, 0.03], [lawn, top], steel)
  const mid = top - wide / 2 - 0.04
  const face = (off: number): P[] => (corner ? [[0, -0.7], [0.7, 0], [0, 0.7], [-0.7, 0]] : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]).map(([b, y]) => at(off, b * long, mid + y * wide))
  const [front, back] = [face(0.045), face(-0.036)]
  s.quad(front[0], front[1], front[2], front[3], color)
  s.quad(back[3], back[2], back[1], back[0], galvanized)
  // Its edge, so that a plate seen from above is a line and not nothing.
  for (let i = 0; i < 4; i++) s.quad(front[i], front[(i + 1) % 4], back[(i + 1) % 4], back[i], toned(color, 0.9))
}
/** A box truck as it stood beside the lot. */
function truck(s: Sheet, at: At, { long, wide, high, color }: Thing) {
  const [half, b, road] = [long / 2, wide / 2, lawn + 0.13]
  block(s, at, [-half, half - 1.75], [-b, b], [road + 0.85, road + high], white, metal, color)
  block(s, at, [-half + 0.1, half - 0.5], [-b * 0.42, b * 0.42], [road + 0.55, road + 0.85], '#3c4041')
  // The cab, its hood lower than its roof, with the windshield between.
  const c = b * 0.86
  block(s, at, [half - 1.7, half - 0.55], [-c, c], [road + 0.5, road + 2.15], white)
  block(s, at, [half - 0.55, half], [-c, c], [road + 0.5, road + 1.3], white)
  s.quad(at(half - 0.54, -c * 0.92, road + 2.08), at(half - 0.54, c * 0.92, road + 2.08), at(half - 0.12, c * 0.92, road + 1.31), at(half - 0.12, -c * 0.92, road + 1.31), '#33434b', number('glass'))
  for (const side of [-1, 1]) {
    s.quad(at(half - 1.5, side * (c + 0.01), road + 1.35), at(half - 0.65, side * (c + 0.01), road + 1.35), at(half - 0.75, side * (c + 0.01), road + 2), at(half - 1.5, side * (c + 0.01), road + 2), '#33434b', number('glass'))
    for (const a of [-half + 1.5, half - 0.75]) wheel(s, at, a, side * (b - 0.14), road, 0.44, 0.26)
  }
}
/** A wheel standing on the ground, its axle across. */
function wheel(s: Sheet, at: At, a: number, b: number, ground: number, r: number, wide: number, sides = 9) {
  const on = (k: number, side: number) => at(a + Math.cos((k * 2 * Math.PI) / sides) * r, b + (side * wide) / 2, ground + r + Math.sin((k * 2 * Math.PI) / sides) * r)
  for (let k = 0; k < sides; k++) {
    s.quad(on(k, -1), on(k + 1, -1), on(k + 1, 1), on(k, 1), rubber)
    for (const side of [-1, 1]) s.tri(at(a, b + (side * wide) / 2, ground + r), on(k, side), on(k + 1, side), k % 2 ? rubber : '#3d4143')
  }
}

/** One thing of the record. */
export function draw(s: Sheet, thing: Thing, id: number) {
  const { kind, long, wide, high, color } = thing
  const level = frame(thing.at, thing.turn)
  // A bench or a table on the bank stands on the bank, not in the air over it at the height of the lawn.
  const bank = kind === 'table' || kind === 'bench' ? Math.min(0, (slopeAt(thing.at[0], thing.at[1]) ?? lawn) - lawn) : 0
  const at: At = bank ? (x, z, y) => level(x, z, y + bank) : level
  const [a, b, top] = [long / 2, wide / 2, lawn + high]
  if (kind === 'table') table(s, at, thing)
  else if (kind === 'bench') bench(s, at, thing)
  else if (kind === 'shelter') shelter(s, at, thing)
  else if (kind === 'rock') rock(s, at, thing, id)
  else if (kind === 'mast') mast(s, at, thing)
  else if (kind === 'truck') truck(s, at, thing)
  else if (kind === 'sign' || kind === 'diamond') sign(s, at, thing, kind === 'diamond')
  else if (kind === 'cabinet') {
    // A plain block under a lid that falls to all four sides.
    const lid = top - Math.min(0.28, high * 0.22)
    block(s, at, [-a + 0.06, a - 0.06], [-b + 0.06, b - 0.06], [lawn, lid], toned(color, 0.94), stucco)
    const round: XY[] = [[-a, -b], [a, -b], [a, b], [-a, b]]
    round.forEach((p, i) => {
      const q = round[(i + 1) % 4]
      s.tri(at(p[0], p[1], lid), at(q[0], q[1], lid), at(0, 0, top), color, stucco)
      s.quad(at(p[0], p[1], lid - 0.06), at(q[0], q[1], lid - 0.06), at(q[0], q[1], lid), at(p[0], p[1], lid), toned(color, 0.86), stucco)
    })
  } else if (kind === 'board') {
    // A panel between two posts, its face the way it is turned.
    for (const k of [-1, 1]) block(s, at, [-0.05, 0.05], [k * a - 0.05, k * a + 0.05], [lawn, top], '#6d5e4b', wood)
    block(s, at, [-0.03, 0.03], [-a, a], [top - wide, top], color)
    block(s, at, [-0.07, 0.07], [-a - 0.1, a + 0.1], [top, top + 0.05], '#6d5e4b', wood)
  } else if (kind === 'lamp') {
    turned(s, at, [[0.13, lawn, color], [0.08, top, color]], 7, color)
    s.bar(at(0, 0, top - 0.1), at(1.1, 0, top), 0.09, color)
    block(s, at, [0.85, 1.55], [-0.16, 0.16], [top - 0.02, top + 0.14], '#7d8281')
  } else if (kind === 'barrel') {
    turned(s, at, [[a * 0.9, lawn, color], [a, lawn + high * 0.35, color], [a, lawn + high * 0.65, color], [a * 0.92, top - 0.08, toned(color, 1.1)], [a * 0.7, top, toned(color, 1.1)]], 10, '#22282c')
  } else if (kind === 'bin') {
    block(s, at, [-a, a], [-b, b], [lawn + 0.06, top - 0.1], color)
    block(s, at, [-a - 0.04, a + 0.04], [-b - 0.04, b + 0.04], [top - 0.1, top], toned(color, 0.8))
  } else if (kind === 'float') {
    // An inflated ring with a floor of net.
    turned(s, at, [[a * 0.86, lawn - 0.02, toned(color, 0.8)], [a, lawn + high * 0.5, color], [a * 0.8, top, toned(color, 1.08)], [a * 0.58, lawn + high * 0.55, toned(color, 0.9)], [a * 0.55, lawn + high * 0.35, '#6f726c']], 12, '#5d625d')
  } else if (kind === 'tire') {
    turned(s, at, [[a, lawn, color], [a, lawn + high * 0.8, color], [a * 0.86, top, toned(color, 1.25)], [a * 0.62, top - 0.06, toned(color, 0.8)], [a * 0.6, lawn + 0.14, toned(color, 0.8)]], 14, '#5c5a3c')
  } else if (kind === 'box') {
    // Boards on edge round an open middle.
    const w = 0.07
    block(s, at, [-a, a], [-b, -b + w], [lawn, top], color, wood)
    block(s, at, [-a, a], [b - w, b], [lawn, top], toned(color, 0.95), wood)
    block(s, at, [-a, -a + w], [-b + w, b - w], [lawn, top], toned(color, 1.05), wood)
    block(s, at, [a - w, a], [-b + w, b - w], [lawn, top], toned(color, 0.9), wood)
    s.quad(at(-a, b, lawn + 0.2), at(a, b, lawn + 0.2), at(a, -b, lawn + 0.2), at(-a, -b, lawn + 0.2), toned(color, 0.35))
  } else if (kind === 'guard') {
    block(s, at, [-a, a], [-b, b], [lawn, top], color)
    block(s, at, [-a - 0.005, a + 0.005], [-b - 0.005, b + 0.005], [top - 0.3, top - 0.18], '#4b4a42')
  } else if (kind === 'keypad') {
    block(s, at, [-0.04, 0.04], [-0.04, 0.04], [lawn, top - 0.3], color)
    block(s, at, [-0.08, 0.08], [-0.11, 0.11], [top - 0.3, top], '#50555a')
  } else {
    // A bar of concrete that stops a wheel, a slab, a plank, a stake: a block is all they are.
    const made = kind === 'stop' || kind === 'slab' ? concrete : wood
    const ground = kind === 'stop' ? levels.slab : lawn
    block(s, at, [-a, a], [-b, b], [ground, ground + high], kind === 'slab' || kind === 'stop' ? color : toned(color, 0.9), made, color)
  }
}

/** An empty road trailer of a keelboat: two long beams, a tongue, cross members, two axles, the pads a hull leans on, and the white boards at its front. */
function keelTrailer(s: Sheet, { tongue, tail, guards, body }: (typeof south.trailers)[number], id: number) {
  const long = Math.hypot(tongue[0] - tail[0], tongue[1] - tail[1])
  const at = frame(tail, (Math.atan2(tongue[0] - tail[0], tail[1] - tongue[1]) * 180) / Math.PI)
  const [low, deck, half] = [lawn + 0.12, lawn + 0.62, 0.92]
  const neck = long * 0.68
  const hex = chance(id, 5) < 0.7 ? galvanized : '#6b7072'
  for (const k of [-1, 1]) {
    s.bar(at(0, k * half * 0.72, deck), at(neck, k * half * 0.72, deck), 0.12, hex)
    s.bar(at(neck, k * half * 0.72, deck), at(long * 0.9, 0, deck - 0.06), 0.12, hex)
    for (const a of [0.1, 0.17].map((t) => long * (t + 0.05))) wheel(s, at, a + (a > long * 0.18 ? 0.5 : 0), k * (half + 0.12), low - 0.02, 0.32, 0.2, 8)
    s.quad(at(long * 0.08, k * (half + 0.02), deck + 0.14), at(long * 0.36, k * (half + 0.02), deck + 0.14), at(long * 0.36, k * (half + 0.27), deck + 0.12), at(long * 0.08, k * (half + 0.27), deck + 0.12), toned(hex, 0.92))
    // The pads on their posts, that lean in on the hull.
    for (const a of [neck * 0.16, neck * 0.86]) {
      s.bar(at(a, k * half * 0.72, deck), at(a, k * half * 0.62, deck + 0.8), 0.07, hex)
      s.quad(at(a - 0.16, k * half * 0.6, deck + 0.62), at(a + 0.16, k * half * 0.6, deck + 0.62), at(a + 0.16, k * half * 0.4, deck + 0.94), at(a - 0.16, k * half * 0.4, deck + 0.94), '#5f6d86')
    }
  }
  s.bar(at(long * 0.84, 0, deck - 0.05), at(long, 0, deck - 0.12), 0.11, hex)
  s.bar(at(long * 0.93, 0.1, lawn), at(long * 0.93, 0.1, deck + 0.14), 0.07, hex)
  for (const a of [0.02, neck * 0.34, neck * 0.7, neck]) s.bar(at(a, -half * 0.72, deck), at(a, half * 0.72, deck), 0.1, hex)
  // The bed for the keel down the middle.
  block(s, at, [neck * 0.2, neck * 0.82], [-0.16, 0.16], [deck - 0.24, deck - 0.12], '#7b6d58', wood)
  // The white boards, in a V where the bow comes to rest: they keep the stones of the road off the hull.
  for (const k of guards === 2 ? [-1, 1] : guards ? [chance(id, 6) < 0.5 ? -1 : 1] : []) s.quad(at(neck * 0.92, k * 1.02, deck + 0.12), at(long * 0.84, k * 0.14, deck + 0.12), at(long * 0.8, k * 0.34, deck + 0.86), at(neck * 0.9, k * 1.16, deck + 0.86), white)
  if (body) block(s, at, [neck * 0.18, neck * 0.62], [-half * 0.66, half * 0.66], [deck + 0.02, deck + 0.24], body === 'blue' ? '#4d74a6' : body === 'yellow' ? '#d9b24c' : white)
}

/** The hull of a pram in outline, from its blunt bow to its transom, as wide as the boat is there. */
const pram: [along: number, wide: number, deep: number][] = [[0, 0.52, 0.3], [0.2, 0.86, 0.4], [0.5, 1.1, 0.42], [0.8, 1.06, 0.4], [1, 0.92, 0.36]]
const pramLong = 2.3
/** A pram turned over on the grass, or standing on its transom in the rack: `up` says how its length and its depth lie. */
function hullOf(s: Sheet, at: (along: number, across: number, deep: number) => P, hex: string) {
  const section = ([t, w, d]: (typeof pram)[number]) => [[-w / 2, 0], [-w * 0.42, d * 0.7], [-w * 0.2, d], [w * 0.2, d], [w * 0.42, d * 0.7], [w / 2, 0]].map(([b, y]) => at(t * pramLong, b, y))
  const all = pram.map(section)
  for (let i = 0; i + 1 < all.length; i++) for (let k = 0; k < 5; k++) s.quad(all[i][k], all[i][k + 1], all[i + 1][k + 1], all[i + 1][k], k === 2 ? toned(hex, 1.02) : k % 4 ? hex : toned(hex, 0.92))
  for (const end of [all[0], all[all.length - 1]]) for (let k = 1; k < 5; k++) s.tri(end[0], end[k], end[k + 1], toned(hex, 0.86))
}

/** Letters as strokes in a square of one. */
const letters: Record<string, XY[][]> = {
  '1': [[[0.2, 0.8], [0.55, 1], [0.55, 0]]],
  '0': [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
  M: [[[0, 0], [0, 1], [0.5, 0.45], [1, 1], [1, 0]]],
  P: [[[0, 0], [0, 1], [1, 1], [1, 0.46], [0, 0.46]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.52], [1, 0.52]]],
}

/** Water on asphalt. */
const wet: Mark = [0.85, 0.84, 0.815]
/** Damp ground under the sand, turned up by wheels. */
const dug: Mark = [0.72, 0.7, 0.68]
/** The dark at the foot of a post, and the dry grass and sand along a row of them. */
const soil: Mark = [0.42, 0.4, 0.38],
  thin: Mark = [1.4, 1.22, 1.38]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mix = (a: XY, b: XY, t: number): XY => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
const apart = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** The place a share of the way along a line. */
function along(line: XY[], share: number): XY {
  const runs = line.slice(1).map((p, i) => apart(line[i], p))
  let left = share * runs.reduce((a, b) => a + b, 0)
  for (let i = 0; i < runs.length; i++) {
    if (left <= runs[i] || i === runs.length - 1) return mix(line[i], line[i + 1], left / runs[i])
    left -= runs[i]
  }
  return line[0]
}
/** A tone between those of a scale, each named with how far along it holds. */
const between = (scale: [far: number, hex: string][], t: number) => {
  const k = Math.max(1, scale.findIndex(([far]) => far >= t))
  const [[from, one], [to, two]] = [scale[k - 1], scale[k]]
  return '#' + new T.Color(one).lerp(new T.Color(two), Math.min(1, Math.max(0, (t - from) / (to - from)))).getHexString()
}

/** What shows through the water, and bare soil on a bank: a film that lies close over either, each corner with its color and how strongly it covers. */
export class Sunk {
  private places: number[] = []
  private tones: number[] = []
  /** A net of corners, row by row. `at` gives a corner its place, and `tone` its color and how much of the water it covers. */
  net(rows: number, wide: number, at: (row: number, k: number) => XY, tone: (row: number, k: number) => [hex: string, much: number], high: (p: XY) => number = () => waterLevel + 0.02) {
    const c = new T.Color()
    const corner = (i: number, k: number) => {
      const [x, z] = at(i, k),
        [hex, much] = tone(i, k)
      c.set(hex)
      this.places.push(x, high([x, z]), z)
      this.tones.push(c.r, c.g, c.b, Math.max(0, Math.min(1, much)))
    }
    for (let i = 0; i < rows; i++)
      for (let k = 0; k < wide; k++) {
        // Wound to face up whichever way round the net was laid.
        const [p, q, r] = [at(i, k), at(i + 1, k), at(i, k + 1)]
        const up = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0
        for (const [a, b] of up ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) corner(i + a, k + b)
      }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.places, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.places.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tones, 4))
    return g
  }
}

/** Concrete that falls from a level into the water, by where it bends down and where it meets the water: the height of a place `m` meters down from its top edge. */
const falling = (level: number, bend: number, water: number, m: number) => (m <= bend ? level : level - ((m - bend) * (level - waterLevel)) / (water - bend))
/** A row of corners across a slope, that never lies under the ground of the shore. */
const over = ([x, z]: XY, y: number, up = 0.012): P => [x, Math.max(y, (slopeAt(x, z) ?? -9) + up), z]

/**
 * The height of the boat ramp's concrete at a place in the scene, or nothing where the ramp is not: one plane from the end of
 * the asphalt down to the water and on under it, as the lidar has it.
 */
export function rampAt(x: number, z: number): number | undefined {
  const { edge: [e0, e1], bend: [b0, b1], water: [w0, w1] } = south.ramp
  const [fx, fz] = [(w1[0] - e1[0]) / apart(e1, w1), (w1[1] - e1[1]) / apart(e1, w1)]
  // The top edge does not lie square to the way down, so how far down a place is counts from the edge at its own share of the width.
  const u = ((x - e0[0]) * -fz + (z - e0[1]) * fx) / ((e1[0] - e0[0]) * -fz + (e1[1] - e0[1]) * fx),
    m = (x - e0[0] - (e1[0] - e0[0]) * u) * fx + (z - e0[1] - (e1[1] - e0[1]) * u) * fz
  if (u < 0 || u > 1 || m < 0 || m > 14) return
  return falling(levels.ramp, lerp(apart(e0, b0), apart(e1, b1), u), lerp(apart(e0, w0), apart(e1, w1), u), m)
}
/** The concrete of the boat ramp from dry to wet to where weed grows, by how far down to the water it is. */
const tide: [far: number, hex: string][] = [[0, '#c3bfb0'], [0.42, '#b9b4a4'], [0.7, '#aaa590'], [0.86, '#8f896e'], [0.97, '#77734f'], [1.3, '#6b6d4c']]
/** What shows of concrete under the water, from the water's edge out. */
const drowned: [far: number, hex: string][] = [[0, '#8f8b68'], [0.1, '#a3a081'], [0.35, '#8e8d67'], [0.7, '#6c7049'], [1, '#535b3d']]

/** The boat ramp: its concrete, the two walks beside it, and what of it shows under the water. */
function boatRamp(s: Sheet, sunk: Sunk) {
  const { edge: [e0, e1], bend: [b0, b1], water: [w0, w1], abutments } = south.ramp
  const { every, groove, sunk: { far } } = record.ramp
  const wide = 8
  /** Where it bends down and where it meets the water at a share of its width, in meters from its top edge, and the way down there. */
  const side = (u: number) => {
    const [top, water] = [mix(e0, e1, u), mix(w0, w1, u)]
    const w = apart(top, water)
    return { top, w, b: apart(top, mix(b0, b1, u)), way: [(water[0] - top[0]) / w, (water[1] - top[1]) / w] as XY }
  }
  const sides = Array.from({ length: wide + 1 }, (_, k) => side(k / wide))
  const at = (k: number, m: number): XY => [sides[k].top[0] + sides[k].way[0] * m, sides[k].top[1] + sides[k].way[1] * m]
  const on = (k: number, m: number, up = 0): P => over(at(k, m), falling(levels.ramp, sides[k].b, sides[k].w, m) + up)
  const last = Math.max(...sides.map((q) => q.w)) + 0.9
  for (let i = 0; i * every < last; i++) {
    const [m, g, n] = [i * every, (i + 1) * every - groove, (i + 1) * every]
    for (let k = 0; k < wide; k++) {
      const t = (m + every / 2) / ((sides[k].w + sides[k + 1].w) / 2)
      // The two lanes are darker where the wheels come up wet.
      const lane = k % 4 === 1 || k % 4 === 2 ? 0.955 : 1
      const hex = toned(between(tide, Math.min(1.3, t)), lane * (0.975 + 0.05 * chance(i * 9 + k, 31)))
      s.quad(on(k, m), on(k + 1, m), on(k + 1, g), on(k, g), hex, concrete)
      s.quad(on(k, g), on(k + 1, g), on(k + 1, n), on(k, n), toned(hex, 0.92), concrete)
    }
  }
  for (const ring of abutments) {
    s.flat(ring, [], levels.apron + 0.004, record.ramp.abutments.color, concrete)
    s.band(ring, waterLevel - 0.6, levels.apron + 0.004, toned(record.ramp.abutments.color, 0.84), concrete)
  }
  // Under the water it is pale and green, palest where the wheels keep it clean, and gone ten meters out.
  const rows = 9
  sunk.net(rows, wide + 2, (i, k) => {
    const u = Math.max(0, Math.min(1, (k - 1) / wide)),
      { top, way, w } = side(u)
    const out = k === 0 ? -1.3 : k === wide + 2 ? 1.3 : 0
    const m = w - 0.35 + ((far + 0.35) * i) / rows
    return [top[0] + way[0] * m - way[1] * out, top[1] + way[1] * m + way[0] * out]
  }, (i, k) => {
    const t = i / rows
    return [toned(between(drowned, t), k % 4 === 2 || k % 4 === 3 ? 1.08 : 0.97), k === 0 || k === wide + 2 ? 0 : 0.96 * (1 - t ** 1.6)]
  })
}

/** The wall in the water off the ramp: its cap of small pale stones set close, with dark gaps between them, and the loose stones along its foot. */
function breakwater(s: Sheet) {
  const { width, color } = record.breakwater,
    { line, top } = rampDocks.wall
  let id = 7000
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = apart(a, b),
      n = Math.round(long / 0.34)
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    /** A corner of one of its stones, `off` from its middle: those of two that meet are the same. Its edges run straight. */
    const at = (k: number, off: number, y: number, rough: number): P => {
      const r = (q: number) => chance(id + k * 5 + Math.round(off * 3), q) - 0.5
      const [d, wide] = [(long * k) / n + (k > 0 && k < n ? r(3) * 0.16 : 0), off * width * 0.5 + r(1) * rough * (Math.abs(off) < 1 ? 1.4 : 0.4)]
      return [a[0] + ux * d - uz * wide, y + r(2) * rough * 0.7, a[1] + uz * d + ux * wide]
    }
    const across = [-1, -0.36, 0.32, 1]
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < 3; j++) {
        const c = [at(k, across[j], top, 0.12), at(k, across[j + 1], top, 0.12), at(k + 1, across[j + 1], top, 0.12), at(k + 1, across[j], top, 0.12)]
        const [speck, own] = [chance(id + k * 3 + j, 3), chance(id + k * 3 + j, 4)]
        const tone = speck > 0.72 ? 1.08 : speck < 0.16 ? 0.7 : 0.9 + 0.12 * own
        s.tri(c[0], c[1], c[2], toned(color, tone), number('stone'))
        s.tri(c[0], c[2], c[3], toned(color, tone * (0.9 + 0.16 * chance(id + k * 3 + j, 5))), number('stone'))
      }
      if (k % 2) continue
      const to = Math.min(k + 2, n)
      for (const off of [-1, 1]) {
        const [p, m, q] = [at(k, off, top, 0.12), at(Math.min(k + 1, n), off, top, 0.12), at(to, off, top, 0.12)]
        const [u, v] = [at(k, off * 1.25, waterLevel - 0.3, 0.2), at(to, off * 1.25, waterLevel - 0.3, 0.2)]
        const hex = toned('#8b8674', 0.86 + 0.26 * chance(id + k * 3 + off, 6))
        s.quad(u, v, q, p, hex, number('stone'))
        if (to > k + 1) s.tri(p, q, m, hex, number('stone'))
      }
    }
    for (const [end, k, way] of [[a, 0, -1], [b, n, 1]] as [XY, number, number][]) if (end === line[0] || end === line[line.length - 1]) {
      const [p, q] = [at(k, -1, top, 0.12), at(k, 1, top, 0.12)]
      s.quad([p[0] + ux * way * 0.1, waterLevel - 0.3, p[2] + uz * way * 0.1], [q[0] + ux * way * 0.1, waterLevel - 0.3, q[2] + uz * way * 0.1], q, p, '#8b8674', number('stone'))
    }
    id += 700
  }
  // Loose stones, their heads just out of the water. What the photograph shows as one broad fleck is several that lie together.
  south.foam.forEach(({ at: [x, z], size }, i) => {
    const [wide, own] = [Math.min(size, 0.62), chance(i, 20) * 3]
    const corner = (k: number, reach: number, y: number): P => {
      const [t, r] = [(k * Math.PI) / 2.5 + own, wide * reach * (0.8 + 0.4 * chance(i, k + 21))]
      return [x + Math.cos(t) * r, y, z + Math.sin(t) * r * (0.6 + 0.35 * chance(i, 31))]
    }
    const hex = toned('#dcd9ca', 0.88 + 0.16 * chance(i, 30))
    const high = waterLevel + 0.05 + wide * (0.14 + 0.12 * chance(i, 32))
    for (let k = 0; k < 5; k++) {
      const m = (k + 1) % 5
      s.quad(corner(m, 0.56, waterLevel - 0.06), corner(k, 0.56, waterLevel - 0.06), corner(k, 0.34, high), corner(m, 0.34, high), toned(hex, 0.8), number('stone'))
      if (k > 0 && k < 4) s.tri(corner(0, 0.34, high), corner(m, 0.34, high), corner(k, 0.34, high), hex, number('stone'))
    }
  })
}

/** The old ramp of the seaplanes: one apron of weathered concrete that falls into the water, its hairline joints, and what is left of the piers. */
function seaplaneRamp(s: Sheet, sunk: Sunk) {
  const { seaplane } = record,
    { apron, top, bend, water, joints, cracks, strip: north, walk, piers, beam, brush } = south.seaplane
  const y = levels.apron
  s.flat(apron, [], y, laidAs('concrete', seaplane.apron.color, 1.05), concrete)
  s.flat(north, [], y, seaplane.strip.color, concrete)
  s.band(apron, lawn - 0.1, y, toned(seaplane.apron.color, 0.78), concrete)
  // The west part, in squares that differ a little as poured concrete does, level to where it bends and then down to the water and under it.
  const [rows, wide] = [14, 7]
  const reach = (u: number) => { const [a, b, w] = [along(top, u), along(bend, u), along(water, u)]; return { a, b: apart(a, b), w: apart(a, w), way: [(w[0] - a[0]) / apart(a, w), (w[1] - a[1]) / apart(a, w)] as XY } }
  const at = (i: number, k: number): P => {
    const { a, b, w, way } = reach(k / wide)
    const m = ((w + 0.8) * i) / rows
    return over([a[0] + way[0] * m, a[1] + way[1] * m], falling(y, b, w, m))
  }
  const wash: [number, string][] = [[0, seaplane.fall.color], [0.7, seaplane.fall.color], [0.82, '#d2cbb8'], [0.91, '#a8a186'], [1, '#6f6b49'], [1.1, '#5d5c3d']]
  for (let i = 0; i < rows; i++) for (let k = 0; k < wide; k++) s.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), toned(between(wash, (i + 0.5) / rows), (0.98 + 0.03 * chance(i * 11 + k, 41)) * (i * (reach(k / wide).w + 0.8) > reach(k / wide).b * rows ? 1.17 : 1)), concrete)
  for (const k of [0, wide]) for (let i = 0; i < rows; i++) { const [p, q] = [at(i, k), at(i + 1, k)]; s.quad([p[0], waterLevel - 0.4, p[2]], [q[0], waterLevel - 0.4, q[2]], q, p, toned(seaplane.fall.color, 0.72), concrete) }
  for (const line of joints) s.ribbon(line, 0.035, y + 0.003, '#a9a28f')
  // Weeds in the cracks, in tufts and not in a line.
  cracks.forEach((line, n) => {
    const long = line.slice(1).reduce((sum, p, i) => sum + apart(line[i], p), 0)
    s.ribbon(line, 0.028, y + 0.002, '#9a927b')
    for (let d = 0, i = 0; d < long; d += 0.1 + 0.62 * chance(i, 49 + n) ** 2, i++) {
      const [x, z] = along(line, d / long)
      const lie = Math.max(y, (slopeAt(x, z) ?? -9) + 0.02) + 0.003
      const [r, t] = [0.02 + 0.15 * chance(i, 50 + n) ** 3, chance(i, 52 + n) * 3]
      const corner = (k: number): P => [x + Math.cos(t + k * 1.57) * r * (k % 2 ? 0.6 : 1.5), lie, z + Math.sin(t + k * 1.57) * r * (k % 2 ? 1 : 1.9)]
      s.quad(corner(3), corner(2), corner(1), corner(0), chance(i, 54) < 0.55 ? '#80794f' : '#8f7f5e')
      if (r > 0.1) for (let k = 0; k < 3; k++) s.tri([x - 0.05, lie, z + 0.03 * k], [x + 0.05, lie, z - 0.03 * k], [x + 0.12 * (chance(i, 55 + k) - 0.5), lie + 0.12 + 0.1 * chance(i, 58 + k), z + 0.12 * (chance(i, 61 + k) - 0.5)], '#7d8248')
    }
  })
  const half = seaplane.walk.width / 2
  walk.slice(1).forEach((q, i) => block(s, frame(walk[i], (Math.atan2(q[0] - walk[i][0], walk[i][1] - q[1]) * 180) / Math.PI), [-half, apart(walk[i], q) + half], [-half, half], [lawn - 0.6, y + 0.012], toned(seaplane.walk.color, 0.86), concrete, seaplane.walk.color))
  // The south pier: two beams on their piles, the planks that are left, and between them the water.
  const { color, slat, gap } = seaplane.piers
  const deck = fixed - 0.1
  piers.forEach(({ line: [a, b], width, whole }, n) => {
    const long = apart(a, b)
    const f = frame(a, (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI)
    for (const k of [-1, 1]) s.bar(f(0, k * (width / 2 - 0.12), deck - 0.14), f(long, k * (width / 2 - 0.12), deck - 0.14), 0.16, toned(color, 0.62), wood)
    for (let d = 0.1, i = 0; d < long - 0.1; i++) {
      const close = whole.some(([from, to]) => d / long > from && d / long < to)
      const lean = close ? 0 : 0.09 * (chance(i, 70 + n) - 0.5)
      const [out, q] = [width / 2 - 0.12 * chance(i, 72 + n), d + lean]
      const hex = toned(color, 0.84 + 0.24 * chance(i, 74 + n))
      s.quad(f(q, out, deck), f(q + slat, out, deck), f(d + slat, -out, deck), f(d, -out, deck), hex, wood)
      s.quad(f(d, -out, deck), f(q, out, deck), f(q, out, deck - 0.05), f(d, -out, deck - 0.05), toned(hex, 0.6), wood)
      d += close ? slat + 0.02 : gap * (0.75 + 0.5 * chance(i, 76 + n))
    }
  })
  s.bar([beam[0][0], waterLevel + 0.12, beam[0][1]], [beam[1][0], waterLevel + 0.12, beam[1][1]], 0.24, seaplane.beam.color, wood)
  // The bank north of it, pale soil with scrub on it, laid close over the slope of the shore and lost in the grass and at the water.
  const { bank } = seaplane
  const [north0, south0, south1] = bank.box.map((p) => spot(p)) as XY[]
  const [cols, down] = [Math.round((south1[0] - north0[0]) / bank.every), Math.round((south0[1] - north0[1]) / bank.every)]
  const place = (i: number, k: number): XY => [north0[0] + k * bank.every, north0[1] + i * bank.every]
  sunk.net(down, cols, place, (i, k) => {
    const [x, z] = place(i, k)
    const low = (slopeAt(x, z) ?? -9) - waterLevel
    const rim = Math.min(i, down - i, k, cols - k) / 3
    const spread = 0.5 + 0.22 * Math.sin(x * 1.9 + z * 0.7) + 0.22 * Math.sin(z * 1.6 - x * 0.8) + 0.3 * (chance(i * 37 + k, 57) - 0.5)
    return [toned(between([[0, '#5f5838'], [0.3, '#7d7350'], [0.6, bank.color], [1.4, bank.color]], low), 0.84 + 0.3 * chance(i * 37 + k, 58)), low < 0 ? 0 : Math.min(1, Math.max(0, rim), low * 5) * Math.min(1, 0.45 + spread * 0.9)]
  }, ([x, z]) => Math.max(slopeAt(x, z) ?? lawn, waterLevel) + 0.035)
  for (const [n, { at: [x, z], wide: w, high, dead }] of brush.entries()) shrub(s, [x, z], w, high, dead, 900 + n * 90)
  // Under the water: a dark line of weed at its foot, and then the concrete, greener and fainter.
  const { far } = seaplane.fall
  sunk.net(6, wide, (i, k) => {
    const { a, w, way } = reach(k / wide)
    const m = w - 0.4 + [0, 0.7, 1.3, 2.4, 4.6, far][Math.min(5, i)] + (i === 6 ? 1.5 : 0)
    return [a[0] + way[0] * m, a[1] + way[1] * m]
  }, (i, k) => [['#5a5636', '#3f412a', '#5c6340', '#66704a', '#5c6846', '#4f5d42', '#4f5d42'][i], [0.98, 0.9, 0.82, 0.66, 0.34, 0.08, 0][i] * (k === 0 || k === wide ? 0.55 : 1)])
}

/**
 * Off the corner where the dog beach meets the mangroves the film of the shallows folds over itself and lies twice as dark in a
 * fan of straight edges (shore.ts, whose readings there look out into a hollow corner). The bay is even there in the photograph:
 * a soft patch in the tones on either side of it, from the brown over the sand to the green of the deep, lies over the fold.
 */
function smoothed(sunk: Sunk) {
  const tones = record.shallows.tones as [number, string][]
  const [a, b] = record.shallows.line.map(spot)
  const long = apart(a, b),
    { wide } = record.shallows
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const [rows, cols] = [10, 8]
  const at = (i: number, k: number): XY => { const [d, off] = [(long * i) / rows, ((k / cols) - 0.5) * wide]; return [a[0] + ux * d - uz * off, a[1] + uz * d + ux * off] }
  const west = tones[0][0]
  sunk.net(rows, cols, at, (i, k) => {
    const edge = Math.min(i, rows - i, k, cols - k) / 2.5
    return [between(tones.map(([x, hex]) => [x - west, hex]), at(i, k)[0] - west), 0.9 * Math.min(1, edge) ** 0.7]
  })
}

/**
 * The hollow corner south of the old boat ramp, between its wall and the mangroves. Sand has washed in there, and the photograph of
 * December 2022 shows it through the water, pale brown at the wall and gone in the olive of the basin some eighteen meters out.
 * The film of the shallows reads a corner from both of its walls and left this one as dark as the deep.
 */
function washedIn(sunk: Sunk) {
  const [rows, cols] = [14, 9]
  const [north, south, east, wide] = [1204, 1236, 1041.5, 24]
  const at = (i: number, k: number): XY => [east - wide * (k / cols) + 2.5 * Math.max(0, i / rows - 0.4), north + ((south - north) * i) / rows]
  sunk.net(rows, cols, at, (i, k) => {
    const [x, z] = at(i, k)
    // West of the wall's end the water is open to the north, and the sand gives out that way as well.
    const open = x > 1030.5 ? 1 : Math.min(1, (z - north) / 5)
    const out = east - x + 5 * (chance(i, k, 419) - 0.5) * (k > 1 ? 1 : 0)
    return [between([[0, '#90865a'], [5, '#837b50'], [10, '#777149'], [16, '#646544'], [24, '#555a3f']], out), 0.88 * Math.max(0, 1 - k / cols) ** 0.6 * open * Math.min(1, (rows - i) / 5)]
  })
}

/** Brush on a bank: stems that spread from one root, and leaves in tufts on them, or none where it is dead. */
function shrub(s: Sheet, [x, z]: XY, wide: number, high: number, dead: boolean, id: number) {
  const foot = Math.max(slopeAt(x, z) ?? lawn, waterLevel) - 0.05
  const stems = dead ? 16 : 11
  for (let i = 0; i < stems; i++) {
    const [t, r] = [chance(id, i) * 6.283, (0.25 + 0.75 * chance(id, i + 20)) * wide * 0.5]
    const tip: P = [x + Math.cos(t) * r, foot + high * (0.45 + 0.55 * chance(id, i + 40)) * (1 - 0.35 * (r / wide)), z + Math.sin(t) * r]
    s.bar([x + Math.cos(t) * r * 0.15, foot, z + Math.sin(t) * r * 0.15], tip, dead ? 0.035 : 0.045, toned(dead ? '#8d8068' : '#6d5f49', 0.8 + 0.4 * chance(id, i + 60)), wood)
    if (dead) continue
    for (let k = 0; k < 13; k++) {
      const c = (q: number) => chance(id + k + 1, i * 4 + q) - 0.5
      const [px, py, pz] = [tip[0] + c(0) * wide * 0.52, tip[1] - 0.1 + c(1) * high * 0.6, tip[2] + c(2) * wide * 0.52]
      const [size, turn] = [0.17 + 0.15 * (c(3) + 0.5), c(1) * 9 + k]
      const [ax, az] = [Math.cos(turn) * size, Math.sin(turn) * size]
      const lit = 0.72 + 0.5 * Math.max(0, Math.min(1, (py - foot) / high)) + 0.16 * c(2)
      s.quad([px - ax, py - size * 0.3, pz - az], [px + az * 0.8, py - size * 0.1, pz - ax * 0.8], [px + ax, py + size * 0.45, pz + az], [px - az * 0.8, py + size * 0.2, pz + ax * 0.8], toned('#6c7a3e', lit), number('plain'))
    }
  }
}

/** The two edges of a dock along a line, corner by corner, with its bends mitred. */
function edges(line: XY[], wide: number): [XY[], XY[]] {
  const ring = strip(line, wide)
  return [ring.slice(0, line.length), ring.slice(line.length, line.length * 2).reverse()]
}
/** The boards or the slabs of a dock, each its own tone, laid over the plain deck of the harbour (marina.ts): `step` is how far it is from one to the next. */
function laid(s: Sheet, line: XY[], wide: number, y: number, step: number, hex: string, made: number, seed: number, seam = 0) {
  const [left, right] = edges(line, wide)
  for (let i = 0; i + 1 < line.length; i++) {
    const n = Math.max(1, Math.round(apart(line[i], line[i + 1]) / step))
    for (let k = 0; k < n; k++) {
      const [a, b, c, d] = [mix(left[i], left[i + 1], k / n), mix(left[i], left[i + 1], (k + 1) / n), mix(right[i], right[i + 1], (k + 1) / n), mix(right[i], right[i + 1], k / n)]
      const old = chance(seed + k, i + 80)
      s.quad([d[0], y, d[1]], [c[0], y, c[1]], [b[0], y, b[1]], [a[0], y, a[1]], toned(hex, seam ? 0.965 + 0.06 * old : old > 0.93 ? 1.13 : 0.88 + 0.2 * old), made)
      if (seam && k) s.ribbon([a, d], seam, y + 0.004, toned(hex, 0.72))
    }
  }
}
/** A rim along both edges of a dock. */
function rimmed(s: Sheet, line: XY[], wide: number, y: number, rim: number, hex: string, made = 0) {
  for (const edge of edges(line, wide - rim)) s.ribbon(edge, rim, y, hex, made)
}
/** Heights the docks and the quay of the club stand at, as `steps` names them. The lidar has the landing 0.9 m over the water where the quay is 1.63. */
const stories: Record<Level, number> = { quay: levels.slab + 0.012, landing: waterLevel + 0.84, dock: afloat + 0.012 }

/** What is fastened to the floats of the public ramp: panels, a pale rim, a rubber edge, cleats, the collars that ride on the piles, and the plates at the foot of each way down. */
function rampFloats(s: Sheet) {
  const y = afloat + 0.015
  const pale = '#dddccf'
  const { runs, platform, piles, gangways } = rampDocks
  const all = [...runs, { line: [platform.a, platform.b], wide: platform.wide }]
  all.forEach(({ line, wide }, n) => {
    const top = n < runs.length ? y : afloat
    laid(s, line, wide, top + 0.004, 3.05, pale, concrete, 300 + n * 40, 0.045)
    rimmed(s, line, wide, top + 0.01, 0.13, '#eceae0')
    // The rubber along its sides stands out from them by the width of a hand.
    const ring = strip(line, wide + 0.09)
    s.band(ring.slice(0, -1), top - 0.2, top - 0.05, '#3a3d3c')
    const lip = strip(line, wide + 0.05)
    s.ribbon(lip, 0.05, top - 0.05, '#4a4d4b')
    for (const side of edges(line, wide - 0.34))
      for (let i = 0; i + 1 < side.length; i++) {
        const long = apart(side[i], side[i + 1]),
          m = Math.max(1, Math.round(long / 4.6))
        const way = (Math.atan2(side[i + 1][0] - side[i][0], side[i][1] - side[i + 1][1]) * 180) / Math.PI
        for (let k = 0; k < m; k++) cleat(s, mix(side[i], side[i + 1], (k + 0.5) / m), way, top + 0.01)
      }
  })
  for (const p of piles) {
    // A hoop of six bars round the pile, held to the float by two arms.
    const near = all.flatMap(({ line, wide }) => line.slice(1).map((b, i) => ({ a: line[i], b, wide }))).map(({ a, b }) => { const l = apart(a, b); const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l ** 2)); return mix(a, b, t) }).sort((a, b) => apart(a, p) - apart(b, p))[0]
    const turn = Math.atan2(near[1] - p[1], near[0] - p[0])
    const on = (k: number, r: number): P => [p[0] + Math.cos(turn + (k * Math.PI) / 3 + Math.PI / 6) * r, y + 0.06, p[1] + Math.sin(turn + (k * Math.PI) / 3 + Math.PI / 6) * r]
    for (let k = 0; k < 6; k++) s.bar(on(k, 0.42), on(k + 1, 0.42), 0.085, '#c9ccc7')
    const [ux, uz] = [Math.cos(turn), Math.sin(turn)]
    for (const k of [-1, 1]) s.bar([p[0] + ux * 0.36 - uz * 0.2 * k, y + 0.05, p[1] + uz * 0.36 + ux * 0.2 * k], [p[0] + ux * 0.95 - uz * 0.42 * k, y + 0.03, p[1] + uz * 0.95 + ux * 0.42 * k], 0.085, '#b9bdb8')
  }
  for (const { head, foot, wide } of gangways) {
    const l = apart(head, foot),
      [ux, uz] = [(foot[0] - head[0]) / l, (foot[1] - head[1]) / l]
    const plate = (from: number, to: number, half: number, up: number, hex: string) => {
      const ring = ([[from, -half], [to, -half], [to, half], [from, half]] as XY[]).map(([a, b]): XY => [foot[0] + ux * a - uz * b, foot[1] + uz * a + ux * b])
      s.flat(ring, [], up, hex, metal)
      s.band(ring, up - 0.05, up, toned(hex, 0.7))
    }
    // The plate it slides on, and the small step beside its foot.
    plate(-0.25, 0.75, wide / 2 + 0.12, y + 0.075, '#b9bdb7')
  }
}
/** A cleat of iron: a foot and two horns. */
function cleat(s: Sheet, p: XY, way: number, y: number) {
  const at = frame(p, way)
  block(s, at, [-0.06, 0.06], [-0.045, 0.045], [y, y + 0.07], '#6d7371')
  block(s, at, [-0.17, 0.17], [-0.03, 0.03], [y + 0.065, y + 0.105], '#7f8684')
}

/** The docks of the yacht club close to: their boards and slabs, the stringers along their edges, the steps down from the quay, and what stands on them. */
function clubDocks(s: Sheet) {
  club.docks.forEach(({ line, width, of, low }, n) => {
    const y = (low ? afloat : fixed - 0.012 * (n % 3)) + 0.006
    const timber = of === 'timber'
    laid(s, line, width, y, timber ? 0.29 : 4.9, timber ? (low ? '#c6c1b0' : '#bdb19b') : '#cbc9bf', timber ? wood : concrete, 2000 + n * 300, timber ? 0 : 0.05)
    rimmed(s, line, width, y + 0.006, timber ? 0.12 : 0.16, timber ? '#d8d3c3' : '#d6d4ca', timber ? wood : concrete)
  })
  club.fingers.forEach(({ root, tip }, n) => laid(s, [root, tip], record.club.fingers.width, fixed - 0.044, 0.42, '#c1bcad', wood, 5000 + n * 40))
  const { posts, boxes, dashes } = south.fittings
  const { high, dashes: stripe } = record.club.fittings
  const deckAt = (p: XY) => {
    const at = club.docks.find(({ line, width }) => line.slice(1).some((b, i) => { const [a, l] = [line[i], apart(line[i], b)]; const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l ** 2)); return apart(mix(a, b, t), p) < width / 2 + 0.6 }))
    return (at?.low ? afloat : fixed) + 0.006
  }
  for (const p of posts) {
    const y = deckAt(p)
    s.block(...p, 0.09, y, y + high, '#d6d3c8')
    s.block(...p, 0.17, y + high, y + high + 0.16, '#3f4546')
  }
  for (const { at, turn, long, wide, high: up } of boxes) {
    const f = frame(at, turn),
      y = deckAt(at)
    block(s, f, [-long / 2, long / 2], [-wide / 2, wide / 2], [y, y + up - 0.06], '#d9d8d1')
    block(s, f, [-long / 2 - 0.03, long / 2 + 0.03], [-wide / 2 - 0.03, wide / 2 + 0.03], [y + up - 0.06, y + up], '#eeede7')
  }
  const full = dashes.slice(1).reduce((sum, p, i) => sum + apart(dashes[i], p), 0)
  for (let d = 0.3; d + stripe.long < full; d += stripe.every) s.ribbon([along(dashes, d / full), along(dashes, (d + stripe.long) / full)], stripe.wide, fixed + 0.014, '#eeece3')
  for (const { from, to, width, top, foot, treads } of south.steps) {
    const long = apart(from, to),
      f = frame(from, (Math.atan2(to[0] - from[0], from[1] - to[1]) * 180) / Math.PI)
    const [high, down] = [stories[top], stories[foot]]
    const { color } = record.club.steps
    const n = treads || Math.max(1, Math.round(long / 0.29))
    for (let i = 0; i < n; i++) {
      const y = treads ? high - ((high - down) * (i + 1)) / (n + 1) : high
      const [a, b] = [(long * i) / n, (long * (i + 1)) / n]
      block(s, f, [a, b - 0.015], [-width / 2, width / 2], [y - 0.05, y], toned(color, 0.62), wood, toned(color, 0.92 + 0.14 * chance(i, 90)))
      // The shade under the edge of the tread above.
      if (treads) s.quad(f(a + 0.004, -width / 2, y), f(a + 0.004, width / 2, y), f(a + 0.004, width / 2, y + (high - down) / (n + 1) - 0.05), f(a + 0.004, -width / 2, y + (high - down) / (n + 1) - 0.05), '#4b463b')
    }
    if (!treads) for (const a of [0.12, long - 0.12]) for (const b of [-width / 2 + 0.1, width / 2 - 0.1]) block(s, f, [a - 0.09, a + 0.09], [b - 0.09, b + 0.09], [waterLevel - 0.8, high - 0.05], '#6f6351', wood)
    for (const k of [-1, 1]) s.quad(f(0, (k * width) / 2, high - 0.22), f(long, (k * width) / 2, down - 0.22), f(long, (k * width) / 2, down), f(0, (k * width) / 2, high), toned(color, 0.7), wood)
  }
}
/** The quay of the hoists: concrete out to a square edge over the water, and the raised block under each hoist. */
function hoistQuay(s: Sheet) {
  const { edge, blocks } = south.quay,
    { color } = record.club.quay
  // Its pale rim, two meters deep, in from the edge.
  const inner = edge.map((_, i) => aside(edge, i, 2.1))
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b, c, d] = [edge[i], edge[i + 1], inner[i + 1], inner[i]]
    s.quad([a[0], levels.slab, a[1]], [d[0], levels.slab, d[1]], [c[0], levels.slab, c[1]], [b[0], levels.slab, b[1]], toned(color, 0.98 + 0.04 * chance(i, 95)), concrete)
    s.quad([a[0], waterLevel - 0.7, a[1]], [b[0], waterLevel - 0.7, b[1]], [b[0], levels.slab, b[1]], [a[0], levels.slab, a[1]], toned(color, 0.8), concrete)
  }
  for (const { ring, high } of blocks) {
    s.flat(ring, [], levels.slab + high, toned(color, 1.04), concrete)
    s.band(ring, waterLevel - 0.7, levels.slab + high, toned(color, 0.84), concrete)
  }
}

/** Where a lamp of the south end hangs and where its light falls, for the glow after dark (lamps.ts): the two masts by the lot and the tall lamp in the yard of the club. That they burn at night, as the lamps of any lot do, is estimated. */
export function lampsOf(): Lamp[] {
  return [...south.things, ...south.yard].flatMap((thing): Lamp[] => {
    const at = frame(thing.at, thing.turn),
      top = lawn + thing.high
    if (thing.kind === 'lamp') return [{ id: thing.id, form: 'cobra', head: at(1.2, 0, top - 0.05), pool: at(2.4, 0, 0.69), reach: thing.high * 1.7, size: 1.5 }]
    if (thing.kind === 'mast') return [-0.6, 0.6].map((b, i) => ({ id: `${thing.id}-${i}`, form: 'cobra', head: at(0.33, b, top + 0.03), pool: at(5, b * 3, 0.69), reach: i ? 0 : thing.high * 2.3, size: 0.9 }))
    return []
  })
}

/** What stands and lies there, as one sheet, what is wet or worn, as one film, and what shows through the water, as another. */
export function southOf() {
  const s = new Sheet(),
    film = new Film(),
    sunk = new Sunk()
  let id = 1
  for (const row of south.posts) for (const p of row.at) post(s, p, id++)
  for (const thing of [...south.things, ...south.yard]) draw(s, thing, id++)

  // The gate at the end of the road.
  const { gate } = record
  const top = lawn + gate.height
  for (const [a, b] of south.gate.walls) {
    s.wall([a, b], 0.14, lawn, top, gate.color, number('siding'), toned(gate.color, 1.06))
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(long / 2.4))
    for (let i = 0; i <= n; i++) s.block(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0.2, lawn, top + 0.08, toned(gate.color, 0.97), (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI)
  }
  s.ribbon(south.gate.strip, gate.stripWidth, levels.paint, gate.stripColor)
  {
    const [a, b] = south.gate.leaf
    s.wall([a, b], 0.07, lawn + 0.3, top - 0.12, toned(gate.color, 0.98), number('siding'))
    s.bar([a[0], lawn + 0.24, a[1]], [b[0], lawn + 0.24, b[1]], 0.12, galvanized)
  }
  for (const w of south.words) {
    const [u, r] = [frame([0, 0], w.up)(1, 0, 0), frame([0, 0], w.up)(0, 1, 0)]
    const thick = w.height * 0.15,
      each = w.width / w.text.length,
      wide = each * 0.62
    w.text.split('').forEach((letter, i) => {
      const left = (i - w.text.length / 2) * each + (each - wide) / 2
      for (const stroke of letters[letter]) s.ribbon(stroke.map(([a, b]): XY => [w.at[0] + r[0] * (left + a * wide) + u[0] * (b - 0.5) * w.height, w.at[1] + r[2] * (left + a * wide) + u[2] * (b - 0.5) * w.height]), thick, levels.paint, record.words.color)
    })
  }

  for (const { line, width, height, color, make } of south.rails) {
    if (make === 'wall') s.wall(line, width, lawn, lawn + height, color, stucco, toned(color, 1.08))
    else if (make === 'concrete') s.wall(line, width, lawn, levels.slab + height, color, concrete, toned(color, 1.05))
    else if (make === 'pipe') {
      // A gate of bent pipe between two of the posts: its top bar and one below it.
      for (const y of [height, height * 0.5]) for (let i = 0; i + 1 < line.length; i++) s.bar([line[i][0], lawn + y, line[i][1]], [line[i + 1][0], lawn + y, line[i + 1][1]], 0.08, toned(color, y === height ? 1 : 0.9))
      for (const [x, z] of [line[0], line[line.length - 1]]) s.block(x, z, 0.11, lawn, lawn + height + 0.05, color, 20)
    } else {
      // A rail on short posts, and at the club long spars on a rack.
      const y = lawn + height - width / 2
      // What lies along the asphalt is weathered paler than it, and the grass behind it stands in its shade: that is what shows of it from above.
      if (make !== 'rack') s.ribbon(line.map(([x, z]): XY => [x + 0.08, z + 0.2]), 0.3, 0.645, '#7f7c69')
      for (let i = 0; i + 1 < line.length; i++) {
        const [a, b] = [line[i], line[i + 1]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.max(1, Math.round(long / 2.4))
        for (const off of make === 'rack' ? [-0.09, 0.09] : [0]) s.bar([a[0] + off, y, a[1]], [b[0] + off, y, b[1]], make === 'rack' ? 0.13 : width, off > 0 ? toned(color, 0.92) : make === 'rack' ? color : toned(color, 1.14), wood)
        for (let k = 0; k < n; k++) s.block(a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, a[1] + ((b[1] - a[1]) * (k + 0.5)) / n, 0.14, lawn, y, toned(color, 0.8), 0, wood)
      }
    }
  }

  // The yard of the club: what is laid flat, the swing of the hoists, the low posts, the prams and the empty trailers.
  for (const { ring, color, made } of south.flats) s.flat(ring, [], made === 'paint' ? levels.paint : levels.slab, made === 'concrete' ? laidAs('concrete', color, 1.05) : color, made === 'paint' ? plain : number(made as Finish))
  for (const { at, radius, from, to } of south.arcs) {
    const n = Math.ceil((to - from) / 12)
    s.ribbon(Array.from({ length: n + 1 }, (_, i): XY => { const [x, , z] = frame(at, from + ((to - from) * i) / n)(radius, 0, 0); return [x, z] }), 0.13, levels.paint, record.club.arcs.color)
  }
  for (const [x, z] of south.low) s.block(x, z, record.club.low.width, lawn, lawn + record.club.low.height + 0.12, record.club.low.color, 20)
  for (const { at, turn } of south.prams) {
    const f = frame(at, turn),
      hex = toned('#e9e6de', 0.9 + 0.12 * chance(id++, 7))
    hullOf(s, (a, b, y) => f(a - pramLong / 2, b, lawn + 0.02 + y), hex)
  }
  for (const [x, z] of south.rack) {
    // Bow up, leaning a little on the timber behind, the bottom of the hull to the south.
    const hex = toned('#ece9e2', 0.92 + 0.1 * chance(id++, 7))
    hullOf(s, (a, b, y) => [x + b * 0.94, lawn + 0.2 + (pramLong - a) * 0.985, z - 0.2 + y - (pramLong - a) * 0.12], hex)
  }
  if (south.rack.length) {
    const xs = south.rack.map(([x]) => x),
      zs = south.rack.map(([, z]) => z)
    const [w, e, n, h] = [Math.min(...xs) - 0.7, Math.max(...xs) + 0.7, Math.min(...zs) - 0.6, Math.max(...zs) + 0.5]
    for (const y of [0.18, 1.3]) for (const z of [n, (n + h) / 2]) s.bar([w, lawn + y, z], [e, lawn + y, z], 0.1, '#7a6a55', wood)
    for (let i = 0; i <= 5; i++) for (const z of [n, (n + h) / 2]) s.block(w + ((e - w) * i) / 5, z, 0.12, lawn, lawn + 1.5, '#7a6a55', 0, wood)
  }
  for (const t of south.trailers) keelTrailer(s, t, id++)
  trailerLot(s)

  // A post for water and power at the foot of every other finger of the club's docks: the photograph has small white things along them, and which is which is estimated.
  south.fingers.forEach(({ root, tip }, i) => {
    if (i % 2) return
    const long = Math.hypot(tip[0] - root[0], tip[1] - root[1])
    const [x, z] = [root[0] + ((tip[0] - root[0]) * 0.5) / long, root[1] + ((tip[1] - root[1]) * 0.5) / long]
    s.block(x, z, 0.24, lawn - 0.1, lawn + 0.86, '#e7e6e0', (Math.atan2(tip[1] - root[1], tip[0] - root[0]) * 180) / Math.PI)
  })

  // The bays for the disabled at the gate of the dog park, on their pad.
  for (const [lon, lat, bearing, long, wide] of record.bays.rows) {
    const [x, z] = spot([lon, lat])
    furnish(s, { x, z, bearing, long, wide, kind: 3 }, 0.636)
  }

  // The plates on the posts that stand in the water off the ramp and the beach, and round the point to the basin.
  for (const [p, turn, high, two] of [...record.marks.rows.map(([lon, lat, turn, high]): Plate => [spot([lon, lat]), turn, high]), ...plates]) {
    const at = frame(p, turn),
      y = waterLevel + high
    turned(s, at, [[0.15, waterLevel - 0.6, '#77695a'], [0.13, y, '#8a7c6b']], 7, '#a2978a', wood)
    block(s, at, [0.15, 0.19], [-0.62, 0.62], [y - 1.0, y - 0.05], '#f0eee7')
    if (two) block(s, at, [-0.19, -0.15], [-0.62, 0.62], [y - 1.0, y - 0.05], '#f0eee7')
  }

  // The slab of the shore begins farther up than the concrete does: the asphalt runs on over it to the edge.
  s.flat(south.ramp.asphalt, [], levels.ramp, laidAs('asphalt', '#cfcabb'), number('asphalt'))
  s.flat(south.wash, [], levels.slab, laidAs('concrete', record.wash.color, 1.05), concrete)
  boatRamp(s, sunk)
  rampFloats(s)
  breakwater(s)
  seaplaneRamp(s, sunk)
  smoothed(sunk)
  washedIn(sunk)
  clubDocks(s)
  hoistQuay(s)
  // The wet asphalt before it, a fan that thins out up the drive, and the ways of the wheels.
  const [head, foot] = [mix(south.ramp.edge[0], south.ramp.edge[1], 0.55), [1157.5, 1257.8] as XY]
  film.band([mix(head, foot, 0.02), mix(head, foot, 0.35), mix(head, foot, 0.7), foot], 13, levels.wet, wet, 1, 2)
  for (const { line, width, strong } of south.ramp.lanes) film.band(line, width, levels.wet, wet, strong, 4)
  // The shore road grows pale toward the first lot of shell, and not in one line across it.
  film.verge(record.paling.line.map(spot), -record.paling.long, levels.road, record.paling.mark as unknown as Mark, 1)
  // The heart of the bare field, dug over by wheels until the dark ground under the sand shows.
  record.field.rows.forEach(({ at, reach: [east, down], strong }, i) => film.spot(spot(at), east, down, 0.2 * (i + 1), levels.dug, dug, 0.62 * strong, 0.25))
  // Along a row of posts no mower comes and the grass is thin, and the foot of each stands in its own bit of dark soil.
  for (const { at } of south.posts) {
    let row: XY[] = []
    at.forEach((p, i) => {
      film.spot([p[0] - 0.08, p[1] - 0.2], 0.34, 0.52, 0.35, levels.dug, soil, 0.95, 0.45, 6)
      const next = at[i + 1]
      row.push(p)
      if (next && Math.hypot(next[0] - p[0], next[1] - p[1]) < 3.4) return
      if (row.length > 2) film.band(row, 1.3, levels.dug - 0.004, thin, 0.5, 1)
      row = []
    })
  }
  // Oil and rubber where trucks stand and turn.
  film.spot([1133.8, 1231], 1.5, 1.1, 0.6, levels.film, wears.oil, 0.9, 0.4)
  film.spot([1168.8, 1302.6], 1.7, 0.8, 1.2, levels.film, wears.oil, 0.9, 0.4)
  return { sheet: s, film, sunk }
}

/**
 * All of it, for the town of today. `detail` changes between its two forms, leaves out what a view with so many pixels to the
 * meter cannot show, and says whether what throws a shadow has changed. `casting` are the patches that throw one.
 */
export function southEnd() {
  const group = new T.Group()
  group.name = 'South end'
  const { sheet, film, sunk } = southOf()
  const near = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    far = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    stains = filmed()
  const whole = new T.Mesh(sheet.geometry(), near)
  whole.name = 'Things at the south end'
  whole.castShadow = whole.receiveShadow = true
  whole.raycast = () => {}
  const close = patched(whole)
  // From afar the same as one thing to draw, in a plain color and without a shadow of its own.
  whole.material = far
  whole.castShadow = false
  thinned(whole)
  const stained = new T.Mesh(film.geometry(), stains)
  stained.name = 'Wet and worn at the south end'
  stained.raycast = () => {}
  const spots = patched(stained)
  spots.renderOrder = 1.5
  // What shows through the water lies on the bay, after the film the shore lays there for the shallows (shore.ts).
  const under = new T.Mesh(sunk.geometry(), new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  under.name = 'Under the water at the south end'
  under.renderOrder = 1.15
  under.raycast = () => {}
  close.visible = spots.visible = under.visible = false
  group.add(whole, close, spots, under)
  let lamps: ReturnType<typeof lampGlow> | undefined
  let held = NaN,
    shown = false,
    grain = graining()
  return {
    group,
    /** What stands up, whose shadows the scene may limit to its view (patches.ts). */
    casting: [close],
    detail(sharp = Infinity, isNear = sharp > 1.6) {
      // The grain comes and goes with the quality of the picture, in a view that stands still.
      if (sharp === held && isNear === shown && grain === graining()) return false
      grain = graining()
      const changed = isNear !== shown
      held = sharp
      shown = isNear
      whole.visible = !isNear
      close.visible = under.visible = isNear
      ;(isNear ? close : whole).userData.thin(sharp)
      if ((spots.visible = isNear && graining())) spots.userData.thin(sharp)
      return changed
    },
    /** Lights the masts by the lot and the lamp of the club: `share` is how far the lamps of the streets are on. */
    glow(share: number) {
      const on = share > 0.01
      if (on && !lamps) {
        lamps = lampGlow(lampsOf(), [1, 0.93, 0.8])
        lamps.mesh.name = 'Lamps of the south end'
        group.add(lamps.mesh)
      }
      if (!lamps) return
      lamps.mesh.visible = on
      if (on) lamps.glow(share)
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o !== lamps?.mesh && o.geometry.dispose())
      lamps?.dispose()
      stained.geometry.dispose()
      for (const m of [near, far, stains, under.material]) m.dispose()
    },
  }
}
