// Where people, bicycles and cars keep on each street and path, worked out from the measured ground
// (src/content/ways.generated.json, made by scripts/compile-ways.ts) and not in the browser: the
// real sidewalk beside a street where it has one and the verge where it has none, clear of every
// trunk, pole, hedge and wall; the bend in a lane round a car that stands at the curb; and the
// drives with no car in them, which is where a trip begins and ends.
//
// A stretch of the street graph (roads.ts) is known here by its way and the place it starts at, so a
// graph made of other lines, or of the same ones after the map was edited, finds nothing and keeps to
// the curb as it is drawn.
import type { XZ } from '../paths'
import type { Edge } from './roads'

/** One stretch: the line of whoever walks from its `a` to its `b`, and of whoever walks back, each on the right of the way he goes, in whole decimeters, a point and then the steps from one to the next. */
type Packed = { f?: number[]; g?: number[]; /** Meters to the right for a car there and back, and for a bicycle, in tenths, a place every few meters: only where a parked car stands in the way. */ c?: number[]; d?: number[]; w?: number[]; v?: number[]; /** 1 where two cars that meet cannot both pass. */ t?: 1 }
/** A drive with room for one car more: seven figures, in decimeters but for the last. */
type Drives = number[]
export type Ways = { built: string; edges: Record<string, Packed>; drives: Drives }

export const keyOf = (e: Edge) => `${e.way}:${Math.round(e.line[0][0])},${Math.round(e.line[0][1])}`
/** Where they keep on a street, as a share of half its width to the right of its middle: a car a little nearer the middle than the middle of its lane, and a bicycle by the curb, so that the one can pass the other. */
export const keeps = { car: 0.42, bicycle: 0.88 }
/** How far apart the places of `c`, `d`, `w` and `v` are at the most, in meters. */
export const wheelStep = 4

/** A drive a car can turn into and stand in: from the curb straight in. */
export type Berth = {
  /** Its number among those of the file it was read from. */
  row: number
  /** Which stretch it is on, the side of it (1 is the right of the way it runs), and how far along. */
  edge: number
  side: 1 | -1
  along: number
  /** Where its middle line crosses the curb, and where the nose of whatever stands in it is, in scene meters. */
  x: number
  z: number
  nx: number
  nz: number
}

const unpack = (list: number[]): XZ[] => {
  const out: XZ[] = []
  let x = 0,
    z = 0
  for (let i = 0; i + 1 < list.length; i += 2) {
    x += list[i]
    z += list[i + 1]
    out.push([x / 10, z / 10])
  }
  return out
}
export const pack = (line: XZ[]): number[] => {
  const out: number[] = []
  let x = 0,
    z = 0
  for (const p of line) {
    const a = Math.round(p[0] * 10),
      b = Math.round(p[1] * 10)
    if (out.length && a === x && b === z) continue
    out.push(a - x, b - z)
    x = a
    z = b
  }
  return out
}

/** The ways of a graph: asked for a stretch, and unpacked the first time it is. */
export function waysOf(edges: Edge[], ways: Ways) {
  const lines = new Map<Edge, [XZ[] | null, XZ[] | null]>()
  const found = (e: Edge) => ways.edges[keyOf(e)]
  const place = new Map<string, number>()
  edges.forEach((e, i) => place.set(keyOf(e), i))
  let drives: Berth[] | undefined
  return {
    /** Whether anything is known of a stretch. */
    has: (e: Edge) => !!found(e),
    /** The line someone on foot keeps along a stretch, in the order he walks it. */
    walk(e: Edge, forward: boolean): XZ[] | null {
      let both = lines.get(e)
      if (!both) {
        const w = found(e)
        lines.set(e, (both = [w?.f ? unpack(w.f) : null, w?.g ? unpack(w.g) : null]))
      }
      return both[forward ? 0 : 1]
    },
    /** Meters to the right of the middle for a car or a bicycle, a place at a time from where it comes in to where it goes out, or undefined where nothing is in its way. */
    wheel(e: Edge, forward: boolean, bicycle: boolean): number[] | undefined {
      const w = found(e)
      return w && (bicycle ? (forward ? w.w : w.v) : forward ? w.c : w.d)
    },
    tight: (e: Edge) => !!found(e)?.t,
    /** The drives with room in them. */
    drives(): Berth[] {
      if (drives) return drives
      const names = Object.keys(ways.edges)
      drives = []
      for (let i = 0; i + 6 < ways.drives.length; i += 7) {
        const [name, along, x, z, dx, dz, side] = ways.drives.slice(i, i + 7)
        const edge = place.get(names[name])
        if (edge !== undefined) drives.push({ row: i / 7, edge, side: side as 1 | -1, along: along / 10, x: x / 10, z: z / 10, nx: (x + dx) / 10, nz: (z + dz) / 10 })
      }
      return drives
    },
  }
}
export type WaysOf = ReturnType<typeof waysOf>
