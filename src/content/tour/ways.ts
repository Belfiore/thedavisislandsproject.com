// The island's sidewalks and streets as two graphs, one to walk and one to drive, and the way
// between two places on either. Used when the tour is compiled and by its tests, never by the page.
//
// On foot, a line keeps to the sidewalks: those the lidar of January 2025 measured, then the paths
// and crossings of OpenStreetMap. Gaps at driveways are bridged. A side street may be crossed where
// its sidewalks break for it; a boulevard only at a crossing that is mapped or that was seen painted
// on the aerial photograph (data/tour/crossings.json). The middle of a quiet street is a last resort.
import { apart, crosses, metres } from './ground'
import type { Point } from './types'

export type Feature = { id: string; kind: string; shape: string; at: Point[]; tags: Record<string, string> }
export type Surveyed = { line: Point[] }
export type Crossing = { id: string; line: Point[]; note: string }

type Link = { to: number; cost: number; metres: number; kind: LinkKind; name: string }
export type LinkKind = 'walk' | 'crossing' | 'gap' | 'street' | 'boulevard'
export type Graph = { points: Point[]; links: Link[][] }
export type Way = { line: Point[]; metres: number; parts: { kind: LinkKind; name: string; metres: number }[] }

const big = /^(tertiary|secondary|primary)/
const shut = (tags: Record<string, string>) => /^(private|no|permit)$/.test(tags.access ?? '')

class Builder {
  points: Point[] = []
  links: Link[][] = []
  private flat: [number, number][] = []
  private cells = new Map<string, number[]>()
  private key = (x: number, y: number) => Math.floor(x / 5) + ',' + Math.floor(y / 5)
  add(p: Point, merge = 0.4) {
    const near = this.near(p, merge)
    if (near.length) return near[0].i
    const i = this.points.push(p) - 1
    this.links.push([])
    const [x, y] = metres(p),
      k = this.key(x, y)
    this.flat.push([x, y])
    const cell = this.cells.get(k)
    if (cell) cell.push(i)
    else this.cells.set(k, [i])
    return i
  }
  near(p: Point, most: number) {
    const [x, y] = metres(p),
      n = Math.ceil(most / 5),
      out: { i: number; d: number }[] = []
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++)
        for (const i of this.cells.get(Math.floor(x / 5) + a + ',' + (Math.floor(y / 5) + b)) ?? []) {
          const d = Math.hypot(x - this.flat[i][0], y - this.flat[i][1])
          if (d <= most) out.push({ i, d })
        }
    return out.sort((a, b) => a.d - b.d)
  }
  join(a: number, b: number, kind: LinkKind, name: string, weigh: number, extra = 0, oneway = false) {
    if (a === b) return
    const m = apart(this.points[a], this.points[b])
    this.links[a].push({ to: b, cost: m * weigh + extra, metres: m, kind, name })
    if (!oneway) this.links[b].push({ to: a, cost: m * weigh + extra, metres: m, kind, name })
  }
  /** A line, in pieces of at most three metres, so that others can meet it anywhere. */
  line(line: readonly Point[], kind: LinkKind, name: string, weigh: number, extra = 0, oneway = false) {
    const made: number[] = []
    line.forEach((p, i) => {
      if (i) {
        const q = line[i - 1],
          n = Math.ceil(apart(q, p) / 3)
        for (let k = 1; k < n; k++) made.push(this.add([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n]))
      }
      made.push(this.add(p))
    })
    made.forEach((n, i) => i && this.join(made[i - 1], n, kind, name, weigh, i === 1 ? extra : 0, oneway))
    return made
  }
}

export function walking(features: Feature[], sidewalks: Surveyed[], paths: Surveyed[], painted: Crossing[], lawns: Crossing[] = []): Graph {
  const g = new Builder()
  const roads = features.filter((f) => f.kind === 'road' && f.shape === 'line' && f.tags.highway !== 'service')
  const ends: { i: number; line: number }[] = []
  const of = new Map<number, Set<number>>()
  let count = 0
  const lay = (line: Point[], kind: LinkKind, name: string, weigh: number, extra = 0) => {
    const id = count++
    const made = g.line(line, kind, name, weigh, extra)
    for (const i of made) of.set(i, (of.get(i) ?? new Set()).add(id))
    ends.push({ i: made[0], line: id }, { i: made[made.length - 1], line: id })
  }
  for (const s of sidewalks) lay(s.line, 'walk', 'sidewalk', 1)
  for (const s of paths) lay(s.line, 'walk', 'path', 1)
  for (const c of painted) lay(c.line, 'crossing', 'crossing', 1, 4)
  for (const l of lawns) lay(l.line, 'walk', 'lawn', 1)
  for (const f of features) {
    if (f.shape !== 'line' || shut(f.tags)) continue
    if (f.kind === 'crossing') lay(f.at, 'crossing', 'crossing', 1, 4)
    else if (f.kind === 'path' && !f.tags.indoor) lay(f.at, 'walk', f.tags.footway === 'sidewalk' ? 'sidewalk' : 'path', 1.15)
  }
  const walkEnds = [...ends]
  // The streets whose middle a straight line would cross.
  const boxes = roads.map((r) => [Math.min(...r.at.map((p) => p[0])), Math.min(...r.at.map((p) => p[1])), Math.max(...r.at.map((p) => p[0])), Math.max(...r.at.map((p) => p[1]))])
  const over = (a: Point, b: Point) =>
    roads.filter((r, n) => {
      const [w, s, e, t] = boxes[n]
      if (Math.max(a[0], b[0]) < w || Math.min(a[0], b[0]) > e || Math.max(a[1], b[1]) < s || Math.min(a[1], b[1]) > t) return false
      return r.at.some((_, i) => i && crosses(a, b, r.at[i - 1], r.at[i]))
    })
  for (const { i, line } of walkEnds) {
    const p = g.points[i]
    let met = 0
    for (const { i: j, d } of g.near(p, 22)) {
      if (j === i || of.get(j)?.has(line)) continue
      if (d > 5 && met > 5) break
      const [street] = over(p, g.points[j])
      if (street) {
        if (big.test(street.tags.highway ?? '') || d > 20) continue
        g.join(i, j, 'crossing', street.tags.name ?? 'street', 1.2, 8)
      } else {
        if (d > 16) continue
        g.join(i, j, 'gap', 'sidewalk', d < 5 ? 1.05 : 1.6, d < 5 ? 0 : 3)
      }
      met++
    }
  }
  // The corners of quiet streets, where the walks turn without a break: straight over to the nearest walk on the other side.
  const met = new Map<string, Set<string>>()
  for (const r of roads) for (const p of r.at) met.set(p.join(), (met.get(p.join()) ?? new Set()).add((r.tags.name ?? r.id) + '|' + r.id))
  for (const [k, names] of met) {
    if (names.size < 2) continue
    const corner = k.split(',').map(Number) as unknown as Point
    const close = g.near(corner, 26).filter(({ i }) => g.links[i].some((l) => l.kind === 'walk'))
    for (const { i } of close) {
      let best: { j: number; d: number; name: string } | undefined
      for (const { i: j } of close) {
        const d = apart(g.points[i], g.points[j])
        if (j === i || d > 25 || d < 6 || (best && d >= best.d)) continue
        const cut = over(g.points[i], g.points[j])
        if (new Set(cut.map((r) => r.tags.name ?? r.id)).size === 1 && !cut.some((r) => big.test(r.tags.highway ?? ''))) best = { j, d, name: cut[0].tags.name ?? 'street' }
      }
      if (best) g.join(i, best.j, 'crossing', best.name, 1.2, 9)
    }
  }
  // The street itself, for the few places with no walk: costly, and the boulevard costlier.
  for (const r of roads) {
    if (shut(r.tags) || r.tags.foot === 'no') continue
    const boulevard = big.test(r.tags.highway ?? '')
    const made = g.line(r.at, boulevard ? 'boulevard' : 'street', r.tags.name ?? 'street', boulevard ? 30 : 4)
    if (boulevard) continue
    for (const i of [made[0], made[made.length - 1]])
      for (const { i: j, d } of g.near(g.points[i], 9).slice(0, 6)) if (!made.includes(j)) g.join(i, j, 'street', r.tags.name ?? 'street', 4, d < 1 ? 0 : 4)
  }
  return { points: g.points, links: g.links }
}

export function driving(features: Feature[]): Graph {
  const g = new Builder()
  for (const f of features) {
    if (f.kind !== 'road' && f.kind !== 'parking-aisle') continue
    if (f.shape !== 'line' || shut(f.tags)) continue
    // Carts may not use the bridges to the mainland.
    if (/bridge/i.test(f.tags.name ?? '') || f.tags.bridge) continue
    const lane = f.tags.highway === 'service' || f.kind === 'parking-aisle'
    const back = f.tags.oneway === '-1'
    g.line(back ? [...f.at].reverse() : f.at, 'street', f.tags.name ?? (lane ? 'drive' : 'street'), lane ? 2 : 1, 0, back || f.tags.oneway === 'yes' || f.tags.junction === 'roundabout')
  }
  return { points: g.points, links: g.links }
}

/** The cheapest way through every place in turn. A place joins the graph at the nearest point that leads on. */
export function way(graph: Graph, through: readonly Point[], reach = 30): Way {
  const nearest = (p: Point) => {
    let best = -1,
      least = reach
    graph.points.forEach((q, i) => {
      if (!graph.links[i].length) return
      // The middle of a boulevard is not a place to set out from.
      const d = apart(p, q) + (graph.links[i].every((l) => l.kind === 'boulevard') ? 15 : graph.links[i].every((l) => l.kind === 'street') ? 4 : 0)
      if (d < least) [best, least] = [i, d]
    })
    if (best < 0) throw new Error('No way within ' + reach + ' m of ' + p.join(', '))
    return best
  }
  const line: Point[] = [through[0]],
    parts: Way['parts'] = []
  let total = 0
  const run = (kind: LinkKind, name: string, m: number) => {
    total += m
    const last = parts[parts.length - 1]
    if (last && last.kind === kind && last.name === name) last.metres += m
    else parts.push({ kind, name, metres: m })
  }
  for (let k = 1; k < through.length; k++) {
    const from = nearest(through[k - 1]),
      to = nearest(through[k])
    const cost = new Float64Array(graph.points.length).fill(Infinity),
      came: (undefined | { i: number; link: Link })[] = new Array(graph.points.length)
    const heap: [number, number][] = [[0, from]]
    cost[from] = 0
    while (heap.length) {
      const [d, i] = pop(heap)
      if (i === to) break
      if (d > cost[i]) continue
      for (const link of graph.links[i]) {
        const next = d + link.cost
        if (next < cost[link.to]) {
          cost[link.to] = next
          came[link.to] = { i, link }
          push(heap, [next, link.to])
        }
      }
    }
    if (from !== to && !came[to]) throw new Error('No way from ' + through[k - 1].join(', ') + ' to ' + through[k].join(', '))
    const back: { i: number; link: Link }[] = []
    for (let i = to; i !== from; ) {
      const c = came[i]!
      back.push({ i, link: c.link })
      i = c.i
    }
    if (k === 1) {
      const m = apart(through[0], graph.points[from])
      if (m > 0.5) run('walk', 'approach', m)
    }
    line.push(graph.points[from])
    for (const { i, link } of back.reverse()) {
      line.push(graph.points[i])
      run(link.kind, link.name, link.metres)
    }
    if (k === through.length - 1) {
      const m = apart(through[k], graph.points[to])
      if (m > 0.5) run('walk', 'approach', m)
      line.push(through[k])
    }
  }
  return { line: smooth(line, 0.7), metres: total, parts }
}

const push = (h: [number, number][], v: [number, number]) => {
  h.push(v)
  for (let i = h.length - 1; i; ) {
    const p = (i - 1) >> 1
    if (h[p][0] <= h[i][0]) break
    ;[h[p], h[i]] = [h[i], h[p]]
    i = p
  }
}
const pop = (h: [number, number][]) => {
  const top = h[0],
    last = h.pop()!
  if (h.length) {
    h[0] = last
    for (let i = 0; ; ) {
      const l = 2 * i + 1,
        r = l + 1
      let m = i
      if (l < h.length && h[l][0] < h[m][0]) m = l
      if (r < h.length && h[r][0] < h[m][0]) m = r
      if (m === i) break
      ;[h[m], h[i]] = [h[i], h[m]]
      i = m
    }
  }
  return top
}

/** Drops the points of a line that lie within `most` metres of the straight between their neighbours. */
export function smooth(line: readonly Point[], most: number): Point[] {
  const pts = line.filter((p, i) => !i || apart(p, line[i - 1]) > 0.2)
  if (pts.length < 3) return pts
  const xy = pts.map(metres)
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const go = (a: number, b: number) => {
    let far = 0,
      at = -1
    const [ax, ay] = xy[a],
      [bx, by] = xy[b],
      l = Math.hypot(bx - ax, by - ay)
    for (let i = a + 1; i < b; i++) {
      const d = l < 0.01 ? Math.hypot(xy[i][0] - ax, xy[i][1] - ay) : Math.abs((by - ay) * (xy[i][0] - ax) - (bx - ax) * (xy[i][1] - ay)) / l
      if (d > far) [far, at] = [d, i]
    }
    if (far > most) {
      keep[at] = 1
      go(a, at)
      go(at, b)
    }
  }
  go(0, pts.length - 1)
  return pts.filter((_, i) => keep[i])
}
export const lengthOf = (line: readonly Point[]) => line.reduce((n, p, i) => (i ? n + apart(line[i - 1], p) : 0), 0)
