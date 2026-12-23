// The shrubs in the beds that were traced by hand (data/scene/grounds-by-hand-2026.json). The photograph shows that a
// bed is planted and about how high, and not each plant, so where one stands is dressing: a shrub every metre or so, no
// two in a row, none under a wall, and none where the lidar found a shrub or a trunk of its own.
import { box, chance, inside } from './parked.mjs'

/** Decimetres: how high the shrubs of a bed grow, from and to, and how far apart they stand. */
const manners = { low: [4, 7, 10], mixed: [5, 10, 11], tall: [8, 11, 12] }
/** Twice the area of a flat ring. */
const twice = (r) => r.reduce((n, _, i) => (i % 2 ? n : n + r[i] * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)
/**
 * Everything in decimetres. `beds` are { r, h, plants }, `houses` rings, `trees` rows of east, south, height, radius.
 * Returns four figures a shrub: east, south, height and radius.
 */
export function bedded({ beds, houses, trees }) {
  const out = []
  for (const { r, h = [], plants } of beds) {
    const manner = manners[plants]
    if (!manner) continue
    const [low, high, close] = manner
    // A wide bed is planted more thinly than a strip along a wall: half as far apart again at two hundred square metres.
    const gap = close * (1 + 0.5 * Math.min(1, Math.abs(twice(r)) / 40000))
    const [x0, z0, x1, z1] = box(r)
    const near = trees.filter((t) => t[0] > x0 - 40 && t[0] < x1 + 40 && t[1] > z0 - 40 && t[1] < z1 + 40)
    const walls = houses.filter((ring) => ring.some((v, i) => !(i % 2) && v > x0 - 300 && v < x1 + 300 && ring[i + 1] > z0 - 300 && ring[i + 1] < z1 + 300))
    const free = (x, z) => inside(r, x, z) && !h.some((hole) => inside(hole, x, z)) && !walls.some((ring) => inside(ring, x, z))
    // Under a tall crown the ground is planted too, but not where a trunk stands or a low shrub was read.
    const taken = (x, z, size) => near.some((t) => Math.hypot(t[0] - x, t[1] - z) < (t[2] < 25 ? t[3] * 0.8 + size : 5))
    const stood = []
    // Rows a step apart, every other one moved by half a step, and each shrub shifted a little from its place.
    for (let j = 0, z = z0 + 2; z < z1; z += gap * 0.87, j++)
      for (let x = x0 + 2 + (j % 2) * gap * 0.5; x < x1; x += gap) {
        const [n, m] = [chance(x, z, 31), chance(x, z, 32)]
        const size = 3 + 2.4 * chance(x, z, 33)
        // A narrow strip has no middle to stand in: the nearest place to the grid's that lies in the bed is taken.
        const [px, pz] = [[x + (n - 0.5) * 5, z + (m - 0.5) * 5], [x, z], [x + 4, z], [x, z + 4], [x - 4, z], [x, z - 4]].find(([a, b]) => free(a, b)) ?? []
        if (px === undefined || chance(x, z, 34) < 0.12 || taken(px, pz, size)) continue
        if (stood.some(([a, b]) => Math.hypot(a - px, b - pz) < gap * 0.72)) continue
        stood.push([px, pz])
        out.push([px, pz, low + (high - low) * chance(x, z, 35), size].map(Math.round))
      }
  }
  return out
}
