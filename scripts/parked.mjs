// Where a car stands in a driveway today. Which driveway has a car in it changes by the hour, so
// this records nothing: it is dressing, like the boats at the docks. What it keeps true is the
// size of things. A car stands whole on its own paving, clear of the house, the sidewalk, the street,
// the trunks, hedges and fences and of any other car, and lies along the drive.
export const inside = (ring, x, z) => {
  let odd = false
  for (let a = 0, b = ring.length - 2; a < ring.length; b = a, a += 2) if (ring[a + 1] > z !== ring[b + 1] > z && x < ((ring[b] - ring[a]) * (z - ring[a + 1])) / (ring[b + 1] - ring[a + 1]) + ring[a]) odd = !odd
  return odd
}
export const box = (ring) => ring.reduce(([a, b, c, d], v, i) => (i % 2 ? [a, Math.min(b, v), c, Math.max(d, v)] : [Math.min(a, v), b, Math.max(c, v), d]), [Infinity, Infinity, -Infinity, -Infinity])
/** How far a place is from a line of [x, z] pairs run together. */
const away = (line, x, z, closed = false) => {
  let least = Infinity
  for (let i = 0; i + (closed ? 0 : 3) < line.length; i += 2) {
    const [ax, az, bx, bz] = [line[i], line[i + 1], line[(i + 2) % line.length], line[(i + 3) % line.length]]
    const [dx, dz] = [bx - ax, bz - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return least
}
/** A figure from 0 to 1 fixed by a place, so that every build stands the same cars. */
export const chance = (x, z, n) => {
  let h = (Math.imul(Math.round(x), 374761393) ^ Math.imul(Math.round(z), 668265263) ^ Math.imul(n + 1, 2246822519)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Shapes filed by the 20 m squares they reach into. */
export const filed = (shapes, of) => {
  const cells = new Map()
  for (const shape of shapes) {
    const [x0, z0, x1, z1] = box(of(shape))
    for (let i = Math.floor(x0 / 200); i <= Math.floor(x1 / 200); i++) for (let j = Math.floor(z0 / 200); j <= Math.floor(z1 / 200); j++) cells.set(i + ':' + j, [...(cells.get(i + ':' + j) ?? []), shape])
  }
  return (x, z) => cells.get(Math.floor(x / 200) + ':' + Math.floor(z / 200)) ?? []
}
const half = [24.5, 10.3]
/** Everything in decimetres: driveways as rings, houses as rings, sidewalks with their width, curbs as lines, `beds` the rings of what lies inside a drive and is not paved with it, `solid` what else stands in the way, as [east, south, radius], and `there` the cars that stand already, five figures each. Five figures a car: east, south, the bearing its nose points, its make of body and its paint. */
export function parked({ drives, houses, walks, kerbs, beds = [], solid = [], there = [], sort = 9 }) {
  const near = { bed: filed(beds, (r) => r), house: filed(houses, (r) => r), walk: filed(walks, (w) => w.p), kerb: filed(kerbs, (k) => k), solid: filed(solid, ([x, z, r]) => [x - r - 25, z - r - 25, x + r + 25, z + r + 25]) }
  const out = []
  /** Every car so far, whichever drive it stands in: two pieces of paving can lie one over the other. */
  const all = Array.from({ length: there.length / 5 }, (_, i) => ({ x: there[i * 5], z: there[i * 5 + 1], way: ((there[i * 5 + 2] - 90) * Math.PI) / 180 }))
  for (const drive of drives) {
    const [x0, z0, x1, z1] = box(drive)
    if ((x1 - x0) * (z1 - z0) < 1500) continue
    const seed = [x0 + x1, z0 + z1]
    // Two drives in five stand empty; one in four holds two cars.
    const luck = chance(...seed, 1)
    const wanted = luck < 0.4 ? 0 : luck < 0.75 ? 1 : 2
    if (!wanted) continue
    // The ways a car may lie: along the drive's longer sides.
    const sides = []
    for (let i = 0; i < drive.length; i += 2) {
      const [dx, dz] = [drive[(i + 2) % drive.length] - drive[i], drive[(i + 3) % drive.length] - drive[i + 1]]
      const long = Math.hypot(dx, dz)
      if (long > 25) sides.push([long, Math.atan2(dz, dx)])
    }
    sides.sort((a, b) => b[0] - a[0])
    const ways = []
    for (const [, way] of sides) if (ways.length < 3 && ways.every((w) => Math.abs(Math.sin(w - way)) > 0.2)) ways.push(way)
    const spots = []
    for (const [rank, way] of ways.entries()) {
      const [c, s] = [Math.cos(way), Math.sin(way)]
      for (let x = x0 + 10; x < x1; x += 5)
        for (let z = z0 + 10; z < z1; z += 5) {
          let fits = true
          // Its four corners and the middle of each side, on the paving, off the walk and out of the house.
          for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
            const [px, pz] = [x + u * half[0] * c - v * half[1] * s, z + u * half[0] * s + v * half[1] * c]
            if (!inside(drive, px, pz) || near.bed(px, pz).some((r) => inside(r, px, pz)) || near.house(px, pz).some((r) => inside(r, px, pz) || away(r, px, pz, true) < 6) || near.walk(px, pz).some((w) => away(w.p, px, pz) < w.w / 2 + 2)) {
              fits = false
              break
            }
          }
          if (!fits) continue
          if (near.solid(x, z).some(([sx, sz, r]) => Math.abs((sx - x) * c + (sz - z) * s) < half[0] + r && Math.abs((sz - z) * c - (sx - x) * s) < half[1] + r)) continue
          const curb = near.kerb(x, z).reduce((n, k) => Math.min(n, away(k, x, z)), 200)
          if (curb < 28) continue
          // Best well up the drive, along its longer side, in its middle.
          spots.push({ x, z, way, score: Math.min(curb, 200) / 200 - rank * 0.4 + Math.min(away(drive, x, z, true), 16) / 32 + chance(x, z, 2) * 0.12 })
        }
    }
    spots.sort((a, b) => b.score - a.score)
    const stood = []
    for (const spot of spots) {
      if (stood.length >= wanted) break
      const clear = all.every((o) => {
        const [dx, dz] = [spot.x - o.x, spot.z - o.z]
        const [along, across] = [Math.abs(dx * Math.cos(o.way) + dz * Math.sin(o.way)), Math.abs(-dx * Math.sin(o.way) + dz * Math.cos(o.way))]
        return Math.abs(Math.sin(o.way - spot.way)) < 0.2 ? along > 56 || across > 27 : Math.hypot(dx, dz) > 55
      })
      if (!clear) continue
      stood.push(spot)
      all.push(spot)
    }
    for (const { x, z, way } of stood) {
      // Most are driven in nose first: the nose points from the street.
      const [c, s] = [Math.cos(way), Math.sin(way)]
      const far = (k) => near.kerb(x, z).reduce((n, line) => Math.min(n, away(line, x + c * k, z + s * k)), 999)
      const nose = far(40) >= far(-40) === chance(x, z, 3) < 0.85 ? way : way + Math.PI
      const bearing = ((Math.atan2(Math.cos(nose), -Math.sin(nose)) * 180) / Math.PI + 360) % 360
      const body = chance(x, z, 4)
      out.push(Math.round(x), Math.round(z), Math.round(bearing), body < 0.36 ? 0 : body < 0.82 ? 1 : 2, Math.floor(chance(x, z, 5) * sort * 11.1))
    }
  }
  return out
}
