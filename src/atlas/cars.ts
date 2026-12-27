// The cars that stand in the driveways of today's map. They are dressing: which drive has a car
// in it changes by the hour (scripts/parked.mjs says where one fits). No make of car is drawn.
import { Color } from 'three'
import type { modeled } from './parked'

type P = [number, number, number]
export type Put = (a: P, b: P, c: P, hex: string) => void
/** Paint, and how many cars in a hundred wear it. */
const paints: [string, number][] = [
  ['#f0f0ec', 25],
  ['#c3c7ca', 16],
  ['#7d8286', 16],
  ['#2b2d30', 17],
  ['#3d5478', 8],
  ['#8e2f2a', 6],
  ['#cfc3a8', 4],
  ['#3c5648', 3],
  ['#5e6d7c', 5],
]
/** The paint of a car whose number is `n`, 0 to 99. */
export function paintOf(n: number) {
  let left = n
  for (const [hex, share] of paints) if ((left -= share) < 0) return hex
  return paints[0][0]
}
/** The same paint as light, for what is drawn with a color of its own (life/batch.ts): a car that goes by has the colors of those that stand. */
export const toneOf = (n: number) => new Color(paintOf(n)).toArray() as [number, number, number]
/** The shape of a body, as `modeled` (parked.ts) wants it. */
export type CarShape = Parameters<typeof modeled>[0]
/**
 * The bodies of the cars that go about today (life/models.ts): what is common on the roads now, in its ordinary size and no make of
 * it. Under each of the three sorts the plan of the streets knows are those that stand for it: a sedan and a hatchback, then a crossover,
 * a wagon, a large sport utility and a minivan, then a crew cab pickup with a short bed and an extended cab with a long one. All of them
 * are estimated: what a body measures is the usual size of its kind.
 */
export const roadCars: Record<'saloon' | 'tall' | 'pickup', CarShape[]> = {
  saloon: [
    {
      long: 4.7, wide: 1.84, wheel: 0.34, axles: [-1.42, 1.42],
      hull: [[-2.35, 0.6, 0.44, 0.76, 0.95, 0.5], [-2.27, 0.8, 0.34, 0.84, 1.05, 0.64], [-1.85, 0.9, 0.26, 0.88, 1.06, 0.7], [-1.1, 0.92, 0.21, 0.88, 1.02, 0.74], [0.9, 0.92, 0.21, 0.84, 0.97, 0.74], [1.55, 0.9, 0.23, 0.77, 0.89, 0.7], [2.05, 0.83, 0.26, 0.64, 0.77, 0.6], [2.27, 0.68, 0.3, 0.55, 0.67, 0.48], [2.35, 0.5, 0.34, 0.48, 0.57, 0.34]],
      cabin: { back: -2.0, roofBack: -0.92, roofFront: 0.02, front: 1.16, base: 0.97, roof: 1.45, wide: 0.79, narrow: 0.57, posts: [-0.4] },
    },
    {
      long: 4.25, wide: 1.79, wheel: 0.33, axles: [-1.28, 1.32],
      hull: [[-2.12, 0.66, 0.42, 0.8, 0.98, 0.56], [-2.05, 0.83, 0.33, 0.88, 1.04, 0.68], [-1.2, 0.895, 0.24, 0.9, 1.03, 0.73], [0.85, 0.895, 0.22, 0.87, 0.99, 0.73], [1.45, 0.87, 0.24, 0.8, 0.92, 0.68], [1.9, 0.79, 0.27, 0.67, 0.79, 0.56], [2.12, 0.55, 0.34, 0.54, 0.63, 0.38]],
      cabin: { back: -2.02, roofBack: -1.42, roofFront: 0.02, front: 1.1, base: 0.99, roof: 1.5, wide: 0.77, narrow: 0.58, posts: [-1.12, -0.32] },
    },
  ],
  tall: [
    {
      long: 4.65, wide: 1.88, wheel: 0.36, axles: [-1.36, 1.4],
      hull: [[-2.32, 0.7, 0.46, 0.86, 1.05, 0.58], [-2.24, 0.87, 0.36, 0.95, 1.11, 0.72], [-1.2, 0.94, 0.28, 0.97, 1.09, 0.78], [0.9, 0.94, 0.27, 0.94, 1.07, 0.78], [1.55, 0.92, 0.29, 0.88, 1.01, 0.74], [2.02, 0.85, 0.32, 0.78, 0.92, 0.65], [2.24, 0.7, 0.36, 0.67, 0.81, 0.52], [2.32, 0.54, 0.42, 0.6, 0.7, 0.4]],
      cabin: { back: -2.2, roofBack: -1.5, roofFront: 0.08, front: 1.14, base: 1.05, roof: 1.66, wide: 0.82, narrow: 0.6, posts: [-1.18, -0.3] },
    },
    {
      long: 4.8, wide: 1.95, wheel: 0.39, axles: [-1.4, 1.42],
      hull: [[-2.4, 0.8, 0.5, 0.92, 1.12, 0.7], [-2.32, 0.94, 0.4, 1.0, 1.17, 0.82], [-1.2, 0.975, 0.34, 1.02, 1.16, 0.84], [0.95, 0.975, 0.34, 1.0, 1.15, 0.84], [1.7, 0.96, 0.36, 0.96, 1.11, 0.8], [2.18, 0.9, 0.39, 0.87, 1.02, 0.72], [2.34, 0.78, 0.44, 0.77, 0.92, 0.6], [2.4, 0.66, 0.5, 0.7, 0.8, 0.5]],
      cabin: { back: -2.32, roofBack: -2.08, roofFront: 0.3, front: 1.06, base: 1.14, roof: 1.84, wide: 0.86, narrow: 0.68, posts: [-1.36, -0.32] },
    },
    {
      long: 4.75, wide: 1.86, wheel: 0.34, axles: [-1.4, 1.42],
      hull: [[-2.37, 0.7, 0.42, 0.78, 0.98, 0.58], [-2.28, 0.86, 0.32, 0.88, 1.04, 0.72], [-1.2, 0.93, 0.24, 0.9, 1.02, 0.76], [0.9, 0.93, 0.23, 0.87, 0.99, 0.76], [1.6, 0.9, 0.25, 0.8, 0.92, 0.72], [2.1, 0.82, 0.28, 0.68, 0.81, 0.62], [2.37, 0.56, 0.36, 0.54, 0.64, 0.4]],
      cabin: { back: -2.24, roofBack: -1.76, roofFront: 0.05, front: 1.14, base: 0.99, roof: 1.52, wide: 0.8, narrow: 0.6, posts: [-1.3, -0.34] },
    },
    {
      long: 4.8, wide: 1.94, wheel: 0.34, axles: [-1.42, 1.5],
      hull: [[-2.4, 0.78, 0.4, 0.86, 1.05, 0.68], [-2.32, 0.92, 0.31, 0.94, 1.08, 0.8], [-1.2, 0.965, 0.25, 0.95, 1.06, 0.83], [1.2, 0.965, 0.25, 0.92, 1.04, 0.83], [1.75, 0.94, 0.27, 0.85, 0.97, 0.78], [2.14, 0.86, 0.3, 0.74, 0.86, 0.66], [2.4, 0.6, 0.36, 0.58, 0.68, 0.44]],
      cabin: { back: -2.34, roofBack: -2.02, roofFront: 0.52, front: 1.66, base: 1.03, roof: 1.75, wide: 0.86, narrow: 0.67, posts: [-1.3, -0.1] },
    },
  ],
  pickup: [
    {
      long: 5.6, wide: 1.98, wheel: 0.41, axles: [-1.72, 1.84],
      hull: [[-2.8, 0.9, 0.58, 0.98, 1.24, 0.88], [-2.74, 0.97, 0.5, 1.03, 1.27, 0.93], [-0.9, 0.99, 0.42, 1.05, 1.27, 0.93], [1.45, 0.99, 0.42, 1.05, 1.22, 0.86], [2.3, 0.98, 0.43, 1.02, 1.18, 0.82], [2.66, 0.93, 0.46, 0.93, 1.09, 0.76], [2.8, 0.82, 0.52, 0.82, 0.96, 0.66]],
      cabin: { back: -1.06, roofBack: -0.86, roofFront: 0.76, front: 1.52, base: 1.2, roof: 1.9, wide: 0.88, narrow: 0.7, posts: [0.16] },
      bed: [-2.66, -1.14, 0.82],
    },
    {
      long: 5.6, wide: 1.92, wheel: 0.39, axles: [-1.7, 1.8],
      hull: [[-2.8, 0.88, 0.54, 0.92, 1.14, 0.84], [-2.73, 0.945, 0.46, 0.97, 1.16, 0.9], [-0.4, 0.96, 0.38, 0.99, 1.16, 0.9], [1.5, 0.96, 0.38, 0.98, 1.12, 0.83], [2.3, 0.94, 0.4, 0.93, 1.07, 0.78], [2.64, 0.88, 0.43, 0.84, 0.98, 0.7], [2.8, 0.74, 0.48, 0.72, 0.84, 0.58]],
      cabin: { back: -0.58, roofBack: -0.42, roofFront: 0.72, front: 1.5, base: 1.1, roof: 1.76, wide: 0.86, narrow: 0.68, posts: [0.02] },
      bed: [-2.64, -0.66, 0.79],
    },
  ],
}
const pane = '#232d34',
  tyre = '#1f2224',
  rim = '#a9adaf',
  lens = '#e8ebe6',
  red = '#a02a22',
  sill = '#3a3d40'
/** A section across the car at one place along it: half its width low and high, and its heights. */
type Rib = [x: number, foot: number, top: number, low: number, high: number]
const bodies: { long: number; hull: Rib[]; cabin: [back: number, roofBack: number, roofFront: number, front: number, base: number, roof: number, wide: number, narrow: number]; bed?: boolean }[] = [
  // A saloon, a taller wagon, and a pickup.
  { long: 4.7, hull: [[-2.35, 0.78, 0.74, 0.42, 0.84], [-2.2, 0.88, 0.84, 0.3, 0.98], [-1.2, 0.9, 0.85, 0.24, 0.99], [0.75, 0.9, 0.85, 0.24, 0.95], [2, 0.88, 0.8, 0.28, 0.78], [2.35, 0.74, 0.66, 0.36, 0.62]], cabin: [-1.75, -1.05, 0.25, 1.05, 0.95, 1.44, 0.83, 0.66] },
  { long: 4.8, hull: [[-2.4, 0.84, 0.82, 0.44, 1.0], [-2.3, 0.92, 0.88, 0.32, 1.08], [-1.2, 0.94, 0.89, 0.28, 1.08], [0.9, 0.94, 0.89, 0.28, 1.05], [2.1, 0.92, 0.85, 0.32, 0.96], [2.4, 0.8, 0.74, 0.42, 0.78]], cabin: [-2.28, -1.95, 0.35, 1.1, 1.05, 1.72, 0.87, 0.72] },
  { long: 5.6, hull: [[-2.8, 0.92, 0.92, 0.5, 1.08], [-2.7, 0.96, 0.95, 0.4, 1.12], [-0.6, 0.97, 0.95, 0.36, 1.12], [1.2, 0.97, 0.93, 0.36, 1.12], [2.5, 0.95, 0.88, 0.38, 1.06], [2.8, 0.84, 0.8, 0.46, 0.86]], cabin: [-0.62, -0.5, 0.75, 1.4, 1.1, 1.82, 0.9, 0.74], bed: true },
]
/** Stands one car: its nose along `bearing`, on ground at `floor`. */
export function standCar(put: Put, x: number, z: number, floor: number, bearing: number, body: number, hex: string) {
  const { hull, cabin, bed } = bodies[body] ?? bodies[0]
  const turn = (bearing * Math.PI) / 180
  const [c, s] = [Math.sin(turn), -Math.cos(turn)]
  const at = (u: number, h: number, v: number): P => [x + u * c - v * s, floor + h, z + u * s + v * c]
  const quad = (a: P, b: P, d: P, e: P, color: string) => {
    put(a, b, d, color)
    put(a, d, e, color)
  }
  const shade = (k: number) => '#' + new Color(hex).multiplyScalar(k).getHexString()
  const flank = shade(0.92)
  for (let i = 0; i + 1 < hull.length; i++) {
    const [[x0, f0, t0, l0, h0], [x1, f1, t1, l1, h1]] = [hull[i], hull[i + 1]]
    quad(at(x0, h0, -t0), at(x0, h0, t0), at(x1, h1, t1), at(x1, h1, -t1), hex)
    for (const side of [1, -1]) {
      const [a, b, d, e] = [at(x0, l0, f0 * side), at(x1, l1, f1 * side), at(x1, h1, t1 * side), at(x0, h0, t0 * side)]
      if (side > 0) quad(a, b, d, e, flank)
      else quad(e, d, b, a, flank)
    }
  }
  const [tail, nose] = [hull[0], hull[hull.length - 1]]
  quad(at(tail[0], tail[3], -tail[1]), at(tail[0], tail[3], tail[1]), at(tail[0], tail[4], tail[2]), at(tail[0], tail[4], -tail[2]), flank)
  quad(at(nose[0], nose[3], nose[1]), at(nose[0], nose[3], -nose[1]), at(nose[0], nose[4], -nose[2]), at(nose[0], nose[4], nose[2]), sill)
  for (const side of [1, -1]) {
    // Lamps at the corners, and the wheels standing a little proud of the sills.
    const n = hull[hull.length - 2]
    const front = [at(nose[0] + 0.01, nose[4] - 0.16, nose[2] * side), at(nose[0] + 0.01, nose[4] - 0.16, nose[2] * 0.5 * side), at((nose[0] + n[0]) / 2, (nose[4] + n[4]) / 2 + 0.012, n[2] * 0.62 * side), at((nose[0] + n[0]) / 2, (nose[4] + n[4]) / 2 + 0.012, n[2] * 0.97 * side)]
    const rear = [at(tail[0] - 0.01, tail[4] - 0.24, tail[2] * side), at(tail[0] - 0.01, tail[4] - 0.24, tail[2] * 0.55 * side), at(tail[0] - 0.01, tail[4] - 0.06, tail[2] * 0.55 * side), at(tail[0] - 0.01, tail[4] - 0.06, tail[2] * side)]
    quad(front[0], front[1], front[2], front[3], lens)
    quad(rear[0], rear[1], rear[2], rear[3], red)
    for (const u of [hull[1][0] + 0.75, hull[hull.length - 1][0] - 0.88]) {
      const [rad, out] = [body === 0 ? 0.33 : 0.38, (hull[2][1] + 0.015) * side]
      for (let k = 0; k < 8; k++) {
        const [p, q] = [(k * Math.PI) / 4, ((k + 1) * Math.PI) / 4]
        const ring = (r2: number, t: number, o: number) => at(u + r2 * Math.cos(t), rad + r2 * Math.sin(t), o)
        put(at(u, rad, out), ring(rad, side > 0 ? p : q, out), ring(rad, side > 0 ? q : p, out), tyre)
        put(at(u, rad, out + 0.012 * side), ring(rad * 0.6, side > 0 ? p : q, out + 0.012 * side), ring(rad * 0.6, side > 0 ? q : p, out + 0.012 * side), rim)
      }
    }
  }
  const [back, roofBack, roofFront, front, base, roof, wide, narrow] = cabin
  quad(at(roofBack, roof, -narrow), at(roofBack, roof, narrow), at(roofFront, roof, narrow), at(roofFront, roof, -narrow), hex)
  quad(at(front, base, wide), at(front, base, -wide), at(roofFront, roof, -narrow), at(roofFront, roof, narrow), pane)
  quad(at(back, base, -wide), at(back, base, wide), at(roofBack, roof, narrow), at(roofBack, roof, -narrow), pane)
  for (const side of [1, -1]) {
    const face = (u0: number, u1: number, k0: number, k1: number, color: string, proud = 0) => {
      const low = (u: number, k: number): P => at(u + (u > 0 ? roofFront - front : roofBack - back) * k * (Math.abs(u) / Math.max(Math.abs(u > 0 ? front : back), 0.1)), base + (roof - base) * k, (wide + (narrow - wide) * k + proud) * side)
      const q = [low(u0, k0), low(u1, k0), low(u1, k1), low(u0, k1)]
      if (side > 0) quad(q[0], q[1], q[2], q[3], color)
      else quad(q[3], q[2], q[1], q[0], color)
    }
    face(back, front, 0, 1, hex)
    // The side windows, with the post between them.
    const mid = (back + front) / 2 + (body === 2 ? 0.1 : 0.05)
    face(back + 0.18, mid - 0.05, 0.08, 0.86, pane, 0.006)
    face(mid + 0.05, front - 0.16, 0.08, 0.86, pane, 0.006)
  }
  if (bed) quad(at(-2.66, 1.125, -0.8), at(-2.66, 1.125, 0.8), at(-0.72, 1.125, 0.8), at(-0.72, 1.125, -0.8), '#34373a')
}
