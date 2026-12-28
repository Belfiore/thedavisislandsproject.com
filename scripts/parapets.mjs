// Lays the top of a parapet level. The low wall round a flat roof is a hand or two wide, and the lidar has a return every
// 20 to 30 cm: some land on its top, some on the roof behind it and some on the wall below. A plane fitted to all of them
// slants or twists, and on the map the straight edge of the building was a row of ramps and fins with slits between them.
// A mason builds that edge level, so a narrow strip along the outside of a flat roof, standing a little above it, is given
// one height: that of its own upper returns, the same for every strip round the roof that has nearly the same.
//
// What was measured stays as it is in data/scene/roofs-2026.json; this is applied when the map's file is made, to measured
// planes only and never to those drawn by hand.

/** A flat roof: hardly any fall, and room enough to stand on (square centimeters). */
const flatFall = 0.07, deckArea = 120_000
/** A strip that can be the top of a parapet: mean width under 75 cm, nowhere more than 45 cm from its own edge, and no longer
 *  than the side of a large building. */
const stripWidth = 75, halfWidth = 45, stripArea = 250_000
/** How high a parapet stands above its roof, and how far a fitted corner may lie under it (centimeters). */
const lowest = 12, highest = 180, under = 35
/** Strips round one roof whose tops differ by less are one parapet. */
const oneHeight = 25
/** How near two edges must lie to be the same edge, and the step they are walked in. */
const near = 12, stride = 20

const corners = (r) => Array.from({ length: r.length / 3 }, (_, i) => [r[i * 3], r[i * 3 + 1], r[i * 3 + 2]])
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

/** Area, girth and the level plane h = rise + east * x + south * z of a ring (Newell). */
function measure(points) {
  let [nx, nz, up, girth, x, z, h] = [0, 0, 0, 0, 0, 0, 0]
  for (const [i, p] of points.entries()) {
    const q = points[(i + 1) % points.length]
    nx += (p[1] - q[1]) * (p[2] + q[2])
    nz += (p[2] - q[2]) * (p[0] + q[0])
    up += (p[0] - q[0]) * (p[1] + q[1])
    girth += Math.hypot(q[0] - p[0], q[1] - p[1])
    ;[x, z, h] = [x + p[0] / points.length, z + p[1] / points.length, h + p[2] / points.length]
  }
  const [east, south] = up ? [-nx / up, -nz / up] : [0, 0]
  return { area: Math.abs(up / 2), girth, east, south, fall: Math.hypot(east, south), at: (a, b) => h + east * (a - x) + south * (b - z) }
}
/** The distance from a point to the outline of a ring. */
function away(points, x, z) {
  let best = Infinity
  for (const [i, p] of points.entries()) {
    const q = points[(i + 1) % points.length], [dx, dz] = [q[0] - p[0], q[1] - p[1]]
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(p[0] + t * dx - x, p[1] + t * dz - z))
  }
  return best
}
function inside(points, x, z) {
  let odd = false
  for (const [i, p] of points.entries()) {
    const q = points[(i + 1) % points.length]
    if (p[1] > z !== q[1] > z && x < p[0] + ((z - p[1]) / (q[1] - p[1])) * (q[0] - p[0])) odd = !odd
  }
  return odd
}

/** Whether a ring is narrow all along. A small gable end or a scrap with three corners has a broad middle, and is no strip. */
function slender(points) {
  const [xs, zs] = [0, 1].map((k) => points.map((p) => p[k]))
  for (let x = Math.min(...xs) + halfWidth; x < Math.max(...xs) - halfWidth; x += 15) {
    for (let z = Math.min(...zs) + halfWidth; z < Math.max(...zs) - halfWidth; z += 15) if (inside(points, x, z) && away(points, x, z) > halfWidth) return false
  }
  return true
}

/** The plane nearest to the corners of some rings, each ring counting by its area: as [height at 0, 0, rise to the east, rise to the south]. */
function common(rings, sizes) {
  const total = sizes.reduce((n, { area }) => n + area, 0)
  const all = rings.flatMap((points, n) => points.map(([x, z, h]) => [x, z, h, sizes[n].area / points.length / total]))
  const [mx, mz, mh] = [0, 1, 2].map((k) => all.reduce((n, p) => n + p[k] * p[3], 0))
  let [xx, xz, zz, xh, zh] = [0, 0, 0, 0, 0]
  for (const [x, z, h, w] of all) {
    const [dx, dz, dh] = [x - mx, z - mz, h - mh]
    ;[xx, xz, zz, xh, zh] = [xx + w * dx * dx, xz + w * dx * dz, zz + w * dz * dz, xh + w * dx * dh, zh + w * dz * dh]
  }
  const det = xx * zz - xz * xz || 1
  const [east, south] = [(xh * zz - zh * xz) / det, (zh * xx - xh * xz) / det]
  return { east, south, at: (x, z) => mh + east * (x - mx) + south * (z - mz) }
}
/** How far two flats that touch may lie apart and still be one roof that sags to its drains (centimeters), and how far a corner of it may be moved. */
const sag = 15, corner = 14
/**
 * The planes of one roof with a flat that was read as several, each a finger higher or lower than the next, made one flat again. No flat
 * roof is quite level: it falls to its drains and sags between its beams, and a plane fitted to every part of it left edges a few
 * centimeters high that ran across the white roof like scratches. Real steps are higher.
 */
export function evened(faces) {
  const all = faces.map(([ring]) => corners(ring)), sizes = all.map(measure)
  const flat = all.flatMap((_, n) => (sizes[n].fall < flatFall && sizes[n].area > 5_000 && (2 * sizes[n].area) / sizes[n].girth > 30 ? [n] : [])).sort((a, b) => sizes[b].area - sizes[a].area)
  if (flat.length < 2) return faces
  const touch = (a, b) => {
    let along = 0, apart = 0
    for (const [i, p] of all[a].entries()) {
      const q = all[a][(i + 1) % all[a].length], long = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.max(1, Math.round(long / stride))
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps, [x, z] = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]
        if (away(all[b], x, z) > 4) continue
        along += long / steps
        apart = Math.max(apart, Math.abs(sizes[a].at(x, z) - sizes[b].at(x, z)))
      }
    }
    return along > 50 && apart <= sag
  }
  // Where a slope meets the flat in a fold, the fold must not come open.
  const slopes = all.filter((_, n) => !flat.includes(n)).flat()
  const bound = new Map(flat.map((n) => [n, all[n].filter(([x, z, h]) => slopes.some((p) => Math.abs(p[0] - x) < 3 && Math.abs(p[1] - z) < 3 && Math.abs(p[2] - h) < 6))]))
  const holds = (some, plane) => some.every((n) => all[n].every(([x, z, h]) => Math.abs(plane.at(x, z) - h) <= corner) && bound.get(n).every(([x, z, h]) => Math.abs(plane.at(x, z) - h) <= 5))
  const out = [...faces], left = new Set(flat)
  for (const first of flat) {
    if (!left.delete(first)) continue
    const group = [first]
    let plane
    for (let k = 0; k < group.length; k++) {
      for (const m of flat) {
        if (!left.has(m) || !touch(m, group[k])) continue
        const more = [...group, m], next = common(more.map((n) => all[n]), more.map((n) => sizes[n]))
        if (Math.hypot(next.east, next.south) >= flatFall || !holds(more, next)) continue
        left.delete(m)
        group.push(m)
        plane = next
      }
    }
    // Nor may a step open where one of them met another flat, which stands where it was or was made even before.
    const meets = (n, m) => all[n].some(([x, z, h]) => all[m].some((p, k) => Math.abs(p[0] - x) < 5 && Math.abs(p[1] - z) < 5 && Math.abs(p[2] - h) < 6 && Math.abs(plane.at(x, z) - corners(out[m][0])[k][2]) > 6))
    const opens = () => group.some((n) => flat.some((m) => !group.includes(m) && meets(n, m)))
    while (group.length > 1 && opens()) {
      left.add(group.pop())
      plane = common(group.map((n) => all[n]), group.map((n) => sizes[n]))
    }
    if (group.length > 1) for (const n of group) out[n] = faces[n].map((ring) => corners(ring).flatMap(([x, z]) => [x, z, Math.round(plane.at(x, z))]))
  }
  return out
}

/** The planes of one roof, each a list of rings of [x, z, height] in centimeters, with the tops of its parapets level. */
export function leveled(faces) {
  const all = faces.map(([ring]) => corners(ring)), sizes = all.map(measure)
  const reach = all.map((points) => [0, 1].flatMap((k) => [Math.min(...points.map((p) => p[k])) - near, Math.max(...points.map((p) => p[k])) + near]))
  const decks = all.flatMap((_, n) => (sizes[n].fall < flatFall && sizes[n].area > deckArea ? [n] : []))
  if (!decks.length) return faces
  const rims = new Map()
  for (const [n, points] of all.entries()) {
    const { area, girth } = sizes[n]
    if (decks.includes(n) || faces[n].length > 1 || area > stripArea || (2 * area) / girth > stripWidth || !slender(points)) continue
    // How much of its edge lies along each flat roof, and how much along nothing at all.
    const along = new Map()
    let outer = 0
    for (const [i, p] of points.entries()) {
      const q = points[(i + 1) % points.length], long = Math.hypot(q[0] - p[0], q[1] - p[1]), steps = Math.max(1, Math.round(long / stride))
      for (let k = 0; k < steps; k++) {
        const t = (k + 0.5) / steps, [x, z] = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]
        let alone = true
        for (const [m, other] of all.entries()) {
          if (m === n || x < reach[m][0] || x > reach[m][1] || z < reach[m][2] || z > reach[m][3] || (away(other, x, z) > near && !inside(other, x, z))) continue
          alone = false
          if (decks.includes(m)) along.set(m, (along.get(m) ?? 0) + long / steps)
        }
        if (alone) outer += long / steps
      }
    }
    if (outer < 80 || !along.size) continue
    const deck = [...along].sort((a, b) => b[1] - a[1])[0][0], over = points.map(([x, z, h]) => h - sizes[deck].at(x, z))
    if (Math.max(...over) < lowest || Math.max(...over) > highest || Math.min(...over) < -under) continue
    const heights = points.map((p) => p[2]), spread = (list) => Math.max(...list) - Math.min(...list), upper = (list) => middle([...list].sort((a, b) => b - a).slice(0, Math.ceil(list.length / 2)))
    // Where the roof falls to its drains and the parapet with it, it keeps its height above the roof instead.
    const falls = spread(over) < spread(heights) * 0.6
    const key = deck + (falls ? ' falls' : '')
    if (!rims.has(key)) rims.set(key, [])
    rims.get(key).push({ n, deck, falls, top: upper(falls ? over : heights) })
  }
  const out = [...faces]
  for (const list of rims.values()) {
    list.sort((a, b) => a.top - b.top)
    while (list.length) {
      const one = list.splice(0, list.filter((rim) => rim.top - list[0].top <= oneHeight).length), top = middle(one.map((rim) => rim.top))
      for (const { n, deck, falls } of one) out[n] = [all[n].flatMap(([x, z]) => [x, z, Math.round(falls ? sizes[deck].at(x, z) + top : top)])]
    }
  }
  return out
}
