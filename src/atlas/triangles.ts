import * as T from 'three'

// The cutting of a level sheet into triangles.

type XY = [number, number]

/** Twice the area of a triangle, by the way its corners go round. */
const turn = (a: XY, b: XY, c: XY) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
/** Whether `d` lies in the circle through three corners that go round with `turn` above nothing, and by more than the last digits of a number can say. */
function within(a: XY, b: XY, c: XY, d: XY) {
  const [ax, ay, bx, by, cx, cy] = [a[0] - d[0], a[1] - d[1], b[0] - d[0], b[1] - d[1], c[0] - d[0], c[1] - d[1]]
  const [p, q, r] = [ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy]
  const parts = [p * (bx * cy - cx * by), -q * (ax * cy - cx * ay), r * (ax * by - bx * ay)]
  return parts[0] + parts[1] + parts[2] > 1e-9 * Math.max(...parts.map(Math.abs))
}

/**
 * Cuts a ring with its holes into triangles that are as stout as its corners allow. The cutter that comes with the renderer
 * leaves some that are hundreds of meters long and a hand wide. The card moves the corners of a triangle onto a grid of parts
 * of a pixel, and one that thin then stands steeply where it should lie level: the land came through the grass on it in a
 * long straight line. So wherever two triangles share a side, the side is laid the other way across the two if that makes
 * them stouter (the rule of Delaunay and Lawson), until none is left to turn. The outline stays as it is.
 */
export function stout(ring: XY[], holes: XY[][] = []): [number, number, number][] {
  const at = [ring, ...holes].flat()
  const three = T.ShapeUtils.triangulateShape(ring.map(([x, y]) => new T.Vector2(x, y)), holes.map((h) => h.map(([x, y]) => new T.Vector2(x, y)))) as [number, number, number][]
  for (const t of three) if (turn(at[t[0]], at[t[1]], at[t[2]]) < 0) t.reverse()
  // Each side by its two corners, in the way its triangle goes round, and the triangle.
  const of = (a: number, b: number) => a * at.length + b
  const sides = new Map<number, number>()
  three.forEach((t, n) => t.forEach((a, k) => sides.set(of(a, t[(k + 1) % 3]), n)))
  const todo = three.flatMap((t) => t.map((a, k) => [a, t[(k + 1) % 3]]))
  for (let left = todo.length * 30; todo.length && left > 0; left--) {
    const [a, b] = todo.pop()!
    const [one, two] = [sides.get(of(a, b)), sides.get(of(b, a))]
    if (one === undefined || two === undefined || one === two) continue
    const [c, d] = [one, two].map((n) => three[n].find((i) => i !== a && i !== b)!)
    if (c === undefined || d === undefined) continue
    if (!within(at[a], at[b], at[c], at[d]) || turn(at[a], at[d], at[c]) <= 0 || turn(at[d], at[b], at[c]) <= 0) continue
    three[one] = [a, d, c]
    three[two] = [d, b, c]
    sides.delete(of(a, b))
    sides.delete(of(b, a))
    for (const n of [one, two]) three[n].forEach((i, k) => sides.set(of(i, three[n][(k + 1) % 3]), n))
    todo.push([a, d], [d, b], [b, c], [c, a])
  }
  return three
}
