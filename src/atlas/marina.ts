// The working waterfront: piers and docks on their piles, and boats at them.
//
// The City's marina at Marjorie Park is drawn piece by piece: its floating docks, the ways down to
// them, their piles, and the boats that lay there, each where the lidar of January 2025 and the
// aerial of January 2023 have it (cityDocks, gangways, cityBoats).
//
// So is the Davis Island Yacht Club at the south end: its docks with their fingers and outer piles, each boat in its berth
// and at the moorings in the basin before it, the hoists on its quay and what stands in its yard, all where the aerial of
// December 2022 has them (`club`, from data/scene/south-end-2026.json). The two docks at the Seaplane Basin's old ramp have
// come down to their piles, and what the aerial still shows of them is what stands here (pierRemains). Behind the houses
// stand the docks and boats the lidar saw (docks.ts). Only the dinghies out sailing are atmosphere, placed by rule: until phase 7
// nine kayaks lay on the dog beach and off it as well, where neither the photograph nor anything else shows one. No boat is a
// record of a vessel: each stands for what lay in that place on that one day.
// All of it is drawn for the present day only.
//
// A hull is lofted from a few stations into a faired shape and shaded as a curve, in a fine form
// for a close view and a plain one for far off. After dark a boat may show a cabin's windows or a
// lamp at her masthead, and by day she may be away from her berth: which boats do is the
// drawing's rule or the caller's, and no count of anything.
import * as T from 'three'
import record from '../../data/scene/south-end-2026.json'
import { trailers } from './trailers'
import { ashore, bare, berths, docks, gone, slung, type Berth, type Dock } from './docks'
import { chance } from './flora'
import { local, type AtlasData } from './geo'
import { slopeAt } from './shore'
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
  /** Out of the water: on a road trailer, on a launching dolly, drawn up on the sand, or in the slings of a lift. */
  ashore?: 'trailer' | 'dolly' | 'sand' | 'lift'
  /** Under sail. Only a dinghy afloat is. */
  sailing?: boolean
  /** Lying to a mooring buoy, not at a dock: the boats that show a lamp at the masthead at night. */
  moored?: boolean
  /** The color of her canvas, where it is known: the cover on the boom and over the cockpit, or the whole of the cover she lies under. */
  canvas?: string
  /** A shape that is not the common one of her kind: a cruising catamaran, or a hull under a cover from stem to stern, with her mast up or without one. */
  form?: Form
  /** Which of her kind's deck plans she has (`plansOf`), where it was seen. */
  plan?: number
}
export type Form = 'multihull' | 'covered' | 'tented'
/** Things that stand on a dock or a quay: a jib hoist, a fuel pump, a pumpout stand. `turn` is where it faces. */
export type Gear = { kind: 'hoist' | 'pump' | 'pumpout'; x: number; z: number; turn: number; top: number }
/** A deck is an outline and the height of its top. `mapped` is the OpenStreetMap feature it draws, if any. */
export type Deck = { ring: XY[]; top: number; of: 'timber' | 'concrete'; mapped?: number; /** A private dock's own: the color of its boards, the wells in it, and whether it floats. */ tone?: string; holes?: XY[][]; floats?: boolean; /** Drawn with what stands round it, and not with the decks: a ruin that has lost most of its planks. */ elsewhere?: boolean }
/** A pile is of wood unless it says so. */
export type Pile = { x: number; z: number; top: number; of?: 'concrete' }
export type Harbour = { decks: Deck[]; piles: Pile[]; boats: Boat[]; buoys: XY[]; gear: Gear[] }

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
export const fleets: Record<'marina', Fleet> = {
  // Marjorie Park Marina: power cruisers, centre-console motorboats and mid-size sailing cruisers.
  marina: [['cruiser', 0.48], ['runabout', 0.3], ['sloop', 0.22]],
}
/**
 * The stretches of mapped pier that carry slips by the map alone: the two piers of the Marjorie Park basin.
 * Each is a straight run of the mapped pier (`pier`
 * is its OpenStreetMap way), the part of it (0 to 1) along which finger docks stand, what is
 * moored there, and for the City marina how many berths a side: 8 a side on two piers is the 32
 * monthly slips on record.
 */
export const spines: { name: string; pier: number; line: XY[]; from: number; to: number; fleet: keyof typeof fleets; berths?: number; full: number }[] = [
  // The City's two carry their slips on record. The docks and the boats there are laid out one by one, in `cityDocks` and `cityBoats`.
  { name: 'Marjorie Park Marina, inner pier', pier: 281708591, line: [[365.9, -956.7], [332.2, -930.1]], from: 0.03, to: 0.99, fleet: 'marina', berths: 8, full: 0.88 },
  { name: 'Marjorie Park Marina, outer pier', pier: 281708601, line: [[398.8, -943.2], [423, -912.9]], from: 0.05, to: 0.99, fleet: 'marina', berths: 8, full: 0.88 },
]
/** The head of the Marjorie Park Marina's outer pier, where the map's own lines end. Its fuel stands are not here: see `cityDocks`. */
export const fuelDock: { pier: number; line: [XY, XY] } = { pier: 281708601, line: [[423, -912.9], [434.1, -920.7]] }
/**
 * The floating docks of the City's marina at Marjorie Park, piece by piece: measured on the County's aerial of January
 * 2023 and found in the same places by the lidar of January 2025. The map's data has one line for the west dock and one
 * for the south dock, and neither of the two on the east side.
 *
 * `runs` are the long floats and `fingers` the slips' own, each from its root to its tip, all with their width. A finger
 * has a white corner plate on each side of its root, and on the west and south docks a white locker on that plate.
 * `piles` are of concrete with a white cap and stand 4.2 m over the water, `stands` are the posts with water and power.
 * The pumps stand where the lidar has four things as high as a man on the long dock of the east side, which has no slip
 * beside it: that they are the pumps is read from that. Research has diesel, gas and a pumpout here, and no place for them.
 */
export const cityDocks: { runs: { a: XY; b: XY; wide: number; mapped?: number; up: number }[]; rests: XY[][]; fingers: { root: XY; tip: XY; lockers: boolean; wide?: number }[]; piles: XY[]; stands: XY[]; gear: [kind: 'pump' | 'pumpout', x: number, z: number][] } = {
  runs: [
    // West, south, the arm of the south dock that runs southeast, and the short one northeast of its gangway.
    { a: [367.2, -958], b: [332.2, -930.4], wide: 2.1, mapped: 281708591, up: 0.03 },
    { a: [407.4, -937.4], b: [371.6, -911.9], wide: 2.1, up: 0.03 },
    { a: [406.2, -936.4], b: [424.2, -912.6], wide: 2.1, mapped: 281708601, up: 0.015 },
    { a: [406.4, -936.8], b: [413.6, -941.5], wide: 1.7, up: 0 },
    // Northeast, with an arm at either end, and the long dock to the east.
    { a: [420.8, -1039.6], b: [451.4, -977.3], wide: 2.1, up: 0.03 },
    { a: [421.2, -1038.4], b: [433.7, -1044], wide: 1.9, up: 0.015 },
    { a: [450.4, -978.4], b: [463.6, -984.5], wide: 1.9, up: 0.015 },
    { a: [444.8, -964.3], b: [473, -924.9], wide: 2.9, up: 0.03 },
  ],
  rests: [
    [[363.8, -960.3], [366.1, -960.8], [368.2, -957.5], [365.2, -955.2]],
    [[433.9, -1002.5], [437.3, -1003.9], [442.8, -992.6], [440.9, -992.1], [438.6, -991.6]],
    [[441.3, -963.5], [443.6, -965.3], [446.1, -960.9], [445.3, -959.2], [444.3, -959.1]],
  ],
  fingers: [
    ...([[361.3, -954.5, 353.7, -964.1], [351.7, -947, 344, -956.4], [342.3, -939.6, 334.5, -948.9], [333.1, -932.4, 324.5, -941.3], [362.5, -953.1, 369.4, -943.3], [352.9, -945.5, 359.9, -935.8], [343.5, -938.1, 350.4, -928.3], [334.1, -930.7, 340.4, -920.5]] as const),
    ...([[396.1, -928.2, 403.4, -917.1], [384.8, -920.2, 392.5, -908.8], [373.4, -912, 380.4, -901.1], [415.1, -926.3, 426.7, -933.8], [424.1, -914.4, 435.1, -922.4]] as const),
  ]
    .map(([x, z, u, w]): { root: XY; tip: XY; lockers: boolean; wide?: number } => ({ root: [x, z], tip: [u, w], lockers: true }))
    .concat(([[427.3, -1028.5, 438.3, -1033.9], [432.1, -1018.7, 443.1, -1024.1], [436.9, -1008.9, 447.9, -1014], [441.7, -999.1, 452.6, -1004.1], [446.5, -989.4, 457.6, -994.3]] as const).map(([x, z, u, w]) => ({ root: [x, z], tip: [u, w], lockers: false, wide: 1.25 }))),
  piles: [
    [355.9, -950.8], [347.8, -941.3], [336.7, -935.7],
    [413.1, -941.3], [411.5, -931.1], [400.8, -931.9], [389.6, -923.4], [378.8, -915.1], [420, -920.2],
    [425.1, -1033.8], [430, -1023.4], [434.8, -1013.8], [439.6, -1003.6], [444.4, -994], [449.1, -984.4], [433.3, -1043.8], [462.2, -984.2],
    [444.2, -965], [442.3, -964], [444.3, -959.8], [448.1, -956.2], [455.1, -950], [458.6, -942.1], [467.5, -933.4], [471.9, -924.6], [473.5, -925.8],
  ],
  stands: [
    [439, -1003.2], [441.1, -996.8], [443.7, -993.6], [424.4, -1032.8], [429.2, -1022.7], [434.1, -1012.6], [448.4, -983.6], [426.6, -1028.9], [431.4, -1019.2], [436.4, -1009.4],
    [450.8, -956.2], [357.2, -950.7], [348.3, -943.9], [338.2, -935.9], [401.6, -932.2], [390.8, -924.4], [380.2, -917], [411, -930.3], [419, -919.7],
  ],
  gear: [['pump', 461, -940.8], ['pump', 463.9, -936], ['pumpout', 468.2, -931]],
}
/**
 * The ways down to them, as trusses of pale metal: the head on the seawall, the foot on a float, and how high the deck
 * is at either end. The northeast one runs level to a landing on its float, and from there a ramp goes down along the
 * float and doubles back: the lidar has every level of it.
 */
export const gangways: { head: XY; foot: XY; from: number; to: number; wide: number }[] = [
  { head: [356.9, -977.2], foot: [365.6, -960], from: 0.62, to: afloat + 0.1, wide: 1.5 },
  { head: [397.9, -944.3], foot: [405.9, -937.3], from: 0.62, to: afloat + 0.1, wide: 1.5 },
  { head: [436.3, -964.4], foot: [443, -962.4], from: 0.62, to: afloat + 0.1, wide: 1.5 },
  { head: [430.7, -989.5], foot: [439.3, -993.1], from: 0.62, to: 0.6, wide: 1.5 },
  { head: [439.4, -994.4], foot: [435.8, -1002.3], from: 0.6, to: -0.12, wide: 1.5 },
  { head: [437.3, -1002.1], foot: [440.8, -994.7], from: -0.12, to: afloat + 0.08, wide: 1.3 },
]
/** The landings of that ramp: its two platforms, each with the height of its top. */
const landings: { ring: XY[]; top: number }[] = [
  { ring: [[438.3, -993.4], [440.3, -994.6], [441.2, -993.1], [438.9, -991.9]], top: 0.6 },
  { ring: [[434.4, -1002.4], [437.4, -1003.6], [438, -1002.2], [435.1, -1001]], top: -0.12 },
]
/**
 * What lay in the City's slips in January 2025, boat by boat from the lidar, with the aerial of 2023 for which end is the
 * bow: the kind nearest in size and rig, the middle, the way the bow points and the length, and for some the deck plan
 * that is nearest to what the photograph shows (`plansOf`).
 */
export const cityBoats: [kind: Craft, x: number, z: number, turn: number, length: number, plan?: number][] = [
  ['runabout', 358.1, -961.8, -1.16, 6.5], ['sloop', 355, -957.9, 2.28, 11], ['sloop', 344.8, -950.7, 2.28, 12.4], ['cruiser', 339.9, -947, 2.18, 12.3, 1], ['sloop', 330, -939, 2.29, 12.3], ['sloop', 326.2, -935.2, 2.09, 9.2],
  ['cruiser', 358.4, -942.3, -0.92, 10.6, 1], ['cruiser', 353.9, -938, 2.12, 11, 0], ['sloop', 349.5, -933.9, -1, 12.4], ['cruiser', 345, -930.4, -0.88, 12.2, 0], ['sloop', 340.4, -925.5, 2.22, 11.8], ['cruiser', 334.9, -921.8, -1.0, 16.4, 1],
  ['runabout', 413.9, -938.1, 0.66, 8.6], ['runabout', 398.1, -934.3, 0.47, 6.5], ['sloop', 420, -932.8, 0.7, 12.2], ['sloop', 423.1, -927.4, -2.41, 12.2], ['cruiser', 428.5, -921.6, 0.66, 15, 1], ['cruiser', 431.8, -915.9, 0.63, 12.4], ['cruiser', 412.5, -921.9, -0.97, 17.4, 2],
  ['cruiser', 402.6, -923.6, -0.93, 12.3], ['sloop', 396.3, -920.9, 2.31, 11], ['cruiser', 391.3, -915.1, -0.91, 10.6], ['cruiser', 386.6, -910.6, -0.92, 12.5], ['cruiser', 380.6, -906.3, -0.88, 12.4], ['cruiser', 374, -902.9, -0.9, 12.5], ['sloop', 376.1, -917.7, -2.44, 8],
  ['runabout', 431.5, -1012, -1.08, 8.4], ['runabout', 446.4, -1003.4, 0.45, 7], ['runabout', 447.2, -999, 0.45, 6.4], ['runabout', 451.2, -994, 0.45, 8.3], ['runabout', 457.1, -985.2, -2.82, 8.4],
]
/** Where boats lie at moorings: the Seaplane Basin. */
export const moorings = { west: 560, east: 1045, north: 1180, south: 1470 }
const spot = (x: number, z: number) => local([x, z]) as XY
type BoatRow = [kind: Craft, x: number, z: number, bearing: number, length: number, canvas: string, form?: string]
/** The colors of the canvas over the boats, as near as a photograph from above gives them. */
export const canvases: Record<string, string> = { white: '#eaebea', blue: '#4579ab', gray: '#8b9194', green: '#568575', red: '#a5453c', black: '#2a2e32', tan: '#c3b08c', navy: '#2b3b57' }
const lying = (rows: unknown) =>
  (rows as BoatRow[]).map(([kind, x, z, bearing, length, canvas, form]): Omit<Boat, 'tone'> => {
    const [at, by] = spot(x, z)
    // Under a cover from stem to stern a keelboat still has her mast up.
    return { kind, x: at, z: by, turn: Math.PI / 2 - (bearing * Math.PI) / 180, length, canvas: canvases[canvas], ...(form ? { form: form === 'covered' && kind === 'racer' ? 'tented' : (form as Form) } : {}) }
  })
/**
 * The Davis Island Yacht Club, in scene meters: its docks by their middle lines, the fingers between the berths, the loose
 * floats, the outer piles, the hoists on the quay, and every boat that lay in a berth, at a mooring, on a trailer in the
 * yard or on the grass when the aerial of December 2022 was taken.
 */
export const club = {
  docks: (record.club.docks.rows as { id: string; line: number[][]; width: number; of: string; mapped?: number; low?: boolean }[]).map(({ line, ...dock }) => ({ ...dock, line: line.map(([x, z]) => spot(x, z)) })),
  fingers: record.club.fingers.rows.map(([a, b, c, d]) => ({ root: spot(a, b), tip: spot(c, d) })),
  floats: record.club.floats.rows.map(({ ring }) => ring.map(([x, z]) => spot(x, z))),
  quay: record.club.quay.ring.map(([x, z]) => spot(x, z)),
  piles: record.club.piles.at.map(([x, z]) => spot(x, z)),
  /** `on` is how high the block that carries it stands over the quay. */
  hoists: record.club.hoists.rows.map(({ foot, arm, on }) => ({ foot: spot(foot[0], foot[1]), arm: spot(arm[0], arm[1]), on })),
  berths: lying(record.club.berths.rows),
  moorings: lying(record.club.moorings.rows),
  // Along the road the lidar of 2025 has the row otherwise than the photograph: those boats come with the boats ashore of docks.ts.
  yard: lying(record.club.yard.rows).filter((b) => !gone([b.x, b.z])),
  hulls: lying(record.club.hulls.rows),
}
/** The water its docks stand in: what the lidar saw there is drawn from this record and not a second time (docks.ts). */
export const clubBasin = { west: 630, east: 895, north: 1385, south: 1582 }
/** A line drawn out to a width, as one closed outline with mitered corners. */
export function strip(line: XY[], wide: number): XY[] {
  const side = (way: number) =>
    line.map((p, i): XY => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const into = i ? Math.atan2(p[1] - a[1], p[0] - a[0]) : Math.atan2(b[1] - p[1], b[0] - p[0]),
        out = i + 1 < line.length ? Math.atan2(b[1] - p[1], b[0] - p[0]) : into
      let turn = out - into
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      const off = ((wide / 2) * way) / Math.cos(turn / 2)
      return [p[0] + Math.sin(into + turn / 2) * off, p[1] - Math.cos(into + turn / 2) * off]
    })
  const ring = [...side(1), ...side(-1).reverse()]
  return [...ring, ring[0]]
}
/**
 * The two piers beside the Seaplane Basin's old ramp, on its east shore, as they stand in the aerial of January 2023: a row
 * of bare piles where the north one ran, and of the south one two lengths of deck and a few piles between them. The slab of
 * the ramp itself belongs to the shore (shore.ts).
 */
export const rampPiers = [624251703, 624251704]
export const pierRemains: { decks: { a: XY; b: XY; wide: number; mapped: number }[]; piles: XY[] } = {
  decks: [
    { a: [1021, 1205.6], b: [1030.1, 1204.8], wide: 1.3, mapped: 624251704 },
    { a: [1006.1, 1206.8], b: [1005.7, 1213.7], wide: 1.3, mapped: 624251704 },
  ],
  piles: [[1003.2, 1183.5], [1003.8, 1186], [1004.6, 1190], [1012.9, 1189.2], [1016, 1188.4], [1018.9, 1188], [1009.2, 1207], [1015.1, 1206.3], [1018.1, 1205.7]],
}
/**
 * The public boat ramp on the east shore, south of the airport's beach: its two floating docks, each with an arm along the channel,
 * the ways down to them, the piles they ride on, the wall that keeps the wash of the channel off, and the posts that stand in the
 * water by themselves. Outlines from the aerial of December 2022, which the lidar of January 2025 bears out: it has the floats 0.5 m
 * and the wall 0.8 m over the water. The ramp itself, and what is fastened to the floats, is drawn with the south end (south-end.ts).
 */
const rampRuns: { line: XY[]; wide: number }[] = [
  { line: [[1195.75, 1200.3], [1207.1, 1220.28], [1198.5, 1225.15]], wide: 2.45 },
  { line: [[1226.25, 1255.05], [1215.03, 1234.96], [1205.9, 1240.05]], wide: 2.45 },
]
const rampPlatform = { a: [1200.86, 1213.9] as XY, b: [1204.52, 1220.33] as XY, wide: 2 }
export const rampDocks: { runs: { line: XY[]; wide: number }[]; platform: { a: XY; b: XY; wide: number }; gusset: XY[]; floats: { a: XY; b: XY; wide: number }[]; gangways: { head: XY; foot: XY; wide: number }[]; piles: XY[]; posts: XY[]; wall: { line: XY[]; wide: number; top: number } } = {
  /** Each float from its far end round its corner to the foot of the way down, the low platform along the north one, and the plate in the corner of the south one. */
  runs: rampRuns,
  platform: rampPlatform,
  gusset: [[1212.9, 1237.55], [1215.25, 1237.95], [1214.45, 1236.55]],
  /** The same as straight lengths. */
  floats: [...rampRuns.flatMap(({ line, wide }) => line.slice(1).map((b, i) => ({ a: line[i], b, wide }))), rampPlatform],
  gangways: [
    { head: [1187.8, 1230.3], foot: [1199.3, 1224], wide: 1.3 },
    { head: [1196.3, 1245.3], foot: [1207.4, 1239.3], wide: 1.3 },
  ],
  piles: [[1195, 1202.3], [1197.9, 1207.4], [1201, 1212.8], [1202.9, 1220.7], [1200.3, 1222], [1197.3, 1223.7], [1206.5, 1241.3], [1210.4, 1239.3], [1216.9, 1241.6], [1219.5, 1246.4], [1222.3, 1251.3]],
  posts: (record.marks.rows as number[][]).map(([x, z]) => spot(x, z)),
  // The wall is rough stone and no deck: it is drawn with the south end (south-end.ts).
  wall: { line: record.breakwater.line.map(([x, z]) => spot(x, z)), wide: record.breakwater.width, top: waterLevel + 0.88 },
}
/** The trailer park behind the ramp, the stretch of shore drawn as the dog beach, and the yacht club's grounds. */
export const trailerPark = { west: 1088, east: 1198, north: 1218, south: 1322 }
export const beach = { west: 1036, east: 1088, north: 1310, south: 1535 }
/**
 * The boats at the pier of the Mirasol, where the lidar of January 2025 found them: the kind nearest in size, the middle
 * of the hull, the way its bow points and its length without the motors, which hang between it and the planks. Which end
 * is the bow is read off the lidar too: it stands higher. The pier itself is drawn with the house (street/mirasol.ts).
 */
export const berthed: [kind: Craft, x: number, z: number, turn: number, length: number][] = [
  ['runabout', 66.2, -1055.7, 2.21, 6.8],
  ['runabout', 61.1, -1054.2, 2.18, 8.2],
  ['runabout', 52.7, -1049.2, 2.18, 10.4],
  ['runabout', 43.9, -1041.9, 2.21, 10.6],
  ['runabout', 51.3, -1030.9, 2.13, 10.6],
  ['runabout', 57.4, -1034.2, -0.98, 11],
  ['runabout', 66.2, -1040.5, -1.02, 9],
  ['runabout', 69.8, -1042.5, -0.91, 8.6],
]
/** The water before it, where no dock is made up. */
export const mirasolBasin = { west: 30, east: 90, north: -1080, south: -1012 }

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
  measured: { docks: Dock[]; berths: Berth[]; bare?: Pile[]; ashore?: typeof ashore } = { docks: [], berths: [] },
): Harbour {
  const decks: Deck[] = [],
    piles: Pile[] = [],
    boats: Boat[] = [],
    buoys: XY[] = [],
    gear: Gear[] = []
  const wet = (x: number, z: number) => !land.some((ring) => inside(x, z, ring))
  // Open ground: on the land, back from the water, off every mapped building and clear of the mapped ways.
  const blocks = built.blocks ?? [],
    ways = built.ways ?? []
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
  // The City's docks at Marjorie Park, instead of the two lines the map has for them.
  const float = (ring: XY[], up = 0, mapped?: number, tone?: string) => {
    const closed = [...ring, ring[0]]
    decks.push({ ring: closed, top: afloat + up, of: 'concrete', mapped, ...(tone ? { tone } : {}) })
    fence(closed)
  }
  // Where two floats meet, one lies a finger's width over the other, so that no edge shows through.
  for (const { a, b, wide, mapped, up } of cityDocks.runs) float(plank(...a, ...b, wide).slice(0, 4), up, mapped)
  for (const ring of cityDocks.rests) float(ring)
  for (const { root, tip, wide } of cityDocks.fingers) {
    float(plank(...root, ...tip, wide ?? 1.4).slice(0, 4))
    // The pile at the tip, in its guide.
    const long = Math.hypot(tip[0] - root[0], tip[1] - root[1])
    piles.push({ x: tip[0] - ((tip[0] - root[0]) / long) * 0.55, z: tip[1] - ((tip[1] - root[1]) / long) * 0.55, top: waterLevel + 4.2, of: 'concrete' })
  }
  for (const [x, z] of cityDocks.piles) piles.push({ x, z, top: waterLevel + 4.2, of: 'concrete' })
  for (const [kind, x, z] of cityDocks.gear) gear.push({ kind, x, z, turn: Math.atan2(-39.4, 28.2), top: afloat })
  const drawn = new Set([...cityDocks.runs.map((run) => run.mapped), ...rampPiers, ...club.docks.map((dock) => dock.mapped)])
  if (piers.some((p) => rampPiers.includes(p.id))) {
    for (const { a, b, wide, mapped } of pierRemains.decks) {
      const ring = plank(...a, ...b, wide)
      decks.push({ ring, top: fixed - 0.2, of: 'timber', mapped, elsewhere: true })
      fence(ring)
      for (const t of [0.08, 0.5, 0.92]) for (const k of [0, 3]) piles.push({ x: ring[k][0] + (b[0] - a[0]) * t, z: ring[k][1] + (b[1] - a[1]) * t, top: fixed + 0.1 })
    }
    for (const { line, wide } of rampDocks.runs) float(strip(line, wide).slice(0, -1), 0.015, undefined, '#dddccf')
    const { a, b, wide: across } = rampDocks.platform
    float(plank(...a, ...b, across).slice(0, 4), 0, undefined, '#d8d7ca')
    float(rampDocks.gusset, 0.01, undefined, '#e4e3da')
    for (const [x, z] of rampDocks.piles) piles.push({ x, z, top: waterLevel + 3.4, of: 'concrete' })
    for (const [i, [x, z]] of rampDocks.posts.entries()) piles.push({ x, z, top: waterLevel + record.marks.rows[i][3] })
    // The wall is drawn with the south end; here it only keeps the boats off.
    for (const [i, a] of rampDocks.wall.line.slice(0, -1).entries()) fence(plank(...a, ...rampDocks.wall.line[i + 1], rampDocks.wall.wide))
    pierRemains.piles.forEach(([x, z], i) => piles.push({ x, z, top: waterLevel + 0.9 + 0.7 * chance(i, 61) }))
  }
  // The yacht club's docks: fixed decks of weathered boards or of pale concrete, a finger between every two berths with a pile
  // at each side of its root and one at its tip, and beyond the boats the outer piles they are tied to.
  if (piers.some((p) => club.docks.some((dock) => dock.mapped === p.id))) {
    const tones = { timber: '#c2bdb0', concrete: '#c9c6bb' }
    club.docks.forEach(({ line, width, of, mapped, low }, n) => {
      // Where two of them meet, one lies a finger's width over the other. Two lie low, at the foot of steps from the quay.
      const top = low ? afloat : fixed - 0.012 * (n % 3)
      const ring = strip(line, width)
      decks.push({ ring, top, of: of as Deck['of'], mapped, tone: tones[of as Deck['of']] })
      fence(ring)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
        for (let d = 2.4; d < long; d += 5.6)
          for (const k of [-1, 1]) {
            const [x, z] = [a[0] + ux * d - uz * k * (width / 2 + 0.05), a[1] + uz * d + ux * k * (width / 2 + 0.05)]
            if (wet(x, z)) piles.push({ x, z, top: low ? afloat + 0.5 : fixed + 0.35 })
          }
      }
    })
    for (const { root, tip } of club.fingers) {
      const ring = plank(...root, ...tip, record.club.fingers.width)
      decks.push({ ring, top: fixed - 0.05, of: 'timber', tone: '#c4bfb3' })
      fence(ring)
      const long = Math.hypot(tip[0] - root[0], tip[1] - root[1])
      const [ux, uz] = [(tip[0] - root[0]) / long, (tip[1] - root[1]) / long]
      for (const k of [-1, 1]) piles.push({ x: root[0] + ux * 0.12 - uz * k * 0.72, z: root[1] + uz * 0.12 + ux * k * 0.72, top: fixed + 1.7 })
      piles.push({ x: tip[0] + ux * 0.2, z: tip[1] + uz * 0.2, top: fixed + 1.2 })
    }
    for (const ring of club.floats) float(ring, 0.1, undefined, '#c3beb0')
    // The quay and its blocks of concrete are drawn with the yard (south-end.ts).
    fence([...club.quay, club.quay[0]])
    for (const [x, z] of club.piles) piles.push({ x, z, top: fixed + 1.5 })
    // The hoists, each with its jib as it hung that day.
    for (const { foot, arm, on } of club.hoists) gear.push({ kind: 'hoist', x: foot[0], z: foot[1], turn: Math.atan2(foot[1] - arm[1], arm[0] - foot[0]), top: ground + 0.12 + on })
  }
  // A pier of the map that the lidar has seen as well is drawn as that has it, with its fingers (docks.ts), and not a second time.
  const seen = ([x, z]: XY) => measured.docks.some(({ ring }) => inside(x, z, ring) || ring.some((p, i) => toSegment(x, z, p, ring[(i + 1) % ring.length]) < 1.2))
  const known = ({ ring, line = ring ?? [] }: { ring?: XY[]; line?: XY[] }) => {
    const places = line.slice(1).flatMap((p, i) => [0.25, 0.75].map((t): XY => [line[i][0] + (p[0] - line[i][0]) * t, line[i][1] + (p[1] - line[i][1]) * t]))
    return places.filter(seen).length > places.length * 0.55
  }
  for (const pier of piers) {
    if (drawn.has(pier.id) || (measured.docks.length && known(pier))) continue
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
    if (drawn.has(spine.pier)) return
    const [a, b] = spine.line
    const at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (const out of [1, -1]) slips(at(spine.from), at(spine.to), out, 1.5, fleets[spine.fleet], 500 + n * 10 + out, spine.full, spine.berths)
  })
  // The club's boats, each where it lay: in the berths, at the moorings in the basin with their tenders, in the yard on
  // their trailers with their masts up, and the dinghies on the sand and the grass.
  const lay = (list: Omit<Boat, 'tone'>[], seed: number, more: Partial<Boat> = {}) => list.forEach((b, i) => boats.push({ ...b, tone: chance(seed + i, 4), ...more }))
  lay(club.berths, 9600)
  club.moorings.forEach((b, i) => {
    // The tenders lie to their own boats, and a motor cruiser may lie to an anchor: the buoys are the sailing boats'.
    const held = b.kind === 'sloop' || b.kind === 'racer'
    lay([b], 7000 + i, held ? { moored: true } : {})
    if (held) buoys.push([b.x + Math.cos(b.turn) * (b.length / 2 + 2.2), b.z - Math.sin(b.turn) * (b.length / 2 + 2.2)])
  })
  lay(club.yard, 9800, { ashore: 'trailer' })
  lay(club.hulls, 9900, { ashore: 'dolly' })
  // In the trailer lot behind the ramp, the boats that stood on their trailers when the lot was photographed (trailers.ts): the rest were out.
  trailers.forEach(({ hitch, end, long, carries }, i) => {
    if (carries !== 'boat') return
    const [x, z] = [(hitch[0] * 0.44 + end[0] * 0.56), (hitch[1] * 0.44 + end[1] * 0.56)]
    if (open(x, z, 2, 0.5)) boat(long < 6 ? 'skiff' : 'runabout', x, z, Math.atan2(end[1] - hitch[1], hitch[0] - end[0]), 8100 + i, Math.max(5, Math.min(8.2, long * 0.98)), { ashore: 'trailer' })
  })
  // A handful of dinghies out sailing in the open middle of the basin, off the club's docks.
  for (let i = 0; i < 9; i++) {
    const x = 650 + 190 * chance(i, 95),
      z = 1270 + 110 * chance(i, 96)
    if (!wet(x, z) || shore.toLand(x, z) < 14 || !clear(x, z, 12) || boats.some((o) => Math.hypot(o.x - x, o.z - z) < 14)) continue
    boat('dinghy', x, z, 2.5 + (chance(i, 97) - 0.5) * 0.5, 9500 + i, Infinity, { sailing: true })
  }
  berthed.forEach(([kind, x, z, turn, length], i) => boat(kind, x, z, turn, 9100 + i, Infinity, { length }))
  cityBoats.forEach(([kind, x, z, turn, length, plan], i) => boat(kind, x, z, turn, 9200 + i, Infinity, { length, ...(plan === undefined ? {} : { plan }) }))
  // The private docks, each where the lidar has it, and the boats that lay at them in the photograph (docks.ts).
  // One that hangs in a lift is an open boat with her motors at the stern, however long she is.
  for (const { ring, holes, top, tone, floats } of measured.docks) {
    if (within(clubBasin, ...ring[0])) continue
    const closed = [...ring, ring[0]]
    decks.push({ ring: closed, top, of: 'timber', tone, ...(holes.length ? { holes } : {}), ...(floats ? { floats } : {}) })
    fence(closed)
  }
  piles.push(...(measured.bare ?? []))
  // Boats on their trailers beside a house, where the photograph has them, and in the row along the road at the south end, where the lidar has them.
  measured.ashore?.forEach(({ at: [x, z], turn, long, cover, racer }, i) =>
    boat(racer ? 'racer' : long < 5.6 ? 'skiff' : 'runabout', x, z, turn, 8600 + i, Infinity, { length: long, ashore: 'trailer', ...(cover ? { form: 'covered' as const, canvas: canvases[cover] } : {}) }),
  )
  measured.berths.forEach(({ at: [x, z], turn, long, raised }, i) => {
    if (!within(clubBasin, x, z)) boat(long < 5.2 ? 'skiff' : long < 11.5 || raised ? 'runabout' : 'cruiser', x, z, turn, 10200 + i, Infinity, { length: long, ...(raised ? { ashore: 'lift' as const } : {}) })
  })
  if (measured.docks.length) return { decks, piles, boats, buoys, gear }
  // Without that record, behind the waterfront houses: a private dock here and there, and a boat at most of them.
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
    (x > 520 && z > 620) || z < -1380 || (x > 225 && x < 480 && z > -1050 && z < -835) || within(mirasolBasin, x, z)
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
  return { decks, piles, boats, buoys, gear }
}

type V = [number, number, number]
/** A run of corners that is a light: a cabin's windows, or the lamp at a masthead. */
type Lamp = { start: number; count: number; of: 'cabin' | 'anchor' }
/**
 * Triangles in plain colours. Decks and dockside gear are flat-faced, and leave their shading to
 * the geometry. A boat is `shaped`: every corner carries the way its surface faces, so a hull
 * lofted from a few sections is shaded as the curve it stands for, and is still creased at its
 * chine, its rail and its transom.
 */
class Faces {
  positions: number[] = []
  colours: number[] = []
  /** The way each corner faces. Kept for boats only. */
  normals: number[] | undefined
  lamps: Lamp[] = []
  constructor(shaped = false) {
    this.normals = shaped ? [] : undefined
  }
  tri(a: V, b: V, c: V, colour: T.Color) {
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.colours.push(colour.r, colour.g, colour.b)
    if (!this.normals) return
    // The way a flat face looks: what the geometry would answer for it.
    const [ux, uy, uz] = [c[0] - b[0], c[1] - b[1], c[2] - b[2]],
      [vx, vy, vz] = [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(nx, ny, nz) || 1
    for (let i = 0; i < 3; i++) this.normals.push(nx / l, ny / l, nz / l)
  }
  quad(a: V, b: V, c: V, d: V, colour: T.Color) {
    this.tri(a, b, c, colour)
    this.tri(a, c, d, colour)
  }
  /**
   * A triangle of a curved surface: each corner has its own facing and its own colour. It is wound
   * so that its front is the side its corners face, since the scene lights a face by its front.
   */
  curved(a: V, b: V, c: V, na: V, nb: V, nc: V, ca: T.Color, cb: T.Color, cc: T.Color): void {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const front = (uy * vz - uz * vy) * (na[0] + nb[0] + nc[0]) + (uz * vx - ux * vz) * (na[1] + nb[1] + nc[1]) + (ux * vy - uy * vx) * (na[2] + nb[2] + nc[2])
    if (front < 0) return this.curved(a, c, b, na, nc, nb, ca, cc, cb)
    this.positions.push(...a, ...b, ...c)
    this.colours.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
    this.normals!.push(...na, ...nb, ...nc)
  }
  /**
   * A curved sheet through rows of points, each row a section across it. `tones` colours each
   * point of a row and `lift` leans its facing up or down, which is how a flat strip of topside
   * is shaded as a rounded one. `out` is roughly the way the sheet faces.
   */
  sheet(rows: V[][], tones: T.Color[], out: V, lift: number[] = []) {
    const wide = rows[0].length
    const faced: V[][] = rows.map((row) => row.map((): V => [0, 0, 0]))
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < wide; j++) {
        const [p, q, r, s] = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]
        // The facing of this patch, from its two diagonals, turned to the side the sheet faces.
        const [ux, uy, uz] = [r[0] - p[0], r[1] - p[1], r[2] - p[2]],
          [vx, vy, vz] = [s[0] - q[0], s[1] - q[1], s[2] - q[2]]
        let n: V = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
        if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = [-n[0], -n[1], -n[2]]
        const l = Math.hypot(...n) || 1
        for (const at of [faced[i][j], faced[i + 1][j], faced[i + 1][j + 1], faced[i][j + 1]]) {
          at[0] += n[0] / l
          at[1] += n[1] / l
          at[2] += n[2] / l
        }
      }
    for (const row of faced)
      row.forEach((n, j) => {
        const l = Math.hypot(...n) || 1
        n[0] /= l
        n[1] = n[1] / l + (lift[j] ?? 0)
        n[2] /= l
        const m = Math.hypot(...n) || 1
        n[0] /= m
        n[1] /= m
        n[2] /= m
      })
    for (let i = 0; i + 1 < rows.length; i++)
      for (let j = 0; j + 1 < wide; j++) {
        this.curved(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], faced[i][j], faced[i + 1][j], faced[i + 1][j + 1], tones[j], tones[j], tones[j + 1])
        this.curved(rows[i][j], rows[i + 1][j + 1], rows[i][j + 1], faced[i][j], faced[i + 1][j + 1], faced[i][j + 1], tones[j], tones[j + 1], tones[j + 1])
      }
  }
  /** A round pole from one point to another, `from` thick at its start and `to` at its end, with no ends drawn. */
  spar(a: V, b: V, from: number, to: number, colour: T.Color, sides = 4) {
    const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).normalize()
    const v = new T.Vector3().crossVectors(axis, u)
    const round = (i: number): V => {
      const turn = (i / sides) * Math.PI * 2
      return [u.x * Math.cos(turn) + v.x * Math.sin(turn), u.y * Math.cos(turn) + v.y * Math.sin(turn), u.z * Math.cos(turn) + v.z * Math.sin(turn)]
    }
    for (let i = 0; i < sides; i++) {
      const [m, n] = [round(i), round(i + 1)]
      const at = (p: V, r: number, d: V): V => [p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r]
      this.curved(at(a, from, m), at(a, from, n), at(b, to, n), m, n, n, colour, colour, colour)
      this.curved(at(a, from, m), at(b, to, n), at(b, to, m), m, n, m, colour, colour, colour)
    }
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
  /**
   * A cabin, a console or a slab standing on a deck: four walls and a top, and no floor. `foot` is
   * the height it stands on. It leans back by `rake` for each metre of height, and its top is
   * `taper` narrower each side than its foot, so it is not a box. `glass` puts a band of windows
   * along both sides, between two shares of its height and over a share of its length, and across
   * its front too with `screen`: those are the lights a cabin shows at night.
   */
  house(
    x: number,
    foot: number,
    z: number,
    long: number,
    high: number,
    wide: number,
    colour: T.Color,
    rake = 0,
    taper = 0,
    glass?: { colour: T.Color; from: number; to: number; along: number; screen?: boolean },
  ) {
    const at = (i: number, j: number, k: number): V => [x + (i * long) / 2 - j * rake * high - (i > 0 ? j * taper : 0), foot + j * high, z + k * (wide / 2 - j * taper)]
    this.quad(at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), colour)
    this.quad(at(-1, 0, -1), at(1, 0, -1), at(1, 1, -1), at(-1, 1, -1), colour)
    this.quad(at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1), colour)
    this.quad(at(1, 0, -1), at(1, 0, 1), at(1, 1, 1), at(1, 1, -1), colour)
    this.quad(at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1), colour)
    if (!glass) return
    const start = this.positions.length / 3
    // The panes stand a finger's width proud of the wall they are in.
    const proud = 0.02
    for (const k of [-1, 1]) {
      const pane = (i: number, j: number): V => {
        const p = at(i * glass.along, j, k)
        return [p[0], p[1], p[2] + k * proud]
      }
      this.quad(pane(-1, glass.from), pane(1, glass.from), pane(1, glass.to), pane(-1, glass.to), glass.colour)
    }
    if (glass.screen) {
      const pane = (j: number, k: number): V => {
        const p = at(1, j, k * 0.86)
        return [p[0] + proud, p[1], p[2]]
      }
      this.quad(pane(glass.from, -1), pane(glass.from, 1), pane(glass.to, 1), pane(glass.to, -1), glass.colour)
    }
    this.lamps.push({ start, count: this.positions.length / 3 - start, of: 'cabin' })
  }
  /** A lamp at a masthead: too small to see by day, and the one light a boat at a mooring shows at night. */
  lamp(x: number, y: number, z: number, colour: T.Color, size = 0.14) {
    const start = this.positions.length / 3
    this.house(x, y, z, size, size, size, colour)
    this.lamps.push({ start, count: this.positions.length / 3 - start, of: 'anchor' })
  }
  /** Another set of faces laid into this one, moved by `m` and tinted by `tint`. */
  add(other: Faces, m: T.Matrix4, tint?: (r: number, g: number, b: number) => [number, number, number]) {
    const e = m.elements
    const from = other.positions,
      shades = other.colours,
      faced = other.normals
    const first = this.positions.length / 3
    // The matrix turns and sizes evenly, so a facing is turned by it and brought back to length.
    const size = Math.hypot(e[0], e[1], e[2]) || 1
    for (let i = 0; i < from.length; i += 3) {
      const [x, y, z] = [from[i], from[i + 1], from[i + 2]]
      this.positions.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14])
      if (tint) this.colours.push(...tint(shades[i], shades[i + 1], shades[i + 2]))
      else this.colours.push(shades[i], shades[i + 1], shades[i + 2])
      if (this.normals && faced) {
        const [nx, ny, nz] = [faced[i], faced[i + 1], faced[i + 2]]
        this.normals.push((e[0] * nx + e[4] * ny + e[8] * nz) / size, (e[1] * nx + e[5] * ny + e[9] * nz) / size, (e[2] * nx + e[6] * ny + e[10] * nz) / size)
      }
    }
    for (const lamp of other.lamps) this.lamps.push({ ...lamp, start: lamp.start + first })
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    if (this.normals) g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    else g.computeVertexNormals()
    return g
  }
  get triangles() {
    return this.positions.length / 9
  }
}
const paint = (h: string) => new T.Color(h)
const shade = (colour: T.Color, by: number) => colour.clone().multiplyScalar(by)

/**
 * A smooth curve through the points given, which never rises above nor falls below the two
 * points it runs between (Fritsch and Carlson's monotone cubic). A hull faired with it is never
 * wider than its widest section, and never dips between two stations.
 */
export function curve(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length
  if (n < 2) return () => ys[0] ?? 0
  const h: number[] = [],
    d: number[] = []
  for (let i = 0; i + 1 < n; i++) {
    h.push(xs[i + 1] - xs[i])
    d.push((ys[i + 1] - ys[i]) / h[i])
  }
  const m: number[] = new Array(n).fill(d[0])
  if (n > 2) {
    for (let i = 1; i + 1 < n; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0
      else {
        const [a, b] = [2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]]
        m[i] = (a + b) / (a / d[i - 1] + b / d[i])
      }
    }
    const end = (h0: number, h1: number, d0: number, d1: number) => {
      const slope = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1)
      if (slope * d0 <= 0) return 0
      return d0 * d1 <= 0 && Math.abs(slope) > 3 * Math.abs(d0) ? 3 * d0 : slope
    }
    m[0] = end(h[0], h[1], d[0], d[1])
    m[n - 1] = end(h[n - 2], h[n - 3], d[n - 2], d[n - 3])
  }
  return (x) => {
    let i = 0
    while (i + 2 < n && x > xs[i + 1]) i++
    const t = Math.min(1, Math.max(0, (x - xs[i]) / h[i]))
    const [t2, t3] = [t * t, t * t * t]
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]
  }
}
/** One section across a hull: how far along it stands (0 the stern, 1 the bow), its share of the beam, and the height of the deck edge there. */
export type Station = [along: number, breadth: number, sheer: number]
/**
 * The sections of a hull between the stations it is drawn from: each span is cut into `cuts`
 * pieces along a smooth curve through the stations, and the span at the bow, which turns in
 * fastest, into one more. The stations themselves are kept as they are.
 */
export function fair(stations: Station[], cuts = 1): Station[] {
  if (cuts <= 1) return stations.map((s): Station => [...s])
  const along = stations.map((s) => s[0])
  const breadth = curve(along, stations.map((s) => s[1])),
    sheer = curve(along, stations.map((s) => s[2]))
  const out: Station[] = []
  for (let i = 0; i + 1 < stations.length; i++) {
    const pieces = i + 2 === stations.length ? cuts + 1 : cuts
    for (let k = 0; k < pieces; k++) {
      const t = along[i] + ((along[i + 1] - along[i]) * k) / pieces
      out.push(k ? [t, breadth(t), sheer(t)] : [...stations[i]])
    }
  }
  out.push([...stations[stations.length - 1]])
  return out
}
/** The fewest sections that still give a hull its outline from far off: the stern, the widest, the shoulder and the bow. */
export function thin(stations: Station[]): Station[] {
  if (stations.length <= 4) return stations.map((s): Station => [...s])
  const widest = stations.reduce((best, s, i) => (s[1] > stations[best][1] ? i : best), 0)
  const keep = new Set([0, widest, stations.length - 2, stations.length - 1])
  return stations.filter((_, i) => keep.has(i)).map((s): Station => [...s])
}
/** How far a rail leans in from the hull's side to the deck, as a share of the half-beam. */
const railIn = 0.1
/** The band of water a boat afloat stands in: a pale ring at her waterline, this wide at most. */
export const ring = { wide: 0.13, of: '#7f9488' }
type Hull = {
  long: number
  beam: number
  stations: Station[]
  side: T.Color
  stripe: T.Color
  deck: T.Color
  /** Drawn close to: faired sections, a cambered deck, the rail and the well. From far off, the bare outline. */
  fine: boolean
  /** In the water, where the bottom is hidden and the hull stands in a ring of paler water. */
  afloat: boolean
  /** A rail round the deck edge, in its own colour: a rub rail or a toe rail. `high` is how far below the deck edge it starts. */
  rail?: { of: T.Color; high: number }
  /** An open boat's well: where it starts and ends along the hull, how deep, the share of the half-beam left as gunwale, and its colour. */
  well?: { from: number; to: number; deep: number; gunwale: number; of: T.Color }
  /** How much the deck rises to its middle, as a share of the beam. */
  camber?: number
  /** How rounded the topsides are shaded: more for an inflatable's tubes. */
  round?: number
  /** Where the middle of the hull lies across, for one hull of two. */
  off?: number
}
/**
 * A hull lofted from its stations, stern to bow: the bottom band up to the boot top, the topsides
 * shaded as a curve and darker toward the water, a rail, the deck or the well, the transom and
 * the stem. Afloat, the water hides everything below it. From far off it is the sides, a flat deck
 * and the two ends. Returns the sections it was drawn from.
 */
function loft(f: Faces, h: Hull) {
  const sections = h.fine ? fair(h.stations, 2) : thin(h.stations)
  const off = h.off ?? 0
  const at = (s: Station, edge: number, y: number, way: number): V => [(s[0] - 0.5) * h.long, y, off + (way * s[1] * h.beam * edge) / 2]
  const rail = h.fine && h.rail ? h.rail : undefined
  const round = h.round ?? 0.35
  // The rail is the corner between topside and deck, cut off: wide enough, seen from above or from
  // the side, to draw as a line and not as a row of dots. The deck starts inside it.
  const rim = rail ? 1 - railIn : 1
  // Where the side starts: its height, and its share of the beam there.
  const low = h.fine ? 0.13 : h.afloat ? 0 : -0.3
  const turn = h.fine ? 0.9 : h.afloat ? 0.87 : 0.8
  for (const way of [-1, 1]) {
    const out: V = [0, 0, way]
    // Close to, the bottom band runs up to the boot top and the topsides start there. From far off the
    // side is one strip: from the water for a boat afloat, from her bottom for one ashore.
    if (h.fine) f.sheet(sections.map((s) => [at(s, 0.8, -0.3, way), at(s, 0.9, 0.13, way)]), [shade(h.stripe, 0.72), h.stripe], out, [-0.5, -0.15])
    const topside = (s: Station) => s[2] - (rail ? Math.min(rail.high, (s[2] - low) * 0.4) : 0)
    f.sheet(sections.map((s) => [at(s, turn, low, way), at(s, 1, topside(s), way)]), [shade(h.side, 0.84), h.side], out, [-round, round * 0.5])
    if (rail) f.sheet(sections.map((s) => [at(s, 1, topside(s), way), at(s, rim, s[2], way)]), [rail.of, rail.of], [0, 1, way])
  }
  // The deck. Close to it is cambered, or dished into a well with a gunwale left each side.
  const up: V = [0, 1, 0]
  const well = h.fine ? h.well : undefined
  const camber = (h.camber ?? 0) * h.beam
  if (!h.fine) f.sheet(sections.map((s) => [at(s, 1, s[2], -1), at(s, 1, s[2], 1)]), [h.deck, h.deck], up)
  else if (!well) f.sheet(sections.map((s) => [at(s, rim, s[2], -1), at(s, 0, s[2] + camber * s[1], 1), at(s, rim, s[2], 1)]), [h.deck, h.deck, h.deck], up)
  else {
    // The well opens over a short run at each end, so that it has a bow and a stern of its own.
    const open = (t: number) => Math.min(1, Math.max(0, (t - well.from) / 0.07), Math.max(0, (well.to - t) / 0.07))
    f.sheet(
      sections.map((s) => {
        const w = open(s[0])
        const inner = rim - well.gunwale
        return [at(s, rim, s[2], -1), at(s, inner, s[2], -1), at(s, 0, s[2] + camber * s[1] * (1 - w) - well.deep * w, 1), at(s, inner, s[2], 1), at(s, rim, s[2], 1)]
      }),
      [h.deck, h.deck, well.of, h.deck, h.deck],
      up,
    )
  }
  // The transom and the stem: flat, and creased against the sides.
  for (const s of [sections[0], sections[sections.length - 1]]) {
    if (h.fine) f.quad(at(s, 0.8, -0.3, -1), at(s, 0.8, -0.3, 1), at(s, 0.9, 0.13, 1), at(s, 0.9, 0.13, -1), h.stripe)
    f.quad(at(s, turn, low, -1), at(s, turn, low, 1), at(s, rim, s[2], 1), at(s, rim, s[2], -1), h.side)
  }
  // The ring of paler water she stands in: flat on the water, from under her bilge to just clear of it.
  if (h.afloat && h.fine) {
    const tone = paint(ring.of)
    const wide = Math.min(ring.wide, h.beam * 0.07)
    const y = 0.025
    const edge = (s: Station, way: number): V => [(s[0] - 0.5) * h.long, y, off + way * ((s[1] * h.beam * 0.87) / 2 + wide)]
    for (const way of [-1, 1]) f.sheet(h.stations.map((s) => [at(s, 0.7, y, way), edge(s, way)]), [tone, tone], up)
    const stern = h.stations[0]
    const aft = (p: V): V => [p[0] - wide, p[1], p[2]]
    f.quad(edge(stern, -1), edge(stern, 1), aft(edge(stern, 1)), aft(edge(stern, -1)), tone)
  }
  return sections
}
/**
 * How a boat is drawn: close to or from far off, afloat or ashore, and at a mooring with her lamp at the masthead. `plan` is which of her
 * kind's deck plans she has (`plansOf`): no two yards lay a deck out alike, and one drawn forty times over is no fleet.
 */
export type Drawn = { fine?: boolean; afloat?: boolean; moored?: boolean; plan?: number }
/** The paint each kind's deck is modeled in, one or more, by which its corners are found again; and her beam as a share of her length. */
const decksOf: Partial<Record<Craft, string[]>> = {
  sloop: ['#f1f0ec', '#e2e1da', '#efeee9'],
  cruiser: ['#f0efeb'],
  runabout: ['#eeefec', '#f1f0eb', '#efece5', '#e9ebea'],
  racer: ['#dfe1dc'],
}
const beams: Partial<Record<Craft, number>> = { sloop: 0.31, cruiser: 0.33, runabout: 0.32, racer: 0.33 }
/** How many deck plans a kind has, where it has more than one. */
export const plansOf: Partial<Record<Craft, number>> = { sloop: 3, cruiser: 3, runabout: 4, skiff: 2 }
/** A cruising sailboat lying to her lines: sails furled, the mainsail under its cover on the boom. */
export function sloop({ fine = true, afloat = true, moored = false, plan = 0 }: Drawn = {}) {
  const f = new Faces(true)
  const long = 10,
    beam = 3.1
  const white = paint('#fbfaf8'),
    deck = paint(['#f1f0ec', '#e2e1da', '#efeee9'][plan]),
    // Most of the club's boats show no wood from above: a pale rail and the pale floor of the cockpit.
    rail = paint('#c9c7bf'),
    sole = paint('#cdc4b0'),
    spar = paint('#d9dcdc'),
    cover = paint('#35648a')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.62, 0.95], [0.18, 0.86, 0.9], [0.42, 1, 0.9], [0.66, 0.84, 0.98], [0.86, 0.46, 1.1], [1, 0.04, 1.22]],
    side: white,
    stripe: paint('#274a68'),
    deck,
    fine,
    afloat,
    rail: { of: rail, high: 0.06 },
    camber: 0.03,
  })
  // The coachroof with its ports, the cockpit behind it, and the wheel.
  f.house(0.4, 0.92, 0, 3.6, 0.5, 1.75, white, 0.25, 0.14, { colour: paint('#39474f'), from: 0.5, to: 0.8, along: 0.72 })
  const step = 1.1,
    mast = 12.4
  if (fine) {
    f.house(-2.9, 0.93, 0, 2.3, 0.1, 1.5, sole)
    // A hatch of smoked glass before the house, which is what a deck shows from above.
    for (const [x, y, half] of [[2.85, 1.1, 0.27]]) f.quad([x - half, y, -half], [x - half, y, half], [x + half, y, half], [x + half, y, -half], paint('#59666d'))
    f.house(-4.15, 1, 0, 0.08, 0.9, 0.9, spar)
    // The mast, its spreaders and the boom, with the mainsail rolled under its cover.
    f.spar([step, 0.95, 0], [step, 0.95 + mast, 0], 0.085, 0.06, spar)
    f.quad([step - 0.035, 0.95 + mast * 0.52, -0.95], [step + 0.035, 0.95 + mast * 0.52, -0.95], [step + 0.035, 0.95 + mast * 0.52, 0.95], [step - 0.035, 0.95 + mast * 0.52, 0.95], spar)
    f.spar([step - 0.05, 2.25, 0], [step - 4.25, 2.25, 0], 0.055, 0.05, spar, 3)
    f.spar([step - 0.1, 2.45, 0], [step - 4, 2.4, 0], 0.19, 0.11, cover, 5)
    // The hood over the companionway and the awning over the cockpit, of the same canvas on thin legs.
    f.house(-1.55, 0.98, 0, 0.75, 0.72, 1.7, cover, 0.3, 0.12)
    if (plan === 0) {
      f.house(-3.35, 2.92, 0, 1.75, 0.06, 1.95, cover, 0, 0.06)
      for (const [x, z] of [[-4.1, 0.9], [-4.1, -0.9], [-2.6, 0.9], [-2.6, -0.9]]) f.quad([x - 0.03, 0.98, z], [x + 0.03, 0.98, z], [x + 0.03, 2.93, z], [x - 0.03, 2.93, z], spar)
    } else {
        // Without an awning her cockpit lies open: the benches along it, and on the third a tender upside down on the foredeck.
      if (plan === 1) for (const way of [0.72, -0.72]) f.quad([-4, 1.18, way - 0.18], [-4, 1.18, way + 0.18], [-1.8, 1.18, way + 0.18], [-1.8, 1.18, way - 0.18], deck)
      else f.quad([-4.1, 1.18, -0.85], [-4.1, 1.18, 0.85], [-3.6, 1.18, 0.85], [-3.6, 1.18, -0.85], deck)
      if (plan === 2) f.house(3.1, 1.08, 0, 1.9, 0.34, 1.05, paint('#a4abad'), 0, 0.3)
    }
    // The furled headsail on its stay, from the masthead to the bow.
    const head: V = [step + 0.05, 0.95 + mast * 0.94, 0],
      tack: V = [long / 2 - 0.25, 1.3, 0]
    for (const way of [-1, 1]) f.quad([head[0], head[1], 0.02 * way], [tack[0], tack[1], 0.09 * way], [tack[0] - 0.16, tack[1], 0], [head[0] - 0.05, head[1], 0], white)
  } else {
    f.spar([step, 0.95, 0], [step, 0.95 + mast, 0], 0.1, 0.08, spar, 3)
    f.spar([step - 0.1, 2.4, 0], [step - 4, 2.36, 0], 0.19, 0.12, cover, 3)
    if (plan === 0) f.quad([-4.2, 2.98, -0.95], [-4.2, 2.98, 0.95], [-2.5, 2.98, 0.95], [-2.5, 2.98, -0.95], cover)
    else f.quad([-4, 1.04, -0.6], [-4, 1.04, 0.6], [-1.8, 1.04, 0.6], [-1.8, 1.04, -0.6], sole)
  }
  if (moored) f.lamp(step, 0.95 + mast, 0, spar)
  return f
}
/**
 * A cabin cruiser: a deep hull and a house with windows. The first has a bridge on top under a canopy, the second is a low express boat,
 * all foredeck, with her cockpit open behind a raked screen, and the third a motor yacht with a long house and a roof over her bridge.
 */
export function cruiser({ fine = true, afloat = true, plan = 0 }: Drawn = {}) {
  const f = new Faces(true)
  const long = 10.5,
    beam = 3.5
  const white = paint('#fbfaf8'),
    deck = paint('#f0efeb'),
    glass = paint('#33444d'),
    canvas = paint('#2f4f6b'),
    sole = paint('#b9b6ac'),
    pale = paint('#d3d2cb'),
    stripe = paint(['#2c4a63', '#4b565d', '#8f979a'][plan])
  loft(f, {
    long,
    beam,
    stations: [[0, 0.9, 1.0], [0.3, 1, 1.05], [0.6, 0.94, 1.2], [0.84, 0.56, 1.4], [1, 0.05, 1.55]],
    side: white,
    stripe,
    deck,
    fine,
    afloat,
    rail: { of: plan === 0 ? stripe : pale, high: 0.06 },
    camber: 0.02,
  })
  /** A flat piece looking up. */
  const lie = (x0: number, x1: number, half: number, y: number, c: T.Color, end = half) => f.quad([x0, y, -half], [x0, y, half], [x1, y, end], [x1, y, -end], c)
  if (plan === 1) {
    f.house(0.7, 1.16, 0, 3.7, 0.66, 2.5, white, 0.5, 0.36, { colour: glass, from: 0.2, to: 0.92, along: 0.86, screen: true })
    // The cockpit: its floor, the seats round it, and the arch over its front end.
    lie(-4.7, -1.3, 1.32, 1.12, sole)
    if (fine) {
      for (const way of [-1, 1]) f.house(-3.1, 1.12, way * 1.12, 2.7, 0.3, 0.44, white)
      f.house(-4.55, 1.12, 0, 0.5, 0.32, 2.5, white)
      f.house(-1.1, 1.12, 0.55, 0.6, 0.62, 0.7, white)
      f.house(-1.75, 2.57, 0, 0.42, 0.1, 2.6, white, 0, 0.05)
      for (const way of [-1, 1]) f.spar([-2.1, 1.2, way * 1.42], [-1.75, 2.62, way * 1.24], 0.06, 0.06, white, 3)
      for (const x of [2.5, 3.5]) lie(x - 0.26, x + 0.26, 0.26, 1.56 + (x - 2.5) * 0.1, glass)
    }
    lie(-1.7, 0.1, 1.15, 2.68, canvas, 1)
  } else {
    // The house, glazed along both sides and across its raked front.
    const [at, size] = plan === 2 ? [-0.75, 6.2] : [-0.2, 4.6]
    f.house(at, 1.125, 0, size, 1.2, 2.55, white, 0.14, 0.18, { colour: glass, from: 0.42, to: 0.82, along: 0.9, screen: true })
    // The bridge, its floor and its canopy.
    f.house(-0.7, 2.325, 0, plan === 2 ? 3.4 : 2.5, 0.42, 2.15, white, 0.1, 0.08)
    if (plan === 2) f.house(-0.95, 3.62, 0, 2.7, 0.08, 2.3, white, 0, fine ? 0.05 : 0)
    else f.house(-0.95, 3.62, 0, 1.7, 0.08, 2.1, canvas, 0, fine ? 0.04 : 0)
    if (fine) {
      lie(plan === 2 ? -2.2 : -1.8, 0.2, 0.9, 2.76, sole)
      f.house(0.15, 2.72, 0, 0.32, 0.4, 1.9, glass, 0.5, 0.05)
      for (const [x, z] of [[-1.9, -0.95], [-1.9, 0.95], [-0.2, -0.9], [-0.2, 0.9]]) f.spar([x, 2.7, z * 0.95], [x, 3.63, z], 0.035, 0.035, pale, 3)
      lie(2.9, 3.4, 0.25, 1.5, glass)
      lie(-4.9, plan === 2 ? -3.95 : -2.6, 1.3, 1.11, sole)
    }
  }
  // The swim platform at the stern.
  if (fine) f.house(-long / 2 - 0.35, 0.26, 0, 0.7, 0.08, 2.6, pale)
  return f
}
/**
 * An open boat with an outboard on the transom. The first has a steering console under a hard top, the second the console alone, the
 * third a raked screen across her with seats before and behind it, and the fourth a canvas top on a frame and two outboards.
 */
export function runabout({ fine = true, afloat = true, plan = 0 }: Drawn = {}) {
  const f = new Faces(true)
  const long = 7,
    beam = 2.5
  const white = paint('#fbfaf7'),
    deck = paint(['#eeefec', '#f1f0eb', '#efece5', '#e9ebea'][plan]),
    dark = paint(plan % 2 ? '#d9dbda' : '#2b3136'),
    top = paint('#e9ecec'),
    cushion = paint(['#e9e6dc', '#e4dfd2', '#d8cdb8', '#dfe2e2'][plan]),
    stripe = paint(['#27506a', '#7c868a', '#3b4148', '#5b7d92'][plan])
  loft(f, {
    long,
    beam,
    stations: [[0, 0.9, 0.72], [0.35, 1, 0.76], [0.7, 0.84, 0.9], [0.9, 0.42, 1.02], [1, 0.05, 1.1]],
    side: white,
    stripe,
    deck,
    fine,
    afloat,
    rail: { of: plan === 0 ? stripe : paint('#c9cdcb'), high: 0.05 },
    well: { from: 0.04, to: plan === 2 ? 0.9 : 0.8, deep: 0.3, gunwale: 0.14, of: shade(deck, plan === 2 ? 0.74 : 0.78) },
  })
  const sole = fine ? 0.5 : 0.76
  if (plan === 2) {
    // The screen right across her, the two seats behind it, the bench at the stern and the cushions in the bow.
    f.quad([0.75, 0.86, -1.08], [0.75, 0.86, 1.08], [0.3, 1.42, 0.92], [0.3, 1.42, -0.92], paint('#48606a'))
    f.quad([-2.9, 0.84, -0.9], [-2.9, 0.84, 0.9], [-2.1, 0.84, 0.9], [-2.1, 0.84, -0.9], cushion)
    if (fine) {
      for (const z of [-0.55, 0.55]) f.house(-0.5, sole, z, 0.6, 0.72, 0.56, cushion)
      f.house(2, sole, 0, 1.3, 0.3, 1.1, cushion, 0, 0.12)
      f.house(-2.5, sole, 0, 0.8, 0.34, 1.9, cushion)
    }
  } else {
    // The console and its windscreen, the leaning post behind it, and the top over them on four legs.
    f.house(-0.2, sole, 0, 0.9, (plan === 1 ? 1.6 : 1.8) - sole, 0.95, white, 0, 0.06)
    // From far off the top is one sheet, and the outboard its lid: there are more of these at the docks than of any other.
    if (plan !== 1) {
      const [ahead, aft, half] = plan === 3 ? [0.55, -1.7, 0.95] : [0.75, -1.45, 0.85]
      if (!fine) f.quad([aft, 2.755, -half], [aft, 2.755, half], [ahead, 2.755, half], [ahead, 2.755, -half], top)
      else f.house((ahead + aft) / 2, 2.685, 0, ahead - aft, 0.07, half * 2, top, 0, 0.05)
    }
    // Her screen is the highest thing on a boat without a top, so that one keeps it from far off too.
    if (fine || plan === 1) f.quad([0.26, plan === 1 ? 1.6 : 1.8, -0.45], [0.26, plan === 1 ? 1.6 : 1.8, 0.45], [0.05, plan === 1 ? 1.98 : 2.2, 0.45], [0.05, plan === 1 ? 1.98 : 2.2, -0.45], paint('#55737d'))
    if (fine) {
      if (plan !== 3) f.house(-1.15, sole, 0, 0.6, 1.27 - sole, 1.0, cushion)
      if (plan !== 1) for (const [x, z] of [[-1.2, -0.7], [-1.2, 0.7], [0.5, -0.7], [0.5, 0.7]]) f.spar([x, sole, z * 0.72], [x, 2.69, z], 0.03, 0.03, paint('#c9cdcd'), 3)
      else f.house(1.75, sole, 0, 1.2, 0.34, 1.15, cushion, 0, 0.14)
    }
  }
  // The outboard: its cowl over the transom and its leg down into the water.
  if (fine) {
    for (const z of plan === 3 ? [-0.36, 0.36] : [0]) {
      f.house(-long / 2 - 0.3, 0.72, z, 0.56, 0.56, 0.44, dark, 0, 0.06)
      f.house(-long / 2 - 0.3, -0.3, z, 0.2, 1.02, 0.16, dark)
    }
  } else {
    const [aft, fore] = [-long / 2 - 0.58, -long / 2 - 0.02],
      half = plan === 3 ? 0.56 : 0.22
    f.quad([aft, 1.28, -half], [aft, 1.28, half], [fore, 1.28, half], [fore, 1.28, -half], dark)
  }
  return f
}
/** A skiff: an open hull, two thwarts and a small outboard. */
export function skiff({ fine = true, afloat = true, plan = 0 }: Drawn = {}) {
  const f = new Faces(true)
  const long = 4.6,
    beam = 1.8
  const hullTone = paint(plan ? '#f4f3ee' : '#e9e6da'),
    inside = paint('#c9c4b4')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.88, 0.5], [0.4, 1, 0.52], [0.8, 0.7, 0.6], [1, 0.08, 0.7]],
    side: hullTone,
    stripe: paint('#55606a'),
    deck: fine ? hullTone : inside,
    fine,
    afloat,
    well: { from: 0.03, to: 0.88, deep: 0.24, gunwale: 0.12, of: inside },
  })
  // Thwarts of wood in the one, and in the other a small console and a box to sit on.
  if (fine && !plan) for (const x of [-0.9, 0.5]) f.house(x, 0.36, 0, 0.3, 0.2, 1.36, paint('#a8957a'))
  if (plan) {
    f.house(0.1, 0.36, 0.14, 0.46, 0.72, 0.5, hullTone, 0.1, 0.05)
    if (fine) f.house(-0.85, 0.36, 0, 0.5, 0.36, 0.8, paint('#dfe2e0'))
  }
  f.house(-long / 2 - 0.18, 0.2, 0, 0.3, 0.7, 0.26, paint('#2b3136'), 0, 0.03)
  return f
}
/** A thin line of rigging from one point to another: two crossed strips, so it shows from any side. */
function stay(f: Faces, a: V, b: V, colour: T.Color, wide = 0.035) {
  f.quad([a[0], a[1], a[2] - wide], [a[0], a[1], a[2] + wide], [b[0], b[1], b[2] + wide], [b[0], b[1], b[2] - wide], colour)
  f.quad([a[0] - wide, a[1], a[2]], [a[0] + wide, a[1], a[2]], [b[0] + wide, b[1], b[2]], [b[0] - wide, b[1], b[2]], colour)
}
/** A racing keelboat: a low open hull, a small cuddy, and a tall bare rig with the mainsail rolled on the boom. */
export function racer({ fine = true, afloat = true, moored = false }: Drawn = {}) {
  const f = new Faces(true)
  const long = 7,
    beam = 2.3
  const white = paint('#f5f3ed'),
    deck = paint('#dfe1dc'),
    spar = paint('#2e3438'),
    wire = paint('#9aa3a6')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.78, 0.6], [0.28, 1, 0.58], [0.6, 0.88, 0.64], [0.86, 0.42, 0.74], [1, 0.03, 0.82]],
    side: white,
    stripe: paint('#1f2a33'),
    deck,
    fine,
    afloat,
    camber: 0.03,
  })
  const step = 0.75,
    foot = 0.68,
    mast = 9.4
  if (fine) {
    f.house(0.95, 0.64, 0, 1.5, 0.22, 1.25, white, 0.3, 0.1)
    f.house(-1.5, 0.6, 0, 2.7, 0.07, 1.15, paint('#c4c9c8'))
    f.spar([step, foot, 0], [step, foot + mast, 0], 0.06, 0.045, spar)
    f.quad([step - 0.025, foot + mast * 0.56, -0.72], [step + 0.025, foot + mast * 0.56, -0.72], [step + 0.025, foot + mast * 0.56, 0.72], [step - 0.025, foot + mast * 0.56, 0.72], spar)
    f.spar([step - 0.05, 1.5, 0], [step - 2.95, 1.5, 0], 0.04, 0.035, spar, 3)
    f.spar([step - 0.1, 1.63, 0], [step - 2.8, 1.61, 0], 0.11, 0.07, paint('#ebe9e1'), 5)
    const head: V = [step, foot + mast * 0.9, 0]
    stay(f, head, [long / 2 - 0.15, 0.84, 0], wire)
    stay(f, [step, foot + mast, 0], [-long / 2 + 0.1, 0.62, 0], wire)
    for (const way of [-1, 1]) stay(f, [step, foot + mast * 0.56, way * 0.72], [step - 0.15, 0.6, way * beam * 0.46], wire)
  } else {
    f.spar([step, foot, 0], [step, foot + mast, 0], 0.075, 0.06, spar, 3)
    f.spar([step - 0.1, 1.6, 0], [step - 2.8, 1.58, 0], 0.11, 0.08, paint('#ebe9e1'), 3)
  }
  if (moored) f.lamp(step, foot + mast, 0, spar, 0.12)
  return f
}
/** A sailing dinghy. `sailing` sets her sail; ashore she shows a bare mast. */
function dinghyOf(sailing: boolean, { fine = true, afloat = true }: Drawn = {}) {
  const f = new Faces(true)
  const long = 3.6,
    beam = 1.4
  const white = paint('#f6f4ee'),
    spar = paint('#c9cdcd'),
    sail = paint('#fbfaf5'),
    inside = paint('#d9d6cb')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.86, 0.32], [0.4, 1, 0.34], [0.8, 0.7, 0.4], [1, 0.1, 0.46]],
    side: white,
    stripe: paint('#6b7780'),
    deck: fine ? white : inside,
    fine,
    afloat,
    well: { from: 0.05, to: 0.7, deep: 0.14, gunwale: 0.2, of: inside },
  })
  const step = 0.75,
    mast = 4.9
  f.spar([step, 0.3, 0], [step, 0.3 + mast, 0], fine ? 0.04 : 0.055, fine ? 0.03 : 0.045, spar, fine ? 4 : 3)
  if (fine) f.spar([step, 0.95, sailing ? 0.01 : 0], [step - 2.3, 0.95, sailing ? 0.55 : 0], 0.03, 0.028, spar, 3)
  // The sail, let out a little to leeward: one flat panel, seen from both sides.
  if (sailing) f.tri([step, 0.3 + mast, 0], [step, 0.98, 0], [step - 2.25, 1.0, 0.55], sail)
  return f
}
export const dinghy = (drawn: Drawn = {}) => dinghyOf(true, drawn)
/** A beach catamaran: two slim hulls, the beams and trampoline between them, and a tall bare mast. */
export function catamaran({ fine = true, afloat = true }: Drawn = {}) {
  const f = new Faces(true)
  const long = 5.5
  const white = paint('#f5f4ef'),
    spar = paint('#2e3438')
  for (const way of [-1, 1])
    loft(f, {
      long,
      beam: 0.42,
      stations: [[0, 0.8, 0.42], [0.5, 1, 0.44], [0.85, 0.6, 0.5], [1, 0.08, 0.56]],
      side: white,
      stripe: paint('#3a5c74'),
      deck: white,
      fine,
      afloat,
      camber: 0.08,
      round: 0.6,
      off: way * 1.05,
    })
  const mast = 8.6
  f.quad([-1.5, 0.485, -0.875], [0.7, 0.485, -0.875], [0.7, 0.485, 0.875], [-1.5, 0.485, 0.875], paint('#30383d'))
  if (fine) {
    f.house(0.75, 0.455, 0, 0.1, 0.09, 2.3, spar)
    f.house(-1.55, 0.455, 0, 0.1, 0.09, 2.3, spar)
    f.spar([0.75, 0.5, 0], [0.75, 0.5 + mast, 0], 0.07, 0.05, spar)
    f.spar([0.75, 1.05, 0], [-1.65, 1.05, 0], 0.035, 0.03, spar, 3)
  } else f.spar([0.75, 0.5, 0], [0.75, 0.5 + mast, 0], 0.08, 0.06, spar, 3)
  return f
}
/** The club launch: a rigid inflatable with grey tubes, a console and an outboard. */
export function tender({ fine = true, afloat = true }: Drawn = {}) {
  const f = new Faces(true)
  const long = 5.4,
    beam = 2.1
  const tube = paint('#8d969a'),
    floor = paint('#c8ccca')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.92, 0.5], [0.4, 1, 0.52], [0.78, 0.8, 0.58], [1, 0.22, 0.66]],
    side: tube,
    stripe: paint('#3b4348'),
    deck: fine ? tube : floor,
    fine,
    afloat,
    well: { from: 0.02, to: 0.86, deep: 0.2, gunwale: 0.34, of: floor },
    round: 0.9,
  })
  const sole = fine ? 0.34 : 0.52
  f.house(0.1, sole, 0, 0.6, 1.3 - sole, 0.6, paint('#eceae2'), 0, 0.04)
  if (fine) f.house(-0.75, sole, 0, 0.5, 0.9 - sole, 0.9, paint('#c8643c'))
  f.house(-long / 2 - 0.2, 0.19, 0, 0.36, 0.86, 0.32, paint('#2b3136'), 0, 0.03)
  return f
}
/** A sit-on-top kayak: one slim bright hull and its seat. The colour is given boat by boat. */
export function kayak({ fine = true, afloat = true }: Drawn = {}) {
  const f = new Faces(true)
  const shell = paint('#ffffff')
  loft(f, {
    long: 4.2,
    beam: 0.76,
    stations: [[0, 0.3, 0.2], [0.25, 0.9, 0.24], [0.55, 1, 0.24], [0.82, 0.6, 0.26], [1, 0.08, 0.3]],
    side: shell,
    stripe: shell,
    deck: shell,
    fine,
    afloat,
    camber: 0.09,
    round: 0.6,
  })
  f.house(-0.3, 0.24, 0, 0.55, 0.13, 0.5, paint('#2f3539'))
  return f
}
/** A cruising catamaran: two hulls, the house across them with its windows, an awning aft, nets between the bows and a tall mast. */
export function multihull({ fine = true, afloat = true }: Drawn = {}) {
  const f = new Faces(true)
  const long = 12
  const white = paint('#f5f4ef'),
    net = paint('#4a5256'),
    spar = paint('#d9dcdc'),
    canvas = paint('#7d8488')
  for (const way of [-1, 1])
    loft(f, {
      long,
      beam: 1.45,
      stations: [[0, 0.72, 0.62], [0.12, 0.9, 1.1], [0.5, 1, 1.25], [0.85, 0.55, 1.35], [1, 0.06, 1.42]],
      side: white,
      stripe: paint('#3a5c74'),
      deck: white,
      fine,
      afloat,
      camber: 0.03,
      round: 0.5,
      off: way * 2.35,
    })
  // The deck between the hulls, the house on it, the nets before it, the awning behind it.
  f.house(-1.9, 0.72, 0, 6.4, 0.5, 3.5, white)
  f.house(-0.9, 1.2, 0, 4.2, 0.95, 4.1, white, 0.35, 0.28, { colour: paint('#39474f'), from: 0.35, to: 0.82, along: 0.9, screen: true })
  f.quad([1.35, 1.12, -1.7], [1.35, 1.12, 1.7], [4.3, 1.2, 1.7], [4.3, 1.2, -1.7], net)
  f.house(-4, 2.75, 0, 2.3, 0.07, 3.6, canvas, 0, fine ? 0.05 : 0)
  const mast = 15.5
  f.spar([0.4, 1.9, 0], [0.4, 1.9 + mast, 0], 0.11, 0.08, spar, fine ? 5 : 3)
  if (fine) {
    f.house(4.35, 1.08, 0, 0.16, 0.14, 4.4, spar)
    for (const [x, z] of [[-5, 1.7], [-5, -1.7], [-3, 1.7], [-3, -1.7]]) f.spar([x, 1.2, z], [x, 2.76, z], 0.035, 0.035, spar, 3)
    f.spar([0.3, 3.3, 0], [-4.7, 3.25, 0], 0.07, 0.06, spar, 3)
    f.spar([0.2, 3.55, 0], [-4.4, 3.48, 0], 0.22, 0.13, white, 5)
    f.spar([0.45, 1.9 + mast * 0.93, 0], [long / 2 - 1.6, 1.3, 0], 0.03, 0.08, white, 3)
  }
  return f
}
/** A hull ashore under its cover: canvas from rail to rail over a low ridge, tied down in folds. `mast` leaves a keelboat's up through it. */
export function covered({ fine = true, afloat = true }: Drawn = {}, mast = false) {
  const f = new Faces(true)
  const long = 6,
    beam = 2.1
  const canvas = paint('#7d8488')
  loft(f, {
    long,
    beam,
    stations: [[0, 0.82, 0.72], [0.3, 1, 0.74], [0.65, 0.86, 0.82], [0.88, 0.44, 0.92], [1, 0.05, 0.98]],
    side: paint('#eceae2'),
    stripe: paint('#55606a'),
    deck: canvas,
    fine,
    afloat,
    // The cover hangs a hand down over the side.
    rail: { of: shade(canvas, 0.86), high: 0.2 },
    camber: 0.2,
    round: 0.5,
  })
  if (fine)
    for (const x of [-2.2, -1.1, 0, 1.1, 2]) {
      // A fold across it at each batten beneath.
      const s = 1 - Math.max(0, x - 0.5) * 0.24
      const at = (dx: number, k: number): V => [x + dx, 0.79 + Math.max(0, x) * 0.05 + (1 - Math.abs(k)) * 0.4 * s, k * beam * 0.44 * s]
      for (const k of [-1, 1]) f.quad(at(-0.04, 0), at(0.04, 0), at(0.04, k), at(-0.04, k), shade(canvas, 0.78))
    }
  if (mast) f.spar([0.6, 0.9, 0], [0.6, 9.4, 0], 0.06, 0.05, paint('#2e3438'), fine ? 4 : 3)
  return f
}
/**
 * A road trailer under a boat ashore: two rails, an axle on its wheels and the tongue. Drawn for a
 * hull a metre long, whose bottom stands `stands.trailer` off the ground: the wheels are on the
 * ground and the rails just under the hull. (They were drawn four times that high, above the deck.)
 */
function trailer() {
  const f = new Faces(true)
  const steel = paint('#565d61'),
    tyre = paint('#24282b')
  for (const way of [-1, 1]) {
    f.box(-0.05, 0.088, way * 0.11, 0.86, 0.03, 0.022, steel)
    f.box(-0.12, 0.048, way * 0.165, 0.096, 0.096, 0.05, tyre)
  }
  f.box(-0.12, 0.052, 0, 0.03, 0.03, 0.34, steel)
  f.box(0.5, 0.088, 0, 0.36, 0.03, 0.022, steel)
  return f
}
/** How high a boat ashore stands off the ground, as a share of its length: on a trailer, a dolly, or the sand. */
const stands = { trailer: 0.105, dolly: 0.05, sand: 0.012, lift: 0 }
/** Each kind of boat as modelled, the length it is modelled at and its beam. */
export const craft: Record<Craft, { form: (drawn?: Drawn) => Faces; long: number; beam: number }> = {
  sloop: { form: sloop, long: 10, beam: 3.1 },
  cruiser: { form: cruiser, long: 10.5, beam: 3.5 },
  runabout: { form: runabout, long: 7, beam: 2.5 },
  skiff: { form: skiff, long: 4.6, beam: 1.8 },
  racer: { form: racer, long: 7, beam: 2.3 },
  dinghy: { form: dinghy, long: 3.6, beam: 1.4 },
  catamaran: { form: catamaran, long: 5.5, beam: 2.52 },
  tender: { form: tender, long: 5.4, beam: 2.1 },
  kayak: { form: kayak, long: 4.2, beam: 0.76 },
}
/** The shapes that are no kind of their own (`Boat.form`), as `craft` has the kinds. */
export const shapes: Record<Form, { form: (drawn?: Drawn) => Faces; long: number; beam: number }> = {
  multihull: { form: multihull, long: 12, beam: 6.15 },
  covered: { form: (drawn) => covered(drawn), long: 6, beam: 2.1 },
  tented: { form: (drawn) => covered(drawn, true), long: 6, beam: 2.1 },
}
const shaped = (b: Pick<Boat, 'kind' | 'form'>) => (b.form ? shapes[b.form] : craft[b.kind])
/** What of each shape is canvas and takes the color of a boat's own. White canvas on an open boat is left as it is modeled. */
const canvasOf: Partial<Record<Craft | Form, string[]>> = {
  sloop: ['#35648a'],
  racer: ['#ebe9e1', '#c4c9c8'],
  cruiser: ['#2f4f6b'],
  runabout: ['#e9ecec'],
  tender: ['#8d969a'],
  dinghy: ['#d9d6cb'],
  skiff: ['#c9c4b4'],
  multihull: ['#7d8488'],
  covered: ['#7d8488'],
  tented: ['#7d8488'],
}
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

/** A thin straight bar from one point to another, square in section, `r` from its middle to a face. */
function bar(f: Faces, a: V, b: V, r: number, colour: T.Color) {
  const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
  const u = new T.Vector3().crossVectors(axis, Math.abs(axis.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)).normalize()
  const v = new T.Vector3().crossVectors(axis, u)
  const at = (p: V, i: number): V => {
    const [c, s] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4].map((k) => k * r)
    return [p[0] + u.x * c + v.x * s, p[1] + u.y * c + v.y * s, p[2] + u.z * c + v.z * s]
  }
  for (let i = 0; i < 4; i++) f.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), colour)
}
/** Everything on the City's docks but the floats: corner plates and lockers, stands, piles, the gangways and the ramp, and a work float. */
function fitOut(f: Faces, piles: Pile[]) {
  const white = paint('#eeece4'),
    metal = paint('#cfd2ce'),
    tread = paint('#bfc1ba'),
    joint = paint('#b9b2a3'),
    post = paint('#c2beb2')
  /** A flat piece with its sides: `down` is how far they go. */
  const slab = (corners: XY[], top: number, down: number, colour: T.Color, side = shade(colour, 0.72)) => {
    // Its top has to look up whichever way round the corners are given, or the sun's shadows stripe it from far off.
    const turn = corners.reduce((sum, [x, z], i) => sum + x * corners[(i + 1) % corners.length][1] - corners[(i + 1) % corners.length][0] * z, 0)
    const ring = turn > 0 ? [...corners].reverse() : corners
    for (let i = 1; i + 1 < ring.length; i++) f.tri([ring[0][0], top, ring[0][1]], [ring[i][0], top, ring[i][1]], [ring[i + 1][0], top, ring[i + 1][1]], colour)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      f.quad([a[0], top, a[1]], [a[0], top - down, a[1]], [b[0], top - down, b[1]], [b[0], top, b[1]], side)
    })
  }
  const step = ([x, z]: XY, [ux, uz]: XY, along: number, off: number): XY => [x + ux * along - uz * off, z + uz * along + ux * off]
  const way = (a: XY, b: XY): [XY, number] => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [[(b[0] - a[0]) / long, (b[1] - a[1]) / long], long]
  }
  for (const { root, tip, lockers, wide = 1.4 } of cityDocks.fingers) {
    const [u] = way(root, tip)
    // The corner plates, from the edge of the long float out along the finger, and the locker each carries.
    for (const k of [-1, 1]) {
      const at = (along: number, off: number) => step(root, u, along, k * (wide / 2 + off))
      const plate = [at(0.2, 0), at(0.2, 1.25), at(1.75, 0)]
      slab(plate, afloat, 0.3, white)
      if (lockers) slab([at(0.3, 0.05), at(0.3, 0.95), at(1.35, 0.05)], afloat + 0.52, 0.52, white)
    }
    // The pile guide at the tip.
    slab([[-0.95, -0.4], [-0.15, -0.4], [-0.15, 0.4], [-0.95, 0.4]].map(([a, b]) => step(tip, u, a, b)), afloat + 0.06, 0.06, white)
  }
  // The joints between the floats of a run, one every 6 m.
  for (const { a, b, wide, up } of cityDocks.runs) {
    const [u, long] = way(a, b)
    const at = (d: number, off: number): V => {
      const [x, z] = step(a, u, d, off)
      return [x, afloat + up + 0.015, z]
    }
    for (let d = 6; d < long - 2; d += 6) f.quad(at(d - 0.05, wide / 2), at(d + 0.05, wide / 2), at(d + 0.05, -wide / 2), at(d - 0.05, -wide / 2), joint)
  }
  for (const [x, z] of cityDocks.stands) {
    f.box(x, afloat + 0.55, z, 0.24, 1.1, 0.24, white)
    f.box(x, afloat + 1.16, z, 0.34, 0.12, 0.34, metal)
  }
  for (const { x, z, top } of piles) {
    const [low, r] = [waterLevel - 2.2, 0.21]
    const corners: XY[] = [[-r, -r], [r, -r], [r, r], [-r, r]]
    corners.forEach(([p, q], i) => {
      const [s, t] = corners[(i + 1) % 4]
      f.quad([x + p, top - 0.22, z + q], [x + p, low, z + q], [x + s, low, z + t], [x + s, top - 0.22, z + t], post)
      f.quad([x + p * 1.2, top - 0.14, z + q * 1.2], [x + p * 1.2, top - 0.26, z + q * 1.2], [x + s * 1.2, top - 0.26, z + t * 1.2], [x + s * 1.2, top - 0.14, z + t * 1.2], white)
      f.tri([x, top + 0.06, z], [x + p * 1.2, top - 0.14, z + q * 1.2], [x + s * 1.2, top - 0.14, z + t * 1.2], white)
    })
  }
  for (const { ring, top } of landings) slab(ring, top, 0.14, tread)
  const down = [...gangways, ...rampDocks.gangways.map((g) => ({ ...g, from: 0.7, to: afloat + 0.1 }))]
  down.forEach(({ head, foot, from, to, wide }, n) => {
    const trussed = n < 4 || n >= gangways.length
    const [u, long] = way(head, foot)
    const at = (t: number, off: number, up: number): V => {
      const [x, z] = step(head, u, long * t, off)
      return [x, from + (to - from) * t + up, z]
    }
    f.quad(at(0, -wide / 2, 0), at(0, wide / 2, 0), at(1, wide / 2, 0), at(1, -wide / 2, 0), tread)
    for (const k of [-1, 1]) {
      const off = (k * wide) / 2
      f.quad(at(0, off, 0.06), at(0, off, -0.16), at(1, off, -0.16), at(1, off, 0.06), metal)
      bar(f, at(0, off, 1.07), at(1, off, 1.07), 0.04, metal)
      const bays = Math.max(3, Math.round(long / 1.5))
      for (let i = 0; i <= bays; i++) {
        bar(f, at(i / bays, off, 0), at(i / bays, off, 1.07), 0.028, metal)
        // The ramp has a rail between, the trusses their slanting bars.
        if (trussed && i < bays) bar(f, at(i / bays, off, i % 2 ? 1.07 : 0.03), at((i + 1) / bays, off, i % 2 ? 0.03 : 1.07), 0.022, metal)
      }
      if (!trussed) bar(f, at(0, off, 0.55), at(1, off, 0.55), 0.022, metal)
    }
  })
  // The flat work float at the west dock, there in January 2023 and in January 2025, with a rail at its south end.
  const barge: XY[] = [[364, -952.4], [367.1, -954.9], [373.6, -946.4], [370.4, -943.9]]
  slab(barge, -0.12, 0.75, paint('#e9e9e4'), paint('#b9bab6'))
  const [, , s, e] = barge
  for (const k of [0, 0.5, 1]) bar(f, [e[0] + (s[0] - e[0]) * k, -0.12, e[1] + (s[1] - e[1]) * k], [e[0] + (s[0] - e[0]) * k, 0.85, e[1] + (s[1] - e[1]) * k], 0.03, metal)
  bar(f, [e[0], 0.85, e[1]], [s[0], 0.85, s[1]], 0.03, metal)
}

/** How bright a lit window or lamp is drawn, as a multiple of its colour: the scene's light at night is a fraction of the day's. */
export const lampGain = 5
/** The share of the cruisers and sloops afloat that are drawn with someone aboard after dark. The drawing's, not a count. */
export const lampShare = 0.3
/** Boats are drawn close to once a metre of them covers `near` pixels, and from far off again below `far`. */
export const closeTo = { near: 2.8, far: 2.4 }
/**
 * How many pixels a metre of boat is drawn across, in a view `high` pixels tall. The map's camera
 * shows so many metres top to bottom. The walk's sees in perspective, so its answer is for the
 * boat nearest to it.
 */
export function across(camera: T.Camera, high: number, boats: { x: number; z: number }[]) {
  const flat = camera as T.OrthographicCamera
  if (flat.isOrthographicCamera) return (high * flat.zoom) / Math.max(1e-6, flat.top - flat.bottom)
  const [x, y, z] = [camera.matrixWorld.elements[12], camera.matrixWorld.elements[13], camera.matrixWorld.elements[14]]
  let nearest = Infinity
  for (const b of boats) nearest = Math.min(nearest, (b.x - x) ** 2 + (b.z - z) ** 2)
  const away = Math.sqrt(nearest + y * y)
  const fov = (camera as T.PerspectiveCamera).fov ?? 50
  return high / Math.max(1e-6, 2 * away * Math.tan((fov * Math.PI) / 360))
}
/** Whether boats are drawn close to, given how large they stand and how they were drawn last: the change waits for a clear margin. */
export const drawnFine = (pixels: number, was: boolean) => pixels >= (was ? closeTo.far : closeTo.near)

/**
 * The harbour as meshes. Everything is batched: the decks and the dockside gear are one
 * mesh, every boat is laid into a second, the piles are instances of one post and the mooring
 * buoys of one ball. Four draws for the whole waterfront, however many boats lie in it.
 *
 * The boats' mesh holds every boat twice, drawn close to and drawn from far off, and each frame
 * draws one run of it or the other by how large a boat stands on the screen: still one draw, and
 * only of the stretch the view holds. Shadows are always cast by the plain run.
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
  }, { docks, berths, bare, ashore })
  const group = new T.Group()
  group.name = 'Harbour'
  // The decks: a top, and sides down to below the water for a pier, or to its floats for a dock.
  const f = new Faces()
  const tones = { timber: [paint('#b7a283'), paint('#86735a')], concrete: [paint('#d3cdbf'), paint('#aaa494')], float: [paint('#cfc8b8'), paint('#7d7262')] }
  const floating = (deck: Deck) => deck.of === 'concrete' && deck.top < 0
  const floats = plan.decks.filter(floating)
  for (const deck of plan.decks) {
    if (deck.elsewhere) continue
    // A float of concrete has walers of dark timber along its sides.
    const [top, side] = deck.tone ? [paint(deck.tone), shade(paint(deck.tone), 0.62)] : tones[floating(deck) ? 'float' : deck.of]
    const ring = deck.ring
    const foot = deck.top - (deck.top > 0 ? 0.3 : 0.5)
    const wells = deck.holes ?? []
    const contour = ring.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z))
    const all = [...ring.slice(0, -1), ...wells.flat()]
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour, wells.map((w) => w.map(([x, z]) => new T.Vector2(x, -z))))) f.tri([all[i][0], deck.top, all[i][1]], [all[j][0], deck.top, all[j][1]], [all[k][0], deck.top, all[k][1]], top)
    for (const w of wells) w.forEach((a, i) => ((b) => f.quad([a[0], deck.top, a[1]], [a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], deck.top, b[1]], side))(w[(i + 1) % w.length]))
    for (let i = 1; i < ring.length; i++) {
      const long = floating(deck) ? Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]) : 0
      // Where one float meets another its side is not drawn: it would lie just under the other's top.
      const n = Math.max(1, Math.round(long / 0.3))
      const along = (k: number): XY => [ring[i - 1][0] + ((ring[i][0] - ring[i - 1][0]) * k) / n, ring[i - 1][1] + ((ring[i][1] - ring[i - 1][1]) * k) / n]
      const hidden = (k: number) => n > 1 && floats.some((other) => other !== deck && inside(...along(k + 0.5), other.ring))
      for (let k = 0; k < n; k++) {
        if (hidden(k)) continue
        let last = k + 1
        while (last < n && !hidden(last)) last++
        const [a, b] = [along(k), along(last)]
        f.quad([a[0], deck.top, a[1]], [a[0], foot, a[1]], [b[0], foot, b[1]], [b[0], deck.top, b[1]], side)
        k = last
      }
    }
  }
  const m = new T.Matrix4()
  const up = new T.Vector3(0, 1, 0),
    spin = new T.Quaternion(),
    one = new T.Vector3(1, 1, 1)
  // Dockside gear, each drawn once and laid in where it stands.
  const forms = { hoist: hoist(), pump: pump(false), pumpout: pump(true) }
  for (const g of plan.gear) f.add(forms[g.kind], m.compose(new T.Vector3(g.x, g.top, g.z), spin.setFromAxisAngle(up, g.turn), one))
  fitOut(f, plan.piles.filter((p) => p.of === 'concrete'))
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
  // The concrete ones of the City's docks are drawn with those.
  const wooden = plan.piles.filter((p) => !p.of)
  const piles = new T.InstancedMesh(post.geometry(), lit, wooden.length)
  const bed = waterLevel - 2.2
  wooden.forEach((p, i) => piles.setMatrixAt(i, m.makeScale(1, p.top - bed, 1).setPosition(p.x, bed, p.z)))
  piles.castShadow = true
  piles.frustumCulled = false
  piles.raycast = () => {}
  piles.name = 'piles'
  group.add(piles)
  // What a line can be made fast to, by squares of ten meters: the head of a pile, or the edge of a deck.
  const fast = new Map<string, { a: XY; b?: XY; y: number }[]>()
  const square = (x: number, z: number) => Math.floor(x / 10) + ':' + Math.floor(z / 10)
  const file = (one: { a: XY; b?: XY; y: number }, ...at: XY[]) => new Set(at.map((p) => square(...p))).forEach((key) => fast.set(key, [...(fast.get(key) ?? []), one]))
  for (const p of plan.piles) if (p.top > waterLevel + 0.6) file({ a: [p.x, p.z], y: p.top - 0.25 }, [p.x, p.z])
  for (const deck of plan.decks)
    for (let i = 1; i < deck.ring.length; i++) {
      const [a, b] = [deck.ring[i - 1], deck.ring[i]]
      const parts = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8) || 1
      file({ a, b, y: deck.top + 0.06 }, ...Array.from({ length: parts + 1 }, (_, k): XY => [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts]))
    }
  const holds = ([x, z]: XY) => {
    const near = new Set([-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => fast.get(square(x + i * 6, z + j * 6)) ?? [])))
    return [...near].map(({ a, b, y }) => {
      const [dx, dz] = b ? [b[0] - a[0], b[1] - a[1]] : [0, 0]
      const t = b ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))) : 0
      const [px, pz] = [a[0] + dx * t, a[1] + dz * t]
      return { x: px, z: pz, y, far: Math.hypot(px - x, pz - z) }
    })
  }
  // The fleet: each kind is modelled once close to and once from far off, and every boat is a copy laid into one mesh.
  // `cloth` marks the corners that are canvas, with how dark each is beside the canvas as it is modeled.
  // `boards` marks the corners of her deck in the same way.
  type Solid = { positions: Float32Array; colours: Float32Array; normals: Float32Array; lamps: Lamp[]; count: number; cloth?: Float32Array; boards?: Float32Array }
  const solid = (f: Faces, canvas: string[] = [], laid: string[] = []): Solid => {
    const colours = new Float32Array(f.colours)
    const marked = (tones: string[]) => {
      if (!tones.length) return
      const found = new Float32Array(colours.length / 3)
      for (const mark of tones.map(paint))
        for (let i = 0; i < found.length; i++) {
          const share = f.colours[i * 3] / mark.r
          if (share < 1.001 && share > 0.7 && Math.abs(f.colours[i * 3 + 1] - mark.g * share) < 1e-6 && Math.abs(f.colours[i * 3 + 2] - mark.b * share) < 1e-6) found[i] = share
        }
      return found
    }
    return { positions: new Float32Array(f.positions), colours, normals: new Float32Array(f.normals!), lamps: f.lamps, count: f.positions.length / 3, cloth: marked(canvas), boards: marked(laid) }
  }
  const models = new Map<string, Solid>()
  /** Her deck plan, and the color of her canvas where none was read: each goes by where she lies, so that both are the drawing's. */
  const own = (b: Boat, k: number) => chance(Math.round(b.x * 10), Math.round(b.z * 10), k)
  const planOf = (b: Boat) => (b.form ? 0 : b.plan ?? Math.floor(own(b, 61) * (plansOf[b.kind] ?? 1)))
  /** The paint of her deck: most are white, some a pale gray or sand, and one in seven the blue gray of an old nonskid. */
  const deckFor = (b: Boat) => (b.form || !decksOf[b.kind] ? undefined : [undefined, '#f7f8f8', '#dcdfe0', undefined, '#ebe6da', '#cdd5da', '#f4f5f6'][Math.floor(own(b, 64) * 7)])
  const canvasFor = (b: Boat) => {
    if (b.kind === 'racer' && b.ashore && !b.canvas && !b.form) return canvases[(['white', 'navy', 'white', 'gray', 'blue', 'white', 'tan', 'black'] as const)[Math.floor(own(b, 62) * 8)]]
    if (b.canvas || b.form || !['sloop', 'cruiser', 'runabout'].includes(b.kind)) return b.canvas
    const some = b.kind === 'sloop' ? ['navy', 'gray', 'blue', 'tan', 'white', 'black', 'gray'] : b.kind === 'cruiser' ? ['black', 'white', 'navy', 'tan', 'gray', 'white'] : ['white', 'white', 'black', 'gray', 'navy', 'white', 'blue']
    return canvases[some[Math.floor(own(b, 62) * some.length)]]
  }
  const model = (b: Boat, fine: boolean) => {
    const furled = b.kind === 'dinghy' && !b.sailing
    const plan = planOf(b)
    const key = [b.form ?? b.kind, fine, !b.ashore, !!b.moored, furled, plan].join()
    let made = models.get(key)
    if (!made) {
      const drawn = { fine, afloat: !b.ashore, moored: !!b.moored, plan }
      models.set(key, (made = solid(furled && !b.form ? dinghyOf(false, drawn) : shaped(b).form(drawn), canvasOf[b.form ?? b.kind], b.form ? [] : decksOf[b.kind])))
    }
    return made
  }
  const rig = solid(trailer())
  // The lines a boat in a berth lies to: from each bow and each quarter to the nearest pile, or to the edge of the dock.
  const lines = plan.boats.map((b) => (b.ashore || b.moored || b.sailing || !decksOf[b.kind] ? [] : tied(b, shaped(b).long)))
  function tied(b: Boat, long: number) {
    const k = b.length / long
    const [c, s] = [Math.cos(b.turn), -Math.sin(b.turn)]
    const wide = (beams[b.kind] ?? 0.3) * b.length
    const f: number[] = []
    for (const [along, side] of [[0.42, 0.22], [0.42, -0.22], [-0.45, 0.4], [-0.45, -0.4]]) {
      const from: XY = [b.x + c * along * b.length - s * side * wide, b.z + s * along * b.length + c * side * wide]
      const out = (x: number, z: number) => ((x - b.x) * -s + (z - b.z) * c) * Math.sign(side)
      let best: { x: number; z: number; y: number; far: number } | undefined
      for (const { x, z, y, far } of holds(from)) {
        // A line leads outward from her own side, and is neither a stub nor longer than one that would be led there.
        if (out(x, z) < wide * 0.5 + 0.12 && Math.abs((x - b.x) * c + (z - b.z) * s) < b.length * 0.5 || out(x, z) < -0.2 || far < 0.5 || far > 5.5) continue
        if (!best || far < best.far) best = { x, z, y, far }
      }
      if (!best) continue
      const y = waterLevel + 0.95 * k
      const [nx, nz] = [(-(best.z - from[1]) / best.far) * 0.03, ((best.x - from[0]) / best.far) * 0.03]
      const [p, q, r, t] = [[from[0] + nx, y, from[1] + nz], [from[0] - nx, y, from[1] - nz], [best.x - nx, best.y, best.z - nz], [best.x + nx, best.y, best.z + nz]]
      f.push(...p, ...r, ...q, ...p, ...t, ...r)
    }
    return f
  }
  const trailers = plan.boats.filter((b) => b.ashore === 'trailer').length
  const corners = (fine: boolean) => plan.boats.reduce((n, b) => n + model(b, fine).count, 0) + trailers * rig.count + (fine ? lines.reduce((n, l) => n + l.length / 3, 0) : 0)
  const close = corners(true),
    distant = corners(false)
  const positions = new Float32Array((close + distant) * 3),
    colours = new Float32Array((close + distant) * 3),
    normals = new Float32Array((close + distant) * 3)
  /** Where a boat stands: her model turned, sized and set down. */
  const berth = (b: Boat) => {
    const k = b.length / shaped(b).long
    const base = b.ashore ? (b.ashore === 'sand' ? slopeAt(b.x, b.z) ?? ground : ground) + b.length * stands[b.ashore] + 0.3 * k : waterLevel
    return m.compose(new T.Vector3(b.x, base, b.z), spin.setFromAxisAngle(up, b.turn), new T.Vector3(k, k, k)).elements
  }
  /** Writes a model's corners where its boat stands, from corner `at` on. */
  const set = (s: Solid, e: ArrayLike<number>, at: number) => {
    const from = s.positions
    for (let i = 0, o = at * 3; i < from.length; i += 3, o += 3) {
      const x = from[i],
        y = from[i + 1],
        z = from[i + 2]
      positions[o] = e[0] * x + e[4] * y + e[8] * z + e[12]
      positions[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
      positions[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
    }
  }
  /** The same for the way each corner faces: the matrix turns and sizes evenly. */
  const face = (s: Solid, e: ArrayLike<number>, at: number) => {
    const from = s.normals
    const size = Math.hypot(e[0], e[1], e[2]) || 1
    for (let i = 0, o = at * 3; i < from.length; i += 3, o += 3) {
      const x = from[i] / size,
        y = from[i + 1] / size,
        z = from[i + 2] / size
      normals[o] = e[0] * x + e[4] * y + e[8] * z
      normals[o + 1] = e[1] * x + e[5] * y + e[9] * z
      normals[o + 2] = e[2] * x + e[6] * y + e[10] * z
    }
  }
  // The lights a boat shows after dark: a cabin's windows on some of the cruisers and sloops afloat, and
  // the masthead lamp of every boat at a mooring. Which cabins are lit is the drawing's, by rule.
  const lamps: { start: number; count: number; base: [number, number, number]; glow: [number, number, number] }[] = []
  const glows = { cabin: paint('#ffd9a3').multiplyScalar(lampGain), anchor: paint('#fff6e5').multiplyScalar(lampGain) }
  /** Where each boat lies in the mesh, close to and from far off: her first corner and how many she has. */
  const runs: { near: [number, number]; far: [number, number] }[] = plan.boats.map(() => ({ near: [0, 0], far: [0, 0] }))
  /** The boats from north to south, as they are laid into the mesh, and where each one's stretch of it ends, close to and from far off. */
  const order = plan.boats.map((_, index) => index).sort((a, b) => plan.boats[a].z - plan.boats[b].z || a - b)
  const ends: [near: number[], far: number[]] = [[], []]
  let at = 0
  for (const fine of [true, false])
    for (const index of order) {
      const b = plan.boats[index]
      const made = model(b, fine)
      const e = berth(b)
      set(made, e, at)
      face(made, e, at)
      // Gelcoat weathers: a little warmer or cooler, never far from white. The sun here is warm, and what is written as plain white came out cream. A kayak is all of one color, the one on record.
      const canvas = canvasFor(b)
      const hue = paint(canvas ?? canvases.white)
      const deck = deckFor(b)
      const laid = deck ? paint(deck) : undefined
      const cloth = canvas && !(canvas === canvases.white && ['racer', 'runabout', 'dinghy', 'skiff'].includes(b.form ?? b.kind)) ? made.cloth : undefined
      const [wr, wg, wb] = b.kind === 'kayak' ? [hue.r, hue.g, hue.b] : [0.95 + 0.03 * b.tone, 0.97 + 0.025 * b.tone, 1.02 + 0.05 * (1 - b.tone)]
      const shades = made.colours
      for (let i = 0, o = at * 3; i < shades.length; i += 3, o += 3) {
        // A kayak's shell takes its colour, in the light and shade the shell was drawn with. Its seat stays dark.
        const tinted = b.kind !== 'kayak' || shades[i] > 0.5
        colours[o] = tinted ? shades[i] * wr : shades[i]
        colours[o + 1] = tinted ? shades[i + 1] * wg : shades[i + 1]
        colours[o + 2] = tinted ? shades[i + 2] * wb : shades[i + 2]
        const dark = cloth ? cloth[i / 3] : 0
        if (dark) {
          colours[o] = hue.r * dark
          colours[o + 1] = hue.g * dark
          colours[o + 2] = hue.b * dark
        }
        const board = laid && made.boards ? made.boards[i / 3] : 0
        if (board) {
          colours[o] = laid!.r * board * wr
          colours[o + 1] = laid!.g * board * wg
          colours[o + 2] = laid!.b * board * wb
        }
      }
      const lighted = (of: Lamp['of']) => (of === 'anchor' ? !!b.moored : !b.ashore && (b.kind === 'cruiser' || b.kind === 'sloop') && chance(index, 71) < lampShare)
      for (const lamp of made.lamps)
        if (lighted(lamp.of)) {
          const o = (at + lamp.start) * 3
          const glow = glows[lamp.of]
          lamps.push({ start: at + lamp.start, count: lamp.count, base: [colours[o], colours[o + 1], colours[o + 2]], glow: [glow.r, glow.g, glow.b] })
        }
      const ties = fine ? lines[index] : []
      runs[index][fine ? 'near' : 'far'] = [at, made.count + ties.length / 3]
      at += made.count
      if (ties.length) {
        const rope = own(b, 65) < 0.75 ? paint('#ece9df') : paint('#39424b')
        positions.set(ties, at * 3)
        for (let v = at; v < at + ties.length / 3; v++) {
          normals.set([0, 1, 0], v * 3)
          colours.set([rope.r, rope.g, rope.b], v * 3)
        }
        at += ties.length / 3
      }
      if (b.ashore === 'trailer') {
        const under = m.compose(new T.Vector3(b.x, ground, b.z), spin.setFromAxisAngle(up, b.turn), new T.Vector3(b.length, b.length, b.length)).elements
        set(rig, under, at)
        face(rig, under, at)
        colours.set(rig.colours, at * 3)
        at += rig.count
      }
      ends[fine ? 0 : 1].push(at)
    }
  const hulls = new T.BufferGeometry()
  const position = new T.BufferAttribute(positions, 3),
    colour = new T.BufferAttribute(colours, 3)
  hulls.setAttribute('position', position)
  hulls.setAttribute('color', colour)
  hulls.setAttribute('normal', new T.BufferAttribute(normals, 3))
  hulls.setDrawRange(0, close)
  const afloat = new T.Mesh(hulls, lit)
  afloat.castShadow = true
  afloat.frustumCulled = false
  afloat.raycast = () => {}
  afloat.name = 'fleet'
  // Close to or from far off, chosen as each frame is drawn. A shadow is cast by the plain form at
  // any distance: it has the same outline, and nothing of a boat is fine enough to show in a shadow.
  // Of either form only the stretch of the mesh is sent that holds the boats a camera can see, a storm's rise of the water
  // allowed for: most views of the island have none, and the whole fleet was a sixth of the triangles of a street of houses.
  let fine = true
  const size = new T.Vector2()
  const sight = new T.Frustum(),
    through = new T.Matrix4(),
    hull = new T.Sphere()
  const send = (camera: T.Camera, plain: boolean) => {
    sight.setFromProjectionMatrix(through.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    let first = -1,
      last = -1
    for (const [k, index] of order.entries()) {
      const b = plan.boats[index]
      hull.center.set(b.x, waterLevel, b.z)
      hull.radius = b.length * 1.8 + 10
      if (!sight.intersectsSphere(hull)) continue
      if (first < 0) first = k
      last = k
    }
    const run = ends[plain ? 1 : 0]
    const start = first > 0 ? run[first - 1] : plain ? close : 0
    hulls.setDrawRange(start, first < 0 ? 0 : run[last] - start)
  }
  afloat.onBeforeRender = (renderer, _scene, camera) => {
    fine = drawnFine(across(camera, renderer.getSize(size).y, plan.boats), fine)
    send(camera, !fine)
  }
  afloat.onBeforeShadow = (_renderer, _object, _camera, lamp) => send(lamp, true)
  group.add(afloat)
  const gone = new Uint8Array(plan.boats.length)
  let lit8 = 0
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
    /** The most triangles drawn for the boats at once, the triangles drawn for them from far off, and how many draws the whole harbour takes. */
    cost: { fleet: close / 3, far: distant / 3, draws: group.children.length },
    /**
     * Takes boats out of the picture and puts them back: `isAway` answers for each boat of the
     * plan, by its place in the list. A boat that is away leaves her berth empty, and her trailer or
     * her mooring buoy where it was. Answers whether anything changed, so the caller knows to draw
     * again and to cast the shadows again. Nothing here says when a boat is away: that is the caller's.
     */
    away(isAway: (index: number) => boolean): boolean {
      let changed = false
      plan.boats.forEach((b, index) => {
        const out = isAway(index)
        if (out === !!gone[index]) return
        gone[index] = out ? 1 : 0
        changed = true
        for (const fine of [true, false]) {
          const [start, count] = runs[index][fine ? 'near' : 'far']
          // Away, every corner of her is one point, and a triangle with no area draws nothing and casts nothing.
          if (out) for (let v = start; v < start + count; v++) positions.set([b.x, waterLevel, b.z], v * 3)
          else {
            set(model(b, fine), berth(b), start)
            if (fine) positions.set(lines[index], (start + model(b, fine).count) * 3)
          }
          position.addUpdateRange(start * 3, count * 3)
        }
      })
      if (changed) position.needsUpdate = true
      return changed
    },
    /**
     * How lit the boats' lights are, from 0 by day to 1 at night: the cabin windows of the boats
     * drawn with someone aboard, and the masthead lamps of the boats at moorings. At 0 every corner
     * has the colour it was built with.
     */
    lights(share: number): void {
      const step = Math.round(Math.min(1, Math.max(0, share)) * 32)
      if (step === lit8) return
      lit8 = step
      for (const { start, count, base, glow } of lamps)
        for (let v = start; v < start + count; v++) for (let c = 0; c < 3; c++) colours[v * 3 + c] = base[c] + ((glow[c] - base[c]) * step) / 32
      colour.needsUpdate = true
    },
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
