// The planting beds along the fronts of houses. Few houses here meet the lawn in a bare line: most have a strip of
// shrubs along the street side, most of them of one kind and a few of a second, grown together over their mulch. No
// survey shows which, under the eaves and the trees, so this records nothing: it is dressing, estimated, like the cars
// in the drives (parked.mjs). What it keeps true is what is known: no bed lies on paving, in a pool, against another
// building, or across a door or a garage.
import { chance, filed, inside } from './parked.mjs'
import { ofPair, pairOf } from './bedded.mjs'

/** Which houses have beds, by what they are. */
const homes = new Set(['house', 'duplex', 'townhouse', 'apartments', 'condo'])
/** How near two shrubs in a row stand, as a share of their two reaches: their leaves mingle. */
const touching = 0.87
/**
 * Everything in decimetres. `houses` are { ring, use, front, drive, path, key }, `paved` and `pools` rings, `others` every
 * building's ring, `trees` rows of east, south, height, radius, `lawn` says whether a place is taken by something else.
 * Returns the strips of mulch, eight figures each (four corners), and the shrubs in them, five figures each: east,
 * south, height, radius and kind.
 */
export function planted({ houses, paved, others, trees, kept = [] }) {
  const near = { paved: filed(paved, (r) => r), others: filed(others, (r) => r), kept: filed(kept, (r) => r) }
  const cells = new Map()
  for (const t of trees) if (t[2] < 60) cells.set(Math.floor(t[0] / 50) + ':' + Math.floor(t[1] / 50), [...(cells.get(Math.floor(t[0] / 50) + ':' + Math.floor(t[1] / 50)) ?? []), t])
  const grown = (x, z, r) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cells.get(Math.floor(x / 50) + i + ':' + (Math.floor(z / 50) + j)) ?? []) if (Math.hypot(t[0] - x, t[1] - z) < t[3] + r) return true
    return false
  }
  const strips = [],
    shrubs = []
  for (const { ring, use, front, drive, path } of houses) {
    if (!homes.has(use) || front === undefined) continue
    const way = Math.sign(ring.reduce((n, _, i) => (i % 2 ? n : n + ring[i] * ring[(i + 3) % ring.length] - ring[(i + 2) % ring.length] * ring[i + 1]), 0)) || 1
    const [x0, z0] = ring
    const [fx, fz] = [Math.sin((front * Math.PI) / 180), -Math.cos((front * Math.PI) / 180)]
    // One house keeps one manner: how large its shrubs grow, and its beds as deep as they need, with a hand of mulch before them.
    const wide = 5.5 + 1.2 * chance(x0, z0, 23),
      pair = pairOf(chance(x0, z0, 46), chance(x0, z0, 47)),
      tall = 6 + 5 * chance(x0, z0, 22),
      deep = wide * 1.85 + 2.5
    if (chance(x0, z0, 24) < 0.14) continue
    for (let i = 0; i < ring.length; i += 2) {
      const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[(i + 2) % ring.length], ring[(i + 3) % ring.length]]
      const long = Math.hypot(bx - ax, bz - az)
      if (long < 24) continue
      const [ux, uz] = [(bx - ax) / long, (bz - az) / long]
      const [ox, oz] = [uz * way, -ux * way]
      const facing = ox * fx + oz * fz
      if (chance(ax, az, 25) > (facing > 0.7 ? 0.88 : facing > -0.4 ? 0.28 : 0.07)) continue
      const at = (m, off) => [ax + ux * m + ox * off, az + uz * m + oz * off]
      const free = (m) => {
        // Where no walk is seen to reach the door, the middle of the front is left open for it.
        if (facing > 0.7 && !path && Math.abs(m / long - 0.5) < Math.max(0.1, 12 / long)) return false
        for (const off of [3, deep]) {
          const [x, z] = at(m, off)
          if (drive && Math.hypot(x - drive[0], z - drive[1]) < 30) return false
          if (path && Math.hypot(x - path[0], z - path[1]) < 15) return false
          if (near.paved(x, z).some((r) => inside(r, x, z)) || near.others(x, z).some((r) => inside(r, x, z)) || near.kept(x, z).some((r) => inside(r, x, z))) return false
        }
        return true
      }
      let from
      for (let m = 3; m <= long; m += 3) {
        const on = m + 3 <= long && free(m)
        if (on) {
          from ??= m
          continue
        }
        const to = m - 3
        if (from !== undefined && to - from >= 15) {
          // From under the eave out onto the lawn.
          strips.push([at(from, -5), at(to, -5), at(to - 2, deep), at(from + 2, deep)].flat().map(Math.round))
          // Runs of three to six of one kind, grown together; now and then a small plant is missing between two runs.
          let left = 0,
            run = [0, 0, 0],
            before = 0
          for (let m = from + 3, k = 0; m < to - 2; k++) {
            if (!left--) {
              const n = (i) => chance(ax + m, az + k, i)
              left = 2 + Math.floor(n(26) * 4)
              run = [wide * (0.84 + 0.32 * n(27)), tall * (0.75 + 0.5 * n(28)), ofPair(pair, n(29))]
              if (k && n(30) < 0.14) m += run[0] * 0.6
            }
            const size = Math.min(run[0] * (0.92 + 0.16 * chance(ax + m, az + k, 31)), (to - from) / 2)
            m += before ? size * touching : size * 0.6
            before = size
            if (m > to - size * 0.6) break
            const [x, z] = at(m, size * 0.95)
            // None is planted where the survey found one.
            if (!grown(x, z, 2)) shrubs.push([x, z, run[1] * (0.9 + 0.2 * chance(x, z, 27)), size, run[2]].map(Math.round))
            m += size * touching
          }
        }
        from = undefined
      }
    }
  }
  return { strips, shrubs }
}
