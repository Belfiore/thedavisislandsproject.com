// Distances, bearings and the words for them, on the scene's own flat ground: metres east and north
// of [-82.458, 27.922]. Shared by the page, the script that compiles the tour, and its tests.
import type { Point } from './types'

const kx = 111320 * Math.cos((27.922 * Math.PI) / 180),
  ky = 110850
/** Metres east and north of the scene's origin, [-82.458, 27.922]. */
export const metres = ([lon, lat]: Point): [number, number] => [(lon + 82.458) * kx, (lat - 27.922) * ky]
export const lonlat = ([x, y]: readonly [number, number]): Point => [+(x / kx - 82.458).toFixed(7), +(y / ky + 27.922).toFixed(7)]
export const apart = (a: Point, b: Point) => {
  const [ax, ay] = metres(a),
    [bx, by] = metres(b)
  return Math.hypot(ax - bx, ay - by)
}
/** The compass bearing from one place to another, in degrees from north. */
export const bearing = (a: Point, b: Point) => {
  const [ax, ay] = metres(a),
    [bx, by] = metres(b)
  return ((Math.atan2(bx - ax, by - ay) * 180) / Math.PI + 360) % 360
}
/** How far to turn from one bearing to another: right is positive, left negative. */
export const turnFrom = (from: number, to: number) => ((to - from + 540) % 360) - 180
export const winds = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'] as const
export const windOf = (degrees: number) => winds[Math.round(degrees / 45) % 8]

export function within(p: Point, ring: readonly Point[]) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j]
    if (ay > p[1] !== by > p[1] && p[0] < ax + ((p[1] - ay) / (by - ay)) * (bx - ax)) hit = !hit
  }
  return hit
}
const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export const crosses = (a: Point, b: Point, c: Point, d: Point) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

/** Where something lies, for a person who faces `facing`: the words printed with a cue. */
export function whereabouts(facing: number, toward: number) {
  const turn = turnFrom(facing, toward),
    much = Math.abs(turn),
    hand = turn < 0 ? 'left' : 'right'
  if (much <= 20) return 'Straight ahead'
  if (much <= 65) return `Ahead, to the ${hand}`
  if (much <= 115) return `To your ${hand}`
  if (much <= 155) return `Behind you, to the ${hand}`
  return 'Behind you'
}
