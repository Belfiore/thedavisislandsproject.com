// Homes that share their walls, drawn as the one building they are.
//
// The City drew each home of a row as an outline of its own, with a gap of up to 2.6 m to the next where the photograph
// showed the roofs running on. The lidar's roof planes meet at the middle of that gap, so the roof was whole and a dark
// slot stood open under it. Here the walls of a row are laid under its measured roof instead: round the outside a little
// in from the eave, and between two homes on the one line where their roofs meet. The eaves of a row are drawn straight
// by the same lines, for the whole row together, since a home straightened alone would come away from its neighbor.
//
// A row of like homes also gets a frame for its design: which of them is which along the row, how wide each is, and
// whether it is the mirror of the first, read off the heights of the roofs. The doors and windows are then set out once
// for the row (src/atlas/street/rows.ts).
//
// Everything here is in whole centimetres of the scene, east and south. Nothing here changes data/scene.

/** The side of a square of the grid the roofs are laid out on. */
const cell = 10
/** A slit between two planes no wider than twice this is no opening, and a spur no wider than twice that no wing. */
const [slit, spur] = [40, 40]
/** How far a wall stands in from the edge of a pitched roof, by the age of the house: the depth of the eaves in src/atlas/street/house.ts. */
export const eaves = { 'mediterranean-1920s': 35, prewar: 50, 'ranch-1950s': 70, midcentury: 80, 'contemporary-1980s': 55, 'contemporary-2000s': 50, 'modern-2010s': 45, commercial: 30, institutional: 30 }
/** Where homes stand wall to wall a deep eave is seen at the two ends alone, and a guess of 80 cm would thin the row. */
export const most = 45
const homes = new Set(['duplex', 'townhouse', 'condo', 'apartments'])

const signed = (ring) => ring.reduce((n, [x, z], i) => n + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0) / 2
const within = (ring, x, z) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** The corners of a compiled ring of [x, z, h, ...]. */
const corners = (flat) => Array.from({ length: flat.length / 3 }, (_, i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]])
const mean = (ring) => ring.reduce((n, p) => n + p[2], 0) / ring.length

/** A grid over a place, with what fills a ring, how far each square is from the filled ones, and the edge of what is filled. */
function grid(rings, reach) {
  const all = rings.flat()
  const [west, north] = [0, 1].map((k) => Math.floor((Math.min(...all.map((p) => p[k])) - reach) / cell) * cell)
  const [east, south] = [0, 1].map((k) => Math.max(...all.map((p) => p[k])) + reach)
  const [wide, deep] = [Math.ceil((east - west) / cell), Math.ceil((south - north) / cell)]
  const fill = (ring, each) => {
    for (let j = 0; j < deep; j++) {
      const z = north + (j + 0.5) * cell
      const at = []
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [ax, az] = ring[k],
          [bx, bz] = ring[i]
        if (az > z !== bz > z) at.push(ax + ((z - az) / (bz - az)) * (bx - ax))
      }
      at.sort((a, b) => a - b)
      for (let n = 0; n + 1 < at.length; n += 2) for (let i = Math.max(0, Math.ceil((at[n] - west) / cell - 0.5)); i < wide && west + (i + 0.5) * cell < at[n + 1]; i++) each(j * wide + i)
    }
  }
  return { west, north, wide, deep, size: wide * deep, fill }
}
/** The distance from the middle of every square to the nearest one that is set, and which that is. */
function distance({ wide, deep, size }, set) {
  const far = new Float64Array(size).fill(1e12),
    from = new Int32Array(size).fill(-1)
  for (let i = 0; i < size; i++) if (set(i)) (far[i] = 0), (from[i] = i)
  // One line at a time, along and then across: the lower envelope of parabolas (Felzenszwalb and Huttenlocher).
  const line = (n, at) => {
    const [v, z, f, g] = [new Int32Array(n), new Float64Array(n + 1), new Float64Array(n), new Int32Array(n)]
    for (let q = 0; q < n; q++) (f[q] = far[at(q)]), (g[q] = from[at(q)])
    let k = 0
    ;[z[0], z[1]] = [-Infinity, Infinity]
    for (let q = 1; q < n; q++) {
      let s
      do s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k])
      while (s <= z[k] && --k >= 0)
      v[++k] = q
      ;[z[k], z[k + 1]] = [s, Infinity]
    }
    for (let q = 0, m = 0; q < n; q++) {
      while (z[m + 1] < q) m++
      ;(far[at(q)] = (q - v[m]) ** 2 + f[v[m]]), (from[at(q)] = g[v[m]])
    }
  }
  for (let j = 0; j < deep; j++) line(wide, (q) => j * wide + q)
  for (let i = 0; i < wide; i++) line(deep, (q) => q * wide + i)
  return { far: (i) => Math.sqrt(far[i]) * cell, from }
}
/** The edges of what is set, each a closed run of corners of squares, the outside clockwise as seen on a map with south downward. */
function outlines({ west, north, wide, deep }, set) {
  const on = (i, j) => i >= 0 && j >= 0 && i < wide && j < deep && set(j * wide + i)
  const next = new Map()
  const add = (a, b) => next.set(a, [...(next.get(a) ?? []), b])
  for (let j = 0; j < deep; j++)
    for (let i = 0; i < wide; i++) {
      if (!on(i, j)) continue
      const key = (x, y) => y * (wide + 1) + x
      if (!on(i, j - 1)) add(key(i, j), key(i + 1, j))
      if (!on(i + 1, j)) add(key(i + 1, j), key(i + 1, j + 1))
      if (!on(i, j + 1)) add(key(i + 1, j + 1), key(i, j + 1))
      if (!on(i - 1, j)) add(key(i, j + 1), key(i, j))
    }
  const out = []
  for (const start of next.keys())
    while (next.get(start)?.length) {
      const loop = []
      let at = start,
        came
      while (next.get(at)?.length) {
        const ways = next.get(at)
        // Where two squares touch by a corner alone the edge turns back to its own.
        const pick = ways.length > 1 && came !== undefined ? ways.findIndex((to) => to - at !== came && came !== at - to) : 0
        const to = ways.splice(Math.max(0, pick), 1)[0]
        loop.push([west + (at % (wide + 1)) * cell, north + Math.floor(at / (wide + 1)) * cell])
        came = to - at
        at = to
        if (at === start) break
      }
      if (loop.length > 3) out.push(loop)
    }
  return out
}
/** The direction, within a quarter turn, that the edges of some rings keep to or stand square to, by their length. */
function bearing(rings) {
  const edges = rings.flatMap((ring) => ring.map((p, i) => [ring[(i + 1) % ring.length][0] - p[0], ring[(i + 1) % ring.length][1] - p[1]])).filter((e) => Math.hypot(...e) > 120)
  let best = 0,
    top = -1
  for (let k = 0; k < 180; k++) {
    const at = (k * Math.PI) / 360
    let sum = 0
    for (const [dx, dz] of edges) {
      const off = Math.abs(((((Math.atan2(dz, dx) - at) % (Math.PI / 2)) + (Math.PI * 3) / 4) % (Math.PI / 2)) - Math.PI / 4)
      if (off < 0.09) sum += Math.hypot(dx, dz) ** 1.5 * (1 - off / 0.09)
    }
    if (sum > top) [top, best] = [sum, at]
  }
  return best
}
const farther = (a, b, p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (long(a, b) || 1)
/** The corners of a run of points that keep every other point within `by` of the line between them. */
function kept(points, by) {
  const keep = new Set([0, points.length - 1])
  const split = (i, j) => {
    let [at, off] = [-1, by]
    for (let k = i + 1; k < j; k++) {
      const d = farther(points[i], points[j], points[k])
      if (d > off) [at, off] = [k, d]
    }
    if (at < 0) return
    keep.add(at)
    split(i, at)
    split(at, j)
  }
  split(0, points.length - 1)
  return [...keep].sort((a, b) => a - b)
}
const median = (list) => {
  const s = [...list].sort((a, b) => a - b)
  return s[s.length >> 1]
}
/**
 * The straight walls of a stepped edge: each a line along `turn`, or square to it, or askew where a long one is. A line
 * is { way, at, from, to }: its class (0 along, 1 square, 2 askew), how far it lies from the origin, and its ends.
 */
function lines(loop, turn, plain) {
  const [u, v] = [[Math.cos(turn), Math.sin(turn)], [-Math.sin(turn), Math.cos(turn)]]
  // Started at a corner, so that no wall is cut in two.
  let first = 0
  loop.forEach((p, i) => {
    if (p[0] * (u[0] + v[0] * 0.7) + p[1] * (u[1] + v[1] * 0.7) > loop[first][0] * (u[0] + v[0] * 0.7) + loop[first][1] * (u[1] + v[1] * 0.7)) first = i
  })
  const pts = [...loop.slice(first), ...loop.slice(0, first), loop[first]]
  const across = pts.reduce((k, p, i) => (long(p, pts[0]) > long(pts[k], pts[0]) ? i : k), 0)
  const at = [...kept(pts.slice(0, across + 1), 24).slice(0, -1), ...kept(pts.slice(across), 24).map((i) => i + across)]
  const askew = (a, b) => {
    const off = Math.atan2(b[1] - a[1], b[0] - a[0]) - turn
    return { off, away: Math.abs((((off % (Math.PI / 2)) + (Math.PI * 3) / 4) % (Math.PI / 2)) - Math.PI / 4) }
  }
  // A step in an eave is no more than two returns to the lidar, and comes out as a slant from the one level to the other.
  // It is drawn as the step it is, halfway. What leans by more than a quarter of a right angle is truly askew.
  const stops = at.slice(1).flatMap((end, k) => {
    const [a, b] = [pts[at[k]], pts[end]]
    const { away } = askew(a, b)
    return away < 0.42 && Math.sin(away) * long(a, b) > 38 ? [(at[k] + end) >> 1, end] : [end]
  })
  let out = stops.map((end, k) => {
    const start = k ? stops[k - 1] : 0
    const [a, b] = [pts[start], pts[end]]
    const { off, away } = askew(a, b)
    const way = away > 0.42 && long(a, b) > 300 ? 2 : Math.abs(Math.sin(off)) < 0.7072 ? 0 : 1
    const run = pts.slice(start, end + 1)
    // Halfway along each side of a square is where the edge truly runs.
    const mids = run.slice(1).map((p, i) => [(p[0] + run[i][0]) / 2, (p[1] + run[i][1]) / 2])
    const n = way === 2 ? [-(b[1] - a[1]) / long(a, b), (b[0] - a[0]) / long(a, b)] : way ? u : v
    return { way, n, offs: mids.map((p) => p[0] * n[0] + p[1] * n[1]), a, b, long: long(a, b) }
  })
  const line = (l) => ({ ...l, at: l.offs.reduce((n, o) => n + o, 0) / l.offs.length })
  out = out.map(line)
  // Two pieces of one wall, and what is left between them of a step no deeper than the noise, are one wall.
  for (let again = true; again && out.length > 4; ) {
    again = false
    for (let i = 0; i < out.length && !again; i++) {
      const j = (i + 1) % out.length,
        k = (i + 2) % out.length
      const [p, q, r] = [out[i], out[j], out[k]]
      if (p.way !== 2 && p.way === q.way && Math.abs(p.at - q.at) < 32) {
        out[i] = line({ ...p, offs: [...p.offs, ...q.offs], b: q.b, long: p.long + q.long })
        out.splice(j, 1)
        again = true
      } else if (k !== i && p.way !== 2 && p.way === r.way && (Math.abs(p.at - r.at) < 32 ? q.long < 38 : plain && Math.abs(p.at - r.at) < 80 && Math.min(p.long, r.long) < 170)) {
        // Under a flat roof with a rim round it, a piece of front too short to be a room is the end of a wall or a balcony.
        const more = p.long < r.long ? r : p
        out[i] = line({ ...p, offs: Math.abs(p.at - r.at) < 32 ? [...p.offs, ...r.offs] : more.offs, b: r.b, long: p.long + r.long })
        out = out.filter((_, n) => n !== j && n !== k)
        again = true
      }
    }
  }
  return out
}
/** The corners where the walls of a ring of lines meet. A step between two lines that run the same way is square to them. */
function ringOf(list) {
  const meet = (p, q) => {
    const det = p.n[0] * q.n[1] - p.n[1] * q.n[0]
    if (Math.abs(det) < 0.2) return
    return [(p.at * q.n[1] - q.at * p.n[1]) / det, (q.at * p.n[0] - p.at * q.n[0]) / det]
  }
  const out = []
  list.forEach((p, i) => {
    const q = list[(i + 1) % list.length]
    const one = meet(p, q)
    if (one) return void out.push(one)
    const on = (l) => {
      const d = p.b[0] * l.n[0] + p.b[1] * l.n[1] - l.at
      return [p.b[0] - l.n[0] * d, p.b[1] - l.n[1] * d]
    }
    out.push(on(p), on(q))
  })
  const round = out.map((p) => p.map(Math.round))
  return round.filter((p, i) => long(p, round[(i + 1) % round.length]) > 4)
}
const crosses = (ring) => {
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (let i = 0; i < ring.length; i++)
    for (let j = i + 2; j < ring.length; j++) {
      if (i === 0 && j === ring.length - 1) continue
      const [a, b, c, d] = [ring[i], ring[(i + 1) % ring.length], ring[j], ring[(j + 1) % ring.length]]
      if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true
    }
  return false
}
/** Lines of several homes that lie within a hand of one another and side by side are one line: a front that runs on, or a shared wall. */
function agree(all) {
  for (const way of [0, 1]) {
    const mine = all.filter((l) => l.way === way).sort((p, q) => p.at - q.at)
    const along = (l) => [l.a, l.b].map((p) => p[0] * -l.n[1] + p[1] * l.n[0]).sort((a, b) => a - b)
    const of = mine.map((_, i) => i)
    const root = (i) => (of[i] === i ? i : (of[i] = root(of[i])))
    for (let i = 0; i < mine.length; i++)
      for (let j = i + 1; j < mine.length && mine[j].at - mine[i].at < 26; j++) {
        if (Math.abs(mine[i].n[0] * mine[j].n[0] + mine[i].n[1] * mine[j].n[1]) < 0.9998) continue
        const [p, q] = [along(mine[i]), along(mine[j])]
        if (p[0] < q[1] + 130 && q[0] < p[1] + 130) of[root(j)] = root(i)
      }
    for (const top of new Set(mine.map((_, i) => root(i)))) {
      const own = mine.filter((_, i) => root(i) === top)
      const whole = own.reduce((n, l) => n + l.long, 0)
      const at = own.reduce((n, l) => n + l.at * l.long, 0) / whole
      if (own.at(-1).at - own[0].at < 60) for (const l of own) l.at = at
    }
  }
}
/**
 * Where a row bends, or one home of it stands a little askew to the next, each has the wall between them square to its own
 * front, and the two cross like the blades of scissors. They share one wall: both get the line halfway between.
 */
function wed(all) {
  for (const [i, mine] of all.entries())
    for (const theirs of all.slice(i + 1))
      for (const p of mine)
        for (const q of theirs) {
          const cos = p.n[0] * q.n[0] + p.n[1] * q.n[1]
          if (Math.abs(cos) < 0.99 || (Math.abs(cos) > 0.99999 && Math.abs(p.at - Math.sign(cos) * q.at) < 0.5)) continue
          // How far along the one the other lies beside it, and how far off its two ends are.
          const u = [(p.b[0] - p.a[0]) / long(p.a, p.b), (p.b[1] - p.a[1]) / long(p.a, p.b)]
          const [c, d] = [q.a, q.b].map((e) => (e[0] - p.a[0]) * u[0] + (e[1] - p.a[1]) * u[1])
          const [from, to] = [Math.max(0, Math.min(c, d)), Math.min(long(p.a, p.b), Math.max(c, d))]
          const mid = [p.a[0] + (u[0] * (from + to)) / 2, p.a[1] + (u[1] * (from + to)) / 2]
          const off = [p, q].map((l) => mid[0] * l.n[0] + mid[1] * l.n[1] - l.at)
          // Back to back along most of the one or the other, not two fronts side by side.
          if (to - from < 200 || to - from < Math.min(long(p.a, p.b), long(q.a, q.b)) * 0.5 || d > c || Math.abs(off[0] - Math.sign(cos) * off[1]) > 60) continue
          const n = [p.n[0] + Math.sign(cos) * q.n[0], p.n[1] + Math.sign(cos) * q.n[1]]
          const size = Math.hypot(...n)
          p.n = n.map((v) => v / size)
          p.at = mid[0] * p.n[0] + mid[1] * p.n[1] - (off[0] + Math.sign(cos) * off[1]) / 2
          q.n = p.n.map((v) => v * Math.sign(cos))
          q.at = p.at * Math.sign(cos)
        }
}

/**
 * The walls and the straightened roofs of the homes of one row. Each member is { id, ring, faces, eave }: its outline as
 * [[x, z], ...], the rings of its roof's planes as the compile step has them but in the scene's place, and how far its
 * walls stand in from the edge of the roof. Where its roof was `traced` by hand its walls keep to the lines of that roof, and
 * the City's outline, which is a degree or more askew on some rows, has no say in their direction. Gives { walls, faces } by id. A home the lines do not fit is left out.
 * The `name` of the row says what else was seen of it (`shown`).
 */
export function joined(members, name) {
  const planes = members.flatMap((m, who) => m.faces.map((rings) => ({ who, ring: corners(rings[0]) })))
  const g = grid([...members.map((m) => m.ring), ...planes.map((p) => p.ring)], 200)
  // Where the City saw the row to stand, with the gaps between its homes: a roof beyond that is a porch or a carport.
  const city = new Uint8Array(g.size)
  for (const m of members) g.fill(m.ring, (i) => (city[i] = 1))
  const near = distance(g, (i) => city[i])
  const shut = distance(g, (i) => near.far(i) > 135)
  const ground = (i) => shut.far(i) > 135 - 45
  const label = new Int16Array(g.size).fill(-1),
    high = new Float32Array(g.size)
  for (const { who, ring } of planes) {
    let [n, on] = [0, 0]
    g.fill(ring, (i) => (n++, (on += ground(i) ? 1 : 0)))
    // A roof two storeys up that reaches past the City's outline is over a bay or a gable, and one storey up it is a porch,
    // but for the garages before the homes of some rows, which the City's outlines cut in half.
    const [mx, mz] = [0, 1].map((k) => ring.reduce((s, p) => s + p[k], 0) / ring.length - members[who].ring.reduce((s, p) => s + p[k], 0) / members[who].ring.length)
    const front = ((members[who].look?.front ?? 0) * Math.PI) / 180
    const wing = shown[name]?.wings && mx * Math.sin(front) - mz * Math.cos(front) > 0
    if (!n || mean(ring) < 215 || (!wing && on / n < 0.55 && mean(ring) < 430)) continue
    g.fill(ring, (i) => {
      if (label[i] >= 0 && high[i] >= mean(ring)) return
      ;(label[i] = who), (high[i] = mean(ring))
    })
  }
  if (!label.some((n) => n >= 0)) return new Map()
  // Slits closed, then spurs taken off.
  const roof = distance(g, (i) => label[i] >= 0)
  const open = distance(g, (i) => roof.far(i) > slit)
  const filled = (i) => open.far(i) > slit
  const bare = distance(g, (i) => !filled(i))
  const core = distance(g, (i) => bare.far(i) > spur)
  const whole = (i) => core.far(i) <= spur && filled(i)
  const who = Int16Array.from({ length: g.size }, (_, i) => (whole(i) ? label[roof.from[i]] : -1))
  const out = distance(g, (i) => who[i] < 0)

  const turns = members.map((m) => bearing([...(m.traced ? [] : [m.ring, m.ring]), ...m.faces.map((rings) => corners(rings[0]))]))
  const main = median(turns)
  const off = (t) => Math.abs((((t - main) % (Math.PI / 2)) + (Math.PI * 3) / 4) % (Math.PI / 2)) - Math.PI / 4
  // A row on a bend has homes that stand askew to each other. Those within two degrees stand in one line.
  const turnOf = (n) => (Math.abs(off(turns[n])) < 0.035 ? main : turns[n])
  // The line between two homes. The planes of their roofs were cut from each other corner by corner and leave it ragged:
  // it is drawn as one line square to the row, where the middle of the ragged one lies.
  const heart = members.map((m) => [0, 1].map((k) => m.ring.reduce((n, p) => n + p[k], 0) / m.ring.length))
  for (let i = 0; i < members.length; i++)
    for (let j = i + 1; j < members.length; j++) {
      const [dx, dz] = [heart[j][0] - heart[i][0], heart[j][1] - heart[i][1]]
      const turn = Math.abs(off(turns[i])) < 0.12 && Math.abs(off(turns[j])) < 0.12 ? main + (((turns[i] - main + Math.PI * 1.25) % (Math.PI / 2)) - Math.PI / 4 + ((turns[j] - main + Math.PI * 1.25) % (Math.PI / 2)) - Math.PI / 4) / 2 : main
      const ways = [0, 1, 2, 3].map((k) => [Math.cos(turn + (k * Math.PI) / 2), Math.sin(turn + (k * Math.PI) / 2)])
      const u = ways.reduce((a, b) => (b[0] * dx + b[1] * dz > a[0] * dx + a[1] * dz ? b : a))
      const at = (k) => (g.west + ((k % g.wide) + 0.5) * cell) * u[0] + (g.north + (Math.floor(k / g.wide) + 0.5) * cell) * u[1]
      const touch = []
      for (let k = g.wide; k < g.size - g.wide; k++) if (who[k] === i) for (const o of [k - 1, k + 1, k - g.wide, k + g.wide]) if (who[o] === j) touch.push((at(k) + at(o)) / 2)
      if (touch.length < 30) continue
      touch.sort((p, q) => p - q)
      const [low, mid, high] = [0.2, 0.5, 0.8].map((k) => touch[Math.floor(touch.length * k)])
      if (high - low > 170) continue
      for (let k = 0; k < g.size; k++) if ((who[k] === i || who[k] === j) && Math.abs(at(k) - mid) < 260) who[k] = at(k) < mid ? i : j
    }
  const laid = (stand) =>
    members.map((m, n) => {
      const mine = (i) => who[i] === n && out.far(i) > stand(m)
      return outlines(g, mine).filter((loop) => Math.abs(signed(loop)) > 25000).map((loop) => ({ loop, hole: signed(loop) < 0, list: lines(loop, turnOf(n), m.eave < 10) }))
    })
  const sound = (part) => {
    const was = signed(part.loop)
    const holds = (ring) => ring.length > 2 && !crosses(ring) && Math.sign(was) === Math.sign(signed(ring)) && Math.abs(signed(ring) - was) < Math.max(30000, Math.abs(was) * 0.12)
    const ring = ringOf(part.list)
    if (holds(ring)) return ring
    // Where the straight lines would fold, the edge as it was found, without its smallest steps.
    const plain = kept([...part.loop, part.loop[0]].slice(0, -1), 20).map((i) => part.loop[i])
    return holds(plain) ? plain : undefined
  }
  const [walls, edges] = [laid((m) => m.eave), laid(() => 0)]
  agree(walls.flat().flatMap((p) => p.list))
  agree(edges.flat().flatMap((p) => p.list))
  for (const all of [walls, edges]) wed(all.map((parts) => parts.flatMap((p) => p.list)))
  const done = new Map()
  members.forEach((m, n) => {
    const own = walls[n].map((part) => sound(part)).filter(Boolean)
    if (!own.length || !walls[n].every((part) => sound(part) || part.hole)) return
    // The largest first, whatever way it runs: the app takes it for the outside of the house.
    const rings = own.sort((a, b) => Math.abs(signed(b)) - Math.abs(signed(a)))
    done.set(m.id, { walls: rings, faces: m.faces })
  })
  // The corners along the edge of the roof, and along the line to the next home, brought onto the same straight lines.
  const drawn = edges.map((parts) => parts.map(sound).filter(Boolean))
  members.forEach((m, n) => {
    const made = done.get(m.id)
    if (!made || !drawn[n].length) return
    const others = planes.filter((p) => p.who !== n).map((p) => p.ring)
    const all = planes.map((p) => p.ring)
    /** Whether a corner lies on the outside of the home: round it there is open air, or the roof of another. */
    const rim = ([x, z]) => [...Array(12)].some((_, k) => {
      const at = [x + 14 * Math.cos((k * Math.PI) / 6), z + 14 * Math.sin((k * Math.PI) / 6)]
      return others.some((r) => within(r, ...at)) || !all.some((r) => within(r, ...at))
    })
    const to = (p) => {
      let best,
        least = 45
      for (const ring of drawn[n])
        for (let i = 0; i < ring.length; i++) {
          const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
          if (long(p, a) < 34) return a
          const l = long(a, b),
            k = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (l * l)
          const d = farther(a, b, p)
          if (k > 0 && k < 1 && d < least) (least = d), (best = [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k)])
        }
      return best
    }
    /** The way along the home's edge from one place on it to another, by whichever side is the shorter: the corners between them. */
    const round = (a, b) => {
      for (const ring of drawn[n]) {
        const side = (p) => ring.findIndex((c, i) => farther(c, ring[(i + 1) % ring.length], p) < 2.5 && long(c, p) + long(p, ring[(i + 1) % ring.length]) < long(c, ring[(i + 1) % ring.length]) + 2)
        const [i, j] = [side(a), side(b)]
        if (i < 0 || j < 0) continue
        if (i === j) return []
        const go = (from, to) => {
          const out = []
          for (let k = from; k !== to; k = (k + 1) % ring.length) out.push(ring[(k + 1) % ring.length])
          return out
        }
        const all = [go(i, j), go(j, i).reverse()]
        const cost = (path) => [a, ...path, b].reduce((s, p, k, list) => (k ? s + long(list[k - 1], p) : 0), 0)
        const best = all.reduce((p, q) => (cost(q) < cost(p) ? q : p))
        return cost(best) < long(a, b) * 1.5 + 160 ? best.filter((c) => long(c, a) > 3 && long(c, b) > 3) : []
      }
      return []
    }
    const moved = m.faces.map((rings) => {
      const ring = corners(rings[0])
      const plane = planeOf(ring)
      const place = (at, p) => [...at, Math.round(p[2] + plane(...at) - plane(p[0], p[1]))]
      const next = ring.flatMap((p, i) => {
        const q = ring[(i + 1) % ring.length]
        const [at, then] = [p, q].map((c) => rim(c) && to(c))
        if (!at) return [p]
        // Between two corners on the edge the roof follows the edge, with the steps in it. Two corners across a hip do not.
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
        const between = then && long(p, q) > 60 && rim(mid) ? round(at, then) : []
        return [place(at, p), ...between.map((c) => place(c, p))]
      })
      const clean = next.filter((p, i) => long(p, next[(i + 1) % next.length]) > 3)
      const [was, is] = [signed(ring), signed(clean)]
      const fair = clean.length > 2 && !crosses(clean) && Math.sign(was) === Math.sign(is) && Math.abs(is - was) < Math.max(20000, Math.abs(was) * 0.25) && Math.abs(is) > Math.min(2000, Math.abs(was) * 0.5)
      return fair ? [clean.flat(), ...rings.slice(1)] : rings
    })
    made.faces = moved
  })
  return done
}
/** The plane through a ring of [x, z, h], by least squares, as a function of a place. */
function planeOf(ring) {
  const n = ring.length
  const [mx, mz, mh] = [0, 1, 2].map((k) => ring.reduce((s, p) => s + p[k], 0) / n)
  let [xx, xz, zz, xh, zh] = [0, 0, 0, 0, 0]
  for (const [px, pz, ph] of ring) {
    const [x, z, h] = [px - mx, pz - mz, ph - mh]
    ;(xx += x * x), (xz += x * z), (zz += z * z), (xh += x * h), (zh += z * h)
  }
  const det = xx * zz - xz * xz
  if (Math.abs(det) < 1) return () => mh
  const [a, b] = [(xh * zz - zh * xz) / det, (zh * xx - xh * xz) / det]
  return (x, z) => mh + a * (x - mx) + b * (z - mz)
}

/**
 * Whether the homes of a row were built as one: of one use and one age. A house and the shed against it, or a house of
 * 1925 and one of 1997, share a wall and no more.
 */
export const alike = (looks) => {
  if (looks.length < 2 || !looks.every((l) => homes.has(l?.use))) return false
  const [years, eras] = [looks.map((l) => l.built).filter(Boolean), new Set(looks.map((l) => l.era))]
  return new Set(looks.map((l) => l.use)).size === 1 && (years.length === looks.length ? Math.max(...years) - Math.min(...years) <= 3 : eras.size === 1)
}
/**
 * What the photograph from the air shows of a few rows and the record of the ground does not say: that the garages are
 * reached from behind (`back`) or from the front, the side the homes face where the street they are numbered on is not
 * it (`front`, a compass bearing), and that each has a garage of its own with a door for so many cars (`cars`), which the
 * County's record calls detached though it stands on the same slab. Before the homes with `wings` stand garages under a
 * whole hipped roof, two and two, of which the City's outlines have a part. In `pairs` every second home is the mirror of the one
 * before it, as the roofs show from above.
 */
const shown = {
  'row-city-108916': { wings: true },
  'row-city-134510': { wings: true },
  'row-city-183006': { wings: true },
  'row-city-263475': { wings: true },
  'row-city-652374': { back: true },
  'row-city-652379': { front: 310 },
  'row-city-149857': { back: true },
  'row-city-220906': { back: true },
  'row-city-653262': { back: true },
  'row-city-665952': { back: true },
  'row-city-169196': { back: true, pairs: true },
  'row-city-238131': { back: true, pairs: true },
  'row-city-139259': { pairs: true },
  'row-city-366456': { pairs: true },
  'row-city-665929': { cars: 1, pairs: true },
  'row-city-665937': { cars: 1, pairs: true },
  'row-city-665943': { cars: 1, pairs: true },
}
/**
 * The frame of a row of like homes: for each its place in the row, its left and right ends as seen from the front, and
 * whether it is the mirror of the first. Two homes are mirrored when the roof of the one, turned over, lies closer to the
 * roof of the other than it does as it is. Where a roof is as like either way, the side the drive comes in at decides.
 */
export function framed(members, name) {
  const known = shown[name] ?? {}
  const mid = (ring) => [0, 1].map((k) => ring.reduce((n, p) => n + p[k], 0) / ring.length)
  // The way the row faces: the way most of its homes do.
  const [fx, fz] = known.front !== undefined ? [Math.sin((known.front * Math.PI) / 180), -Math.cos((known.front * Math.PI) / 180)] : members.reduce(([x, z], m) => [x + Math.sin((m.look.front * Math.PI) / 180), z - Math.cos((m.look.front * Math.PI) / 180)], [0, 0])
  const list = members.map((m) => {
    const turn = bearing([m.walls[0], ...m.faces.map((r) => corners(r[0]))])
    // Out of the front, along whichever of the home's own directions looks most that way.
    const ways = [0, 1, 2, 3].map((k) => [Math.cos(turn + (k * Math.PI) / 2), Math.sin(turn + (k * Math.PI) / 2)])
    const out = ways.reduce((a, b) => (b[0] * fx + b[1] * fz > a[0] * fx + a[1] * fz ? b : a))
    // From left to right as seen by someone who looks at the front: east is to the right of one who looks north.
    const right = [out[1], -out[0]]
    const along = m.walls.flat().map((p) => p[0] * right[0] + p[1] * right[1]),
      ahead = Math.max(...m.walls.flat().map((p) => p[0] * out[0] + p[1] * out[1]))
    return { ...m, out, right, from: Math.min(...along), wide: Math.max(...along) - Math.min(...along), ahead, mid: mid(m.walls[0]) }
  })
  const [rx, rz] = list.reduce(([x, z], m) => [x + m.right[0], z + m.right[1]], [0, 0])
  // Seen from the front a row runs from left to right. One home behind another is no row, and has no frame.
  list.sort((p, q) => p.mid[0] * rx + p.mid[1] * rz - q.mid[0] * rx - q.mid[1] * rz)
  const [bins, depth] = [24, 50]
  const print = (m) => {
    const out = new Float32Array(bins * 60)
    const planes = m.faces.map((r) => ({ ring: corners(r[0]) })).map((p) => ({ ...p, at: planeOf(p.ring) }))
    for (let i = 0; i < bins; i++)
      for (let j = 0; j < 60; j++) {
        const [a, b] = [m.from + ((i + 0.5) * m.wide) / bins, m.ahead + 100 - (j + 0.5) * depth]
        const [x, z] = [m.right[0] * a + m.out[0] * b, m.right[1] * a + m.out[1] * b]
        for (const { ring, at } of planes) if (within(ring, x, z)) out[j * bins + i] = Math.max(out[j * bins + i], at(x, z))
      }
    return out
  }
  const prints = list.map(print)
  // One home stands a step ahead of the next in some rows: each is compared a little nearer and a little farther too.
  const apart = (p, q, over) => {
    let best = Infinity
    for (const step of [-2, -1, 0, 1, 2]) {
      let [sum, n] = [0, 0]
      for (let j = Math.max(0, step); j < Math.min(60, 60 + step); j++) for (let i = 0; i < bins; i++) (sum += Math.min(300, Math.abs(p[j * bins + i] - q[(j - step) * bins + (over ? bins - 1 - i : i)]))), n++
      best = Math.min(best, sum / n)
    }
    return best
  }
  const side = (m, p) => (p ? (p[0] * 10 * m.right[0] + p[1] * 10 * m.right[1] - m.from) / m.wide : undefined)
  const over = [false]
  for (let i = 1; i < list.length; i++) {
    if (known.pairs) {
      over.push(i % 2 === 1)
      continue
    }
    let [same, turned] = [0, 0]
    for (let k = 0; k < i; k++) {
      const [p, q] = [apart(prints[i], prints[k], false), apart(prints[i], prints[k], true)]
      ;(same += over[k] ? q : p), (turned += over[k] ? p : q)
    }
    if (Math.abs(same - turned) > 0.1 * (same + turned)) over.push(turned < same)
    else {
      const [mine, first] = [side(list[i], list[i].look.drive), side(list[0], list[0].look.drive)]
      over.push(mine !== undefined && first !== undefined && Math.abs(mine - first) > Math.abs(1 - mine - first) + 0.12)
    }
  }
  const middle = (values) => (values.length ? median(values) : undefined)
  const turned = (i, k) => (k === undefined ? undefined : over[i] ? 1 - k : k)
  const seen = (what) => middle(list.map((m, i) => turned(i, side(m, m.look[what]))).filter((k) => k !== undefined && k > -0.1 && k < 1.1))
  // Whether the drives come in from behind: a point nearer the back of the house than its front.
  const behind = list.filter((m) => m.look.drive).map((m) => {
    const all = m.walls.flat().map((p) => p[0] * m.out[0] + p[1] * m.out[1])
    return m.look.drive[0] * 10 * m.out[0] + m.look.drive[1] * 10 * m.out[1] < (Math.min(...all) + Math.max(...all)) / 2
  })
  // How high the walls of the house stand under its eaves: the roof over the highest wall that looks to the front, or to the
  // back where a garage stands before the front, the middle one of the row.
  const [ahead, behindIt] = [1, -1].map((way) => middle(list.map((m) => {
    const planes = m.faces.map((r) => ({ ring: corners(r[0]) })).map((p) => ({ ...p, at: planeOf(p.ring) }))
    const over = m.walls.flatMap((ring) => ring.map((p, i) => [p, ring[(i + 1) % ring.length]])).flatMap(([p, q]) => {
      const l = long(p, q)
      if (l < 150) return []
      const side = signed(m.walls[0]) > 0 ? way : -way
      const out = [((q[1] - p[1]) / l) * side, (-(q[0] - p[0]) / l) * side]
      if (out[0] * m.out[0] + out[1] * m.out[1] < 0.8) return []
      const [x, z] = [(p[0] + q[0]) / 2 - out[0] * 8 * way, (p[1] + q[1]) / 2 - out[1] * 8 * way]
      const heights = planes.filter(({ ring }) => within(ring, x, z)).map(({ at }) => at(x, z))
      return heights.length ? [Math.max(...heights)] : []
    })
    return over.length ? Math.max(...over) : undefined
  }).filter((h) => h !== undefined)))
  const eave = ahead === undefined ? behindIt : behindIt === undefined ? ahead : ahead < behindIt - 150 ? behindIt : ahead
  const back = known.back ?? (behind.length > 0 && behind.filter(Boolean).length > behind.length / 2)
  const [bay, door] = [seen('drive'), seen('path')]
  return new Map(
    list.map((m, i) => {
      const point = (a) => [0, 1].map((k) => Math.round((m.right[k] * a + m.out[k] * m.ahead) / 10))
      return [
        m.id,
        {
          n: i,
          of: list.length,
          from: point(m.from),
          to: point(m.from + m.wide),
          ...(over[i] ? { over: true } : {}),
          ...(bay !== undefined ? { bay: Math.round(bay * 100) / 100 } : {}),
          ...(back ? { back: true } : {}),
          ...(known.cars ? { cars: known.cars } : {}),
          ...(eave !== undefined ? { eave: Math.round(eave / 10) } : {}),
          ...(door !== undefined ? { door: Math.round(door * 100) / 100 } : {}),
        },
      ]
    }),
  )
}
/** Readings of one thing on the homes of a row that differ by no more than the reading does are one reading: the commonest, or the middle one. */
export function oneTone(colors, within = 14) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const known = colors.filter(Boolean)
  if (!known.length) return colors
  const groups = []
  for (const c of known) {
    const home = groups.find((g) => rgb(g[0]).every((v, k) => Math.abs(v - rgb(c)[k]) <= within))
    if (home) home.push(c)
    else groups.push([c])
  }
  const tone = (g) => '#' + [0, 1, 2].map((k) => median(g.map((c) => rgb(c)[k])).toString(16).padStart(2, '0')).join('')
  return colors.map((c) => c && tone(groups.find((g) => g.includes(c))))
}

/** Of several readings of one paint the one that lies nearest to all the others: a color someone saw, and not the lightest or the darkest of them. */
export function middle(colors) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const far = (c) => colors.reduce((n, o) => n + Math.hypot(...rgb(c).map((v, k) => v - rgb(o)[k])), 0)
  return colors.map((c) => [far(c), c]).sort(([a, c], [b, d]) => a - b || (c < d ? -1 : 1))[0]?.[1]
}
