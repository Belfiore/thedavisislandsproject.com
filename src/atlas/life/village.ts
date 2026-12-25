// The Village's own ground, for the things that move: the lines people keep on its two pavements
// and the marked spaces a car can stand in.
//
// Both are read off the street model (../street): the pavements behind the kerb lines the lidar
// shows, and the stalls between the parking stripes it shows. Nothing is put where the model
// draws no pavement and no stall. Geometry only: who is there at an hour is traffic.ts's business.
// The street model's own files bring three.js with them; nothing here draws.
import { pathOf, type Path, type XZ } from '../paths'
import { paved } from '../street/ground'
import { length, street, world } from '../street/route'
import type { Stand } from './roads'

/**
 * Metres from the centreline that people keep on a pavement, up to three abreast, where nothing stands in it: behind the
 * kerb line where it stands farthest out (12.7 m) and clear of the nearest shop front (15.0 m).
 */
export const walkLines = [13.1, 13.6, 14.1] as const
/** A pavement's line stops this far short of the cross streets at the two ends of the Village. */
export const walkMargin = 10

/**
 * What stands in that walk: on which side, from where to where along the street, and from where to where across it, in meters.
 * Tables with whoever sits at them (data/scene/people-places.json) and the trunks of the street survey (../street/props.ts), as one
 * where they stand close behind one another; and at the Bay Isle front the posts of the awning and the newspaper box
 * (../street/bay-isle.ts and furniture.ts). Given here again, so that the map need not read all of that before anyone walks: the
 * test of the Village's walks holds the tables and the trees to it.
 */
const inTheWalk: [side: -1 | 1, from: number, to: number, inner: number, outer: number][] = [
  [-1, 48.2, 48.8, 13.2, 15.6], [-1, 53.4, 60, 13.6, 15.6], [-1, 94.3, 94.9, 13.8, 14.4], [-1, 106, 106.4, 12.7, 13.2], [-1, 115.9, 116.3, 14, 14.5],
  [-1, 120.6, 129.3, 13.4, 15.4], [-1, 142, 145, 12.4, 12.8], [-1, 154, 154.6, 13.9, 14.5], [-1, 229.2, 229.7, 12.4, 13], [-1, 240, 240.5, 13, 13.6], [-1, 252.3, 252.8, 12.7, 13.3], [-1, 260.1, 260.6, 13.6, 14.2],
  [1, 14.8, 15.5, 12.8, 13.5], [1, 21.1, 21.8, 12, 12.8], [1, 53.6, 54.1, 13, 13.5], [1, 65.9, 66.4, 13.3, 13.9], [1, 77.6, 78.1, 12.2, 12.8],
  [1, 98.9, 104.2, 12.7, 14.1], [1, 116.5, 116.9, 13.9, 14.5], [1, 128.8, 135.1, 13.5, 14.8], [1, 143.5, 147.3, 13.3, 14.1], [1, 156.2, 156.9, 12.8, 13.6],
  [1, 193.8, 194.5, 11.7, 12.6], [1, 204.5, 208.3, 14.2, 15.2], [1, 224.3, 224.7, 14.2, 14.7], [1, 232.5, 233.2, 11.9, 12.6], [1, 281, 281.8, 12.8, 13.7], [1, 303.3, 304.2, 12.2, 13.2], [1, 323.8, 324.3, 14.5, 15.1], [1, 329.2, 329.8, 11.9, 12.6],
]
/** How much room a line leaves beside such a thing, in how many meters it swings out and back, and how far from the centerline it may go: under the eaves of the shops, and not into the posts that carry them. */
const room = 0.6,
  sway = 3,
  outmost = 14.7
/** How far from the centerline a line goes at a place along the street: straight on, and round whatever stands in its way by the side that is nearer. */
export function keeping(side: -1 | 1, line: number, s: number): number {
  const straight = walkLines[line]
  let at: number = straight
  for (const [k, from, to, inner, outer] of inTheWalk) {
    const off = Math.max(from - s, s - to, 0) - room
    if (k !== side || off >= sway || straight <= inner - room || straight >= outer + room) continue
    const w = Math.min(1, 1 - off / sway)
    const by = outer + room > outmost || straight - inner < outer - straight ? inner - room : outer + room
    at += (by - straight) * w * w * (3 - 2 * w)
  }
  return at
}

export type Pavement = { side: -1 | 1; line: number; path: Path }
/**
 * The lines people walk on the two pavements, north to south: at the walk's own height, and down
 * to the carriageway where a line crosses Biscayne Avenue.
 */
export function pavements(): Pavement[] {
  const out: Pavement[] = []
  for (const side of [-1, 1] as const)
    walkLines.forEach((straight, line) => {
      const points: XZ[] = [],
        heights: number[] = []
      for (let s = walkMargin; ; s = Math.min(length - walkMargin, s + 1)) {
        // Where a line swings out it is still on the walk, and as high as on the straight.
        const [x, y, z] = world(s, side * keeping(side, line, s), paved(s, side * straight))
        points.push([x, z])
        heights.push(y)
        if (s >= length - walkMargin) break
      }
      out.push({ side, line, path: pathOf(points, heights) })
    })
  return out
}

/** How far from its middle the Village's street is measured ground, in meters: to the shop fronts. */
const across = 15.2
/** Stands a place on the Village's street, which lies higher than the streets of the flat island: its carriageway, or the walk beside it. */
export const underfoot: Stand = (at) => {
  if (Math.abs(at.x - middle[0]) > length || Math.abs(at.z - middle[1]) > length) return false
  const [s, d] = street(at.x, at.z)
  if (s < 0 || s > length || Math.abs(d) > across) return false
  at.y = world(s, d, paved(s, d))[1]
  return true
}
const middle = ((): XZ => {
  const [x, , z] = world(length / 2, 0)
  return [x, z]
})()

/** How far short of the lines' curb end a parked car's nose stops, in meters along the stall. */
export const noseGap = 0.5

export type Stall = {
  side: -1 | 1
  /** Where the middle of the stall lies on the street: metres south, and metres from the centreline. */
  station: number
  offset: number
  /** The kerb end of the stall and how it runs, in scene metres: a car stands back from here along `turn`. */
  x: number
  y: number
  z: number
  /** The way a car faces that has driven in nose first: radians, 0 east and a quarter turn north. */
  turn: number
  /** How long the stall is, along its stripes. */
  depth: number
}
/**
 * The rows of slanting bays that are painted on the street today: the first line at the lane, how far apart the next are, how many
 * lines there are, and from where to where across the street they run. They are the rows src/atlas/mainstreet.ts paints, traced on
 * the County's aerial of winter 2022/23 and the lidar of 2025, given here again because that file draws. The test of the
 * Village's cars holds the two alike.
 */
export const bayRows: { side: 1 | -1; from: number; apart: number; many: number; inner: number; outer: number }[] = [
  { side: -1, from: 41.3, apart: 3.9, many: 6, inner: 6.4, outer: 12.3 },
  { side: -1, from: 94.8, apart: 3.65, many: 9, inner: 6.4, outer: 12.3 },
  { side: 1, from: 47.2, apart: 4.05, many: 9, inner: 5.1, outer: 11.6 },
  { side: 1, from: 96.7, apart: 4.05, many: 13, inner: 5.1, outer: 11.6 },
  { side: -1, from: 226.3, apart: 3.63, many: 10, inner: 6.5, outer: 12.2 },
  { side: 1, from: 228.2, apart: 3.75, many: 3, inner: 3.4, outer: 8.7 },
  { side: 1, from: 279.4, apart: 3.9, many: 7, inner: 3.4, outer: 8.7 },
]
/**
 * Where the two yellow lines run, in meters south along the boulevard and across it: in the second block well west of the middle,
 * for the bays on its east side reach farther in. From src/atlas/mainstreet.ts as well, and held alike by the same test.
 */
export const yellow: [along: number, across: number][][] = [[[11.6, -0.35], [160.4, -0.3]], [[188.4, -0.35], [200, -0.5], [222, -1], [262, -1.15], [296, -1.05], [312, -0.7], [326, -0.35], [336, -0.2]]]
/** How far across the street the paint's middle is at a place on it, and nothing off the street. Traffic keeps to its side of this, not of the street plan's own middle line. */
export function paintedMiddle(x: number, z: number): { middle: number; across: number } | undefined {
  const [s, d] = street(x, z)
  if (s < 0 || s > length || Math.abs(d) > 9) return undefined
  const line = yellow.flat()
  const i = line.findIndex((p) => p[0] > s)
  const at = i === 0 ? line[0][1] : i < 0 ? line[line.length - 1][1] : line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * (s - line[i - 1][0])) / (line[i][0] - line[i - 1][0])
  return { middle: at, across: d }
}
/** The heads of the bays make a saw: in the middle of a bay its head is so much nearer the lane than the far end of its line. */
const saw = 0.9
/**
 * The marked spaces a car can stand in: one between each two lines of a row. A car comes in with the traffic, nose first, so the
 * far end of a line lies on in the way that lane runs.
 */
export function stalls(): Stall[] {
  const out: Stall[] = []
  for (const { side, from, apart, many, inner, outer } of bayRows)
    for (let i = 0; i + 1 < many; i++) {
      const s0 = from + apart * (i + 0.5),
        s1 = s0 - side * (outer - saw - inner)
      const tail = world(s0, side * inner),
        nose = world(s1, side * (outer - saw))
      out.push({
        side,
        station: (s0 + s1) / 2,
        offset: (inner + outer - saw) / 2,
        x: nose[0],
        y: nose[1],
        z: nose[2],
        turn: Math.atan2(-(nose[2] - tail[2]), nose[0] - tail[0]),
        depth: Math.hypot(nose[0] - tail[0], nose[2] - tail[2]),
      })
    }
  return out
}

/** Where a car of a length stands in a stall: its middle, with its nose `noseGap` short of the kerb end. */
export function parked(stall: Stall, long: number): [x: number, z: number] {
  const back = noseGap + long / 2
  return [stall.x - Math.cos(stall.turn) * back, stall.z + Math.sin(stall.turn) * back]
}
