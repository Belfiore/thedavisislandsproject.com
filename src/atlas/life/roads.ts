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
// The atlas's own lines stop out over the water. Where the measured bridges are given
// (public/bridges.json, src/content/bridges.ts) their stretches take the place of those stubs and
// carry on to Bayshore Boulevard, with the lanes their paint marks out. The island is flat and they
// are not, so such a stretch also knows how high the road is at any place on it, and what goes
// along it is stood on it there: see `over` and `drive()`.
//
// Pure: no three.js and no clock.
import type { Bridges, Deck, Paint } from '@/content/bridges'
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
  /** The OpenStreetMap way this stretch is part of, or 0 for one of the way across to Bayshore. */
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
  /** A bridge span: some of it is off the land. Every stretch of the way across to Bayshore is one, to its far end. */
  bridge: boolean
  /** The height of the road, or of the walk, at each point of the line, where it is measured. Left out, it lies on the flat island. */
  y?: number[]
  /** Stands a place on what is measured there. Left out, the stretch lies on the flat island from end to end. */
  over?: Stand
  /** The same for someone on foot, on a street with a walk beside its kerb: he is brought on to the walk. */
  beside?: Stand
  /** On a carriageway of the bridges or of Bayshore: meters to the right of the line, at each of its points, to the middle of the left-hand lane and of the right-hand one. The same where there is one lane. */
  lanes?: { left: number[]; right: number[]; /** The same to the middle of Bayshore's bicycle lane. */ wheel?: number[] }
  /** A stretch of the way across: a carriageway of the bridges or of Bayshore, or a walk beside one, */
  across?: 'road' | 'walk'
  /** and its name in public/bridges.json. */
  name?: string
  /** The bridge or ramp whose deck it runs over. */
  deck?: string
}
export type Net = {
  x: number[]
  z: number[]
  edges: Edge[]
  /** For each junction, the stretches that meet there. */
  at: number[][]
  /** The junctions by name: a point of the atlas's lines as "longitude,latitude" to seven places, or a place on the way across, as "merge". */
  named: Map<string, number>
}
/** A place that is being stood on something: `over` sets its height, and may bring it back on to a narrow walk. */
export type Spot = { x: number; y: number; z: number }
/** Returns false, and leaves the place as it was, where nothing measured lies under it. */
export type Stand = (at: Spot) => boolean

/**
 * Whether a place lies in one of a set of rings. The edges are sorted into bands ten meters deep first, so that a place is
 * held against the few beside it and not against the whole shore: this is asked of every few meters of every street.
 */
export function within(rings: XZ[][], deep = 10) {
  const bands = rings.map((ring) => {
    const at = new Map<number, [XZ, XZ][]>()
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = [ring[i], ring[j]]
      for (let k = Math.floor(Math.min(a[1], b[1]) / deep); k <= Math.floor(Math.max(a[1], b[1]) / deep); k++) {
        const band = at.get(k)
        if (band) band.push([a, b])
        else at.set(k, [[a, b]])
      }
    }
    return at
  })
  return (x: number, z: number) =>
    bands.some((at) => {
      let hit = false
      for (const [[ax, az], [bx, bz]] of at.get(Math.floor(z / deep)) ?? []) if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
      return hit
    })
}

// ---------------------------------------------------------------------------------------------
// What was measured: strips of road and of walk.
// ---------------------------------------------------------------------------------------------

/** A strip of road or walk: at every few meters its middle, the way to the right across it, its two kerbs with the height at each, and its outer edges. */
type Strip = {
  n: number
  x: number[]
  y: number[]
  z: number[]
  rx: number[]
  rz: number[]
  left: number[]
  right: number[]
  leftY: number[]
  rightY: number[]
  leftEdge: number[]
  rightEdge: number[]
  /** The row last found: where the next search begins. It saves time and changes no answer. */
  last: number
}
const strip = (): Strip => ({ n: 0, x: [], y: [], z: [], rx: [], rz: [], left: [], right: [], leftY: [], rightY: [], leftEdge: [], rightEdge: [], last: 0 })
type Rows = readonly (readonly (number | null)[])[]
/** The rows of a deck or of a carriageway (src/content/bridges.ts), by where each keeps its kerbs, their heights and its edges. */
function stripOf(rows: Rows, left: number, right: number, leftY: number, rightY: number, leftEdge: number, rightEdge: number): Strip {
  const out = strip()
  for (const r of rows) {
    const n = (k: number) => r[k] as number
    out.x.push(n(1))
    out.y.push(n(2))
    out.z.push(n(3))
    out.rx.push(n(4))
    out.rz.push(n(5))
    out.left.push(n(left))
    out.right.push(n(right))
    out.leftY.push(n(leftY))
    out.rightY.push(n(rightY))
    out.leftEdge.push(n(leftEdge))
    out.rightEdge.push(n(rightEdge))
  }
  out.n = rows.length
  return out
}
/** A walk of one width along a line, level from side to side. */
function walkOf(line: readonly (readonly number[])[], width: number): Strip {
  const out = strip()
  const pts = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[2] - line[i - 1][2]) > 0.05)
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    out.x.push(p[0])
    out.y.push(p[1])
    out.z.push(p[2])
    out.rx.push(-(b[2] - a[2]) / l)
    out.rz.push((b[0] - a[0]) / l)
    out.left.push(-width / 2)
    out.right.push(width / 2)
    out.leftY.push(p[1])
    out.rightY.push(p[1])
    out.leftEdge.push(-width / 2)
    out.rightEdge.push(width / 2)
  })
  out.n = pts.length
  return out
}
const triples = (line: number[]) => Array.from({ length: Math.floor(line.length / 3) }, (_, i) => [line[i * 3], line[i * 3 + 1], line[i * 3 + 2]])

/** Where a place is on a strip: which row it is past and how far to the next, meters across from the middle, and meters past an end. Written over by each search. */
const on = { i: 0, t: 0, across: 0, past: 0, off: 0 }
function find(s: Strip, x: number, z: number) {
  const { n, x: xs, z: zs } = s
  let i = Math.min(s.last, n - 1),
    d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2
  for (;;) {
    const up = i + 1 < n ? (xs[i + 1] - x) ** 2 + (zs[i + 1] - z) ** 2 : Infinity,
      down = i > 0 ? (xs[i - 1] - x) ** 2 + (zs[i - 1] - z) ** 2 : Infinity
    if (up < d && up <= down) {
      d = up
      i++
    } else if (down < d) {
      d = down
      i--
    } else break
  }
  // No strip comes back beside itself, so from a row this near the nearest is among those next to it: at a sharp bend the walk along it
  // may have stopped a few rows short, on one side or the other by where it set out from. From farther off it may be anywhere.
  const [first, final] = d > 144 ? [0, n - 1] : [Math.max(0, i - 10), Math.min(n - 1, i + 10)]
  d = Infinity
  for (let k = first; k <= final; k++) {
    const far = (xs[k] - x) ** 2 + (zs[k] - z) ** 2
    if (far >= d) continue
    d = far
    i = k
  }
  s.last = i
  let least = Infinity
  for (let k = Math.max(0, i - 1); k <= Math.min(n - 2, i); k++) {
    const dx = xs[k + 1] - xs[k],
      dz = zs[k + 1] - zs[k]
    const l2 = dx * dx + dz * dz || 1
    const free = ((x - xs[k]) * dx + (z - zs[k]) * dz) / l2
    const t = Math.min(1, Math.max(0, free))
    const off = (x - xs[k] - dx * t) ** 2 + (z - zs[k] - dz * t) ** 2
    if (off >= least) continue
    least = off
    on.i = k
    on.t = t
    on.past = (k === 0 && free < 0) || (k === n - 2 && free > 1) ? Math.abs(free - t) * Math.sqrt(l2) : 0
  }
  on.off = Math.sqrt(least)
  on.across = (x - at(xs)) * at(s.rx) + (z - at(zs)) * at(s.rz)
}
/** One of a strip's numbers at the place last found on it. */
const at = (list: number[]) => list[on.i] + (list[on.i + 1] - list[on.i]) * on.t
/** The height of a strip at the place last found on it, with its fall to the kerbs: as `deckAt` has it (src/content/bridges.ts). */
function heightOn(s: Strip) {
  const y = at(s.y)
  return on.across < 0 ? y + (at(s.leftY) - y) * Math.min(1, on.across / Math.min(-0.5, at(s.left))) : y + (at(s.rightY) - y) * Math.min(1, on.across / Math.max(0.5, at(s.right)))
}
/**
 * Stands a place on the highest of several strips of road that has it within its edges: where a ramp
 * runs into a bridge the two lie side by side and one of them on top. The wedge between the two, just
 * where they part, is in neither's rows: there the height runs from the edge of the one to the other.
 * Nothing is under a place farther off than that.
 */
const onRoad =
  (strips: Strip[]): Stand =>
  (p) => {
    let y = -Infinity,
      sum = 0,
      whole = 0
    for (const s of strips) {
      find(s, p.x, p.z)
      if (on.off > 40) continue
      const past = on.past > 0.05 ? on.past : 0
      const out = Math.max(0, at(s.leftEdge) - on.across, on.across - at(s.rightEdge))
      const h = heightOn(s)
      if (!past && out < 0.05) y = Math.max(y, h)
      const far = past * past + out * out
      if (far > 900) continue
      const near = 1 / (far + 0.001)
      sum += h * near
      whole += near
    }
    if (y === -Infinity) {
      if (strips.length < 2 ? sum / whole === Infinity || whole < 0.1 : whole < 0.005) return false
      y = sum / whole
    }
    p.y = y
    return true
  }
/** How near the edge of a walk someone on foot comes, in meters. */
const brim = 0.32
/**
 * Stands someone on the nearest of several walks, and brings him on to it if he is a step off its
 * edge: a street's walkers keep a fixed way from its middle, and a bridge's walk lies where it lies.
 * He comes over to it within a few meters of where it begins.
 */
const onWalk =
  (strips: Strip[], otherwise?: Stand): Stand =>
  (p) => {
    let best: Strip | undefined,
      least = 1.7
    for (const s of strips) {
      find(s, p.x, p.z)
      const out = Math.abs(on.across) - at(s.right)
      if (on.past > 0.5 || out >= least || Math.abs(at(s.y) - p.y) > 1.2) continue
      least = out
      best = s
    }
    if (!best) return otherwise ? otherwise(p) : false
    find(best, p.x, p.z)
    const room = Math.max(0, at(best.right) - brim)
    const by = Math.min(room, Math.max(-room, on.across)) - on.across
    const y = at(best.y)
    if (by) {
      // How far the place is from the walk's nearer end: it is brought over by degrees.
      let from = 0,
        to = 0
      for (let i = on.i; i > 0 && from < 6; i--) from += Math.hypot(best.x[i] - best.x[i - 1], best.z[i] - best.z[i - 1])
      for (let i = on.i + 1; i + 1 < best.n && to < 6; i++) to += Math.hypot(best.x[i + 1] - best.x[i], best.z[i + 1] - best.z[i])
      const step = Math.hypot(best.x[on.i + 1] - best.x[on.i], best.z[on.i + 1] - best.z[on.i])
      const ease = Math.min(1, Math.min(from + step * on.t, to + step * (1 - on.t)) / 6)
      p.x += at(best.rx) * by * ease
      p.z += at(best.rz) * by * ease
    }
    p.y = y
    return true
  }

/** Metres from the line between two lanes to the middle of either: half a lane, or the middle of what there is. */
const half = 1.75
/** Where the painted lines of some kinds cross each row of a strip, in meters across. */
function paintOn(s: Strip, paint: Paint[], kinds: string[]) {
  const found: number[][] = Array.from({ length: s.n }, () => [])
  for (const line of paint) {
    if (!kinds.includes(line.kind)) continue
    let before: { u: number; across: number } | undefined
    for (let k = 0; k + 1 < line.line.length; k += 2) {
      find(s, line.line[k], line.line[k + 1])
      const here = on.past < 3 && on.across > at(s.left) && on.across < at(s.right) ? { u: on.i + on.t, across: on.across } : undefined
      if (here && before && Math.abs(here.u - before.u) < 8) {
        const [a, b] = here.u > before.u ? [before, here] : [here, before]
        for (let i = Math.ceil(a.u); i <= Math.floor(b.u); i++) found[i].push(a.across + ((b.across - a.across) * (i - a.u)) / (b.u - a.u || 1))
      }
      before = here
    }
  }
  return found
}
/**
 * The middles of the lanes of a carriageway, in meters across at each row, from the painted lines
 * between them: of the two that go on, and of the lane beyond them on the right where a ramp joins or leaves.
 */
function lanesOn(s: Strip, paint: Paint[]) {
  const found = paintOn(s, paint, ['lane'])
  /** One line followed from row to row, from the first row it is seen on: what is painted there, and nothing where the paint has a gap. */
  const follow = (start: number, across: number, step: 1 | -1, more: number) => {
    const out: number[] = new Array(s.n).fill(NaN)
    let was = across,
      since = 0
    for (let i = start; i >= 0 && i < s.n; i += step) {
      const next = found[i].reduce((m, c) => (Math.abs(c - was) < Math.abs(m - was) ? c : m), Infinity)
      // Past a gap it may lie farther over: the middle of the road shifts where a ramp leaves it.
      if (Math.abs(next - was) > more + Math.min(1, 0.3 * since++)) continue
      out[i] = was = next
      since = 0
    }
    return out
  }
  /** The gaps in the paint filled in evenly, and its ends carried on. */
  const filled = (list: number[]) => {
    const known = list.map((v, i) => (Number.isNaN(v) ? -1 : i)).filter((i) => i >= 0)
    return list.map((v, i) => {
      if (!Number.isNaN(v)) return v
      const b = known.find((k) => k > i),
        a = known.filter((k) => k < i).at(-1)
      return a === undefined ? (b === undefined ? 0 : list[b]) : b === undefined ? list[a] : list[a] + ((list[b] - list[a]) * (i - a)) / (b - a)
    })
  }
  const first = found.findIndex((c) => c.some((v) => Math.abs(v) < 1.3))
  const middle = filled(first < 0 ? new Array(s.n).fill(NaN) : follow(first, 0, 1, 1.4))
  const left = middle.map((m, i) => m - Math.min(half, (m - s.left[i]) / 2)),
    right = middle.map((m, i) => m + Math.min(half, (s.right[i] - m) / 2))
  // The bicycle lane: along the kerb, on the far side of the line or the hatching that keeps it apart.
  const kept = paintOn(s, paint, ['bike-buffer', 'bike']).map((c) => (c.length ? Math.max(...c) : NaN))
  const wheel = kept.some((v) => !Number.isNaN(v)) ? filled(kept).map((m, i) => Math.min(s.right[i] - 0.45, Math.max(right[i] + 1.9, Math.min(s.right[i] - 0.6, m + 0.85)))) : undefined
  // The lane on the right that a ramp comes in by or leaves by: beyond a second line, followed back from where the paint
  // ends. Where the ramp's own road has only just come beside the bridge's, it reaches past the bridge's kerb to the deck's edge.
  const last = found.reduce((k, c, i) => (c.some((v) => v > middle[i] + 2.6) ? i : k), -1)
  if (last < 0) return { left, right, wheel, beyond: right }
  const outer = follow(last, Math.max(...found[last]), -1, 1.4)
  const begins = outer.findIndex((v) => !Number.isNaN(v))
  const beyond = filled(outer).map((m, i) => (i < begins ? right[i] : Math.max(right[i], m + Math.min(half + 0.2, (Math.max(s.right[i], s.rightEdge[i] - 1) - m) / 2))))
  return { left, right, wheel, beyond }
}
const eased = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/** The way across to Bayshore: its strips of road and walk, and the lanes on each. */
function crossing(bridges: Bridges) {
  const road = new Map<string, { strip: Strip; lanes: ReturnType<typeof lanesOn>; deck?: Deck }>()
  for (const d of bridges.decks) {
    const s = stripOf(d.rows, 7, 8, 10, 11, 6, 9)
    road.set(d.id, { strip: s, lanes: lanesOn(s, d.lines), deck: d })
  }
  for (const c of bridges.bayshore.carriageways) {
    const s = stripOf(c.rows, 6, 7, 8, 9, 6, 7)
    road.set(c.id, { strip: s, lanes: lanesOn(s, bridges.bayshore.lines) })
  }
  /** The walks beside each bridge's road, along their middles. */
  const beside = new Map<string, Strip[]>()
  for (const d of bridges.decks) {
    const own = road.get(d.id)!.strip
    beside.set(
      d.id,
      d.walks.map((w) => {
        const inner = triples(w.inner),
          outer = w.outer && triples(w.outer)
        return walkOf(
          inner.map((p, i) => {
            if (outer?.[i]) return [(p[0] + outer[i][0]) / 2, (p[1] + outer[i][1]) / 2, (p[2] + outer[i][2]) / 2]
            find(own, p[0], p[2])
            const out = ((w.side === 'left' ? -1 : 1) * w.width) / 2
            return [p[0] + at(own.rx) * out, p[1], p[2] + at(own.rz) * out]
          }),
          w.width,
        )
      }),
    )
  }
  // The walk on the side the ramp down to Bayshore leaves by was read on past the fork, in between the two roads, where there is
  // none. For those on foot it ends some way short of the ramp's own road, and the ramp's walk takes over from it.
  for (const d of bridges.decks) {
    const main = d.joins && bridges.decks.find((m) => m.id === d.joins)
    if (!main || d.way !== 'to-mainland') continue
    const own = road.get(d.id)!.strip
    const side = ramp(own, road.get(main.id)!.strip).across < 0 ? 'left' : 'right'
    beside.set(
      main.id,
      beside.get(main.id)!.map((walk, k) => {
        const ends = walk.x.findIndex((x, i) => off(own, [x, walk.z[i]]) < 14)
        return main.walks[k].side !== side || ends < 2 ? walk : walkOf(Array.from({ length: ends }, (_, i) => [walk.x[i], walk.y[i], walk.z[i]]), main.walks[k].width)
      }),
    )
  }
  /**
   * Where the walk goes down beside the flyover its inner edge lies a little way under the flyover's own, which is lower there than a head.
   * People keep to the other side of it, until there is room to go under.
   */
  const clear = (line: readonly (readonly number[])[]) =>
    line.map((p): [number, number, number] => {
      const over = road.get('bridge-north')!.strip
      find(over, p[0], p[2])
      const [edge, y] = [on.across < 0 ? at(over.leftEdge) : at(over.rightEdge), heightOn(over) - p[1]]
      const beside = Math.abs(on.across) - Math.abs(edge)
      if (on.past || beside < 0 || beside > 1.15) return [p[0], p[1], p[2]]
      const by = (1.15 - beside) * Math.sign(on.across) * Math.min(1, Math.max(0, (y - 0.2) / 0.4)) * Math.min(1, Math.max(0, (3 - y) / 0.8))
      return [p[0] + at(over.rx) * by, p[1], p[2] + at(over.rz) * by]
    })
  /** Every walk someone going over the north bridge or along the bay may be on. */
  const walks = [
    ...['bridge-north', 'bridge-north-ramp-bayshore'].flatMap((id) => beside.get(id) ?? []),
    ...bridges.footways.filter((f) => f.kind === 'walk under a bridge').map((f) => walkOf(clear(triples(f.line)), f.width)),
    ...bridges.bayshore.walks.map((w) => {
      const inner = triples(w.inner)
      // Its outer line was traced where the shadow of the balustrade begins, and the concrete runs on under that to the balustrade's foot
      // (../bayshore.ts): its middle is half of the measured width from its inner edge, less the hand's breadth the balustrade stands on it.
      const clear = w.width - 0.2
      return walkOf(
        triples(w.outer).map((p, i) => {
          const q = inner[i] ?? p
          const k = clear / 2 / (Math.hypot(p[0] - q[0], p[2] - q[2]) || 1)
          return [q[0] + (p[0] - q[0]) * k, p[1], q[2] + (p[2] - q[2]) * k]
        }),
        clear,
      )
    }),
  ]
  return { road, beside, walks, clear }
}

type Walked = [x: number, y: number, z: number][]
/** The narrow concrete paths of the landing, each as the line down its middle. */
function pathsOf(landing: Bridges['landing']): XZ[][] {
  return (landing?.paved ?? []).flatMap(({ surface, ring, holes }) => {
    if (surface !== 'concrete' || holes?.length) return []
    const pts = Array.from({ length: ring.length / 2 }, (_, i): XZ => [ring[i * 2], ring[i * 2 + 1]])
    const round = long([...pts, pts[0]])
    const area = Math.abs(pts.reduce((sum, p, i) => sum + p[0] * pts[(i + 1) % pts.length][1] - p[1] * pts[(i + 1) % pts.length][0], 0)) / 2
    if (round < 16 || area / (round / 2) > 3) return []
    // Its two ends are the corners that lie farthest apart, and the middle is halfway between its two sides.
    let ends = [0, 1],
      most = 0
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) {
        const l = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
        if (l > most) [ends, most] = [[i, j], l]
      }
    const sides = [pts.slice(ends[0], ends[1] + 1), [...pts.slice(ends[1]), ...pts.slice(0, ends[0] + 1)].reverse()]
    const n = Math.ceil(most / 4)
    const [one, other] = sides.map((side) => Array.from({ length: n + 1 }, (_, k) => partWay(side, k / n)))
    return [one.map((p, k): XZ => [(p[0] + other[k][0]) / 2, (p[1] + other[k][1]) / 2])]
  })
}
/** The place some share of the way along a line. */
function partWay(line: XZ[], share: number): XZ {
  let left = long(line) * share
  for (let i = 1; i < line.length; i++) {
    const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
    if (left <= l && l > 0) return [line[i - 1][0] + ((line[i][0] - line[i - 1][0]) * left) / l, line[i - 1][1] + ((line[i][1] - line[i - 1][1]) * left) / l]
    left -= l
  }
  return line[line.length - 1]
}

/**
 * Takes a walk's line over the ground of the landing. The walks by the water were measured up to a ramp and on from it,
 * and between the two their line runs straight, which would lead through the ramp where it is a wall. So it goes by the
 * concrete paths the aerial shows there and over the ramp's painted crossing, along the ramp's own walk where that leads
 * the way, round the end of a balustrade, and everywhere at the height of the ground.
 */
function overLand(bridges: Bridges, { road, beside }: ReturnType<typeof crossing>) {
  const paths = pathsOf(bridges.landing)
  const g = bridges.landing?.ground
  /** The height of the ground as it was measured, between the middles of its cells. */
  const ground = (x: number, z: number) => {
    if (!g) return undefined
    const u = (x - g.west) / g.size - 0.5,
      v = (z - g.north) / g.size - 0.5
    const i = Math.floor(u),
      j = Math.floor(v)
    if (i < 0 || j < 0 || i + 1 >= g.across || j + 1 >= g.down) return undefined
    const [a, b, c, d] = [g.y[j * g.across + i], g.y[j * g.across + i + 1], g.y[(j + 1) * g.across + i], g.y[(j + 1) * g.across + i + 1]]
    if (a === null || b === null || c === null || d === null) return undefined
    return (a * (1 - u + i) + b * (u - i)) * (1 - v + j) + (c * (1 - u + i) + d * (u - i)) * (v - j)
  }
  const walls = bridges.bayshore.balustrade.map((w) => walkOf(triples(w.foot), w.width))
  /** From one place to another over open ground: by a path that leads that way, or straight, but round a wall. Without its two ends. */
  const across = (from: Walked[number], to: Walked[number]): Walked => {
    const straight = Math.hypot(to[0] - from[0], to[2] - from[2])
    let best: XZ[] = [],
      least = 1.35 * straight
    for (const path of paths)
      for (const way of [path, [...path].reverse()]) {
        const l = long(way)
        const whole = l + Math.hypot(way[0][0] - from[0], way[0][1] - from[2]) + Math.hypot(way[way.length - 1][0] - to[0], way[way.length - 1][1] - to[2])
        if (l > 0.4 * straight && whole < least) [best, least] = [way, whole]
      }
    // A path that ends against a wall is followed as far as the walk before it.
    best = best.filter((p) => walls.every((wall) => off(wall, p) > 0.9))
    if (!best.length)
      for (const wall of walls) {
        const into = (p: XZ, q: XZ) => Array.from({ length: Math.ceil(straight) }, (_, k) => k / straight).some((t) => off(wall, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) < 0.9)
        const [start, end]: XZ[] = [
          [from[0], from[2]],
          [to[0], to[2]],
        ]
        if (!into(start, end)) continue
        // A good step past one of its ends, on the side one comes from: the one with a clear way to both places.
        const round = [0, wall.n - 1].map((i): XZ => {
          const on = i ? 1 : -1
          const side = Math.sign((from[0] - wall.x[i]) * wall.rx[i] + (from[2] - wall.z[i]) * wall.rz[i])
          return [wall.x[i] - wall.rz[i] * -1.6 * on + wall.rx[i] * 1.6 * side, wall.z[i] - wall.rx[i] * 1.6 * on + wall.rz[i] * 1.6 * side]
        })
        best = round.filter((p) => !into(start, p) && !into(p, end)).slice(0, 1)
        break
      }
    // A point every few meters, so that the line follows the ground.
    const all: XZ[] = [[from[0], from[2]], ...best, [to[0], to[2]]]
    const n = Math.max(1, Math.ceil(long(all) / 3))
    const whole = long(all)
    const marks = new Set(Array.from({ length: n + 1 }, (_, k) => k / n))
    let gone = 0
    all.forEach((p, i) => {
      if (i) gone += Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1])
      marks.add(Math.min(1, gone / whole))
    })
    return [...marks]
      .sort((a, b) => a - b)
      .slice(1, -1)
      .map((share): Walked[number] => {
        const [x, z] = partWay(all, share)
        return [x, ground(x, z) ?? from[1] + (to[1] - from[1]) * share, z]
      })
  }
  return (line: Walked): Walked => {
    const out = [line[0]]
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i]
      const l = Math.hypot(b[0] - a[0], b[2] - a[2])
      if (l > 15) {
        let from = a
        let led = false
        for (const d of bridges.decks)
          for (const c of d.crossings) {
            const s = road.get(d.id)!.strip
            const over = Array.from({ length: Math.ceil(l) }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / l, a[2] + ((b[2] - a[2]) * k) / l] as XZ).some(([x, z]) => {
              find(s, x, z)
              return !on.past && on.off < 1
            })
            const mid: XZ = [(c.line[0] + c.line[2]) / 2, (c.line[1] + c.line[3]) / 2]
            if (!over || Math.hypot(mid[0] - (a[0] + b[0]) / 2, mid[1] - (a[2] + b[2]) / 2) > l) continue
            // Its two kerbs, a step back from each, the nearer first.
            const kerbs = [-1, 1].map((side): Walked[number] => {
              const x = mid[0] + ((c.line[2] - c.line[0]) / 2) * side * 1.25,
                z = mid[1] + ((c.line[3] - c.line[1]) / 2) * side * 1.25
              find(s, x, z)
              return [x, heightOn(s), z]
            })
            if (Math.hypot(kerbs[0][0] - a[0], kerbs[0][2] - a[2]) > Math.hypot(kerbs[1][0] - a[0], kerbs[1][2] - a[2])) kerbs.reverse()
            out.push(...across(from, kerbs[0]), ...kerbs)
            from = kerbs[1]
            // The ramp's own walk, where it leads from there to the place.
            for (const walk of beside.get(d.id) ?? []) {
              if (off(walk, [b[0], b[2]]) > 3) continue
              const last = on.i
              if (off(walk, [from[0], from[2]]) > 3) continue
              const first = on.i
              const step = first < last ? 1 : -1
              for (let k = first + (step > 0 ? 1 : 0); step > 0 ? k <= last : k > last; k += step) out.push([walk.x[k], walk.y[k], walk.z[k]])
              led = true
            }
          }
        if (!led) out.push(...across(from, b))
      }
      out.push(b)
    }
    return out
  }
}

const long = (line: XZ[]) => line.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0)

/**
 * The graph of the ways of the kinds given. A junction is a point where a way ends or that two
 * ways share; a way longer than `most` metres between junctions is given one in the middle, so
 * that a trip can end part of the way down a long street. With `bridges` the way across to Bayshore
 * is part of it: its stretches take the place of the lines that stop out over the water, and the
 * streets and paths that lie on a deck are given its height. Without, the graph is the lines alone.
 */
export function network(data: AtlasData, kinds: RoadKind[], most = 90, dry?: (x: number, z: number) => boolean, bridges?: Bridges): Net {
  const land = data.land.map((ring) => ring.map(local) as XZ[])
  // `dry` is a quicker answer where the caller has one (the scene's shore field); the outline itself is the default.
  const ashore = dry ?? within(land)
  const onLand = (p: XZ) => ashore(p[0], p[1])
  const instead = new Set(bridges?.instead)
  const ways = data.lines.filter((l) => (kinds as string[]).includes(l.kind) && !instead.has(l.id)).map((l) => ({ id: l.id, kind: l.kind as RoadKind, keys: l.p.map((q) => q[0].toFixed(7) + ',' + q[1].toFixed(7)), line: l.p.map(local) as XZ[] }))
  // How many times each point is used, and by how many ways it is an end.
  const uses = new Map<string, number>()
  for (const w of ways) w.keys.forEach((k, i) => uses.set(k, (uses.get(k) ?? 0) + (i === 0 || i === w.keys.length - 1 ? 2 : 1)))
  const index = new Map<string, number>()
  const net: Net = { x: [], z: [], edges: [], at: [], named: index }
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
  if (bridges) across(net, bridges, kinds, most, node)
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

/** Adds the way across to Bayshore to the graph, and stands the island's own ways that lie on a deck at its height. */
function across(net: Net, bridges: Bridges, kinds: RoadKind[], most: number, node: (key: string, p: XZ) => number) {
  const crossed = crossing(bridges)
  const { road, beside, walks, clear } = crossed
  /**
   * A stretch's points on the ground, its two ends brought to the junctions they are joined at: a junction
   * of the island is where the atlas has it, a meter or two from the measured road. The first and last forty
   * meters are moved over by degrees, so the road takes no step sideways.
   */
  const joined = (line: readonly (readonly [number, number, number])[], a: number, b: number) => {
    const pts = line.map(([x, , z]) => [x, z] as XZ)
    const run = [0]
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    const whole = run[run.length - 1]
    const over = Math.min(40, whole / 2)
    const by = [
      [net.x[a] - pts[0][0], net.z[a] - pts[0][1]],
      [net.x[b] - pts[pts.length - 1][0], net.z[b] - pts[pts.length - 1][1]],
    ]
    return pts.map(([x, z], i): XZ => {
      const from = 1 - eased(run[i] / over),
        to = 1 - eased((whole - run[i]) / over)
      return [x + by[0][0] * from + by[1][0] * to, z + by[0][1] * from + by[1][1] * to]
    })
  }
  const byCrossing = overLand(bridges, crossed)
  const add = (e: Edge) => {
    net.at[e.a].push(net.edges.length)
    if (e.b !== e.a) net.at[e.b].push(net.edges.length)
    net.edges.push(e)
  }
  const ends = (r: { from: string; to: string; line: [number, number, number][] }) => {
    const first = r.line[0],
      last = r.line[r.line.length - 1]
    return [node(r.from, [first[0], first[2]]), node(r.to, [last[0], last[2]])]
  }
  // Each carriageway from one of its junctions to the next, with its lanes.
  for (const r of bridges.roads) {
    if (!(kinds as string[]).includes(r.kind)) continue
    const [a, b] = ends(r)
    const line = joined(r.line, a, b)
    const middle = line[Math.floor(line.length / 2)]
    /** The carriageway of Bayshore it is, or that its ramp runs along at its foot. */
    const bay = bridges.bayshore.carriageways.map((c) => road.get(c.id)!).reduce((m, c) => (off(c.strip, middle) < off(m.strip, middle) ? c : m))
    const own = (r.deck && road.get(r.deck)) || bay
    const main = own.deck?.joins ? road.get(own.deck.joins) : undefined
    const strips = [own.strip, ...(main ? [main.strip] : []), ...(main && /bayshore/.test(own.deck!.id) ? [bay.strip] : [])]
    const over = onRoad(strips)
    const left: number[] = [],
      right: number[] = [],
      wheel: number[] = []
    /** Where the middle of the ramp's road is on the bridge it joins, at the end that joins it. */
    const joint = main && ramp(own.strip, main.strip)
    let gone = 0
    for (let i = 0; i < line.length; i++) {
      const [x, z] = line[i]
      if (i) gone += Math.hypot(x - line[i - 1][0], z - line[i - 1][1])
      find(own.strip, x, z)
      const past = joint && joint.last === on.i > own.strip.n / 2 ? on.past : 0
      if (!main || !joint || past < 0.5) {
        // On its own road. A ramp has one lane, down the middle between its kerbs.
        const middle = main && (at(own.strip.left) + at(own.strip.right)) / 2
        const by = [(middle ?? at(own.lanes.left)) - on.across, (middle ?? at(own.lanes.right)) - on.across]
        // Its rows begin in the middle of the boulevard it leaves: until it is clear of that, a car is still in the boulevard's right-hand lane.
        if (joint?.last && gone < 40) {
          find(bay.strip, x, z)
          by[0] = by[1] = Math.max(by[1], at(bay.lanes.right) - on.across)
        }
        else if (own.lanes.wheel) wheel.push(at(own.lanes.wheel) - on.across)
        left.push(by[0])
        right.push(by[1])
        continue
      }
      // On the bridge the ramp joins: in the lane beside it, and over from the one to the other by degrees.
      find(main.strip, x, z)
      const beside = joint.across < 0 ? at(main.lanes.left) : at(main.lanes.right) + (at(main.lanes.beyond) - at(main.lanes.right)) * (joint.last ? 1 : eased(gone / 45))
      const by = beside + (joint.across - beside) * (1 - eased(past / 30)) - on.across
      left.push(by)
      right.push(by)
    }
    const y = line.map(([x, z], i) => {
      const spot = { x, y: r.line[i][1], z }
      over(spot)
      return spot.y
    })
    add({ way: 0, kind: r.kind, a, b, line, length: long(line), oneway: true, bridge: true, y, over, lanes: { left, right, wheel: wheel.length ? wheel : undefined }, across: 'road', name: r.id, deck: r.deck })
  }
  // A ramp that comes down on a street driven both ways comes over to the right of it by its foot. A bridge itself runs on
  // into its own street, which is one way too.
  for (const e of net.edges) {
    if (e.across !== 'road' || !e.lanes || !road.get(e.deck ?? '')?.deck?.joins) continue
    const on = net.at[e.b].map((i) => net.edges[i]).find((o) => !o.oneway && (driven as string[]).includes(o.kind))
    if (!on) continue
    let left = e.length
    for (let i = 0; i < e.line.length; i++) {
      if (i) left -= apart(e.line[i], e.line[i - 1])
      const by = (widths[on.kind] / 4) * (1 - eased(left / 30))
      e.lanes.left[i] += by
      e.lanes.right[i] += by
    }
  }
  // The walks, both ways, cut where a trip may turn round.
  if (kinds.includes('footway'))
    for (const r of bridges.walks) {
      const [a, b] = ends(r)
      const onDeck = r.id.startsWith('bridge-walk')
      const way = onDeck ? clear(r.line) : byCrossing(r.line)
      // Where a bridge's walk begins, on the island's side of the fork, it is as high as the road beside it, and not as the ramp's farther on.
      const start = { x: way[0][0], y: way[0][1], z: way[0][2] }
      if (onDeck && onRoad([road.get('bridge-north')!.strip])(start) && start.y < way[0][1] - 0.3) way[0] = [way[0][0], start.y + 0.15, way[0][2]]
      const line = joined(way, a, b)
      const own = walkOf(way, 1.5)
      const over = onWalk(by(walks, line), onWalk([own]))
      const whole = long(line)
      const parts = Math.max(1, Math.round(whole / most))
      const cuts = [0]
      let run = 0
      for (let i = 1; i + 1 < line.length && cuts.length < parts; i++) {
        run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])
        if (run >= (whole * cuts.length) / parts) cuts.push(i)
      }
      cuts.push(line.length - 1)
      let from = a
      for (let k = 1; k < cuts.length; k++) {
        const to = k + 1 < cuts.length ? node(r.id + '#' + k, line[cuts[k]]) : b
        const part = line.slice(cuts[k - 1], cuts[k] + 1)
        add({ way: 0, kind: 'footway', a: from, b: to, line: part, length: long(part), oneway: false, bridge: true, y: way.slice(cuts[k - 1], cuts[k] + 1).map((p) => p[1]), over, across: 'walk', name: r.id })
        from = to
      }
    }
  // The island's own ways on a deck. A way that only runs on from one, as the street past a canal bridge does, is on it
  // for as long as the deck's approach lasts.
  const raise = (e: Edge, id: string) => {
    const found = road.get(id)
    if (!found || e.over) return
    if ((driven as string[]).includes(e.kind)) {
      e.over = onRoad([found.strip])
      const beyond = beside.get(id)!
      if (beyond.length) e.beside = onWalk(beyond, e.over)
      if (found.deck?.way) {
        // One of the two roads between the bridges and the island's first junction: driven the bridge's way, and its two lanes run down to one.
        e.oneway = true
        const s = found.strip
        const lanes = { left: [] as number[], right: [] as number[] }
        for (const [x, z] of e.line) {
          find(s, x, z)
          const last = found.deck.way === 'to-island' ? s.n - 1 : 0
          const taper = eased((Math.hypot(x - s.x[last], z - s.z[last]) - 4) / 30)
          lanes.left.push((at(found.lanes.left) - on.across) * taper)
          lanes.right.push((at(found.lanes.right) - on.across) * taper)
        }
        e.lanes = lanes
      }
    } else e.over = onWalk(by(walks, e.line))
    e.y = e.line.map(([x, z]) => {
      const spot = { x, y: 0.66, z }
      e.over!(spot)
      return spot.y
    })
    e.deck = id
  }
  const lifted = net.edges.filter((e) => bridges.lifts[e.way])
  for (const e of lifted) raise(e, bridges.lifts[e.way])
  for (const e of lifted)
    if (!road.get(e.deck!)?.deck?.way)
      for (const j of [e.a, e.b]) for (const i of net.at[j]) if (!net.edges[i].bridge) raise(net.edges[i], e.deck!)
}
/** Those of some strips that a line comes near. */
const by = (strips: Strip[], line: XZ[]) => strips.filter((s) => line.some((p, i) => off(s, p) < 6 || (i > 0 && off(s, [(p[0] + line[i - 1][0]) / 2, (p[1] + line[i - 1][1]) / 2]) < 6)))
/** Which end of a ramp's strip joins the bridge, its last or its first, and how far across the bridge the middle of the ramp's road is there. */
const ramp = (s: Strip, main: Strip) => {
  const middle = (i: number): XZ => [s.x[i] + (s.rx[i] * (s.left[i] + s.right[i])) / 2, s.z[i] + (s.rz[i] * (s.left[i] + s.right[i])) / 2]
  const last = off(main, middle(s.n - 1)) < off(main, middle(0))
  off(main, middle(last ? s.n - 1 : 0))
  return { last, across: on.across }
}
/** How far a place is from the middle of a strip, in meters. */
const off = (s: Strip, [x, z]: XZ) => {
  find(s, x, z)
  return on.off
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

/** What a stretch costs a car: the seconds it takes over it, with its reluctance to leave the boulevard. */
export const driveWeigh = (e: Edge) => (e.length / speeds[e.kind]) * reluctance[e.kind]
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
  /** What a stretch costs: a car's own cost, where nothing else is given. */
  weigh: (e: Edge) => number = driveWeigh,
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

/** One stretch of a route, and whether it is travelled from its `a` to its `b`. */
export type Leg = { edge: Edge; forward: boolean }
/** Metres to the right of a stretch's line: one for all of it, or one for each of its points in the order they are passed. */
export type Side = (e: Edge, forward: boolean, k: number) => number | ArrayLike<number>

/** The stretches of a route between the tree's root and a junction, in the order they are travelled, each with the way it is travelled. */
export function legs(net: Net, tree: Tree, to: number): Leg[] | undefined {
  if (!Number.isFinite(tree.cost[to])) return undefined
  const out: Leg[] = []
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
 * right turn is tight and a left turn wide. `side` gives the meters to the right for a stretch, or
 * for each point of its line in turn. Returns the line and, for each of its points, the stretch it belongs to.
 */
export function lane(run: Leg[], side: Side): { line: XZ[]; of: number[] } {
  const line: XZ[] = [],
    of: number[] = []
  let before: { p: XZ; d: XZ } | undefined
  run.forEach(({ edge, forward }, k) => {
    const centre = forward ? edge.line : edge.line.slice().reverse()
    const sides = side(edge, forward, k)
    const moved: XZ[] = []
    for (let i = 0; i < centre.length; i++) {
      const a = centre[Math.max(0, i - 1)],
        b = centre[Math.min(centre.length - 1, i + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const by = typeof sides === 'number' ? sides : sides[i]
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
  side?: Side
  /** One speed all along, whatever the stretches allow. */
  even?: number
  /** On foot: on a street over a canal he takes the walk beside it. */
  afoot?: boolean
  /** Over how many meters a change of lane, or a turn from a ramp into a boulevard, is spread, on the way across to Bayshore. */
  smooth?: number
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

/** How far over what it goes along a thing is stood, in meters: enough to lie clear of the paint. */
const clear = 0.02
/** Over how many meters the flat island's streets give way to a measured road, or to a walk: a few where the two all but meet, and more the farther one lies over the other. */
const toe = (top: number) => Math.min(12, 1 + Math.abs(top) * 12)
/** The height the flat island's streets, walks and verges are drawn at, to stand on: a hair over the paving (yards.ts, `levels`). */
export const flat = 0.645
/** How finely a line is laid over a road that rises and falls, in meters (half as finely for someone on foot, who is on one walk at a time), and how far it may stray from that, across and in height, once the points that add nothing are out. */
const fine = { step: 2, across: 0.04, height: 0.01, most: 14 }

/** A run of stretches laid out as points to drive through, with its height and the most speed at each: a track but for its times. */
export type Laid = { points: XZ[]; heights: number | number[]; caps: Float32Array }

/**
 * A run of stretches laid out: kept to the right, its corners rounded, and each point given the
 * speed of the stretch it lies on. On a road that rises and falls it is laid at the road's own
 * height, asked again at every point once the line is where it will be. `drawn` is a line that is known
 * already, with the stretch each of its points belongs to.
 */
export function lay(run: Leg[], how: Drive = {}, drawn?: { line: XZ[]; of: number[] }): Laid {
  const { pace = 1, top = Infinity, keep = 0.5, y = flat, radius = 5, pull, step = 7 } = how
  const { line, of } = drawn ?? lane(run, how.side ?? ((e) => (e.oneway ? 0 : (widths[e.kind] / 2) * keep)))
  let points = dense(fillet(line, radius), step)
  // Which stretch each point lies on, found by how far along the lane it is: the rounded line is a
  // little shorter than the lane, so its lengths are matched end to end.
  const laneAt: number[] = [0]
  for (let i = 1; i < line.length; i++) laneAt.push(laneAt[i - 1] + apart(line[i], line[i - 1]))
  const legsOf = () => {
    const out = new Int32Array(points.length)
    let gone = 0,
      whole = 0
    for (let i = 1; i < points.length; i++) whole += apart(points[i], points[i - 1])
    const scale = whole > 0 ? laneAt[laneAt.length - 1] / whole : 1
    let k = 0
    for (let i = 0; i < points.length; i++) {
      if (i) gone += apart(points[i], points[i - 1])
      while (k + 2 < line.length && laneAt[k + 1] <= gone * scale) k++
      out[i] = of[Math.min(of.length - 1, k + 1)]
    }
    return out
  }
  const raised = run.some((leg) => leg.edge.over)
  let leg: ArrayLike<number> | undefined
  if (raised) {
    leg = legsOf()
    // Closer together where the height is to be followed, and eased from lane to lane there.
    const close: XZ[] = [points[0]]
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const parts = run[leg[i]].edge.over || run[leg[i - 1]].edge.over ? Math.max(1, Math.ceil(apart(a, b) / (how.afoot ? 2 * fine.step : fine.step))) : 1
      for (let n = 1; n < parts; n++) close.push([a[0] + ((b[0] - a[0]) * n) / parts, a[1] + ((b[1] - a[1]) * n) / parts])
      close.push(b)
    }
    points = close
    const which = (leg = legsOf())
    if (how.smooth) soften(points, (i) => !!run[which[i]].edge.lanes, how.smooth)
  }
  // Pulled in to the kerb at an end: the last few metres ease over to the right.
  const reach = 14
  if (pull && points.length > 1) {
    let total = 0
    const far: number[] = [0]
    for (let i = 1; i < points.length; i++) far.push((total += apart(points[i], points[i - 1])))
    const moved = points.map((p, i) => {
      if (far[i] > reach && total - far[i] > reach) return p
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
  let heights: number | number[] = y
  if (raised) {
    const first = run[0]
    const from = first.edge.y ? first.edge.y[first.forward ? 0 : first.edge.y.length - 1] : y
    const which = leg!
    const stood = stand(points, y, from, (i) => (how.afoot && run[which[i]].edge.beside) || run[which[i]].edge.over, (i) => {
      const { line: own, y: ys } = run[which[i]].edge
      if (!ys) return undefined
      let near = 0,
        least = Infinity
      own.forEach((p, k) => {
        const far = apart(p, points[i])
        if (far < least) [least, near] = [far, k]
      })
      return ys[near]
    })
    points = stood.points
    heights = stood.heights
    leg = stood.of.map((i) => which[i])
  }
  leg ??= legsOf()
  const speed = how.speed ?? ((e: Edge) => speeds[e.kind] * pace)
  // Each point takes the speed of the stretch it lies on.
  const caps = new Float32Array(points.length)
  for (let i = 0; i < points.length; i++) caps[i] = Math.min(top, speed(run[leg[i]].edge))
  return { points, heights, caps }
}

/** Several runs that follow on from one another as one, so that the way over the bridges, which every car that crosses them shares, is laid once and not for each. */
export function joined(laid: Laid[]): Laid {
  if (laid.length < 2) return laid[0]
  const points: XZ[] = []
  const ys: number[] = [],
    most: number[] = [],
    starts: number[] = []
  for (const part of laid) {
    starts.push(ys.length)
    part.points.forEach((p, i) => {
      // The next run begins at the point the last one ended on, or a step to one side of it where the road turns there.
      if (!i && points.length && apart(p, points[points.length - 1]) < 1.5) return
      points.push(p)
      ys.push(typeof part.heights === 'number' ? part.heights : part.heights[i])
      most.push(part.caps[i])
    })
  }
  // A run laid flat is brought over a few meters to the height of the one it joins.
  laid.forEach((part, k) => {
    const first = starts[k],
      end = starts[k + 1] ?? ys.length
    if (typeof part.heights === 'number') {
      const flat = part.heights
      const ease = (from: number, step: 1 | -1) => {
        if (from < 0 || from >= ys.length) return
        const top = ys[from] - flat,
          far = toe(top)
        let d = 0
        for (let i = from + step; i >= first && i < end; i += step) {
          d += Math.hypot(points[i][0] - points[i - step][0], points[i][1] - points[i - step][1])
          if (d >= far) return
          ys[i] += top * (1 - eased(d / far))
        }
      }
      ease(first - 1, 1)
      ease(end, -1)
    }
  })
  return { points, heights: ys, caps: Float32Array.from(most) }
}

/**
 * Takes the sharp places out of what was laid: a step to one side where one lane does not go on from another, a corner too tight
 * to be driven, a point behind the last. About each the line is laid anew, closer, and drawn toward the mean of its neighbors
 * until nothing turns there faster than `most`, in radians a meter; the rest of it stays where it was. `by` is how many meters
 * to either side of such a place may move, and `step` how close the points are laid there.
 */
export function gentle({ points, heights, caps }: Laid, most: number, by: number, step: number): Laid {
  const level = typeof heights === 'number'
  let line = points,
    ys = level ? undefined : (heights as number[]),
    top: ArrayLike<number> = caps
  for (let round = 0; round < 10; round++) {
    const n = line.length
    const sharp: { at: number; wide: number }[] = []
    const far = new Float64Array(n)
    for (let i = 1; i < n; i++) far[i] = far[i - 1] + apart(line[i], line[i - 1])
    for (let i = 1; i + 1 < n; i++) {
      const a = Math.atan2(line[i][1] - line[i - 1][1], line[i][0] - line[i - 1][0]),
        b = Math.atan2(line[i + 1][1] - line[i][1], line[i + 1][0] - line[i][0])
      const turn = Math.abs(b - a - Math.PI * 2 * Math.round((b - a) / (Math.PI * 2)))
      if (turn > 0.12 && turn / Math.max(step, Math.min(far[i] - far[i - 1], far[i + 1] - far[i])) > most) {
        // A step to one side, with the way going on as it came, is spread over twice as far as a corner.
        let k = i - 1,
          j = i + 1
        while (k > 0 && far[i] - far[k] < by * 1.6) k--
        while (j < n - 1 && far[j] - far[i] < by * 1.6) j++
        const [c, d] = [line[Math.max(0, k - 1)], line[Math.min(n - 1, j + 1)]]
        const [u, v] = [Math.atan2(line[k + 1][1] - c[1], line[k + 1][0] - c[0]), Math.atan2(d[1] - line[j - 1][1], d[0] - line[j - 1][0])]
        const off = Math.abs(v - u - Math.PI * 2 * Math.round((v - u) / (Math.PI * 2)))
        sharp.push({ at: far[i], wide: by * (1 + round * 0.5) * (off < 0.4 ? 2 : 1) })
      }
    }
    if (!sharp.length) break
    // How many rounds of smoothing a place gets, by the widest of those it is near: this moves a point by the mean over about a third of the way to either side.
    const about = (d: number) => sharp.reduce((most, p) => (Math.abs(p.at - d) < p.wide ? Math.max(most, Math.ceil((p.wide / step / 3) ** 2 * 2)) : most), 0)
    const near: number[] = [],
      next: XZ[] = [],
      high: number[] = [],
      caps: number[] = []
    for (let i = 0; i < n; i++) {
      const parts = i && (about(far[i]) || about(far[i - 1])) ? Math.max(1, Math.ceil((far[i] - far[i - 1]) / step)) : 1
      for (let k = i ? 1 : 0; k <= (i ? parts : 0); k++) {
        const t = i ? k / parts : 0,
          from = Math.max(0, i - 1)
        next.push([line[from][0] + (line[i][0] - line[from][0]) * t, line[from][1] + (line[i][1] - line[from][1]) * t])
        if (ys) high.push(ys[from] + (ys[i] - ys[from]) * t)
        caps.push(top[k === parts || !i ? i : from])
        near.push(about(far[from] + (far[i] - far[from]) * t))
      }
    }
    // Where the line goes out to a corner and comes back beside itself, it goes straight on instead.
    for (let i = 1; i + 2 < next.length; i++) {
      if (!near[i]) continue
      let gone = 0,
        back = 0
      for (let k = i + 1; k + 1 < next.length && gone < by * 3 && near[k]; k++) {
        gone += apart(next[k], next[k - 1])
        const off = apart(next[k], next[i])
        if (off < by * 0.4 && gone > by * 0.6 + off * 3) back = k
      }
      if (!back) continue
      for (const list of [next, high, caps, near]) if (list.length) list.splice(i + 1, back - i - 1)
    }
    const passes = near.reduce((most, n) => Math.max(most, n), 0)
    for (let pass = 0; pass < passes; pass++) {
      let before = next[0]
      for (let i = 1; i + 1 < next.length; i++) {
        const p = next[i],
          q = next[i + 1]
        if (pass < near[i]) next[i] = [(before[0] + 2 * p[0] + q[0]) / 4, (before[1] + 2 * p[1] + q[1]) / 4]
        before = p
      }
    }
    line = next
    if (ys) ys = high
    top = caps
  }
  return { points: line, heights: ys ?? heights, caps: Float32Array.from(top) }
}

/**
 * What was laid as a track to drive: slowed for bends and for the slower streets, and timed from end to
 * end.
 */
export function timed(laid: Laid[], how: Drive = {}): Track {
  const { points, heights, caps } = gentle(joined(laid), 0.3, 5, 0.7)
  let cruise = how.even ?? 0
  if (how.even === undefined) for (const c of caps) cruise = Math.max(cruise, c)
  return trackOf(pathOf(points, heights), { cruise, caps: how.even === undefined ? caps : undefined, from: how.from, to: how.to, gain: how.gain ?? 1.3, brake: how.brake ?? 1.8, grip: how.grip ?? 1.6, base: laid.some((part) => typeof part.heights !== 'number') ? 5 : 0 })
}

/** A run of stretches as a track to drive, from end to end. */
export const drive = (run: Leg[], how: Drive = {}): Track => timed([lay(run, how)], how)

/**
 * The lane a car is in along a run over the bridges and Bayshore: 0 is the left-hand lane and 1 the right-hand one, at
 * each junction of the run in turn, and more than 1 is beyond it, where a ramp joins. Between two junctions it moves
 * over by degrees, along the whole of the stretch or over the last `within` meters of it.
 */
export const inLanes =
  (mixes: number[], within: (number | undefined)[] = []): Side =>
  (e, _, k) => {
    if (!e.lanes) return 0
    const { left, right } = e.lanes
    const from = mixes[Math.min(k, mixes.length - 1)],
      to = mixes[Math.min(k + 1, mixes.length - 1)]
    const over = Math.min(e.length, within[k] ?? e.length) || 1
    let gone = over - e.length
    return left.map((l, i) => {
      if (i) gone += Math.hypot(e.line[i][0] - e.line[i - 1][0], e.line[i][1] - e.line[i - 1][1])
      return l + (right[i] - l) * (from + (to - from) * eased(gone / over))
    })
  }
/**
 * Where a ramp's road is among the lanes of the road it leaves or joins, at the junction where the one runs on into
 * the other: the lane to ask `inLanes` for there, so that a car goes from the one to the other without a step.
 */
export function mixAt(ramp: Edge, road: Edge): number {
  if (!ramp.lanes || !road.lanes) return 1
  const leaves = ramp.a === road.b
  const end = <V>(list: V[], last: boolean) => list[last ? list.length - 1 : 0]
  const by = end(ramp.lanes.right, !leaves),
    left = end(road.lanes.left, leaves),
    right = end(road.lanes.right, leaves)
  return (by - left) / (right - left || 1)
}

/** Takes the kinks out of a line where `where` says so: each point is brought toward the mean of its neighbors, over and over, until what was a step is spread over about `by` meters. */
function soften(points: XZ[], where: (i: number) => boolean, by: number) {
  const free = points.map((_, i) => i > 0 && i < points.length - 1 && where(i))
  const rounds = Math.max(1, Math.round((by / fine.step) ** 2 / 8))
  for (let round = 0; round < rounds; round++) {
    let before = points[0]
    for (let i = 1; i + 1 < points.length; i++) {
      const p = points[i],
        next = points[i + 1]
      if (free[i]) points[i] = [(before[0] + 2 * p[0] + next[0]) / 4, (before[1] + 2 * p[1] + next[1]) / 4]
      before = p
    }
  }
}

/** The steepest any of these roads is, by its measured rows, and a little: the hospital's ramp falls at 0.117. */
const steepest = 0.125
/** How far two places are from each other. */
const apart = (a: XZ, b: XZ) => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)
/**
 * Where two measured roads meet at a ramp's end one may lie a hand higher than the other, and there is no
 * step in the real road. The rise is spread to either side until it is no steeper than the steepest of the roads.
 */
function settle(points: XZ[], ys: number[]) {
  for (let round = 0; round < 24; round++) {
    let done = true
    for (let i = 1; i < ys.length; i++) {
      const rise = ys[i] - ys[i - 1]
      if (Math.abs(rise) < 0.01) continue
      const over = Math.abs(rise) - steepest * apart(points[i], points[i - 1])
      if (over < 0.002) continue
      done = false
      const by = (Math.sign(rise) * over) / 2
      ys[i - 1] += by
      ys[i] -= by
    }
    if (done) return
  }
}

/**
 * Stands a line on what lies under it: the height of the measured road or walk at every point that has
 * one, the flat height elsewhere, and between the two a slope of a few meters on the flat side. The
 * points that add nothing are then taken out, so that a long level street costs what it did.
 */
function stand(points: XZ[], flat: number, from: number, under: (i: number) => Stand | undefined, /** How high the stretch a point is on was measured to be there. */ measured: (i: number) => number | undefined): { points: XZ[]; heights: number[]; /** Which of the points given each of them was. */ of: number[] } {
  const n = points.length
  const spot: Spot = { x: 0, y: 0, z: 0 }
  const placed: XZ[] = [],
    ys: number[] = [],
    known: boolean[] = []
  for (let i = 0; i < n; i++) {
    spot.x = points[i][0]
    spot.z = points[i][1]
    // Where two roads cross one over the other, the last height tells which one this is.
    spot.y = !i ? from : known[i - 1] ? ys[i - 1] - clear : flat
    let found = !!under(i)?.(spot)
    if (!found) {
      // One place beside the walk, where two paths join, must not lose a walk that is by now well over the flat: its own height finds it again.
      const high = measured(i)
      if (high !== undefined) {
        ;[spot.x, spot.z] = points[i]
        spot.y = high
        found = !!under(i)?.(spot)
      }
    }
    placed.push(found ? [spot.x, spot.z] : points[i])
    ys.push(found ? spot.y + clear : flat)
    known.push(found)
  }
  const gap = (i: number) => apart(placed[i], placed[i - 1])
  // From each end of the measured part the height runs down, or up, to the flat. Where the line ends sooner than that it keeps
  // the height it has: what follows on takes it from there.
  const slope = (from: number, step: 1 | -1) => {
    let d = 0
    const top = ys[from] - flat,
      far = toe(top)
    for (let i = from + step; i >= 0 && i < n && !known[i] && d < far; i += step) d += gap(step > 0 ? i : i + 1)
    let end = from + step
    while (end >= 0 && end < n && !known[end]) end += step
    if (d < far && (end < 0 || end >= n)) {
      for (let i = from + step; i >= 0 && i < n; i += step) ys[i] = ys[from]
      return
    }
    d = 0
    for (let i = from + step; i >= 0 && i < n && !known[i]; i += step) {
      d += gap(step > 0 ? i : i + 1)
      if (d >= far) return
      ys[i] += top * (1 - eased(d / far))
    }
  }
  const edges = known.map((k, i) => (k ? i : -1)).filter((i) => i >= 0)
  for (const i of edges) {
    if (i + 1 < n && !known[i + 1]) slope(i, 1)
    if (i > 0 && !known[i - 1]) slope(i, -1)
  }
  settle(placed, ys)
  const kept = [0]
  let was = 0
  for (let i = 1; i < n - 1; i++) {
    const [ax, az] = placed[was],
      [bx, bz] = placed[i + 1]
    const l = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2)
    let plain = l < fine.most && l > 0
    // A stretch off the measured part keeps its points as they were laid.
    for (let k = was + 1; plain && k <= i; k++) {
      const dx = placed[k][0] - ax,
        dz = placed[k][1] - az
      const t = (dx * (bx - ax) + dz * (bz - az)) / (l * l)
      plain = known[k] && Math.abs(dx * (bz - az) - dz * (bx - ax)) / l < fine.across && Math.abs(ys[k] - ys[was] - (ys[i + 1] - ys[was]) * t) < fine.height
    }
    if (plain) continue
    kept.push(i)
    was = i
  }
  if (n > 1) kept.push(n - 1)
  // No two points on one spot: a path has none.
  const last = kept.filter((i, k) => !k || apart(placed[i], placed[kept[k - 1]]) > 0.05)
  return { points: last.map((i) => placed[i]), heights: last.map((i) => ys[i]), of: last }
}

/**
 * Where traffic comes in to the picture and leaves it: the far ends of the one-way ways off the island. Without the
 * measured bridges these are the ends of the two spans out over the water, where the map stops; with them, the ends of
 * the streets behind Bayshore and of the boulevard's two carriageways.
 */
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
