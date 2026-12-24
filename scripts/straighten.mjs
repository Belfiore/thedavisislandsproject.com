// Straightens the edge of a measured roof. The lidar has a return every 20 to 30 cm, and none where a tree hangs over
// the eave, so an edge that is straight on the house comes out as a run of small steps. Where the steps keep within a
// narrow band along one of the house's own two directions, they are drawn as the one line they are.
//
// What was measured stays as it is in data/scene/roofs-2026.json; this is applied when the map's file is made.

/** Everything here is in centimetres. A run is straightened when it is this long and its steps keep within the first of these bands; where that would fold the roof, within the next. */
const least = 350
const bands = [135, 85, 45]
const area = (ring) => {
  let sum = 0
  for (let i = 0; i < ring.length; i += 3) {
    const j = (i + 3) % ring.length
    sum += ring[i] * ring[j + 1] - ring[j] * ring[i + 1]
  }
  return sum / 2
}
/** Whether a closed ring of x, z, h crosses itself. */
const crosses = (ring) => {
  const n = ring.length / 3
  const turn = (a, b, c) => (ring[b * 3] - ring[a * 3]) * (ring[c * 3 + 1] - ring[a * 3 + 1]) - (ring[b * 3 + 1] - ring[a * 3 + 1]) * (ring[c * 3] - ring[a * 3])
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      const [a, b, c, d] = [i, i + 1, j, (j + 1) % n]
      if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true
    }
  return false
}
const holds = (ring, x, z) => {
  let hit = false
  for (let i = 0, j = ring.length - 3; i < ring.length; j = i, i += 3) if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) hit = !hit
  return hit
}
/** The plane h = a x + b z + c through a ring, by least squares, as a function of a place. */
function planeOf(ring) {
  const n = ring.length / 3
  let [mx, mz, mh] = [0, 0, 0]
  for (let i = 0; i < ring.length; i += 3) (mx += ring[i] / n), (mz += ring[i + 1] / n), (mh += ring[i + 2] / n)
  let [xx, xz, zz, xh, zh] = [0, 0, 0, 0, 0]
  for (let i = 0; i < ring.length; i += 3) {
    const [x, z, h] = [ring[i] - mx, ring[i + 1] - mz, ring[i + 2] - mh]
    ;(xx += x * x), (xz += x * z), (zz += z * z), (xh += x * h), (zh += z * h)
  }
  const det = xx * zz - xz * xz
  if (Math.abs(det) < 1) return () => mh
  const [a, b] = [(xh * zz - zh * xz) / det, (zh * xx - xh * xz) / det]
  return (x, z) => mh + a * (x - mx) + b * (z - mz)
}
/** The direction, in radians within a quarter turn, that most of the edges keep to or stand square to. */
function bearing(edges) {
  let best = 0,
    most = -1
  for (let k = 0; k < 90; k++) {
    const at = (k * Math.PI) / 180
    let sum = 0
    for (const [dx, dz] of edges) {
      const long = Math.hypot(dx, dz)
      let off = Math.abs(((((Math.atan2(dz, dx) - at) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)))
      off = Math.min(off, Math.PI / 2 - off)
      if (off < 0.12) sum += long * long * (1 - off / 0.12)
    }
    if (sum > most) (most = sum), (best = at)
  }
  return best
}

/**
 * The faces of one roof, each a list of rings of [x, z, h, x, z, h, ...] in centimetres, with their outer edge
 * straightened. `outline` is the building's own outline, [[x, z], ...], which gives the directions its walls take.
 */
export function straightened(faces, outline) {
  for (const band of bands) {
    const done = within(faces, outline, band)
    if (done) return done
  }
  return faces
}
function within(faces, outline, band) {
  const at = (x, z) => x + ',' + z
  const rings = faces.map((f) => f[0])
  // The outer edges: those with no other face beyond them.
  const next = new Map()
  for (const [n, ring] of rings.entries()) {
    const way = Math.sign(area(ring))
    for (let i = 0; i < ring.length; i += 3) {
      const j = (i + 3) % ring.length
      const [ax, az, bx, bz] = [ring[i], ring[i + 1], ring[j], ring[j + 1]]
      const long = Math.hypot(bx - ax, bz - az)
      if (!long) continue
      const [ox, oz] = [((bz - az) / long) * way * 12, (-(bx - ax) / long) * way * 12]
      const [mx, mz] = [(ax + bx) / 2 + ox, (az + bz) / 2 + oz]
      if (rings.some((other, k) => k !== n && holds(other, mx, mz))) continue
      const [from, to] = way > 0 ? [at(ax, az), at(bx, bz)] : [at(bx, bz), at(ax, az)]
      if (!next.has(from)) next.set(from, to)
    }
  }
  const edges = outline.map(([x, z], i) => [outline[(i + 1) % outline.length][0] - x, outline[(i + 1) % outline.length][1] - z])
  const main = bearing(edges)
  // A wall that stands askew to the rest has an eave askew with it: the directions of the outline's other long sides.
  const turns = [main, main + Math.PI / 2]
  const askew = (a, b) => {
    const off = Math.abs(((a - b) % Math.PI) + Math.PI) % Math.PI
    return Math.min(off, Math.PI - off)
  }
  for (const [dx, dz] of [...edges].sort((p, q) => Math.hypot(...q) - Math.hypot(...p))) {
    const turn = Math.atan2(dz, dx)
    if (Math.hypot(dx, dz) >= least && turns.every((t) => askew(t, turn) > 0.05)) turns.push(turn)
  }
  const moved = new Map()
  const used = new Set()
  for (const start of next.keys()) {
    if (used.has(start)) continue
    const loop = []
    for (let k = start; k !== undefined && !used.has(k); k = next.get(k)) used.add(k), loop.push(k.split(',').map(Number))
    if (loop.length < 4) continue
    const taken = new Set()
    // The longest runs first, along either of the house's directions.
    const runs = []
    for (const turn of turns) {
      const [ux, uz] = [Math.cos(turn), Math.sin(turn)]
      const along = loop.map(([x, z]) => x * ux + z * uz),
        off = loop.map(([x, z]) => -x * uz + z * ux)
      for (let i = 0; i < loop.length; i++) {
        let [low, high] = [off[i], off[i]]
        let best
        for (let k = 1; k < loop.length; k++) {
          const j = (i + k) % loop.length
          ;(low = Math.min(low, off[j])), (high = Math.max(high, off[j]))
          if (high - low > band) break
          // A run goes one way. A step back of a hand is noise and more is a corner.
          const way = Math.sign(along[(i + 1) % loop.length] - along[i])
          if ((along[j] - along[(j + loop.length - 1) % loop.length]) * way < -25) break
          best = { i, way, count: k + 1, long: Math.abs(along[j] - along[i]), rough: high - low }
        }
        if (best && best.count >= 3 && best.long >= least && best.rough > 12) runs.push({ ...best, ux, uz, along, off })
      }
    }
    runs.sort((a, b) => b.long - a.long)
    for (const run of runs) {
      const own = Array.from({ length: run.count }, (_, k) => (run.i + k) % loop.length)
      if (own.some((k) => taken.has(k))) continue
      for (const k of own) taken.add(k)
      // Where most of the run's length lies, weighed by how far along the wall each stretch goes. The line is drawn
      // toward the outer part of it: a tree over the eave takes returns away and never adds any.
      const parts = own.slice(1).map((k, n) => ({ off: (run.off[k] + run.off[own[n]]) / 2, long: Math.abs(run.along[k] - run.along[own[n]]) }))
      parts.sort((a, b) => (b.off - a.off) * run.way)
      const whole = parts.reduce((n, p) => n + p.long, 0)
      let sum = 0
      const line = parts.find((p) => (sum += p.long) >= whole * 0.62)?.off ?? parts.at(-1).off
      for (const k of own) moved.set(at(...loop[k]), [Math.round(run.along[k] * run.ux - line * run.uz), Math.round(run.along[k] * run.uz + line * run.ux)])
    }
  }
  if (!moved.size) return
  // Each face is moved with its corners and keeps its own slope; corners that met still meet.
  const planes = rings.map(planeOf)
  const heights = new Map()
  for (const [n, ring] of rings.entries())
    for (let i = 0; i < ring.length; i += 3) {
      const to = moved.get(at(ring[i], ring[i + 1]))
      if (!to) continue
      const key = at(ring[i], ring[i + 1]) + '@' + Math.round(ring[i + 2] / 12)
      heights.set(key, [...(heights.get(key) ?? []), ring[i + 2] + planes[n](...to) - planes[n](ring[i], ring[i + 1])])
    }
  // How many faces have a corner at each place: one that a single face has can go once it lies on a straight edge.
  const shared = new Map()
  for (const ring of rings) for (let i = 0; i < ring.length; i += 3) shared.set(at(ring[i], ring[i + 1]), (shared.get(at(ring[i], ring[i + 1])) ?? 0) + 1)
  const done = faces.map((face) => {
    const ring = face[0]
    let out = []
    const own = []
    for (let i = 0; i < ring.length; i += 3) {
      const to = moved.get(at(ring[i], ring[i + 1]))
      const all = heights.get(at(ring[i], ring[i + 1]) + '@' + Math.round(ring[i + 2] / 12))
      const p = to ? [...to, Math.round(all.reduce((a, b) => a + b, 0) / all.length)] : [ring[i], ring[i + 1], ring[i + 2]]
      if (out.length && Math.hypot(out.at(-3) - p[0], out.at(-2) - p[1]) < 3) continue
      out.push(...p)
      own.push(!!to && shared.get(at(ring[i], ring[i + 1])) === 1)
    }
    while (out.length > 9 && Math.hypot(out[0] - out.at(-3), out[1] - out.at(-2)) < 3) out.splice(-3), own.pop()
    for (let i = 0; i < own.length && own.length > 4; i++) {
      if (!own[i]) continue
      const n = own.length,
        [a, b, c] = [(i + n - 1) % n, i, (i + 1) % n].map((k) => out.slice(k * 3, k * 3 + 3))
      const long = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
      if (Math.abs((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / long > 3) continue
      out = [...out.slice(0, i * 3), ...out.slice(i * 3 + 3)]
      own.splice(i, 1)
      i--
    }
    return [out, ...face.slice(1)]
  })
  // A roof that would come out folded, or with a face much larger or smaller than it was, is not taken.
  const sound = done.every(([ring], n) => {
    const [was, is] = [area(rings[n]), area(ring)]
    return ring.length >= 9 && Math.sign(was) === Math.sign(is) && !crosses(ring) && Math.abs(is - was) < Math.max(60000, Math.abs(was) * 0.4)
  })
  if (!sound) return
  // A face that was no more than the step itself is squeezed to a sliver, and goes with the step.
  const left = done.filter(([ring], n) => Math.abs(area(ring)) >= Math.min(2500, Math.abs(area(rings[n])) * 0.5))
  return left.length ? left : undefined
}

/** A corner sharper than this, in radians, that takes in no more ground than this, in square centimetres, is a burr. */
const sharp = 0.9
const small = 15000
/**
 * The same faces without their burrs: thin teeth and notches along an edge, where a branch or a cable lay in the
 * returns. Drawn, each is a white spike beside the roof with a wall down from it. A corner that another face shares is
 * the shape of the roof and stays.
 */
export function filed(faces) {
  const rings = faces.map((f) => f[0])
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 16
  const corners = (ring) => Array.from({ length: ring.length / 3 }, (_, i) => ring.slice(i * 3, i * 3 + 3))
  return faces.map((face, n) => {
    let ring = corners(face[0])
    const whole = Math.abs(area(face[0]))
    const others = rings.filter((_, k) => k !== n)
    const shared = (p) => others.some((ring) => corners(ring).some((q) => near(p, q)))
    for (let done = false; !done && ring.length > 4; ) {
      done = true
      for (let i = 0; i < ring.length; i++) {
        const [a, b, c] = [ring[(i + ring.length - 1) % ring.length], ring[i], ring[(i + 1) % ring.length]]
        const [u, v] = [[a[0] - b[0], a[1] - b[1]], [c[0] - b[0], c[1] - b[1]]]
        const turn = u[0] * v[1] - u[1] * v[0]
        if (Math.abs(Math.atan2(turn, u[0] * v[0] + u[1] * v[1])) > sharp || Math.abs(turn) / 2 > small || Math.abs(turn) / 2 > whole * 0.1) continue
        // A notch is filled only where nothing else stands in it.
        const mid = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3]
        if (shared(b) || others.some((ring) => holds(ring, ...mid))) continue
        const left = ring.filter((_, k) => k !== i)
        if (crosses(left.flat())) continue
        ring = left
        done = false
        break
      }
    }
    return ring.length * 3 === face[0].length ? face : [ring.flat(), ...face.slice(1)]
  })
}
