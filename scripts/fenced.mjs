// Sets the measured barriers into what stands round them, for the compile step. The lidar gives a fence as a line with a height.
// Where that line crosses a drive or a walk, what it saw standing there is a gate; where it runs on into a house, a pool, a
// street or a trunk, the line was drawn a little too far. So here each is cut and joined:
//
//   · its end is drawn out to the wall of a house, or to the fence beside it, that it stops a little short of;
//   · nothing of it stands in a house, a pool, a pool's cage, a carriageway or a trunk, but for the few seen to stand in the water (`wet`);
//   · it has a gate as wide as the drive or the walk that passes through it, and a hedge has a gap there;
//   · the pieces of one fence have one tone, for the aerial read each apart, and with the lawn beside it mixed in.
//
// Lengths are decimetres of the scene, as in the rest of the compile step. The gates are estimated: that one stands there is
// read from the line and the paving, and how it opens is the ordinary make for its width. No record says either.
import { chance, filed, inside } from './parked.mjs'

/** The kinds of gate by their number, as src/atlas/yards.ts reads them. */
export const leaves = ['single', 'double', 'sliding', 'arch', 'open', 'pipe']
/** How far inside the outline of its roof the wall of a house stands. */
const under = 8
const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
const pairs = (p) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]])
/** How far a place is from the edge of a ring, or from an open line. */
const edge = (r, x, z, closed = true) => {
  let least = Infinity
  for (let i = 0; i + (closed ? 0 : 3) < r.length; i += 2) {
    const [ax, az] = [r[i], r[i + 1]]
    const [dx, dz] = [r[(i + 2) % r.length] - ax, r[(i + 3) % r.length] - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return least
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const hexed = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
const lightOf = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11
/** The ordinary tones of boards here, from new cedar to boards gone silver, and the stains. For a fence whose own could not be read. */
const boards = ['#a58a68', '#94806a', '#8b8172', '#9a9284', '#857a6c', '#7d6650', '#6f5a48', '#a39a8a', '#8c7458', '#776c60', '#b09672', '#5f4d40']
/**
 * The tone of a fence as it was read, without what the lawn, the leaves and the shade beside it gave it: a top a hand wide is a
 * pixel or two of the aerial. Boards are never green, and no paint on a wall here is either; how light it is stays.
 */
export function cleaned(material, hex) {
  const c = rgb(hex)
  const light = lightOf(c)
  if (material === 'wood') {
    const green = c[1] - (c[0] + c[2]) / 2
    // Read against the grass it leans to green: that much of it goes, and the rest of its color is weathered timber's.
    const warm = Math.max(4, Math.min(26, (c[0] - c[2]) * 0.6))
    const to = Math.max(74, Math.min(182, light * 0.92 + 8))
    return green > 3 || Math.max(...c) - Math.min(...c) > 44 ? hexed([to + warm * 0.55, to - warm * 0.02, to - warm * 0.62]) : hexed(c.map((v) => v * (to / Math.max(30, light))))
  }
  if (material === 'vinyl') return hexed([Math.max(228, light + 14), Math.max(226, light + 12), Math.max(219, light + 5)])
  if (material === 'stucco') {
    // Painted, and pale as a rule. What was read darker than its paint can be was read in the shade of a tree.
    const to = light < 150 ? 176 + light * 0.18 : light
    const own = c.map((v) => v - light)
    const green = Math.max(0, own[1] - (own[0] + own[2]) / 2)
    return hexed([to + own[0] * 0.7 + green * 0.5 + 3, to + (own[1] - green) * 0.7, to + own[2] * 0.7 - 3])
  }
  return hex
}

/**
 * `rows` are the barriers of the survey as the map takes them, with `read` false where no tone was read. Everything else lies round
 * them, as rings and lines of decimetres: `houses` with the tone of their walls, `pools` with their cages, `cages` that stand over none, the streets, the
 * drives, the walks and paths with their width, and the trunks as [east, south, radius].
 */
export function fenced({ rows, houses, pools, cages = [], roads, drives, walks, paths, trunks }) {
  const near = { house: filed(houses, (h) => h.r), pool: filed(pools, (p) => p.r), cage: filed([...pools.flatMap((p) => p.g ?? []), ...cages].map((g) => g.r), (r) => r), road: filed(roads, (r) => r.r), drive: filed(drives, (r) => r), walk: filed(walks, (r) => r), path: filed(paths, (w) => w.p), trunk: filed(trunks, ([x, z, r]) => [x - r, z - r, x + r, z + r]) }
  const counts = { drawnOut: 0, joined: 0, cut: 0, gates: 0, gaps: 0, dropped: 0, trunks: 0, aside: 0 }
  const kept = rows.map((row) => ({ ...row, p: [...row.p] }))
  const stands = (row) => row.k !== 'seawall'
  const thin = (row) => stands(row) && row.k !== 'hedge' && row.k !== 'net' && row.k !== 'backstop'
  const lines = kept.filter(thin)

  // A fence beside a public walk stands behind it, not on it: the walk's width was read apart, and a line that runs along
  // it was read up to a hand or two too near.
  for (const row of lines) {
    if (row.p.length !== 4) continue
    const [ax, az, bx, bz] = row.p
    const l = long([ax, az], [bx, bz])
    if (l < 25) continue
    const n = [-(bz - az) / l, (bx - ax) / l]
    let most = 0
    let side = 0
    let on = 0
    for (let k = 1; k < 10; k++) {
      const [x, z] = [ax + ((bx - ax) * k) / 10, az + ((bz - az) * k) / 10]
      const w = near.path(x, z).find((w) => edge(w.p, x, z, false) < w.w / 2 + 1)
      if (!w) continue
      on++
      const off = edge(w.p, x, z, false)
      const out = w.w / 2 + 2 - off
      if (out > most) [most, side] = [out, edge(w.p, x + n[0], z + n[1], false) > off ? 1 : -1]
    }
    if (on < 6 || most > 10) continue
    row.p = [ax + n[0] * most * side, az + n[1] * most * side, bx + n[0] * most * side, bz + n[1] * most * side]
    counts.aside++
  }

  // The ends: out to the wall of a house or to the fence that stands there.
  const file = filed(lines, (row) => row.p)
  for (const row of lines) {
    for (const end of [0, 1]) {
      const at = end ? row.p.length - 2 : 0,
        back = end ? at - 2 : 2
      const p = [row.p[at], row.p[at + 1]],
        q = [row.p[back], row.p[back + 1]]
      const l = long(q, p)
      if (l < 4) continue
      const way = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]
      const beside = new Set([0, 1, 2, 3].flatMap((k) => [[12, 0], [-12, 0], [0, 12], [0, -12]].map(([i, j]) => file(p[0] + i * (k > 1 ? 1 : 0), p[1] + j * (k > 1 ? 1 : 0))).flat()))
      let to
      for (const other of beside) {
        if (other === row) continue
        const away = edge(other.p, ...p, false)
        if (away > 9) continue
        if (away < 0.6) {
          to = undefined
          break
        }
        // The nearest place on the other: its end where that is near, else straight on to its line.
        const ends = [[other.p[0], other.p[1]], other.p.slice(-2)].map((e) => [long(p, e), e]).sort((a, b) => a[0] - b[0])[0]
        const on = ends[0] < 9 ? ends[1] : undefined
        if (on && (!to || long(p, on) < long(p, to))) to = on
        else if (!on)
          for (let d = 0.5; d < 13 && !to; d += 0.5) {
            const x = [p[0] + way[0] * d, p[1] + way[1] * d]
            if (edge(other.p, ...x, false) < 0.5) to = x
          }
      }
      if (to) {
        row.p[at] = to[0]
        row.p[at + 1] = to[1]
        counts.joined++
        continue
      }
      for (const { r } of near.house(...p)) {
        const inIt = inside(r, ...p)
        const off = edge(r, ...p)
        if (inIt ? off > under : off > 14) continue
        // Straight on until it is as far in as the wall.
        for (let d = 1; d < 34; d++) {
          const x = [p[0] + way[0] * d, p[1] + way[1] * d]
          if (inside(r, ...x) && edge(r, ...x) >= under) {
            row.p[at] = x[0]
            row.p[at + 1] = x[1]
            counts.drawnOut++
            break
          }
        }
        break
      }
    }
  }

  // Every row is walked a decimetre at a time, and what stands in its way is noted.
  const out = []
  for (const row of kept) {
    if (!stands(row)) {
      out.push(row)
      continue
    }
    const p = pairs(row.p)
    const hedge = row.k === 'hedge'
    const wide = hedge ? 2 : 1
    const steps = []
    let run = 0
    for (let i = 0; i + 1 < p.length; i++) {
      const l = long(p[i], p[i + 1])
      const n = Math.max(1, Math.round(l))
      for (let k = 0; k < n; k++) steps.push({ x: p[i][0] + ((p[i + 1][0] - p[i][0]) * (k + 0.5)) / n, z: p[i][1] + ((p[i + 1][1] - p[i][1]) * (k + 0.5)) / n, s: run + (l * (k + 0.5)) / n })
      run += l
    }
    const fixed = row.k === 'net' || row.k === 'backstop' || row.k === 'rail'
    for (const s of steps) {
      const { x, z } = s
      if (near.house(x, z).some(({ r }) => inside(r, x, z) && edge(r, x, z) > under + 1)) s.on = 'house'
      else if (fixed) continue
      else if (row.wet) continue
      else if (near.pool(x, z).some(({ r }) => inside(r, x, z)) || near.cage(x, z).some((r) => inside(r, x, z) && edge(r, x, z) > (hedge ? 1 : 3))) s.on = 'pool'
      else if (near.road(x, z).some(({ r, h = [] }) => inside(r, x, z) && edge(r, x, z) > 2 && !h.some((hole) => inside(hole, x, z)))) s.on = 'road'
      else if (row.k === 'gate') continue
      else {
        const drive = near.drive(x, z).find((r) => inside(r, x, z))
        const walk = drive ? undefined : near.walk(x, z).find((r) => inside(r, x, z))
        const path = drive || walk ? undefined : near.path(x, z).find((w) => edge(w.p, x, z, false) < w.w / 2 - 1)
        if (drive) [s.on, s.deep] = ['drive', edge(drive, x, z)]
        else if (walk) [s.on, s.deep] = ['walk', edge(walk, x, z)]
        else if (path) [s.on, s.deep] = ['path', path.w / 2 - edge(path.p, x, z, false)]
        if (!hedge && near.trunk(x, z).some(([a, b, r]) => Math.hypot(a - x, b - z) < r + wide)) s.trunk = true
      }
    }
    // What passes through it, from one step to the next.
    const openings = []
    for (let i = 0; i < steps.length; ) {
      const kind = steps[i].on
      let j = i
      while (j < steps.length && steps[j].on === kind) j++
      if (['drive', 'walk', 'path'].includes(kind)) {
        const from = i ? (steps[i - 1].s + steps[i].s) / 2 : 0,
          to = j < steps.length ? (steps[j - 1].s + steps[j].s) / 2 : run
        const w = to - from
        const deep = Math.max(...steps.slice(i, j).map((s) => s.deep))
        const [least, most, in_] = kind === 'drive' ? [21, 78, 8] : kind === 'walk' ? [6, 42, 2.5] : [6, 45, 3]
        if (w >= least && w <= most && deep >= in_) {
          const [x, z] = [Math.round(steps[(i + j) >> 1].x), Math.round(steps[(i + j) >> 1].z)]
          if (kind === 'path' || hedge) openings.push([(from + to) / 2, hedge ? Math.max(12, w) : w, 4])
          else if (kind === 'walk') openings.push([(from + to) / 2, Math.max(10, Math.min(15, w)), row.t <= 14 && row.m !== 'chain-link' && row.m !== 'iron' && chance(x, z, 71) < 0.35 ? 3 : 0])
          else openings.push([(from + to) / 2, w, w > 42 && row.m !== 'wood' && row.m !== 'picket' && chance(x, z, 72) < 0.5 ? 2 : 1])
        }
      }
      i = j
    }
    // What is left of it where nothing solid stands in its way.
    const pieces = []
    let start
    const gone = (s) => s.on === 'house' || s.on === 'pool' || s.on === 'road' || (s.trunk && !openings.some(([at, w]) => Math.abs(s.s - at) < w / 2 + 1))
    if (steps.some((s) => s.trunk)) counts.trunks++
    for (let i = 0; i <= steps.length; i++) {
      const s = steps[i]
      if (s && !gone(s)) start ??= i ? (steps[i - 1].s + s.s) / 2 : 0
      else if (start !== undefined) {
        pieces.push([start, s ? (steps[i - 1].s + s.s) / 2 : run])
        start = undefined
      }
    }
    if (pieces.length !== 1 || pieces[0][1] - pieces[0][0] < run - 0.5) counts.cut++
    const place = (m) => {
      let left = m
      for (let i = 0; i + 1 < p.length; i++) {
        const l = long(p[i], p[i + 1])
        if (left <= l || i === p.length - 2) return [[p[i][0] + ((p[i + 1][0] - p[i][0]) * Math.min(left, l)) / (l || 1), p[i][1] + ((p[i + 1][1] - p[i][1]) * Math.min(left, l)) / (l || 1)], i]
        left -= l
      }
    }
    for (const [from, to] of pieces) {
      // A stub left over beside a house or a trunk is no fence.
      if (to - from < Math.min(9, run * 0.9)) {
        counts.dropped++
        continue
      }
      const [[a, i], [b, j]] = [place(from), place(to)]
      const line = [a, ...p.slice(i + 1, j + 1), b].filter((c, k, all) => !k || long(c, all[k - 1]) > 0.3)
      if (line.length < 2) continue
      const its = openings.filter(([at, w]) => at - w / 2 > from - 2 && at + w / 2 < to + 2).map(([at, w, kind]) => [Math.round((at - from) * 10) / 10, Math.round(w * 10) / 10, kind])
      counts.gates += its.filter((o) => o[2] !== 4).length
      counts.gaps += its.filter((o) => o[2] === 4).length
      if (hedge) {
        // A hedge is planted in lengths, so a gap in it parts it.
        let at = from
        for (const [middle, w] of [...its.map(([m, w]) => [m + from, w]).sort((a, b) => a[0] - b[0]), [to + 1e6, 0]]) {
          const end = Math.min(to, middle - w / 2)
          if (end - at >= 6) {
            const [[c, k], [d, n]] = [place(at), place(end)]
            out.push({ ...row, p: [c, ...p.slice(k + 1, n + 1), d].filter((c, k, all) => !k || long(c, all[k - 1]) > 0.3).flat().map((v) => Math.round(v * 10) / 10) })
          }
          at = middle + w / 2
        }
        continue
      }
      const across = long(line[0], line.at(-1))
      const { opens, tall, ajar } = row.gate ?? {}
      const o = row.k === 'gate' ? [[Math.round(across * 5) / 10, Math.round(across * 10) / 10, opens ? leaves.indexOf(opens) : across > 19 ? 1 : 0, ...(tall || ajar ? [Math.round((tall ?? 0) * 10)] : []), ...(ajar ? [1] : [])]] : its
      out.push({ ...row, p: line.flat().map((v) => Math.round(v * 10) / 10), ...(o.length ? { o } : {}) })
    }
  }

  // The tones: the pieces of one fence are found by their ends, and take the middle of what was read of them.
  const tinted = out.filter((row) => row.c && ['wood', 'vinyl', 'stucco'].includes(row.m) && row.read !== undefined)
  const mine = new Map(tinted.map((row) => [row, row]))
  const root = (row) => {
    let r = row
    while (mine.get(r) !== r) r = mine.get(r)
    return r
  }
  const by = filed(tinted, (row) => row.p)
  for (const row of tinted)
    for (const e of [row.p.slice(0, 2), row.p.slice(-2)])
      for (const other of by(...e)) if (other !== row && other.m === row.m && Math.abs(other.t - row.t) <= 3 && edge(other.p, ...e, false) < 4 && root(other) !== root(row)) mine.set(root(other), root(row))
  const groups = Map.groupBy(tinted, root)
  for (const [first, group] of groups) {
    // A long fence passes behind several lots, and is not all one person's.
    const read = group.filter((row) => row.read)
    let tone
    if (read.length) {
      const all = read.map((row) => rgb(cleaned(row.m, row.c))).sort((a, b) => lightOf(a) - lightOf(b))
      tone = hexed(all[all.length >> 1])
    } else if (first.m === 'stucco') {
      // A garden wall is painted with its house as a rule.
      const [x, z] = first.p
      const house = near.house(x, z).filter((h) => h.wall).map((h) => [edge(h.r, x, z), h]).sort((a, b) => a[0] - b[0])[0]
      tone = house && house[0] < 120 ? house[1].wall : undefined
    } else if (first.m === 'wood') tone = boards[Math.floor(chance(first.p[0], first.p[1], 73) * boards.length)]
    for (const row of group) {
      const own = row.read ? rgb(cleaned(row.m, row.c)) : undefined
      row.c = tone ? (own ? hexed(rgb(tone).map((v, i) => v * 0.65 + own[i] * 0.35)) : tone) : row.c
    }
  }
  for (const row of out) {
    delete row.read
    delete row.gate
    delete row.wet
  }
  return { rows: out, counts }
}
