import { local, type Point } from '../geo'
import { building, existence, latestHeight, partyWallsOf, present, yearOf, type EvidenceClass, type PartyWall } from '../../content/village'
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
  /** The earliest dated evidence that the pair touches, and what it is. */
  since: string
  seenBy: PartyWall['seenBy']
}

/** The first year a shared wall may be drawn closed: the year of its earliest dated evidence. */
export const closedFrom = (w: PartyWall) => yearOf(w.since)!
/**
 * The parcel lines this building shares with a neighbour in a given year. A line counts from the
 * year the pair was first seen touching, and only while both buildings stand.
 */
function parcelLines(f: Front, year: number) {
  const standing = (id: string) => existence(id, year).status === 'standing'
  const dated = partyWallsOf(f.building).filter((w) => closedFrom(w) <= year && standing(w.a) && standing(w.b))
  return dated.map((w) => {
    const [[s1, d1], [s2, d2]] = w.line.map((p) => street(...local(p as Point)) as XY)
    // The station of the parcel line at a given offset from the centreline.
    const at = (d: number) => (Math.abs(d2 - d1) < 0.01 ? (s1 + s2) / 2 : s1 + ((s2 - s1) * (d - d1)) / (d2 - d1))
    return { with: w.a === f.building ? w.b : w.a, at, wall: w }
  })
}
/**
 * The city outline with each shared wall set on the parcel line, so that neighbours touch.
 * The outline is measured; the moved edges are an interpretation. A wall is moved only from the
 * year its own evidence starts: no wall is closed in a year before the pair was seen touching.
 */
export function met(f: Front, year = present): { ring: XY[]; shared: Shared[] } {
  const ring = measured(f).map(([s, d]): XY => [s, d])
  const shared = parcelLines(f, year).map((line) => {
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
      since: line.wall.since,
      seenBy: line.wall.seenBy,
    }
  })
  return { ring, shared }
}
/** The end of a street face, set on the parcel line when the building shares a wall there. */
export function meetAt(f: Front, station: number, wall: number, year = present) {
  for (const line of parcelLines(f, year)) {
    const at = line.at(f.side * wall)
    if (Math.abs(at - station) <= reach) return at
  }
  return station
}
/**
 * The solid walls to extrude: the outline, less any canopy the city traced with it.
 * Given a year, the shared walls that are dated to it stand on the parcel line. With none, the
 * outline is the city's, as recorded.
 */
export function walls(f: Front, year?: number): XY[] {
  if (f.solid) return f.solid.map(([s, offset]) => [s, f.side * offset])
  const ring = (year === undefined ? measured(f) : met(f, year).ring).map(([s, d]): XY => (f.clip && f.side * d < f.clip ? [s, f.side * f.clip] : [s, d]))
  return ring.filter(([s, d], i) => {
    const [u, v] = ring[(i + ring.length - 1) % ring.length]
    return Math.hypot(s - u, d - v) > 0.05
  })
}
export const isFront = (way: number) => !!frontOfWay(way)
/** The flat roofs of the Village's shops as they are drawn, near and far. */
export const deckTone = '#bcbab0'
/** The one front of the present day that stands under a tile roof (today.ts), and its tiles. */
const tiled: Record<string, string> = { 'bld-0033': '#a85a40' }
/** The tones a front is drawn in from too far off for its model: its own roof and its own walls. */
export function farTones(way: number) {
  const f = frontOfWay(way)
  return f && { roof: tiled[f.building] ?? deckTone, wall: f.looks.at(-1)!.paint }
}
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
/**
 * The lot of an earlier building whose form is not recorded: a plain rectangle along the street,
 * set a metre inside today's outline, so that today's shape is never shown before it was built.
 */
export function lotBlock(ring: XY[]): XY[] {
  const s = ring.map(([a]) => a),
    d = ring.map(([, b]) => b)
  const inset = (lo: number, hi: number) => Math.min(1, (hi - lo) / 4)
  const [s0, s1, d0, d1] = [Math.min(...s), Math.max(...s), Math.min(...d), Math.max(...d)]
  const a = inset(s0, s1),
    b = inset(d0, d1)
  return [
    [s0 + a, d0 + b],
    [s1 - a, d0 + b],
    [s1 - a, d1 - b],
    [s0 + a, d1 - b],
  ]
}
