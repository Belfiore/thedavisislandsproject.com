// Where things lie on the ground, in whole decimetres: whether a place is in an outline, and which outlines lie near it.
// The cars that this file once stood in the drives by rule are now those the lidar found there (scripts/scene/lots.py).
export const inside = (ring, x, z) => {
  let odd = false
  for (let a = 0, b = ring.length - 2; a < ring.length; b = a, a += 2) if (ring[a + 1] > z !== ring[b + 1] > z && x < ((ring[b] - ring[a]) * (z - ring[a + 1])) / (ring[b + 1] - ring[a + 1]) + ring[a]) odd = !odd
  return odd
}
export const box = (ring) => ring.reduce(([a, b, c, d], v, i) => (i % 2 ? [a, Math.min(b, v), c, Math.max(d, v)] : [Math.min(a, v), b, Math.max(c, v), d]), [Infinity, Infinity, -Infinity, -Infinity])
/** A figure from 0 to 1 fixed by a place, so that every build comes out the same. */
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
