// The working waterfront: piers and docks on their piles, and boats at them.
//
// The piers OpenStreetMap maps are drawn where it maps them: the two in the Marjorie Park yacht
// basin, the Davis Islands Yacht Club's docks and the boat ramp's. Everything else here is
// atmosphere and records nothing: the slips and finger docks along those piers, the private
// docks behind the waterfront houses, the boats in the seaplane basin and every boat anywhere.
// No vessel is a real one, and none is dated. They are placed by rule from the map, so the
// harbour looks the same on every visit, and they are drawn for the present day only.
import * as T from 'three'
import { chance } from './flora'
import { local, type AtlasData } from './geo'
import { waterLevel, type ShoreField } from './water'

export type XY = [number, number]
export type Craft = 'sloop' | 'cruiser' | 'runabout' | 'skiff'
export type Boat = {
  kind: Craft
  x: number
  z: number
  /** Radians about the vertical: 0 points the bow east, a quarter turn points it north. */
  turn: number
  /** Metres from stem to stern. */
  length: number
  tone: number
}
/** A deck is an outline and the height of its top. `mapped` is the OpenStreetMap feature it draws, if any. */
export type Deck = { ring: XY[]; top: number; of: 'timber' | 'concrete'; mapped?: number }
export type Pile = { x: number; z: number; top: number }
export type Harbour = { decks: Deck[]; piles: Pile[]; boats: Boat[]; buoys: XY[] }

/** The decks of fixed piers and of floating docks, in scene metres. */
export const fixed = 0.42,
  afloat = waterLevel + 0.45
/** The lengths each kind of boat is drawn at, shortest and longest. */
export const lengths: Record<Craft, [number, number]> = { sloop: [8, 12.5], cruiser: [9, 12], runabout: [5.6, 8], skiff: [4, 5] }

const inside = (x: number, z: number, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
/** A straight deck from one point to another, `width` wide, as a closed outline. */
const plank = (ax: number, az: number, bx: number, bz: number, width: number): XY[] => {
  const long = Math.hypot(bx - ax, bz - az) || 1
  const nx = ((bz - az) / long) * (width / 2),
    nz = (-(bx - ax) / long) * (width / 2)
  return [
    [ax + nx, az + nz],
    [bx + nx, bz + nz],
    [bx - nx, bz - nz],
    [ax - nx, az - nz],
    [ax + nx, az + nz],
  ]
}
const toSegment = (x: number, z: number, [ax, az]: XY, [bx, bz]: XY) => {
  const l2 = (bx - ax) ** 2 + (bz - az) ** 2
  const t = l2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2)) : 0
  return Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))
}

/**
 * The stretches of mapped pier that carry slips, read from the mapped outlines: the yacht club's
 * long dock and its western one, and the two piers of the Marjorie Park basin. Each is a centre
 * line, the part of it (0 to 1) along which finger docks stand, and what is mostly moored there.
 */
export const spines: { name: string; line: XY[]; from: number; to: number; sails: number }[] = [
  { name: 'Davis Islands Yacht Club, long dock', line: [[778.2, 1569.6], [866, 1409]], from: 0.1, to: 0.74, sails: 0.8 },
  { name: 'Davis Islands Yacht Club, west dock', line: [[654.4, 1524], [643.2, 1441.9]], from: 0.12, to: 0.95, sails: 0.75 },
  { name: 'Marjorie Park basin, inner pier', line: [[365.9, -956.7], [332.2, -930.1]], from: 0.12, to: 0.98, sails: 0.45 },
  { name: 'Marjorie Park basin, outer pier', line: [[405.8, -935.2], [423, -912.9]], from: 0.1, to: 0.95, sails: 0.45 },
]
/** Stretches of shore given a marginal dock with slips: the west side of the Marjorie Park basin. */
export const quays: { name: string; west: number; east: number; north: number; south: number; sails: number }[] = [
  { name: 'Marjorie Park basin, west side', west: 240, east: 322, north: -1012, south: -872, sails: 0.4 },
]
/** Where boats lie at moorings: the seaplane basin. */
export const moorings = { west: 560, east: 1000, north: 1180, south: 1425 }

/**
 * The harbour laid out: every deck, pile and boat. `land` holds the shore rings and `shore` says
 * how far any point is from land and from water. `piers` are the mapped pier outlines and lines,
 * and `homes` the mapped buildings, both in scene metres.
 */
export function harbour(land: XY[][], shore: ShoreField, piers: { id: number; ring?: XY[]; line?: XY[] }[], homes: XY[]): Harbour {
  const decks: Deck[] = [],
    piles: Pile[] = [],
    boats: Boat[] = [],
    buoys: XY[] = []
  const wet = (x: number, z: number) => !land.some((ring) => inside(x, z, ring))
  // Every pier's edges, so that nothing is moored across a dock.
  const edges: [XY, XY][] = []
  const fence = (ring: XY[]) => {
    for (let i = 1; i < ring.length; i++) edges.push([ring[i - 1], ring[i]])
  }
  const clear = (x: number, z: number, by: number) => edges.every(([a, b]) => toSegment(x, z, a, b) > by)
  const boat = (kind: Craft, x: number, z: number, turn: number, seed: number, most = Infinity) => {
    const [short, long] = lengths[kind]
    boats.push({ kind, x, z, turn, length: Math.min(most, short + (long - short) * chance(seed, 3)), tone: chance(seed, 4) })
  }
  for (const pier of piers) {
    if (pier.ring) {
      decks.push({ ring: pier.ring, top: fixed, of: 'concrete', mapped: pier.id })
      fence(pier.ring)
      // Piles down both edges of a pier, wherever it stands over water.
      for (let i = 1; i < pier.ring.length; i++) {
        const [ax, az] = pier.ring[i - 1],
          [bx, bz] = pier.ring[i]
        const long = Math.hypot(bx - ax, bz - az)
        for (let d = long < 5 ? long / 2 : 2.5; d < long; d += 5.5) {
          const x = ax + ((bx - ax) * d) / long,
            z = az + ((bz - az) * d) / long
          if (wet(x, z)) piles.push({ x, z, top: fixed + 0.55 })
        }
      }
    }
    if (pier.line)
      for (let i = 1; i < pier.line.length; i++) {
        const [a, b] = [pier.line[i - 1], pier.line[i]]
        const ring = plank(...a, ...b, 2.6)
        decks.push({ ring, top: fixed, of: 'timber', mapped: pier.id })
        fence(ring)
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (let d = 1; d < long; d += 5)
          for (const k of [0, 3]) {
            const x = ring[k][0] + ((b[0] - a[0]) * d) / long,
              z = ring[k][1] + ((b[1] - a[1]) * d) / long
            if (wet(x, z)) piles.push({ x, z, top: fixed + 0.55 })
          }
      }
  }
  /**
   * Finger docks out from a line, a slip between each pair, and boats in most slips. `out` is
   * +1 or -1 for the side of the line, and `gap` how far the fingers start from it.
   */
  const slips = (a: XY, b: XY, out: number, gap: number, sails: number, seed: number) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const ux = (b[0] - a[0]) / long,
      uz = (b[1] - a[1]) / long
    const nx = uz * out,
      nz = -ux * out
    const pitch = 5.2,
      reach = 9
    const count = Math.floor(long / pitch)
    const stood: boolean[] = []
    for (let i = 0; i <= count; i++) {
      const d = (long - count * pitch) / 2 + i * pitch
      const [fx, fz] = [a[0] + ux * d + nx * gap, a[1] + uz * d + nz * gap]
      const [tx, tz] = [fx + nx * reach, fz + nz * reach]
      // A finger needs water under it, room beyond its end, and no other dock in its way.
      const room = wet(tx, tz) && wet((fx + tx) / 2, (fz + tz) / 2) && shore.toLand(tx + nx * 5, tz + nz * 5) > 0 && clear(tx, tz, 3) && clear((fx * 0.4 + tx * 0.6), (fz * 0.4 + tz * 0.6), 2)
      stood.push(room)
      // Every other station carries a finger: a slip is two boats wide between fingers.
      if (!room || i % 2) continue
      decks.push({ ring: plank(fx, fz, tx, tz, 1.1), top: afloat, of: 'timber' })
      piles.push({ x: tx, z: tz, top: afloat + 1.9 })
    }
    for (let i = 0; i < count; i++) {
      if (!stood[i] || !stood[i + 1] || chance(seed, i, 1) > 0.74) continue
      const d = (long - count * pitch) / 2 + (i + 0.5) * pitch
      const kind: Craft = chance(seed, i, 2) < sails ? 'sloop' : chance(seed, i, 5) < 0.55 ? 'cruiser' : 'runabout'
      const size = Math.min(lengths[kind][1], reach + 1.2)
      const off = gap + 0.9 + size / 2
      // Bow in or bow out, as owners please.
      const turn = Math.atan2(-nz, nx) + (chance(seed, i, 6) < 0.5 ? Math.PI : 0)
      boat(kind, a[0] + ux * d + nx * off, a[1] + uz * d + nz * off, turn, seed * 131 + i, size)
    }
  }
  spines.forEach((spine, n) => {
    const [a, b] = spine.line
    const at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (const out of [1, -1]) slips(at(spine.from), at(spine.to), out, 1.5, spine.sails, 500 + n * 10 + out)
  })
  // A marginal dock along a quay, standing just off the seawall, with slips on its water side
  // and a gangway down to it near each end.
  quays.forEach((quay, n) => {
    const within = ([x, z]: XY) => x >= quay.west && x <= quay.east && z >= quay.north && z <= quay.south
    for (const ring of land) {
      // The longest run of shore inside the quay's bounds, taken as one straight line.
      let best: XY[] = [],
        run: XY[] = []
      for (const p of ring) {
        if (within(p)) run.push(p)
        else run = []
        if (run.length > best.length) best = [...run]
      }
      if (best.length < 2) continue
      const [a, b] = [best[0], best[best.length - 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 20) continue
      const out = wet((a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 14, (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 14) ? 1 : -1
      const nx = ((b[1] - a[1]) / long) * out,
        nz = (-(b[0] - a[0]) / long) * out
      const along = (t: number, off: number): XY => [a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off]
      // Far enough out that the whole dock floats clear of the curve of the wall.
      let off = 2
      while (off < 16 && ![0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].every((t) => wet(...along(t, off - 1.2)))) off += 0.5
      const walk = plank(...along(0.02, off), ...along(0.98, off), 1.8)
      decks.push({ ring: walk, top: afloat, of: 'timber' })
      fence(walk)
      for (const t of [0.14, 0.86]) {
        // The gangway comes down from the seawall, wherever that is abreast of this point.
        let back = off
        while (back > -4 && wet(...along(t, back))) back -= 0.5
        decks.push({ ring: plank(...along(t, back - 0.6), ...along(t, off), 1.2), top: afloat + 0.35, of: 'timber' })
      }
      for (let t = 0.02; t <= 0.99; t += 12 / long) piles.push({ x: along(t, off - 1.05)[0], z: along(t, off - 1.05)[1], top: afloat + 1.9 })
      slips(along(0.02, off), along(0.98, off), out, 0.9, quay.sails, 900 + n * 50)
    }
  })
  // The seaplane basin: boats lying to moorings, all swung the same way by the wind.
  for (let gx = moorings.west, i = 0; gx < moorings.east; gx += 36, i++)
    for (let gz = moorings.north, j = 0; gz < moorings.south; gz += 36, j++) {
      if (chance(i, j, 61) > 0.5) continue
      const x = gx + 30 * chance(i, j, 62),
        z = gz + 30 * chance(i, j, 63)
      if (shore.toLand(x, z) < 34 || !clear(x, z, 26)) continue
      const turn = 0.35 + (chance(i, j, 64) - 0.5) * 0.4
      boat(chance(i, j, 65) < 0.8 ? 'sloop' : 'cruiser', x, z, turn, 7000 + i * 97 + j)
      const length = boats[boats.length - 1].length
      buoys.push([x + Math.cos(turn) * (length / 2 + 2.2), z - Math.sin(turn) * (length / 2 + 2.2)])
    }
  // The boat ramp: a skiff or two at each of its mapped piers.
  for (const pier of piers) {
    if (!pier.ring || pier.ring.length > 9) continue
    const xs = pier.ring.map((p) => p[0]),
      zs = pier.ring.map((p) => p[1])
    if (Math.min(...xs) < 950) continue
    const [x, z] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]
    for (const side of [-1, 1]) {
      const bz = z + side * 3.4
      if (wet(x, bz) && clear(x, bz, 1.1) && chance(pier.id, side, 71) < 0.8) boat('skiff', x - 4 + 8 * chance(pier.id, side, 72), bz, 0.1 * side, pier.id + side)
    }
  }
  // Behind the waterfront houses: a private dock here and there, and a boat at most of them.
  const near = new Map<string, XY[]>()
  for (const h of homes) {
    const key = Math.floor(h[0] / 60) + ':' + Math.floor(h[1] / 60)
    near.set(key, [...(near.get(key) ?? []), h])
  }
  const housed = (x: number, z: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) for (const h of near.get(Math.floor(x / 60) + i + ':' + (Math.floor(z / 60) + j)) ?? []) if (Math.hypot(h[0] - x, h[1] - z) < 42) return true
    return false
  }
  const working = (x: number, z: number) =>
    (x > 520 && z > 620) || z < -1380 || (x > 225 && x < 480 && z > -1050 && z < -835) || quays.some((q) => x > q.west - 20 && x < q.east + 20 && z > q.north - 20 && z < q.south + 20)
  land.forEach((ring, r) => {
    let carried = 9
    for (let i = 1; i < ring.length; i++) {
      const [a, b] = [ring[i - 1], ring[i]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (!long) continue
      let d = carried
      for (; d < long; d += 17) {
        const n = r * 100000 + i * 100 + Math.round(d)
        const x = a[0] + ((b[0] - a[0]) * d) / long,
          z = a[1] + ((b[1] - a[1]) * d) / long
        if (chance(n, 1) > 0.44 || working(x, z) || !housed(x, z)) continue
        const out = wet(x + ((b[1] - a[1]) / long) * 2, z - ((b[0] - a[0]) / long) * 2) ? 1 : -1
        const nx = ((b[1] - a[1]) / long) * out,
          nz = (-(b[0] - a[0]) / long) * out
        // Sheltered water has land across it. The open east side, on the ship channel, is left bare.
        const sheltered = shore.toLand(x + nx * 85, z + nz * 85) < 70
        if (!sheltered && (nx > 0.2 || chance(n, 2) > 0.5)) continue
        // As long as the water allows, and never past the middle of a canal.
        let reach = 5.5 + 5.5 * chance(n, 3) + (sheltered ? 0 : 5)
        while (reach > 4 && !(wet(x + nx * (reach + 9), z + nz * (reach + 9)) && wet(x + nx * (reach + 16), z + nz * (reach + 16)))) reach -= 1.5
        if (reach <= 4 || !clear(x + nx * reach, z + nz * reach, 6)) continue
        const [tx, tz] = [x + nx * reach, z + nz * reach]
        const ring2 = plank(x - nx * 0.3, z - nz * 0.3, tx, tz, 1.3)
        decks.push({ ring: ring2, top: fixed - 0.1, of: 'timber' })
        fence(ring2)
        for (const k of [1, 2]) piles.push({ x: ring2[k][0], z: ring2[k][1], top: fixed + 0.5 })
        if (reach > 6.5) for (const k of [0, 3]) piles.push({ x: (ring2[k][0] + ring2[k === 0 ? 1 : 2][0]) / 2, z: (ring2[k][1] + ring2[k === 0 ? 1 : 2][1]) / 2, top: fixed + 0.5 })
        const ux = -nz,
          uz = nx
        if (chance(n, 4) < 0.34) {
          // A platform across the end.
          const head = plank(tx - ux * 2.2, tz - uz * 2.2, tx + ux * 2.2, tz + uz * 2.2, 2.4)
          decks.push({ ring: head, top: fixed - 0.1, of: 'timber' })
          fence(head)
        }
        const moored = chance(n, 5)
        if (moored > 0.7) continue
        // The boat lies alongside, on whichever side is drawn for it.
        const side = chance(n, 6) < 0.5 ? 1 : -1
        const kind: Craft = moored < 0.5 ? 'runabout' : moored < 0.6 ? 'sloop' : moored < 0.66 ? 'cruiser' : 'skiff'
        const size = Math.min(lengths[kind][1], Math.max(lengths[kind][0], reach + 1))
        const off = 0.65 + 0.19 * size
        const bx = x + nx * (reach - size * 0.42) + ux * off * side,
          bz = z + nz * (reach - size * 0.42) + uz * off * side
        if (!wet(bx + nx * size * 0.5, bz + nz * size * 0.5) || !wet(bx - nx * size * 0.5, bz - nz * size * 0.5) || !wet(bx + ux * side * 2, bz + uz * side * 2)) continue
        boat(kind, bx, bz, Math.atan2(-nz, nx), n, size)
      }
      carried = d - long
    }
  })
  return { decks, piles, boats, buoys }
}

type V = [number, number, number]
/** Flat-faced triangles in plain colours: boats are small and want crisp edges. */
class Faces {
  positions: number[] = []
  colours: number[] = []
  tri(a: V, b: V, c: V, colour: T.Color) {
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.colours.push(colour.r, colour.g, colour.b)
  }
  quad(a: V, b: V, c: V, d: V, colour: T.Color) {
    this.tri(a, b, c, colour)
    this.tri(a, c, d, colour)
  }
  /** A box by its middle, its size, and how far it leans back along its length for each metre of height. */
  box(x: number, y: number, z: number, long: number, high: number, wide: number, colour: T.Color, rake = 0) {
    const corner = (i: number, j: number, k: number): V => [x + (i * long) / 2 - (j > 0 ? rake * high : 0), y + (j * high) / 2, z + (k * wide) / 2]
    for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const) {
      const at = (u: number, v: number) => {
        const c: [number, number, number] = [0, 0, 0]
        c[axis] = sign
        c[(axis + 1) % 3] = u
        c[(axis + 2) % 3] = v
        return corner(c[0], c[1], c[2])
      }
      this.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), colour)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    g.computeVertexNormals()
    return g
  }
  get triangles() {
    return this.positions.length / 9
  }
}
const paint = (h: string) => new T.Color(h)
/**
 * A hull from stern to bow, drawn for a given length and beam. Each station is how far along,
 * how much of the beam, and the height of the deck edge there. The water hides everything below it.
 */
function hull(f: Faces, long: number, beam: number, stations: [number, number, number][], side: T.Color, stripe: T.Color, deck: T.Color) {
  const at = (i: number, edge: number, y: number, way: number): V => {
    const [t, b] = stations[i]
    return [(t - 0.5) * long, y, (way * b * beam * edge) / 2]
  }
  for (let i = 0; i + 1 < stations.length; i++) {
    const s0 = stations[i][2],
      s1 = stations[i + 1][2]
    for (const way of [-1, 1]) {
      f.quad(at(i, 0.8, -0.3, way), at(i + 1, 0.8, -0.3, way), at(i + 1, 0.9, 0.13, way), at(i, 0.9, 0.13, way), stripe)
      f.quad(at(i, 0.9, 0.13, way), at(i + 1, 0.9, 0.13, way), at(i + 1, 1, s1, way), at(i, 1, s0, way), side)
    }
    f.quad(at(i, 1, s0, -1), at(i + 1, 1, s1, -1), at(i + 1, 1, s1, 1), at(i, 1, s0, 1), deck)
  }
  // The transom.
  f.quad(at(0, 0.8, -0.3, -1), at(0, 0.8, -0.3, 1), at(0, 1, stations[0][2], 1), at(0, 1, stations[0][2], -1), side)
}
/** A cruising sailboat lying to her lines: sails furled, the mainsail under its cover on the boom. */
export function sloop() {
  const f = new Faces()
  const long = 10,
    beam = 3.1
  const white = paint('#f4f2ec'),
    deck = paint('#e6e1d3'),
    teak = paint('#b08d62'),
    spar = paint('#d9dcdc'),
    cover = paint('#35648a')
  hull(f, long, beam, [[0, 0.62, 0.95], [0.18, 0.86, 0.9], [0.42, 1, 0.9], [0.66, 0.84, 0.98], [0.86, 0.46, 1.1], [1, 0.04, 1.22]], white, paint('#274a68'), deck)
  // The coachroof, the cockpit behind it, and a toe rail of teak.
  f.box(0.4, 1.17, 0, 3.6, 0.5, 1.75, white, 0.25)
  f.box(0.4, 1.3, 0, 2.6, 0.12, 1.8, paint('#39474f'))
  f.box(-2.9, 0.98, 0, 2.3, 0.1, 1.5, teak)
  f.box(-4.15, 1.45, 0, 0.08, 0.9, 0.9, spar)
  // The mast, its spreaders and the boom with the furled sail.
  const step = 1.1,
    mast = 12.4
  f.box(step, 0.95 + mast / 2, 0, 0.16, mast, 0.13, spar)
  f.box(step, 0.95 + mast * 0.52, 0, 0.07, 0.05, 1.9, spar)
  f.box(step - 2.15, 2.25, 0, 4.2, 0.1, 0.1, spar)
  f.box(step - 2.05, 2.42, 0, 3.9, 0.3, 0.26, cover)
  // The furled headsail on its stay, from the masthead to the bow.
  const head: V = [step + 0.05, 0.95 + mast * 0.94, 0],
    tack: V = [long / 2 - 0.25, 1.3, 0]
  for (const way of [-1, 1]) f.quad([head[0], head[1], 0.02 * way], [tack[0], tack[1], 0.09 * way], [tack[0] - 0.16, tack[1], 0], [head[0] - 0.05, head[1], 0], white)
  return f
}
/** A cabin cruiser: a deep hull, a house with windows, and a bridge on top under a canopy. */
export function cruiser() {
  const f = new Faces()
  const long = 10.5,
    beam = 3.5
  const white = paint('#f5f3ee'),
    deck = paint('#e4e2da'),
    glass = paint('#3b5560'),
    canvas = paint('#2f4f6b')
  hull(f, long, beam, [[0, 0.9, 1.0], [0.3, 1, 1.05], [0.6, 0.94, 1.2], [0.84, 0.56, 1.4], [1, 0.05, 1.55]], white, paint('#7f3327'), deck)
  f.box(-0.2, 1.75, 0, 4.6, 1.25, 2.6, white, 0.12)
  f.box(-0.2, 1.95, 0, 4.3, 0.42, 2.66, glass, 0.12)
  f.box(2.25, 1.75, 0, 0.5, 0.75, 2.2, glass, 0.6)
  // The bridge and its canopy, and the swim platform at the stern.
  f.box(-0.7, 2.62, 0, 2.2, 0.5, 2.1, white)
  f.box(-0.7, 3.75, 0, 2.5, 0.08, 2.3, canvas)
  for (const [x, z] of [[-1.8, -1], [-1.8, 1], [0.4, -1], [0.4, 1]]) f.box(x, 3.3, z, 0.06, 0.9, 0.06, deck)
  f.box(-long / 2 - 0.35, 0.3, 0, 0.7, 0.08, 2.6, paint('#b08d62'))
  return f
}
/** An open boat with a steering console under a hard top, and an outboard on the transom. */
export function runabout() {
  const f = new Faces()
  const long = 7,
    beam = 2.5
  const white = paint('#f6f5f0'),
    deck = paint('#dfe2df'),
    dark = paint('#2b3136')
  hull(f, long, beam, [[0, 0.9, 0.72], [0.35, 1, 0.76], [0.7, 0.84, 0.9], [0.9, 0.42, 1.02], [1, 0.05, 1.1]], white, paint('#27506a'), deck)
  // The console, its windscreen and the top over it on four posts.
  f.box(-0.2, 1.3, 0, 0.9, 1.0, 0.95, white)
  f.box(0.22, 1.98, 0, 0.06, 0.42, 0.9, paint('#55737d'), 0.5)
  f.box(-1.15, 1.02, 0, 0.6, 0.5, 1.0, paint('#e9e6dc'))
  f.box(-0.35, 2.72, 0, 2.2, 0.07, 1.7, paint('#e9ecec'))
  for (const [x, z] of [[-1.2, -0.7], [-1.2, 0.7], [0.5, -0.7], [0.5, 0.7]]) f.box(x, 2.2, z, 0.05, 1.0, 0.05, paint('#c9cdcd'))
  f.box(-long / 2 - 0.28, 0.75, 0, 0.5, 1.1, 0.42, dark)
  return f
}
/** A skiff: an open hull, two thwarts and a small outboard. */
export function skiff() {
  const f = new Faces()
  const long = 4.6,
    beam = 1.8
  const hullTone = paint('#e9e6da')
  hull(f, long, beam, [[0, 0.88, 0.5], [0.4, 1, 0.52], [0.8, 0.7, 0.6], [1, 0.08, 0.7]], hullTone, paint('#55606a'), paint('#c9c4b4'))
  for (const x of [-0.9, 0.5]) f.box(x, 0.58, 0, 0.3, 0.06, 1.5, paint('#b08d62'))
  f.box(-long / 2 - 0.18, 0.55, 0, 0.3, 0.7, 0.26, paint('#2b3136'))
  return f
}
/** Each kind of boat as modelled, and the length it is modelled at. */
export const craft: Record<Craft, { form: () => Faces; long: number }> = {
  sloop: { form: sloop, long: 10 },
  cruiser: { form: cruiser, long: 10.5 },
  runabout: { form: runabout, long: 7 },
  skiff: { form: skiff, long: 4.6 },
}

/** The harbour as meshes: decks in one, piles in one, and one for each kind of boat. */
export function marina(data: AtlasData, shore: ShoreField) {
  const land = data.land.map((ring) => ring.map(local) as XY[])
  const piers = [
    ...data.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })),
    ...data.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] })),
  ]
  const homes = data.buildings.map((b): XY => {
    const p = b.p.map(local)
    return [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length]
  })
  const plan = harbour(land, shore, piers, homes)
  const group = new T.Group()
  group.name = 'Harbour'
  // The decks: a top, and sides down to below the water for a pier, or to its floats for a dock.
  const f = new Faces()
  const tones = { timber: [paint('#b7a283'), paint('#86735a')], concrete: [paint('#d3cdbf'), paint('#aaa494')] }
  for (const deck of plan.decks) {
    const [top, side] = tones[deck.of]
    const ring = deck.ring
    const foot = deck.top - (deck.top > 0 ? 0.3 : 0.5)
    const contour = ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour, [])) f.tri([ring[i][0], deck.top, ring[i][1]], [ring[j][0], deck.top, ring[j][1]], [ring[k][0], deck.top, ring[k][1]], top)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i]
      f.quad([a[0], deck.top, a[1]], [a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], deck.top, b[1]], side)
    }
  }
  const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const decks = new T.Mesh(f.geometry(), lit)
  decks.castShadow = decks.receiveShadow = true
  decks.raycast = () => {}
  group.add(decks)
  // The piles: a dark post with a pale cap, one model stretched to each pile's height.
  const post = new Faces()
  const wood = paint('#6a5a48'),
    cap = paint('#eeeae0')
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2,
      b = ((i + 1) / 6) * Math.PI * 2
    const ring = (angle: number, y: number, r: number): V => [Math.cos(angle) * r, y, Math.sin(angle) * r]
    post.quad(ring(a, 0, 0.16), ring(b, 0, 0.16), ring(b, 0.94, 0.15), ring(a, 0.94, 0.15), wood)
    post.quad(ring(a, 0.94, 0.17), ring(b, 0.94, 0.17), ring(b, 0.985, 0.15), ring(a, 0.985, 0.15), cap)
    post.tri(ring(a, 0.985, 0.15), ring(b, 0.985, 0.15), [0, 1, 0], cap)
  }
  const piles = new T.InstancedMesh(post.geometry(), lit, plan.piles.length)
  const m = new T.Matrix4()
  const bed = waterLevel - 2.2
  plan.piles.forEach((p, i) => piles.setMatrixAt(i, m.makeScale(1, p.top - bed, 1).setPosition(p.x, bed, p.z)))
  piles.castShadow = true
  piles.frustumCulled = false
  piles.raycast = () => {}
  group.add(piles)
  const up = new T.Vector3(0, 1, 0),
    spin = new T.Quaternion()
  for (const kind of Object.keys(craft) as Craft[]) {
    const of = plan.boats.filter((b) => b.kind === kind)
    if (!of.length) continue
    const fleet = new T.InstancedMesh(craft[kind].form().geometry(), lit, of.length)
    of.forEach((b, i) => {
      const k = b.length / craft[kind].long
      fleet.setMatrixAt(i, m.compose(new T.Vector3(b.x, waterLevel, b.z), spin.setFromAxisAngle(up, b.turn), new T.Vector3(k, k, k)))
      // Gelcoat weathers: a little warmer or cooler, never far from white.
      fleet.setColorAt(i, new T.Color(0.93 + 0.07 * b.tone, 0.93 + 0.06 * b.tone, 0.9 + 0.1 * (1 - b.tone)))
    })
    fleet.castShadow = true
    fleet.frustumCulled = false
    fleet.raycast = () => {}
    fleet.name = kind
    group.add(fleet)
  }
  if (plan.buoys.length) {
    const ball = new T.InstancedMesh(new T.IcosahedronGeometry(0.38, 1), new T.MeshLambertMaterial({ color: '#f1efe6' }), plan.buoys.length)
    plan.buoys.forEach(([x, z], i) => ball.setMatrixAt(i, m.makeTranslation(x, waterLevel + 0.12, z)))
    ball.frustumCulled = false
    ball.raycast = () => {}
    group.add(ball)
  }
  return {
    group,
    plan,
    dispose() {
      group.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          ;(o.material as T.Material).dispose()
        }
        if (o instanceof T.InstancedMesh) o.dispose()
      })
    },
  }
}
