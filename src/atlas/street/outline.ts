import { local, type Point } from '../geo'
import { building, latestHeight } from '../../content/village'
import { street } from './route'
import { frontOfWay, type Front } from './record'

export type XY = [number, number]
/** The measured city outline in street coordinates: station south, offset toward the odd side. */
export function measured(f: Front): XY[] {
  const ring = building(f.building)!.outline.ring.map((p) => street(...local(p as Point)) as XY)
  return ring.slice(0, -1)
}
/** The solid walls to extrude: the outline, less any canopy the city traced with it. */
export function walls(f: Front): XY[] {
  if (f.solid) return f.solid.map(([s, offset]) => [s, f.side * offset])
  const ring = measured(f).map(([s, d]): XY => (f.clip && f.side * d < f.clip ? [s, f.side * f.clip] : [s, d]))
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
