// The island's streets as a graph that can be driven and walked: junctions, the stretches between
// them, which way a one-way stretch runs, which stretches are bridge spans, and routes over it.
//
// Everything comes from the lines the atlas already draws (public/atlas.json, OpenStreetMap).
// The extract kept each way's points and kind and dropped its tags, so nothing here knows a
// street's name or a `oneway` tag. Which stretches are one-way is worked out from the geometry:
//
//   - A way with a point off the land is a bridge span. The two spans of the Davis Islands
//     bridges are drawn as two ways, and each is one-way in the order of its points (the two run
//     opposite ways, as traffic on the right needs).
//   - That direction carries on down the ways that follow a span end to end, until the first
//     junction where another street joins.
//   - A way that closes on itself is a roundabout, driven in the order of its points.
//   - Two short ways of one kind that share both ends and run opposite ways are the two sides of
//     a median, each one-way.
//
// Every other street is two-way, and traffic keeps to the right of its centreline. These are
// inferences, not a survey of signs; DATA_SOURCES.md says so.
//
// Pure: no three.js and no clock.
import { local, type AtlasData } from '../geo'
import { dense, fillet, pathOf, trackOf, type Track, type XZ } from '../paths'

export type RoadKind = 'tertiary' | 'unclassified' | 'residential' | 'service' | 'footway' | 'cycleway' | 'path' | 'taxiway'
export const driven: RoadKind[] = ['tertiary', 'unclassified', 'residential', 'service']
/** What is walked: the paths, and the kerb of every street but a service lane. */
export const walked: RoadKind[] = ['footway', 'cycleway', 'path', 'residential', 'unclassified', 'tertiary']
/** Every kind the graph is made of. */
export const travelled: RoadKind[] = ['tertiary', 'unclassified', 'residential', 'service', 'footway', 'cycleway', 'path']

/** How wide each kind of street is drawn (geometry.ts), in metres. */
export const widths: Record<RoadKind, number> = { tertiary: 9, unclassified: 7, residential: 7, service: 4, footway: 1.8, cycleway: 2, path: 1.5, taxiway: 10 }
/**
 * The speed a car holds on each kind of street, in metres a second: the boulevard about 40 km/h,
 * a residential street about 30, a service lane or car park at a crawl. Illustrative: chosen so a
 * miniature reads as calm, not taken from posted limits.
 */
export const speeds: Record<RoadKind, number> = { tertiary: 11, unclassified: 9.5, residential: 8, service: 4.2, footway: 1.4, cycleway: 5, path: 1.4, taxiway: 6 }
/** How much longer a metre of each kind counts when a route is chosen: through traffic keeps to the boulevard. */
const reluctance: Record<RoadKind, number> = { tertiary: 1, unclassified: 1.05, residential: 1.25, service: 2.2, footway: 1, cycleway: 0.8, path: 1, taxiway: 1 }

export type Edge = {
  /** The OpenStreetMap way this stretch is part of. */
  way: number
  kind: RoadKind
  /** The junctions at its two ends. */
  a: number
  b: number
  /** Its points from `a` to `b`, in scene metres. */
  line: XZ[]
  length: number
  /** Driven from `a` to `b` only. */
  oneway: boolean
  /** A bridge span: some of it is off the land. */
  bridge: boolean
}
export type Net = {
  x: number[]
  z: number[]
  edges: Edge[]
  /** For each junction, the stretches that meet there. */
  at: number[][]
}

const inside = (x: number, z: number, ring: XZ[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
const long = (line: XZ[]) => line.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)

/**
 * The graph of the ways of the kinds given. A junction is a point where a way ends or that two
 * ways share; a way longer than `most` metres between junctions is given one in the middle, so
 * that a trip can end part of the way down a long street.
 */
export function network(data: AtlasData, kinds: RoadKind[], most = 90, dry?: (x: number, z: number) => boolean): Net {
  const land = data.land.map((ring) => ring.map(local) as XZ[])
  // `dry` is a quicker answer where the caller has one (the scene's shore field); the outline itself is the default.
  const onLand = (p: XZ) => (dry ? dry(p[0], p[1]) : land.some((ring) => inside(p[0], p[1], ring)))
  const ways = data.lines.filter((l) => (kinds as string[]).includes(l.kind)).map((l) => ({ id: l.id, kind: l.kind as RoadKind, keys: l.p.map((q) => q[0].toFixed(7) + ',' + q[1].toFixed(7)), line: l.p.map(local) as XZ[] }))
  // How many times each point is used, and by how many ways it is an end.
  const uses = new Map<string, number>()
  for (const w of ways) w.keys.forEach((k, i) => uses.set(k, (uses.get(k) ?? 0) + (i === 0 || i === w.keys.length - 1 ? 2 : 1)))
  const index = new Map<string, number>()
  const net: Net = { x: [], z: [], edges: [], at: [] }
  const node = (key: string, p: XZ) => {
    let n = index.get(key)
    if (n === undefined) {
      n = net.x.length
      index.set(key, n)
      net.x.push(p[0])
      net.z.push(p[1])
      net.at.push([])
    }
    return n
  }
  const edge = (w: (typeof ways)[number], from: number, to: number, a: number, b: number, bridge: boolean, oneway: boolean) => {
    const line = w.line.slice(from, to + 1)
    net.at[a].push(net.edges.length)
    if (b !== a) net.at[b].push(net.edges.length)
    net.edges.push({ way: w.id, kind: w.kind, a, b, line, length: long(line), oneway, bridge })
  }
  for (const w of ways) {
    const street = (driven as string[]).includes(w.kind) && w.kind !== 'service'
    const bridge = w.line.some((p) => !onLand(p))
    // A small closed way is a roundabout; a long one is a street that comes back on itself, and is two-way.
    const round = (driven as string[]).includes(w.kind) && w.keys.length > 3 && w.keys[0] === w.keys[w.keys.length - 1] && long(w.line) < 200
    // A span and a roundabout are driven one way. A footway or a service lane out over the water is only marked as off the land.
    const single = (street && bridge) || round
    let from = 0
    for (let i = 1; i < w.keys.length; i++) {
      if (i < w.keys.length - 1 && (uses.get(w.keys[i]) ?? 0) < 2) continue
      // A long stretch is cut where it is most nearly halved, at one of its own points or between two.
      const whole = long(w.line.slice(from, i + 1))
      const parts = Math.max(1, Math.round(whole / most))
      let start = from,
        a = node(w.keys[from], w.line[from])
      for (let part = 1; part < parts; part++) {
        let run = 0,
          cut = -1
        for (let j = start + 1; j < i; j++) {
          run += Math.hypot(w.line[j][0] - w.line[j - 1][0], w.line[j][1] - w.line[j - 1][1])
          if (run >= whole / parts) {
            cut = j
            break
          }
        }
        if (cut < 0) break
        const mid = node(w.keys[cut] + '#' + w.id, w.line[cut])
        edge(w, start, cut, a, mid, bridge, single)
        start = cut
        a = mid
      }
      edge(w, start, i, a, node(w.keys[i], w.line[i]), bridge, single)
      from = i
    }
  }
  // The two sides of a median: a pair of short stretches that share both ends and run opposite ways.
  for (const e of net.edges)
    for (const o of net.edges) {
      if (e === o || e.kind !== o.kind || e.a !== o.b || e.b !== o.a || e.a === e.b || e.length > 160 || e.kind === 'service') continue
      if (!(driven as string[]).includes(e.kind)) continue
      const mid = (l: XZ[]) => l[Math.floor(l.length / 2)]
      if (Math.hypot(mid(e.line)[0] - mid(o.line)[0], mid(e.line)[1] - mid(o.line)[1]) > 1.5) e.oneway = true
    }
  // A one-way stretch hands its direction to the one stretch that follows it, until a junction where others join.
  const drivenAt = (n: number) => net.at[n].filter((i) => (driven as string[]).includes(net.edges[i].kind) && net.edges[i].kind !== 'service')
  let changed = true
  while (changed) {
    changed = false
    for (const e of net.edges) {
      if (!e.oneway || e.kind === 'service') continue
      // Onward from its far end, and back from its near end.
      for (const [end, onward] of [[e.b, true], [e.a, false]] as const) {
        const here = drivenAt(end).filter((i) => net.edges[i] !== e)
        if (here.length !== 1) continue
        const next = net.edges[here[0]]
        if (next.oneway || next.a === next.b) continue
        if (onward ? next.a === end : next.b === end) {
          next.oneway = true
          changed = true
        }
      }
    }
  }
  return net
}

export type Tree = {
  /** The cost of reaching each junction, in seconds as a route counts them: Infinity where none leads. */
  cost: Float64Array
  /** The stretch by which each junction is reached, or -1. */
  via: Int32Array
  from: number
  /** True when the tree leads away from `from`; false when it leads toward it. */
  outward: boolean
}

/**
 * The quickest way from one junction to every other (`outward`), or from every other to it, over
 * the stretches `allowed` lets through. One-way stretches are driven only their own way; on foot
 * (`afoot`) they are walked either way.
 */
export function reach(
  net: Net,
  from: number,
  outward: boolean,
  allowed: (e: Edge) => boolean = () => true,
  afoot = false,
  /** What a stretch costs. Left out, the seconds a car takes over it, with its reluctance to leave the boulevard. */
  weigh: (e: Edge) => number = (e) => (e.length / speeds[e.kind]) * reluctance[e.kind],
): Tree {
  const n = net.x.length
  const cost = new Float64Array(n).fill(Infinity),
    via = new Int32Array(n).fill(-1)
  const done = new Uint8Array(n)
  cost[from] = 0
  // A plain binary heap of [cost, junction].
  const heap: [number, number][] = [[0, from]]
  const push = (c: number, j: number) => {
    heap.push([c, j])
    let i = heap.length - 1
    while (i > 0) {
      const up = (i - 1) >> 1
      if (heap[up][0] <= heap[i][0]) break
      ;[heap[up], heap[i]] = [heap[i], heap[up]]
      i = up
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1,
          r = l + 1
        let least = i
        if (l < heap.length && heap[l][0] < heap[least][0]) least = l
        if (r < heap.length && heap[r][0] < heap[least][0]) least = r
        if (least === i) break
        ;[heap[least], heap[i]] = [heap[i], heap[least]]
        i = least
      }
    }
    return top
  }
  while (heap.length) {
    const [c, j] = pop()
    if (done[j]) continue
    done[j] = 1
    for (const i of net.at[j]) {
      const e = net.edges[i]
      if (!allowed(e)) continue
      const other = e.a === j ? e.b : e.a
      if (other === j) continue
      // Leaving `j` along the stretch when the tree leads outward; arriving at `j` along it otherwise.
      const forward = outward ? e.a === j : e.b === j
      if (e.oneway && !forward && !afoot) continue
      const next = c + weigh(e)
      if (next < cost[other]) {
        cost[other] = next
        via[other] = i
        push(next, other)
      }
    }
  }
  return { cost, via, from, outward }
}

/** The stretches of a route between the tree's root and a junction, in the order they are travelled, each with the way it is travelled. */
export function legs(net: Net, tree: Tree, to: number): { edge: Edge; forward: boolean }[] | undefined {
  if (!Number.isFinite(tree.cost[to])) return undefined
  const out: { edge: Edge; forward: boolean }[] = []
  let j = to
  while (j !== tree.from) {
    const e = net.edges[tree.via[j]]
    const other = e.a === j ? e.b : e.a
    // Outward, the stretch was travelled from `other` to `j`; inward, from `j` to `other`.
    out.push({ edge: e, forward: tree.outward ? e.b === j : e.a === j })
    j = other
  }
  return tree.outward ? out.reverse() : out
}

/** Where two lines meet: one through `p` along `d`, one through `q` along `e`. Undefined when they run alike. */
function meet(p: XZ, d: XZ, q: XZ, e: XZ): XZ | undefined {
  const cross = d[0] * e[1] - d[1] * e[0]
  if (Math.abs(cross) < 0.05) return undefined
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / cross
  return [p[0] + d[0] * t, p[1] + d[1] * t]
}

/**
 * The line a traveller keeps over a run of stretches: each stretch's centreline moved to the right
 * by that stretch's own amount, and joined at each junction where the two moved lines meet, so a
 * right turn is tight and a left turn wide. `side` gives the metres to the right for a stretch.
 * Returns the line and, for each of its points, the stretch it belongs to.
 */
export function lane(run: { edge: Edge; forward: boolean }[], side: (e: Edge) => number): { line: XZ[]; of: number[] } {
  const line: XZ[] = [],
    of: number[] = []
  let before: { p: XZ; d: XZ } | undefined
  run.forEach(({ edge, forward }, k) => {
    const centre = forward ? edge.line : edge.line.slice().reverse()
    const by = side(edge)
    const moved: XZ[] = []
    for (let i = 0; i < centre.length; i++) {
      const a = centre[Math.max(0, i - 1)],
        b = centre[Math.min(centre.length - 1, i + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      moved.push([centre[i][0] - ((b[1] - a[1]) / l) * by, centre[i][1] + ((b[0] - a[0]) / l) * by])
    }
    const first = moved[0],
      second = moved[Math.min(1, moved.length - 1)]
    const l = Math.hypot(second[0] - first[0], second[1] - first[1]) || 1
    const d: XZ = [(second[0] - first[0]) / l, (second[1] - first[1]) / l]
    if (before) {
      // The corner: where the last stretch's lane, carried on, meets this one's, carried back.
      const corner = meet(before.p, before.d, first, d)
      const node = centre[0]
      if (corner && Math.hypot(corner[0] - node[0], corner[1] - node[1]) < 14) {
        line[line.length - 1] = corner
        moved.shift()
      } else {
        // Running on in a line, or meeting too far off to be a corner: the two ends are joined as they are.
      }
    }
    for (const p of moved) {
      line.push(p)
      of.push(k)
    }
    const last = moved[moved.length - 1] ?? line[line.length - 1],
      prev = moved[moved.length - 2] ?? line[line.length - 2] ?? last
    const m = Math.hypot(last[0] - prev[0], last[1] - prev[1]) || 1
    before = { p: last, d: [(last[0] - prev[0]) / m, (last[1] - prev[1]) / m] }
  })
  return { line, of }
}

export type Drive = {
  /** How fast it goes where nothing slows it, as a share of each street's speed. */
  pace?: number
  /** The most it ever does, in metres a second: a golf cart's top speed. */
  top?: number
  /** Metres to the right of the centreline, as a share of the half-width of the street: 0.5 is the middle of the right-hand lane. */
  keep?: number
  /** Speed at the two ends: 0 pulls away from rest or comes to rest. Left out, it is already moving. */
  from?: number
  to?: number
  /** The height it travels at. */
  y?: number
  /** How tight a corner is rounded, in metres. */
  radius?: number
  /** Metres to the right of the centreline for a stretch, in place of `keep`: the kerb for someone on foot. */
  side?: (e: Edge) => number
  /** The speed on a stretch, in place of the street's own: a walker's pace is the same everywhere. */
  speed?: (e: Edge) => number
  /** Metres it stands to the right of its line at the two ends, pulled in to the kerb. */
  pull?: { from?: number; to?: number }
  /** How quickly it gathers and sheds speed, and how hard it corners (paths.ts). */
  gain?: number
  brake?: number
  grip?: number
  /** The longest stretch between two points of the track, in metres. */
  step?: number
}

/**
 * A run of stretches as a track to drive: kept to the right, its corners rounded, slowed for
 * bends and for the slower streets, and timed from end to end.
 */
export function drive(run: { edge: Edge; forward: boolean }[], how: Drive = {}): Track {
  const { pace = 1, top = Infinity, keep = 0.5, y = 0.74, radius = 5, pull, step = 7 } = how
  const { line, of } = lane(run, how.side ?? ((e) => (e.oneway ? 0 : (widths[e.kind] / 2) * keep)))
  const points = dense(fillet(line, radius), step)
  // Pulled in to the kerb at an end: the last few metres ease over to the right.
  const reach = 14
  if (pull && points.length > 1) {
    let total = 0
    const far: number[] = [0]
    for (let i = 1; i < points.length; i++) far.push((total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])))
    const moved = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const ease = (d: number) => {
        const t = Math.min(1, Math.max(0, 1 - d / reach))
        return t * t * (3 - 2 * t)
      }
      const by = (pull.from ?? 0) * ease(far[i]) + (pull.to ?? 0) * ease(total - far[i])
      return [p[0] - ((b[1] - a[1]) / l) * by, p[1] + ((b[0] - a[0]) / l) * by] as XZ
    })
    for (let i = 0; i < points.length; i++) points[i] = moved[i]
  }
  const speed = how.speed ?? ((e: Edge) => speeds[e.kind] * pace)
  // Each point takes the speed of the stretch it lies on, found by how far along the lane it is: the
  // rounded line is a little shorter than the lane, so its lengths are matched end to end.
  const caps = new Float32Array(points.length)
  const laneAt: number[] = [0]
  for (let i = 1; i < line.length; i++) laneAt.push(laneAt[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  let gone = 0,
    whole = 0
  for (let i = 1; i < points.length; i++) whole += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  const scale = whole > 0 ? laneAt[laneAt.length - 1] / whole : 1
  let k = 0,
    most = 0
  for (let i = 0; i < points.length; i++) {
    if (i) gone += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    while (k + 2 < line.length && laneAt[k + 1] <= gone * scale) k++
    caps[i] = Math.min(top, speed(run[of[Math.min(of.length - 1, k + 1)]].edge))
    most = Math.max(most, caps[i])
  }
  return trackOf(pathOf(points, y), { cruise: most, caps, from: how.from, to: how.to, gain: how.gain ?? 1.3, brake: how.brake ?? 1.8, grip: how.grip ?? 1.6 })
}

/** The ends of the bridge spans out over the water, where the map stops: where traffic comes on to the island and leaves it. */
export function gates(net: Net): { on: number[]; off: number[] } {
  const on: number[] = [],
    off: number[] = []
  net.at.forEach((edges, j) => {
    const spans = edges.map((i) => net.edges[i]).filter((e) => e.bridge && e.oneway)
    if (edges.length !== 1 || spans.length !== 1) return
    const e = spans[0]
    if (e.a === j) on.push(j)
    else if (e.b === j) off.push(j)
  })
  return { on, off }
}
