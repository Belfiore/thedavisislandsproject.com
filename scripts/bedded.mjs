// The shrubs in the beds that were traced by hand (data/scene/grounds-by-hand-2026.json). The photograph shows that a
// bed is planted and about how high, and not each plant, so where one stands is dressing. It is planted as gardens here
// are: one kind for the most of a bed and a few plants of a second together in it, each as wide as 0.8 to 1.5 m and touching its
// neighbors, with the mulch showing as a rim. None stands under a wall, nor where the lidar found a shrub or a trunk.
import { box, chance, inside } from './parked.mjs'

/**
 * Decimetres: how high the shrubs of a bed grow, from and to, and how far each reaches to a side, from and to. Then how far they
 * stand from each other beside shrubs that touch, and their kind where they are of one: loose grasses, and rows of small plants with the mulch open between them.
 */
const manners = { low: [4, 7, 4.4, 6.2], mixed: [6, 12, 5.4, 7.6], tall: [9, 17, 6.2, 8.4], grasses: [4, 8, 4.2, 5.8, 1.12, 6], sparse: [4, 5, 3, 3.8, 1.55, 6] }
/** How many kinds of shrub there are: each has its green in src/atlas/yards.ts. A few are planted often, the rest here and there, and the last, a loose olive grass, only where it was seen. */
export const kinds = 7
export const kindOf = (n) => [0, 0, 1, 1, 2, 0, 3, 1, 2, 4, 0, 5][Math.floor(n * 12)]
/**
 * The two kinds one bed or one garden is planted with, most of it with the first: a mass of one green with a little of another
 * in it. With a third and a fourth kind a bed looked from above like confetti.
 */
export const pairOf = (n, m) => [kindOf(n), kindOf(m)]
/** Which of the two a run or a patch is, by a chance. */
export const ofPair = ([most, some], n) => (n < 0.7 ? most : some)
/** How near two shrubs that touch may stand, as a share of their two reaches: their leaves mingle. */
export const close = 0.81
/** The side of the patches that are of one kind, in decimetres. */
const patch = 36
/** How far a place is from an outline. */
const edge = (r, x, z) => {
  let least = Infinity
  for (let i = 0; i < r.length; i += 2) {
    const [ax, az, dx, dz] = [r[i], r[i + 1], r[(i + 2) % r.length] - r[i], r[(i + 3) % r.length] - r[i + 1]]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return least
}
/** The patch a place falls in: the nearest of the middles that lie one to a square, each a little out of its place. */
const patchOf = (x, z) => {
  const [i, j] = [Math.floor(x / patch), Math.floor(z / patch)]
  let best = [Infinity]
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const far = Math.hypot((a + 0.2 + 0.6 * chance(a, b, 41)) * patch - x, (b + 0.2 + 0.6 * chance(a, b, 42)) * patch - z)
      if (far < best[0]) best = [far, a, b]
    }
  return best.slice(1)
}
/**
 * Everything in decimetres. `beds` are { r, h, plants }, `houses` rings, `trees` rows of east, south, height, radius: a low one where its
 * leaves are and a tall one where its trunk stands.
 * Returns five figures a shrub: east, south, height, radius and kind.
 */
export function bedded({ beds, houses, trees }) {
  const out = []
  for (const { r, h = [], plants } of beds) {
    const manner = manners[plants]
    if (!manner) continue
    const [low, high, slim, stout, apart = 1, only] = manner
    const [x0, z0, x1, z1] = box(r)
    const near = trees.filter((t) => t[0] > x0 - 40 && t[0] < x1 + 40 && t[1] > z0 - 40 && t[1] < z1 + 40)
    const walls = houses.filter((ring) => ring.some((v, i) => !(i % 2) && v > x0 - 300 && v < x1 + 300 && ring[i + 1] > z0 - 300 && ring[i + 1] < z1 + 300))
    const free = (x, z) => inside(r, x, z) && !h.some((hole) => inside(hole, x, z)) && !walls.some((ring) => inside(ring, x, z))
    // Under a tall crown the ground is planted too, but not where a trunk stands or a low shrub was read.
    const taken = (x, z, size) => near.some((t) => Math.hypot(t[0] - x, t[1] - z) < (t[2] < 25 ? t[3] * 0.8 + size * 0.7 : 6))
    // Every place a hand apart where one could stand, with the room there is round it, in an order that is no pattern.
    const places = []
    for (let x = x0 + 1; x < x1; x += 3)
      for (let z = z0 + 1; z < z1; z += 3) {
        const [px, pz] = [x + 2.4 * (chance(x, z, 31) - 0.5), z + 2.4 * (chance(x, z, 32) - 0.5)]
        if (free(px, pz)) places.push([px, pz, Math.min(...[r, ...h].map((one) => edge(one, px, pz))), chance(x, z, 33)])
      }
    places.sort((a, b) => a[3] - b[3])
    // A wide bed has larger plants than a strip along a wall. The large ones are set first, and smaller ones of the same kind between them.
    const roomy = Math.min(1, places.length / 900)
    const pair = pairOf(chance(r[0], r[1], 46), chance(r[0], r[1], 47))
    const stood = [],
      rows = []
    for (const part of [1, 0.72])
      for (const [x, z, room, n] of places) {
        const [a, b] = patchOf(x, z)
        const size = (slim + (stout - slim) * (0.25 * roomy + 0.75 * chance(a, b, 43))) * part * (0.9 + 0.2 * n)
        // The leaves reach the bed's edge and no farther, but for a strip no wider than the plant.
        const reach = Math.min(size, Math.max(room + 0.6, 3.8))
        if (reach < size * 0.7 && room > 3 && part === 1) continue
        if (room < 1.6 || taken(x, z, reach) || stood.some(([p, q, s]) => Math.hypot(p - x, q - z) < (s + reach) * close * apart)) continue
        stood.push([x, z, reach])
        const tall = (low + (high - low) * chance(a, b, 44)) * (0.88 + 0.24 * chance(x, z, 35)) * (part < 1 ? 0.85 : 1)
        rows.push([x, z, Math.max(low, Math.min(high, tall)), reach, only ?? ofPair(pair, chance(a, b, 45))].map(Math.round))
      }
    // A plant that touches no other, in the tip of a bed or beside a trunk, is a speck from above and is left out of a bed that has more.
    const alone = (a) => !rows.some((b) => a !== b && Math.hypot(a[0] - b[0], a[1] - b[1]) <= a[3] + b[3] + 1)
    out.push(...(apart > 1.2 || rows.length < 4 ? rows : rows.filter((a) => !alone(a))))
  }
  return out
}
