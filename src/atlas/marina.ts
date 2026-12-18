// The working waterfront: piers and docks on their piles, and boats at them.
//
// The piers OpenStreetMap maps are drawn where it maps them: the two in the Marjorie Park yacht
// basin, the Davis Island Yacht Club's four docks and the two at the Seaplane Basin's boat ramp.
// Everything else here is atmosphere and records nothing: the slips and finger docks along those
// piers, the fuel dock, the club's hoists and dry-sail yard, the ramp between its two piers, the
// private docks behind the waterfront houses, and every boat anywhere. What each harbour is drawn
// with follows research batch 93xx (research/datasets/waterfront-landmarks): power cruisers and
// centre consoles at the City marina, sail at the club, trailered boats and kayaks at the basin.
// No vessel is a real one, and none is dated. They are placed by rule from the map, so the
// harbour looks the same on every visit, and they are drawn for the present day only.
import * as T from 'three'
import { chance } from './flora'
import { local, type AtlasData } from './geo'
import { waterLevel, type ShoreField } from './water'

export type XY = [number, number]
export type Craft = 'sloop' | 'cruiser' | 'runabout' | 'skiff' | 'racer' | 'dinghy' | 'catamaran' | 'tender' | 'kayak'
export type Boat = {
  kind: Craft
  x: number
  z: number
  /** Radians about the vertical: 0 points the bow east, a quarter turn points it north. */
  turn: number
  /** Metres from stem to stern. */
  length: number
  tone: number
  /** Out of the water: on a road trailer, on a launching dolly, or drawn up on the sand. */
  ashore?: 'trailer' | 'dolly' | 'sand'
  /** Under sail. Only a dinghy afloat is. */
  sailing?: boolean
}
/** Things that stand on a dock or a quay: a jib hoist, a fuel pump, a pumpout stand. `turn` is where it faces. */
export type Gear = { kind: 'hoist' | 'pump' | 'pumpout'; x: number; z: number; turn: number; top: number }
/** The boat ramp: a slab from `head` on the land down to `foot` under the water, `width` across. */
export type Ramp = { head: XY; foot: XY; width: number; lanes: number }
/** A deck is an outline and the height of its top. `mapped` is the OpenStreetMap feature it draws, if any. */
export type Deck = { ring: XY[]; top: number; of: 'timber' | 'concrete'; mapped?: number }
export type Pile = { x: number; z: number; top: number }
export type Harbour = { decks: Deck[]; piles: Pile[]; boats: Boat[]; buoys: XY[]; gear: Gear[]; ramp?: Ramp }

/** The decks of fixed piers and of floating docks, in scene metres. */
export const fixed = 0.42,
  afloat = waterLevel + 0.45
/** The lengths each kind of boat is drawn at, shortest and longest. */
export const lengths: Record<Craft, [number, number]> = {
  sloop: [8, 12.5],
  cruiser: [8.5, 12.5],
  runabout: [5.6, 8.6],
  skiff: [4, 5],
  racer: [6.6, 8],
  dinghy: [2.4, 4.3],
  catamaran: [5.2, 5.6],
  tender: [4.6, 6.2],
  kayak: [3.6, 4.6],
}
/** The level of the ground a boat ashore stands on. */
export const ground = 0.5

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

/** What lies in a harbour's slips, as shares of the boats moored: the rest are the last kind named. */
export type Fleet = [kind: Craft, share: number][]
/** Research's mix for each basin (marinas-and-basins.csv). The shares are the drawing's, not a count. */
export const fleets: Record<'marina' | 'club', Fleet> = {
  // Marjorie Park Marina: power cruisers, centre-console motorboats and mid-size sailing cruisers.
  marina: [['cruiser', 0.48], ['runabout', 0.3], ['sloop', 0.22]],
  // Davis Island Yacht Club: sail first. Keelboats and racing one-designs, and the club's launches.
  club: [['sloop', 0.5], ['racer', 0.42], ['tender', 0.08]],
}
/**
 * The stretches of mapped pier that carry slips: the yacht club's long dock and its western one,
 * and the two piers of the Marjorie Park basin. Each is a straight run of the mapped pier (`pier`
 * is its OpenStreetMap way), the part of it (0 to 1) along which finger docks stand, what is
 * moored there, and for the City marina how many berths a side: 8 a side on two piers is the 32
 * monthly slips on record.
 */
export const spines: { name: string; pier: number; line: XY[]; from: number; to: number; fleet: keyof typeof fleets; berths?: number; full: number }[] = [
  { name: 'Davis Island Yacht Club, long dock', pier: 624248557, line: [[778.2, 1569.6], [866, 1409]], from: 0.1, to: 0.74, fleet: 'club', full: 0.8 },
  { name: 'Davis Island Yacht Club, west dock', pier: 624251566, line: [[654.4, 1524], [643.2, 1441.9]], from: 0.12, to: 0.95, fleet: 'club', full: 0.8 },
  { name: 'Marjorie Park Marina, inner pier', pier: 281708591, line: [[365.9, -956.7], [332.2, -930.1]], from: 0.03, to: 0.99, fleet: 'marina', berths: 8, full: 0.88 },
  { name: 'Marjorie Park Marina, outer pier', pier: 281708601, line: [[398.8, -943.2], [423, -912.9]], from: 0.05, to: 0.99, fleet: 'marina', berths: 8, full: 0.88 },
]
/** The head of the Marjorie Park Marina's outer pier, drawn as its fuel and pumpout dock. */
export const fuelDock: { pier: number; line: [XY, XY] } = { pier: 281708601, line: [[423, -912.9], [434.1, -920.7]] }
/** Where boats lie at moorings: the Seaplane Basin. */
export const moorings = { west: 560, east: 1000, north: 1180, south: 1425 }
/** The two courtesy piers of the Seaplane Basin's boat ramp, on its east shore. The ramp lies between them. */
export const rampPiers = [624251703, 624251704]
/** The trailer park behind the ramp, the stretch of shore drawn as the dog beach, and the yacht club's grounds. */
export const trailerPark = { west: 1088, east: 1198, north: 1218, south: 1322 }
export const beach = { west: 935, east: 1072, north: 1385, south: 1572 }
export const clubYard = { west: 690, east: 776, north: 1542, south: 1606 }
export const clubLawn = { west: 596, east: 644, north: 1540, south: 1572 }
/** The stretch of the club's seawall where its three hoists stand, beside the small-boat dock. */
export const hoistQuay = { west: 728, east: 772, north: 1528, south: 1552, count: 3 }

/** The run of a shore ring that lies inside a box, as one line, with the side of it the water is on. */
export function shoreRun(land: [number, number][][], box: { west: number; east: number; north: number; south: number }) {
  let best: [number, number][] = []
  for (const ring of land) {
    let run: [number, number][] = []
    for (const p of ring) {
      if (p[0] >= box.west && p[0] <= box.east && p[1] >= box.north && p[1] <= box.south) run.push(p)
      else run = []
      if (run.length > best.length) best = [...run]
    }
  }
  return best
}
/**
 * The harbour laid out: every deck, pile and boat. `land` holds the shore rings and `shore` says
 * how far any point is from land and from water. `piers` are the mapped pier outlines and lines,
 * and `homes` the mapped buildings, both in scene metres.
 */
export function harbour(
  land: XY[][],
  shore: ShoreField,
  piers: { id: number; ring?: XY[]; line?: XY[] }[],
  homes: XY[],
  built: { blocks?: XY[][]; ways?: XY[][] } = {},
): Harbour {
  const decks: Deck[] = [],
    piles: Pile[] = [],
    boats: Boat[] = [],
    buoys: XY[] = [],
    gear: Gear[] = []
  let ramp: Ramp | undefined
  const wet = (x: number, z: number) => !land.some((ring) => inside(x, z, ring))
  // Open ground: on the land, back from the water, off every mapped building and clear of the mapped ways.
  const blocks = built.blocks ?? [],
    ways = built.ways ?? []
  const toWay = (x: number, z: number) => ways.reduce((n, line) => line.reduce((m, p, i) => (i ? Math.min(m, toSegment(x, z, line[i - 1], p)) : m), n), Infinity)
  const open = (x: number, z: number, back: number, off = 3) =>
    !wet(x, z) && shore.toWater(x, z) >= back && !blocks.some((ring) => inside(x, z, ring) || ring.some((p, i) => i > 0 && toSegment(x, z, ring[i - 1], p) < off))
  const within = (box: { west: number; east: number; north: number; south: number }, x: number, z: number) => x >= box.west && x <= box.east && z >= box.north && z <= box.south
  // Every pier's edges, so that nothing is moored across a dock.
  const edges: [XY, XY][] = []
  const fence = (ring: XY[]) => {
    for (let i = 1; i < ring.length; i++) edges.push([ring[i - 1], ring[i]])
  }
  const clear = (x: number, z: number, by: number) => edges.every(([a, b]) => toSegment(x, z, a, b) > by)
  const boat = (kind: Craft, x: number, z: number, turn: number, seed: number, most = Infinity, more: Partial<Boat> = {}) => {
    const [short, long] = lengths[kind]
    boats.push({ kind, x, z, turn, length: Math.min(most, short + (long - short) * chance(seed, 3)), tone: chance(seed, 4), ...more })
  }
  const pickFrom = (fleet: Fleet, roll: number): Craft => {
    let sum = 0
    for (const [kind, share] of fleet) if (roll < (sum += share)) return kind
    return fleet[fleet.length - 1][0]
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
  const slips = (a: XY, b: XY, out: number, gap: number, fleet: Fleet, seed: number, full = 0.74, berths?: number) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const ux = (b[0] - a[0]) / long,
      uz = (b[1] - a[1]) / long
    const nx = uz * out,
      nz = -ux * out
    // A berth is a boat's width and a little more. Where the number of berths is on record, they share the run.
    const pitch = berths ? long / berths : 5.2,
      reach = 9
    const count = berths ?? Math.floor(long / pitch)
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
      if (!stood[i] || !stood[i + 1] || chance(seed, i, 1) > full) continue
      const d = (long - count * pitch) / 2 + (i + 0.5) * pitch
      const kind = pickFrom(fleet, chance(seed, i, 2))
      // No boat is wider than its berth: a narrow berth takes a shorter boat.
      const size = Math.min(lengths[kind][1], reach + 1.2, pitch * 2.55)
      const off = gap + 0.9 + size / 2
      // Bow in or bow out, as owners please.
      const turn = Math.atan2(-nz, nx) + (chance(seed, i, 6) < 0.5 ? Math.PI : 0)
      boat(kind, a[0] + ux * d + nx * off, a[1] + uz * d + nz * off, turn, seed * 131 + i, size)
    }
  }
  spines.forEach((spine, n) => {
    const [a, b] = spine.line
    const at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (const out of [1, -1]) slips(at(spine.from), at(spine.to), out, 1.5, fleets[spine.fleet], 500 + n * 10 + out, spine.full, spine.berths)
  })
  // The fuel dock at the head of the City marina's outer pier: two pumps, a pumpout stand, and
  // now and then a visiting boat alongside.
  {
    const [a, b] = fuelDock.line
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const along = (t: number, off = 0): XY => [a[0] + (b[0] - a[0]) * t + ((b[1] - a[1]) / long) * off, a[1] + (b[1] - a[1]) * t - ((b[0] - a[0]) / long) * off]
    const face = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    for (const [t, kind] of [[0.3, 'pump'], [0.55, 'pump'], [0.84, 'pumpout']] as const) gear.push({ kind, x: along(t)[0], z: along(t)[1], turn: face, top: fixed })
    for (const out of [1, -1]) {
      const [x, z] = along(0.5, out * 3.4)
      if (wet(x, z) && clear(x, z, 1.6) && shore.toLand(x, z) > 6 && boats.every((o) => Math.hypot(o.x - x, o.z - z) > 8)) {
        boat(out > 0 ? 'cruiser' : 'runabout', x, z, face, 4100 + out, 9.5)
        break
      }
    }
  }
  // The Seaplane Basin: a few boats lying to moorings, all swung the same way by the wind.
  for (let gx = moorings.west, i = 0; gx < moorings.east; gx += 62, i++)
    for (let gz = moorings.north, j = 0; gz < moorings.south; gz += 62, j++) {
      if (chance(i, j, 61) > 0.36) continue
      const x = gx + 44 * chance(i, j, 62),
        z = gz + 44 * chance(i, j, 63)
      if (shore.toLand(x, z) < 40 || !clear(x, z, 30)) continue
      const turn = 0.35 + (chance(i, j, 64) - 0.5) * 0.4
      boat(chance(i, j, 65) < 0.7 ? 'sloop' : 'racer', x, z, turn, 7000 + i * 97 + j)
      const length = boats[boats.length - 1].length
      buoys.push([x + Math.cos(turn) * (length / 2 + 2.2), z - Math.sin(turn) * (length / 2 + 2.2)])
    }
  // The boat ramp. The map draws two courtesy piers a ramp's width apart: the ramp lies between
  // them, from the drive behind the seawall down under the water. A boat waits at each pier.
  const courtesy = piers.filter((p) => p.ring && rampPiers.includes(p.id))
  if (courtesy.length === 2) {
    const mid = (ring: XY[]): XY => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
    const [p, q] = courtesy.map((c) => mid(c.ring!))
    // The piers run out from the shore: their landward ends are their corners farthest from the water.
    const landward = (ring: XY[]) => ring.reduce((a, c) => (shore.toLand(c[0], c[1]) < shore.toLand(a[0], a[1]) ? c : a))
    const [la, lb] = courtesy.map((c) => landward(c.ring!))
    const root: XY = [(la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2],
      centre: XY = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    const long = Math.hypot(centre[0] - root[0], centre[1] - root[1]) || 1
    const ux = (centre[0] - root[0]) / long,
      uz = (centre[1] - root[1]) / long
    // Two lanes of 4.6 m, or what the piers leave between them.
    const width = Math.min(9.6, Math.hypot(lb[0] - la[0], lb[1] - la[1]) - 3.4)
    ramp = { head: [root[0] - ux * 13, root[1] - uz * 13], foot: [root[0] + ux * 15, root[1] + uz * 15], width, lanes: 2 }
    courtesy.forEach((c, n) => {
      const [x, z] = mid(c.ring!)
      // On the side away from the ramp, so the lanes stay clear.
      const away = Math.sign((x - centre[0]) * -uz + (z - centre[1]) * ux) || 1
      const bx = x + ux * 2 - uz * away * 3.2,
        bz = z + uz * 2 + ux * away * 3.2
      if (wet(bx, bz) && clear(bx, bz, 1.1)) boat(n ? 'runabout' : 'skiff', bx, bz, Math.atan2(-uz, ux) + Math.PI, c.id, 6.4)
    })
    // One boat is on the ramp, backing down on its trailer.
    boat('runabout', root[0] - ux * 2.5 - uz * width * 0.25, root[1] - uz * 2.5 + ux * width * 0.25, Math.atan2(-uz, ux), 7301, 6.2, { ashore: 'trailer' })
  }
  // Rigs in the trailer park behind the ramp: a boat on its trailer here and there, nose to an aisle.
  for (let x = trailerPark.west, i = 0; x < trailerPark.east; x += 7.5, i++)
    for (let z = trailerPark.north, j = 0; z < trailerPark.south; z += 11, j++) {
      const lane = toWay(x, z)
      if (chance(i, j, 81) > 0.3 || !open(x, z, 8) || lane < 4.5 || lane > 13) continue
      boat(chance(i, j, 82) < 0.8 ? 'runabout' : 'skiff', x, z, 1.05 + (chance(i, j, 83) < 0.5 ? Math.PI : 0), 8100 + i * 31 + j, 6.6, { ashore: 'trailer' })
    }
  // The dog beach: kayaks drawn up on the sand, and a few paddling off it.
  {
    // The same run of shore the sand is laid along (waterfront.ts), walked at an even pace.
    const strand = shoreRun(land, beach)
    let since = 6,
      n = 0
    for (let i = 1; i < strand.length; i++) {
      const [px, pz] = strand[i - 1],
        [qx, qz] = strand[i]
      const long = Math.hypot(qx - px, qz - pz)
      if (long < 0.5) continue
      const [ux, uz] = [(qx - px) / long, (qz - pz) / long]
      // Toward the water from the shore line.
      const side = wet((px + qx) / 2 + uz * 4, (pz + qz) / 2 - ux * 4) ? 1 : -1
      const [nx, nz] = [uz * side, -ux * side]
      const along = Math.atan2(-uz, ux)
      for (let d = since; d < long; d += 13, n++) {
        const [x, z] = [px + ux * d, pz + uz * d]
        if (chance(n, 86) < 0.72 && open(x - nx * 5, z - nz * 5, 2, 2)) boat('kayak', x - nx * 5, z - nz * 5, along + 0.3 + chance(n, 87) * 0.5, 8300 + n, Infinity, { ashore: 'sand' })
        const off = 16 + 22 * chance(n, 84)
        const [kx, kz] = [x + nx * off, z + nz * off]
        if (n % 4 === 1 && wet(kx, kz) && shore.toLand(kx, kz) > 8 && clear(kx, kz, 6)) boat('kayak', kx, kz, along + chance(n, 85) * 2, 8400 + n)
      }
      since = (since - long) % 13
      if (since < 0) since += 13
    }
  }
  // The yacht club's hoists, on the seawall beside its small-boat dock, each with its jib over the water.
  for (let n = 0; n < hoistQuay.count; n++) {
    const x = hoistQuay.west + ((hoistQuay.east - hoistQuay.west) * (n + 0.5)) / hoistQuay.count
    let z = hoistQuay.north
    while (z < hoistQuay.south && wet(x, z)) z += 0.5
    if (z >= hoistQuay.south || !clear(x, z, 2.5)) continue
    gear.push({ kind: 'hoist', x, z: z + 1.4, turn: Math.PI / 2, top: ground })
  }
  // Its dry-sail yard: keelboats on their trailers with their masts up, rank by rank on open ground.
  let yard = 0
  for (let z = clubYard.north + 4, j = 0; z < clubYard.south; z += 10.5, j++)
    for (let x = clubYard.west + 2, i = 0; x < clubYard.east; x += 4.4, i++) {
      if (yard >= 14 || !open(x, z, 4.5, 3.5) || toWay(x, z) < 3 || gear.some((g) => Math.hypot(g.x - x, g.z - z) < 7) || chance(i, j, 91) > 0.6) continue
      boat('racer', x, z, Math.PI / 2, 9100 + i * 17 + j, Infinity, { ashore: 'trailer' })
      yard++
    }
  // Its small boats on the lawn at the point: catamarans on the grass and prams on their dollies.
  let cats = 0,
    prams = 0
  for (let z = clubLawn.north + 3, j = 0; z < clubLawn.south; z += 7, j++)
    for (let x = clubLawn.west, i = 0; x < clubLawn.east; x += 3.9, i++) {
      if (!open(x, z, 3.5, 3) || toWay(x, z) < 2.5) continue
      if (j % 2 === 0 && cats < 6) boat('catamaran', x, z, Math.PI / 2, 9300 + i * 13 + j + cats++ * 0, Infinity, { ashore: 'dolly' })
      else if (j % 2 && prams < 12) for (const k of [-0.9, 0.9]) boat('dinghy', x + k, z, Math.PI / 2, 9400 + i * 13 + j + (k > 0 ? 500 : 0) + prams++ * 0, 2.6, { ashore: 'dolly' })
    }
  // And a handful of dinghies out sailing off its docks, on the same wind.
  for (let i = 0; i < 9; i++) {
    const x = 690 + 130 * chance(i, 95),
      z = 1396 + 120 * chance(i, 96)
    if (!wet(x, z) || shore.toLand(x, z) < 14 || !clear(x, z, 12) || boats.some((o) => Math.hypot(o.x - x, o.z - z) < 14)) continue
    boat('dinghy', x, z, 2.5 + (chance(i, 97) - 0.5) * 0.5, 9500 + i, Infinity, { sailing: true })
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
    (x > 520 && z > 620) || z < -1380 || (x > 225 && x < 480 && z > -1050 && z < -835)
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
  return { decks, piles, boats, buoys, gear, ramp }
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
  /** Another set of faces laid into this one, moved by `m` and tinted by `tint`. */
  add(other: Faces, m: T.Matrix4, tint?: (r: number, g: number, b: number) => [number, number, number]) {
    const e = m.elements
    const from = other.positions,
      shades = other.colours
    for (let i = 0; i < from.length; i += 3) {
      const [x, y, z] = [from[i], from[i + 1], from[i + 2]]
      this.positions.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14])
      if (tint) this.colours.push(...tint(shades[i], shades[i + 1], shades[i + 2]))
      else this.colours.push(shades[i], shades[i + 1], shades[i + 2])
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
/** A thin line of rigging from one point to another: two crossed strips, so it shows from any side. */
function stay(f: Faces, a: V, b: V, colour: T.Color, wide = 0.035) {
  f.quad([a[0], a[1], a[2] - wide], [a[0], a[1], a[2] + wide], [b[0], b[1], b[2] + wide], [b[0], b[1], b[2] - wide], colour)
  f.quad([a[0] - wide, a[1], a[2]], [a[0] + wide, a[1], a[2]], [b[0] + wide, b[1], b[2]], [b[0] - wide, b[1], b[2]], colour)
}
/** A racing keelboat: a low open hull, a small cuddy, and a tall bare rig with the mainsail rolled on the boom. */
export function racer() {
  const f = new Faces()
  const long = 7,
    beam = 2.3
  const white = paint('#f5f3ed'),
    deck = paint('#dfe1dc'),
    spar = paint('#2e3438'),
    wire = paint('#9aa3a6')
  hull(f, long, beam, [[0, 0.78, 0.6], [0.28, 1, 0.58], [0.6, 0.88, 0.64], [0.86, 0.42, 0.74], [1, 0.03, 0.82]], white, paint('#1f2a33'), deck)
  f.box(0.95, 0.76, 0, 1.5, 0.2, 1.25, white, 0.3)
  f.box(-1.5, 0.6, 0, 2.7, 0.05, 1.15, paint('#c4c9c8'))
  const step = 0.75,
    foot = 0.68,
    mast = 9.4
  f.box(step, foot + mast / 2, 0, 0.11, mast, 0.09, spar)
  f.box(step, foot + mast * 0.56, 0, 0.05, 0.04, 1.45, spar)
  f.box(step - 1.5, 1.5, 0, 2.9, 0.07, 0.07, spar)
  f.box(step - 1.45, 1.62, 0, 2.7, 0.18, 0.16, paint('#ebe9e1'))
  const head: V = [step, foot + mast * 0.9, 0]
  stay(f, head, [long / 2 - 0.15, 0.84, 0], wire)
  stay(f, [step, foot + mast, 0], [-long / 2 + 0.1, 0.62, 0], wire)
  for (const way of [-1, 1]) stay(f, [step, foot + mast * 0.56, way * 0.72], [step - 0.15, 0.6, way * beam * 0.46], wire)
  return f
}
/** A sailing dinghy. `sailing` sets her sail; ashore she shows a bare mast. */
function dinghyOf(sailing: boolean) {
  const f = new Faces()
  const long = 3.6,
    beam = 1.4
  const white = paint('#f6f4ee'),
    spar = paint('#c9cdcd'),
    sail = paint('#fbfaf5')
  hull(f, long, beam, [[0, 0.86, 0.32], [0.4, 1, 0.34], [0.8, 0.7, 0.4], [1, 0.1, 0.46]], white, paint('#6b7780'), paint('#d9d6cb'))
  const step = 0.75,
    mast = 4.9
  f.box(step, 0.3 + mast / 2, 0, 0.07, mast, 0.07, spar)
  f.box(step - 1.15, 0.95, sailing ? 0.28 : 0, 2.3, 0.05, 0.05, spar)
  // The sail, let out a little to leeward: one flat panel, seen from both sides.
  if (sailing) f.tri([step, 0.3 + mast, 0], [step, 0.98, 0], [step - 2.25, 1.0, 0.55], sail)
  return f
}
export const dinghy = () => dinghyOf(true)
/** A beach catamaran: two slim hulls, the beams and trampoline between them, and a tall bare mast. */
export function catamaran() {
  const f = new Faces()
  const long = 5.5
  const white = paint('#f5f4ef'),
    spar = paint('#2e3438')
  for (const way of [-1, 1]) {
    const side = new Faces()
    hull(side, long, 0.42, [[0, 0.8, 0.42], [0.5, 1, 0.44], [0.85, 0.6, 0.5], [1, 0.08, 0.56]], white, paint('#3a5c74'), white)
    f.add(side, new T.Matrix4().makeTranslation(0, 0, way * 1.05))
  }
  f.box(0.75, 0.5, 0, 0.1, 0.09, 2.3, spar)
  f.box(-1.55, 0.5, 0, 0.1, 0.09, 2.3, spar)
  f.box(-0.4, 0.47, 0, 2.2, 0.03, 1.75, paint('#30383d'))
  const mast = 8.6
  f.box(0.75, 0.5 + mast / 2, 0, 0.1, mast, 0.14, spar)
  f.box(-0.45, 1.05, 0, 2.4, 0.06, 0.06, spar)
  return f
}
/** The club launch: a rigid inflatable with grey tubes, a console and an outboard. */
export function tender() {
  const f = new Faces()
  const long = 5.4,
    beam = 2.1
  const tube = paint('#8d969a')
  hull(f, long, beam, [[0, 0.92, 0.5], [0.4, 1, 0.52], [0.78, 0.8, 0.58], [1, 0.22, 0.66]], tube, paint('#3b4348'), paint('#c8ccca'))
  for (const way of [-1, 1]) f.box(-0.2, 0.56, way * 0.86, 4.6, 0.3, 0.34, tube)
  f.box(0.1, 0.92, 0, 0.6, 0.75, 0.6, paint('#eceae2'))
  f.box(-0.75, 0.72, 0, 0.5, 0.36, 0.9, paint('#c8643c'))
  f.box(-long / 2 - 0.2, 0.62, 0, 0.36, 0.86, 0.32, paint('#2b3136'))
  return f
}
/** A sit-on-top kayak: one slim bright hull and its seat. The colour is given boat by boat. */
export function kayak() {
  const f = new Faces()
  const shell = paint('#ffffff')
  hull(f, 4.2, 0.76, [[0, 0.3, 0.2], [0.25, 0.9, 0.24], [0.55, 1, 0.24], [0.82, 0.6, 0.26], [1, 0.08, 0.3]], shell, shell, shell)
  f.box(-0.3, 0.3, 0, 0.55, 0.14, 0.5, paint('#2f3539'))
  return f
}
/** A road trailer under a boat ashore: two rails, an axle on its wheels and the tongue. Drawn for a hull a metre long. */
function trailer() {
  const f = new Faces()
  const steel = paint('#565d61'),
    tyre = paint('#24282b')
  for (const way of [-1, 1]) {
    f.box(-0.05, 0.42, way * 0.11, 0.86, 0.035, 0.022, steel)
    f.box(-0.12, 0.27, way * 0.165, 0.11, 0.11, 0.05, tyre)
  }
  f.box(-0.12, 0.3, 0, 0.03, 0.03, 0.34, steel)
  f.box(0.5, 0.42, 0, 0.36, 0.03, 0.022, steel)
  return f
}
/** How high a boat ashore stands off the ground, as a share of its length: on a trailer, a dolly, or the sand. */
const stands = { trailer: 0.105, dolly: 0.05, sand: 0.012 }
/** Each kind of boat as modelled, and the length it is modelled at. */
export const craft: Record<Craft, { form: () => Faces; long: number }> = {
  sloop: { form: sloop, long: 10 },
  cruiser: { form: cruiser, long: 10.5 },
  runabout: { form: runabout, long: 7 },
  skiff: { form: skiff, long: 4.6 },
  racer: { form: racer, long: 7 },
  dinghy: { form: dinghy, long: 3.6 },
  catamaran: { form: catamaran, long: 5.5 },
  tender: { form: tender, long: 5.4 },
  kayak: { form: kayak, long: 4.2 },
}
const kayaks = ['#c8643c', '#e0b23f', '#2f8f8a', '#d9d4c4', '#5d86a8'].map(paint)
/** A jib hoist: a post on its plinth, the jib out over the water, and the fall hanging from its end. A metre is a metre. */
function hoist() {
  const f = new Faces()
  const steel = paint('#e4dfd0'),
    dark = paint('#3b4246')
  f.box(0, 0.12, 0, 1.1, 0.24, 1.1, paint('#cbc6b8'))
  f.box(0, 2.6, 0, 0.3, 4.8, 0.3, steel)
  f.box(1.85, 4.85, 0, 4.4, 0.26, 0.22, steel)
  f.box(0.9, 4.2, 0, 1.9, 0.08, 0.08, steel, -0.6)
  f.box(3.8, 3.55, 0, 0.05, 2.4, 0.05, dark)
  f.box(3.8, 2.3, 0, 0.2, 0.22, 0.2, paint('#c8643c'))
  return f
}
/** A fuel pump on its island, and a pumpout stand with its hose reel. */
function pump(out: boolean) {
  const f = new Faces()
  if (out) {
    f.box(0, 0.55, 0, 0.5, 1.1, 0.4, paint('#8d969a'))
    f.box(0, 1.2, 0, 0.6, 0.5, 0.16, paint('#2b3136'))
  } else {
    f.box(0, 0.08, 0, 1.5, 0.16, 0.8, paint('#cbc6b8'))
    f.box(0, 0.85, 0, 0.55, 1.4, 0.42, paint('#b5483a'))
    f.box(0, 1.25, 0, 0.57, 0.36, 0.44, paint('#f2efe6'))
    f.box(0, 2.35, 0, 1.9, 0.08, 1.2, paint('#ece8dc'))
    for (const way of [-1, 1]) f.box(way * 0.8, 1.2, 0, 0.07, 2.3, 0.07, paint('#c9cdcd'))
  }
  return f
}

/**
 * The harbour as meshes. Everything is batched: the decks, the ramp and the dockside gear are one
 * mesh, every boat is laid into a second, the piles are instances of one post and the mooring
 * buoys of one ball. Four draws for the whole waterfront, however many boats lie in it.
 */
export function marina(data: AtlasData, shore: ShoreField) {
  const land = data.land.map((ring) => ring.map(local) as XY[])
  const piers = [
    ...data.areas.filter((a) => a.kind === 'pier').map((a) => ({ id: a.id, ring: a.p.map(local) as XY[] })),
    ...data.lines.filter((l) => l.kind === 'pier').map((l) => ({ id: l.id, line: l.p.map(local) as XY[] })),
  ]
  const rings = data.buildings.map((b) => b.p.map(local) as XY[])
  const homes = rings.map((p): XY => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length])
  // Only the ground near the harbours is ever tested for a boat ashore.
  const nearby = (p: XY) => p[0] > 540 && p[1] > 1150
  const plan = harbour(land, shore, piers, homes, {
    blocks: rings.filter((ring) => nearby(ring[0])),
    ways: data.lines.filter((l) => l.kind !== 'pier' && l.p.some((q) => nearby(local(q) as XY))).map((l) => l.p.map(local) as XY[]),
  })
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
  const m = new T.Matrix4()
  const up = new T.Vector3(0, 1, 0),
    spin = new T.Quaternion(),
    one = new T.Vector3(1, 1, 1)
  // The ramp: a concrete slab over the seawall and down under the water, a kerb each side and a line between its lanes.
  if (plan.ramp) {
    const { head, foot, width } = plan.ramp
    const long = Math.hypot(foot[0] - head[0], foot[1] - head[1])
    const ux = (foot[0] - head[0]) / long,
      uz = (foot[1] - head[1]) / long
    const slab = paint('#c9c4b6'),
      kerb = paint('#e2ddcf'),
      line = paint('#f1eee4')
    // Level on the land, then falling from the top of the seawall to a metre under the water.
    const run: [number, number][] = [[0, 0.66], [0.42, 0.66], [1, waterLevel - 1]]
    const at = (t: number, off: number, y: number): V => [head[0] + ux * long * t - uz * off, y, head[1] + uz * long * t + ux * off]
    for (let i = 0; i + 1 < run.length; i++) {
      const [[t0, y0], [t1, y1]] = [run[i], run[i + 1]]
      f.quad(at(t0, -width / 2, y0), at(t0, width / 2, y0), at(t1, width / 2, y1), at(t1, -width / 2, y1), slab)
      f.quad(at(t0, -0.09, y0 + 0.015), at(t0, 0.09, y0 + 0.015), at(t1, 0.09, y1 + 0.015), at(t1, -0.09, y1 + 0.015), line)
      for (const way of [-1, 1]) {
        const [a, b] = [way * (width / 2), way * (width / 2 + 0.35)]
        f.quad(at(t0, a, y0 + 0.14), at(t0, b, y0 + 0.14), at(t1, b, y1 + 0.14), at(t1, a, y1 + 0.14), kerb)
        f.quad(at(t0, b, y0 + 0.14), at(t0, b, y0 - 1.2), at(t1, b, y1 - 1.2), at(t1, b, y1 + 0.14), kerb)
        f.quad(at(t0, a, y0 + 0.14), at(t0, a, y0), at(t1, a, y1), at(t1, a, y1 + 0.14), kerb)
      }
    }
  }
  // Dockside gear, each drawn once and laid in where it stands.
  const forms = { hoist: hoist(), pump: pump(false), pumpout: pump(true) }
  for (const g of plan.gear) f.add(forms[g.kind], m.compose(new T.Vector3(g.x, g.top, g.z), spin.setFromAxisAngle(up, g.turn), one))
  const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const decks = new T.Mesh(f.geometry(), lit)
  decks.castShadow = decks.receiveShadow = true
  decks.raycast = () => {}
  decks.name = 'decks'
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
  const bed = waterLevel - 2.2
  plan.piles.forEach((p, i) => piles.setMatrixAt(i, m.makeScale(1, p.top - bed, 1).setPosition(p.x, bed, p.z)))
  piles.castShadow = true
  piles.frustumCulled = false
  piles.raycast = () => {}
  piles.name = 'piles'
  group.add(piles)
  // The fleet: each kind is modelled once, and every boat is a copy laid into one mesh.
  const models = new Map<string, Faces>()
  const model = (b: Boat) => {
    const key = b.kind === 'dinghy' && !b.sailing ? 'dinghy, furled' : b.kind
    if (!models.has(key)) models.set(key, key === 'dinghy, furled' ? dinghyOf(false) : craft[b.kind].form())
    return models.get(key)!
  }
  const rig = trailer()
  const fleet = new Faces()
  for (const b of plan.boats) {
    const k = b.length / craft[b.kind].long
    const base = b.ashore ? ground + b.length * stands[b.ashore] + 0.3 * k : waterLevel
    // Gelcoat weathers: a little warmer or cooler, never far from white. A kayak is one bright colour.
    const hue = kayaks[Math.floor(b.tone * kayaks.length) % kayaks.length]
    const tint =
      b.kind === 'kayak'
        ? (r: number, g: number, c: number): [number, number, number] => (r > 0.9 ? [hue.r, hue.g, hue.b] : [r, g, c])
        : (r: number, g: number, c: number): [number, number, number] => [r * (0.93 + 0.07 * b.tone), g * (0.93 + 0.06 * b.tone), c * (0.9 + 0.1 * (1 - b.tone))]
    spin.setFromAxisAngle(up, b.turn)
    fleet.add(model(b), m.compose(new T.Vector3(b.x, base, b.z), spin, new T.Vector3(k, k, k)), tint)
    if (b.ashore === 'trailer') fleet.add(rig, m.compose(new T.Vector3(b.x, ground, b.z), spin, new T.Vector3(b.length, b.length, b.length)))
  }
  const afloat = new T.Mesh(fleet.geometry(), lit)
  afloat.castShadow = true
  afloat.frustumCulled = false
  afloat.raycast = () => {}
  afloat.name = 'fleet'
  group.add(afloat)
  if (plan.buoys.length) {
    const ball = new T.InstancedMesh(new T.IcosahedronGeometry(0.38, 1), new T.MeshLambertMaterial({ color: '#f1efe6' }), plan.buoys.length)
    plan.buoys.forEach(([x, z], i) => ball.setMatrixAt(i, m.makeTranslation(x, waterLevel + 0.12, z)))
    ball.frustumCulled = false
    ball.raycast = () => {}
    ball.name = 'buoys'
    group.add(ball)
  }
  return {
    group,
    plan,
    /** The triangles drawn for the boats, and how many draws the whole harbour takes. */
    cost: { fleet: fleet.triangles, draws: group.children.length },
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
