import { local, type Point } from '../geo'
import { building, latestHeight, partyWallsOf, type EvidenceClass } from '../../content/village'
import { street } from './route'
import { frontOfWay, type Front } from './record'

export type XY = [number, number]
/** The measured city outline in street coordinates: station south, offset toward the odd side. */
export function measured(f: Front): XY[] {
  const ring = building(f.building)!.outline.ring.map((p) => street(...local(p as Point)) as XY)
  return ring.slice(0, -1)
}
/** How far a wall may be moved to stand on the parcel line it shares with a neighbour, in metres. */
export const reach = 1.6
/** One wall this building shares with a neighbour, and how far it was moved to meet it. */
export type Shared = {
  with: string
  moved: number
  evidence: 'interpretation'
  dataset: string
  source: string
  survey: string | null
  touching: EvidenceClass
}

function parcelLines(f: Front) {
  return partyWallsOf(f.building).map((w) => {
    const [[s1, d1], [s2, d2]] = w.line.map((p) => street(...local(p as Point)) as XY)
    // The station of the parcel line at a given offset from the centreline.
    const at = (d: number) => (Math.abs(d2 - d1) < 0.01 ? (s1 + s2) / 2 : s1 + ((s2 - s1) * (d - d1)) / (d2 - d1))
    return { with: w.a === f.building ? w.b : w.a, at, wall: w }
  })
}
/**
 * The city outline with each shared wall set on the parcel line, so that neighbours touch.
 * The outline is measured; the moved edges are an interpretation. Present street only.
 */
export function met(f: Front): { ring: XY[]; shared: Shared[] } {
  const ring = measured(f).map(([s, d]): XY => [s, d])
  const shared = parcelLines(f).map((line) => {
    let moved = 0
    for (const p of ring) {
      const by = line.at(p[1]) - p[0]
      if (Math.abs(by) > reach) continue
      moved = Math.max(moved, Math.abs(by))
      p[0] += by
    }
    return {
      with: line.with,
      moved: Math.round(moved * 100) / 100,
      evidence: 'interpretation' as const,
      dataset: line.wall.dataset,
      source: line.wall.sources[0],
      // The survey row that found the pair touching, and how well that is established.
      survey: line.wall.survey,
      touching: line.wall.touching,
    }
  })
  return { ring, shared }
}
/** The end of a street face, set on the parcel line when the building shares a wall there. */
export function meetAt(f: Front, station: number, wall: number) {
  for (const line of parcelLines(f)) {
    const at = line.at(f.side * wall)
    if (Math.abs(at - station) <= reach) return at
  }
  return station
}
/**
 * The solid walls to extrude: the outline, less any canopy the city traced with it.
 * With `meet`, shared walls stand on the parcel line.
 */
export function walls(f: Front, meet = false): XY[] {
  if (f.solid) return f.solid.map(([s, offset]) => [s, f.side * offset])
  const ring = (meet ? met(f).ring : measured(f)).map(([s, d]): XY => (f.clip && f.side * d < f.clip ? [s, f.side * f.clip] : [s, d]))
  return ring.filter(([s, d], i) => {
    const [u, v] = ring[(i + ring.length - 1) % ring.length]
    return Math.hypot(s - u, d - v) > 0.05
  })
}
export const isFront = (way: number) => !!frontOfWay(way)
/** Where a camera should look to face a building, and how tall it is. */
export function facing(way: number) {
  const f = frontOfWay(way)
  if (!f) return
  const faces = f.looks.at(-1)!.faces
  const main = faces.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a))
  return {
    station: (main.from + main.to) / 2,
    side: f.side,
    d: main.wall,
    height: f.wall?.height ?? latestHeight(f.building)?.edge ?? 4,
    building: f.building,
  }
}
