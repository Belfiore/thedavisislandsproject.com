/**
 * Which of the things the lidar found standing on a roof are drawn as they were named (scripts/scene/roofs.py). Whatever stood a hand's
 * breadth over a plane was written down with a box round it. 107 of those boxes were looked at on the photograph of 2023: every one that is
 * longer than 3 m, and every one on a slope that is neither a chimney nor a pipe. Real plant is as wide as a man at least; what is
 * long and narrow was the top of a wall, a step between two roofs or a run of pipe. On a slope it was a dormer, a ridge or a crown.
 */
const plant = 0,
  chimney = 1,
  other = 6
/** The least a chimney is wide, in centimeters. The lidar sometimes caught only one side of one: such a sliver is drawn as a stack if it stands as tall as one, and is the top of a wall if it is low or long. */
const stack = 60
/** A gablet or a window roof stands over its slope as a chimney does, and was boxed as one. Where the roof is drawn with it, nothing stands on it any more: its ridge is as high as the box. */
const within = 30
/** A parked car, in centimeters: on the open deck of a garage the lidar saw what was parked there that day. */
const car = ([, , long, wide, , base, top]) => long >= 370 && long <= 540 && wide >= 150 && wide <= 220 && top - base > 100
/** Whether a place lies inside a ring of corners [x, z, height, ...]. */
function holds(r, x, z) {
  let hit = false
  for (let i = 0, j = r.length - 3; i < r.length; j = i, i += 3) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit
  return hit
}
/** How a plane falls, as a share of its run, by its normal (Newell). */
function fall(r) {
  let [east, south, up] = [0, 0, 0]
  for (let i = 0; i < r.length; i += 3) {
    const [x, z, h, u, w, g] = [0, 1, 2, 3, 4, 5].map((k) => r[(i + k) % r.length])
    east += (z - w) * (h + g)
    south += (h - g) * (x + u)
    up += (x - u) * (z + w)
  }
  return Math.hypot(east, south) / Math.abs(up || 1)
}
/** The height of a plane over a place: that of its mean corner, and on by its fall. */
function height(r, x, z) {
  let [nx, nz, up, mx, mz, mh] = [0, 0, 0, 0, 0, 0]
  const n = r.length / 3
  for (let i = 0; i < r.length; i += 3) {
    const [a, b, h, u, w, g] = [0, 1, 2, 3, 4, 5].map((k) => r[(i + k) % r.length])
    nx += (b - w) * (h + g)
    nz += (h - g) * (a + u)
    up += (a - u) * (b + w)
    ;[mx, mz, mh] = [mx + a / n, mz + b / n, mh + h / n]
  }
  return up ? mh - (nx * (x - mx) + nz * (z - mz)) / up : mh
}
/** The things that stand on a roof, less those the lidar misread: `planes` are the outlines of its planes, and `use` is what the building is for. */
export function standing(units, planes, use) {
  const slope = ([x, z]) => {
    const under = planes.filter((r) => holds(r, x, z)).sort((a, b) => Math.max(...b.filter((_, i) => i % 3 === 2)) - Math.max(...a.filter((_, i) => i % 3 === 2)))[0]
    return under ? fall(under) : 0
  }
  const deck = use === 'garage' || units.filter((u) => u[7] === plant && car(u)).length > 3
  return units.filter((u) => {
    const [x, z, long, wide, , base, top, kind] = u
    if (kind === other) return slope([x, z]) < 0.12
    if (kind === chimney && planes.some((r) => holds(r, x, z) && height(r, x, z) > top - within)) return false
    if (kind === chimney) return long <= 300 && (wide >= 35 || (long <= 180 && top - base >= 85))
    if (kind !== plant) return true
    return !(long > 300 && wide < 70) && !(long > 300 && slope([x, z]) >= 0.12) && !(deck && (car(u) || wide < 70))
  }).map((u) => (u[7] === chimney ? [u[0], u[1], Math.max(u[2], stack), Math.max(u[3], stack), ...u.slice(4)] : u))
}
