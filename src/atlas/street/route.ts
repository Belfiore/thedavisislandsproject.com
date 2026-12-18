import { local, type Point } from '../geo'

// Station in metres south along the boulevard. Offset positive toward the odd side.
export const north: Point = [-82.45390082429645, 27.927589028218136]
export const south: Point = [-82.45237269881456, 27.92477859285446]
const [x, z] = local(north)
const [endX, endZ] = local(south)
export const length = Math.hypot(endX - x, endZ - z)
const sin = (endX - x) / length,
  cos = (endZ - z) / length
/** The stations of the three brick crossings: the two ends of the Village blocks and Biscayne Avenue. */
export const crossings = [0, 174.2, length]
export type V = [number, number, number]
export function world(s: number, d: number, h = 0): V {
  return [x + sin * s + cos * d, 0.76 + h, z + cos * s - sin * d]
}
export function street(east: number, south: number) {
  return [(east - x) * sin + (south - z) * cos, (east - x) * cos - (south - z) * sin]
}
