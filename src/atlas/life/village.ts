// The Village's own ground, for the things that move: the lines people keep on its two pavements
// and the marked spaces a car can stand in.
//
// Both are read off the street model (../street): the pavements behind the kerb lines the lidar
// shows, and the stalls between the parking stripes it shows. Nothing is put where the model
// draws no pavement and no stall. Geometry only: who is there at an hour is traffic.ts's business.
// The street model's own files bring three.js with them; nothing here draws.
import { pathOf, type Path, type XZ } from '../paths'
import { markings, paved } from '../street/ground'
import { length, world } from '../street/route'

/**
 * Metres from the centreline that people keep on a pavement, up to three abreast: behind the
 * kerb line where it stands farthest out (12.7 m) and clear of the nearest shop front (15.0 m).
 */
export const walkLines = [13.1, 13.6, 14.1] as const
/** A pavement's line stops this far short of the cross streets at the two ends of the Village. */
export const walkMargin = 10

export type Pavement = { side: -1 | 1; line: number; path: Path }
/**
 * The lines people walk on the two pavements, north to south: at the walk's own height, and down
 * to the carriageway where a line crosses Biscayne Avenue.
 */
export function pavements(): Pavement[] {
  const out: Pavement[] = []
  for (const side of [-1, 1] as const)
    walkLines.forEach((d, line) => {
      const points: XZ[] = [],
        heights: number[] = []
      for (let s = walkMargin; ; s = Math.min(length - walkMargin, s + 2)) {
        const [x, y, z] = world(s, side * d, paved(s, side * d))
        points.push([x, z])
        heights.push(y)
        if (s >= length - walkMargin) break
      }
      out.push({ side, line, path: pathOf(points, heights) })
    })
  return out
}

/** A stall is taken for a car's when its stripes stand this far apart along the street, and no closer. */
export const stallPitch = 3.4
/** How far short of the stripes' kerb end a parked car's nose stops, in metres along the stall. */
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
 * The marked spaces a car can stand in: one between each two stripes of a parking bay the lidar
 * shows. Only bays a car drives into nose first from its own side of the street are used, with
 * stripes a car's width apart, that stop short of the travel lanes; the rest are left empty
 * because what they mark is not known.
 */
export function stalls(): Stall[] {
  const out: Stall[] = []
  const ref = 8
  for (const bay of markings().bays) {
    if (bay.pitch < stallPitch || bay.slant !== -bay.side || bay.inner < 4.5) continue
    const tan = Math.tan((bay.angle * Math.PI) / 180)
    const at = (index: number, offset: number): [number, number] => [bay.from + bay.pitch * index + (bay.slant * (offset - ref)) / tan, bay.side * offset]
    const count = Math.round((bay.to - bay.from) / bay.pitch)
    for (let k = 0; k < count; k++) {
      const [s0, d0] = at(k + 0.5, bay.inner),
        [s1, d1] = at(k + 0.5, bay.outer)
      const tail = world(s0, d0),
        nose = world(s1, d1)
      out.push({
        side: bay.side,
        station: (s0 + s1) / 2,
        offset: (bay.inner + bay.outer) / 2,
        x: nose[0],
        y: nose[1],
        z: nose[2],
        turn: Math.atan2(-(nose[2] - tail[2]), nose[0] - tail[0]),
        depth: Math.hypot(nose[0] - tail[0], nose[2] - tail[2]),
      })
    }
  }
  return out
}

/** Where a car of a length stands in a stall: its middle, with its nose `noseGap` short of the kerb end. */
export function parked(stall: Stall, long: number): [x: number, z: number] {
  const back = noseGap + long / 2
  return [stall.x - Math.cos(stall.turn) * back, stall.z + Math.sin(stall.turn) * back]
}
