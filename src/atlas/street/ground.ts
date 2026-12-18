// The present street's surface, from measurements: paint lines read from lidar intensity, the
// gutter and kerb lines from the lidar's ground heights, and the City's marked parking spaces.
// Present day only (research ADR-3202): `surface` is called for the survey year alone.
//
// The lidar gives the paint as 338 short fragments, some of them cars, wheel stops and glare. They
// are kept as they came (`paintLines`). What is drawn is fitted to them (`markings`): centre lines,
// lane lines, stop bars and parking bays, each straight and at one width, and nothing else.
import { parkingSpaces, sourceTitle, streetPaint, streetSection, type Kerb } from '../../content/scene'
import { local } from '../geo'
import { Tools, type Model, type Provenance, curb } from './parts'
import { street, length, crossings, type V } from './route'

const yellow = '#edb633',
  white = '#faf7e9',
  apron = '#b3aea3',
  walk = '#c8c2b6'
/** The top of the walk above the carriageway, as the rest of the street is drawn. */
export const step = 0.15
/** How far the paving is drawn from the centreline. The buildings stand on it. */
const reach = 28.7
const place = (lon: number, lat: number) => street(...(local([lon, lat]) as [number, number])) as [number, number]

export type Line = { a: [number, number]; b: [number, number]; width: number; centre: boolean }
/** The paint lines in street metres. The centre line is the long one that runs with the street near its middle. */
export const paintLines: Line[] = (streetPaint?.lines ?? []).map(([lon, lat, lon2, lat2, width]) => {
  const a = place(lon, lat),
    b = place(lon2, lat2)
  const level = Math.abs(b[1] - a[1]) < 0.05 * Math.abs(b[0] - a[0])
  return { a, b, width, centre: level && Math.abs(b[0] - a[0]) >= 8 && Math.abs(a[1]) < 1.6 && Math.abs(b[1]) < 1.6 }
})

export type Run = { side: -1 | 1; from: number; to: number; gutter: number; kerb: number | null; rise: number | null; seen: number }
/** Stretches of one side of the street with the same kerb line, from the lidar section. */
export function kerbRuns(): Run[] {
  const rows = streetSection?.stations ?? []
  const runs: Run[] = []
  for (const [side, name] of [
    [-1, 'west'],
    [1, 'east'],
  ] as const) {
    let open: { run: Run; gutters: number[] } | undefined
    for (const row of rows) {
      const k: Kerb = row[name]
      const joined = open && row.s - open.run.to <= 1.01 && open.run.kerb === k.kerb && Math.abs(k.gutter - open.gutters[0]) <= 0.3
      if (!open || !joined) {
        open = { run: { side, from: row.s - 1, to: row.s + 1, gutter: k.gutter, kerb: k.kerb, rise: k.rise, seen: 0 }, gutters: [] }
        runs.push(open.run)
      }
      open.gutters.push(k.gutter)
      open.run.to = row.s + 1
      open.run.seen += k.seen ? 1 : 0
      const sorted = [...open.gutters].sort((x, y) => x - y)
      open.run.gutter = sorted[Math.floor(sorted.length / 2)]
    }
  }
  // `seen` becomes the share of a run's stations where the ground was in view.
  for (const r of runs) r.seen = r.seen / Math.round((r.to - r.from) / 2)
  return runs
}
/** The City's marked spaces that lie on the boulevard, in street metres. */
export const onStreet = parkingSpaces
  .map((p) => ({ ...p, station: place(...p.at)[0], offset: place(...p.at)[1] }))
  .filter((p) => p.station >= 0 && p.station <= length && Math.abs(p.offset) <= 16)

type P = [number, number]
/** The apron's thickness, and how far a kerbless paving takes to rise to the walk. */
const film = 0.012,
  rise = 3.2
let cache: Run[] | undefined
const runAt = (s: number, side: number) => (cache ??= kerbRuns()).find((r) => r.side === side && s >= r.from && s < r.to)
/** The height of the paving at a point of the street, above the carriageway. */
export function paved(s: number, d: number) {
  const r = runAt(s, d < 0 ? -1 : 1),
    out = Math.abs(d)
  if (!r || out <= r.gutter) return 0
  if (r.kerb !== null) return out < r.kerb ? (r.kerb - r.gutter > 0.05 ? film : 0) : step
  return Math.min(step, film + ((out - r.gutter) / rise) * (step - film))
}
/** How far from the centreline paint may lie at a station: short of the kerb, or part way up a kerbless rise. */
export function paintLimit(s: number, side: -1 | 1) {
  const r = runAt(s, side)
  if (!r) return 10.4
  return r.kerb !== null ? r.kerb - 0.1 : r.gutter + 2.4
}

/** One painted marking as drawn: a straight stroke of one width. */
export type Mark = { kind: 'centre' | 'lane' | 'stop' | 'stall' | 'line'; a: P; b: P; width: number; paint: string }
/** The widths drawn. The lidar's raster cannot resolve a 10 cm line, so these are the usual ones. */
export const widths = { centre: 0.1, lane: 0.12, stop: 0.4, stall: 0.1, line: 0.12 }
const between = (v: number, a: number, b: number) => v >= a && v <= b
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
const part = (list: number[], share: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))]
/** Where the stroke a-b crosses c-d, as a share of a-b, when each passes through the other. */
function crossing(a: P, b: P, c: P, d: P) {
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1]
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return undefined
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den,
    u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den
  return t > 0.001 && t < 0.999 && u > 0.001 && u < 0.999 ? t : undefined
}
const far = (p: P, a: P, b: P) => {
  const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0
  return Math.hypot(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1]))
}
/** A straight line through numbered points: where it starts and how far apart they stand. */
function fit(index: number[], at: number[]) {
  const n = index.length,
    mx = index.reduce((a, b) => a + b, 0) / n,
    my = at.reduce((a, b) => a + b, 0) / n
  const spread = index.reduce((sum, x) => sum + (x - mx) ** 2, 0)
  const pitch = spread ? index.reduce((sum, x, i) => sum + (x - mx) * (at[i] - my), 0) / spread : 0
  return [my - pitch * mx, pitch]
}

let fitted: { marks: Mark[]; left: Line[]; bays: Bay[] } | undefined
/** One run of parking stripes: its side, the angle and spacing its stripes share, and how many there are. */
export type Bay = { side: -1 | 1; slant: -1 | 1; angle: number; pitch: number; from: number; to: number; inner: number; outer: number; stripes: number }
/**
 * The markings drawn on today's street, fitted to the lidar's paint lines. Each drawn stroke
 * stands on paint the lidar saw; no stroke is drawn where it saw none. `left` holds the fragments
 * that fit no marking and are not drawn.
 */
export function markings() {
  if (fitted) return fitted
  type Seen = { line: Line; p: P; q: P; run: number; angle: number; side: -1 | 1; slant: -1 | 1; off: number; lo: number; hi: number }
  // Each line from its end nearer the centreline, with its length, its angle to the street and its side.
  const seen: Seen[] = paintLines.map((line) => {
    const [p, q] = Math.abs(line.a[1]) <= Math.abs(line.b[1]) ? [line.a, line.b] : [line.b, line.a]
    return {
      line,
      p,
      q,
      run: Math.hypot(q[0] - p[0], q[1] - p[1]),
      angle: (Math.atan2(Math.abs(q[1] - p[1]), Math.abs(q[0] - p[0])) * 180) / Math.PI,
      side: p[1] + q[1] < 0 ? -1 : 1,
      // +1 when the end nearer the kerb lies further south.
      slant: q[0] >= p[0] ? 1 : -1,
      off: (Math.abs(p[1]) + Math.abs(q[1])) / 2,
      lo: Math.min(p[0], q[0]),
      hi: Math.max(p[0], q[0]),
    }
  })
  const used = new Set<Seen>()
  const marks: Mark[] = []
  const bays: Bay[] = []
  // A new stroke gives way where it would cross one already drawn: it keeps its longest clear length.
  const add = (kind: Mark['kind'], a: P, b: P, paint = white, least = 1.5) => {
    const cuts = [0, 1]
    for (const m of marks) {
      const t = crossing(a, b, m.a, m.b)
      if (t !== undefined) cuts.push(t)
    }
    cuts.sort((x, y) => x - y)
    const run = Math.hypot(b[0] - a[0], b[1] - a[1])
    let best: [number, number] | undefined
    for (let i = 1; i < cuts.length; i++) {
      // Stand clear of the stroke crossed.
      const from = cuts[i - 1] + (i > 1 ? 0.2 / run : 0),
        to = cuts[i] - (i < cuts.length - 1 ? 0.2 / run : 0)
      if (!best || to - from > best[1] - best[0]) best = [from, to]
    }
    if (!best || (best[1] - best[0]) * run < least) return false
    const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    marks.push({ kind, a: at(best[0]), b: at(best[1]), width: widths[kind], paint })
    return true
  }
  // A stroke stops short of the kerb. It is walked outward from its inner end.
  const kept = (a: P, b: P): P => {
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]),
      steps = Math.ceil(run / 0.2)
    let last = a
    for (let i = 1; i <= steps; i++) {
      const at: P = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]
      if (Math.abs(at[1]) > paintLimit(at[0], at[1] < 0 ? -1 : 1)) return last
      last = at
    }
    return b
  }

  // 1. The centre line: a double yellow inside the measured width, where that is wide enough for two.
  for (const l of seen) {
    if (!l.line.centre) continue
    used.add(l)
    const [a, b] = l.p[0] <= l.q[0] ? [l.p, l.q] : [l.q, l.p]
    for (const k of l.line.width >= 0.3 ? [-1, 1] : [0]) add('centre', [a[0], a[1] + k * 0.1], [b[0], b[1] + k * 0.1], yellow)
  }

  // 2. Lane lines: lines that run with the street beside the travel lanes. The longest sets the
  // offset; shorter pieces on its line join it, and breaks of under 2.5 m are closed.
  for (const side of [-1, 1] as const) {
    const free = new Set(seen.filter((l) => !used.has(l) && l.side === side && l.angle <= 9 && between(l.off, 2.2, 5.2)))
    for (const seed of [...free].sort((x, y) => y.run - x.run)) {
      if (!free.has(seed) || seed.run < 3.5 || seed.angle > 4.5) continue
      if (seed.angle >= 1.5 && seed.run >= 8) {
        // A taper: drawn as measured.
        free.delete(seed)
        used.add(seed)
        add('lane', seed.p, seed.q)
        continue
      }
      const chain = [seed]
      let from = seed.lo,
        to = seed.hi
      for (let grown = true; grown; ) {
        grown = false
        for (const l of free) {
          if (l === seed || chain.includes(l) || Math.abs(l.off - seed.off) > 0.3 || l.lo > to + 14 || l.hi < from - 14) continue
          chain.push(l)
          from = Math.min(from, l.lo)
          to = Math.max(to, l.hi)
          grown = true
        }
      }
      if (chain.reduce((n, l) => n + l.run, 0) < 8) continue
      const joined: number[][] = []
      for (const l of chain.sort((x, y) => x.lo - y.lo)) {
        const last = joined.at(-1)
        if (last && l.lo - last[1] <= 2.5) last[1] = Math.max(last[1], l.hi)
        else joined.push([l.lo, l.hi])
        free.delete(l)
        used.add(l)
      }
      // A stray piece under 3 m, standing alone, reads as a mistake and is left out.
      for (const [lo, hi] of joined) if (hi - lo >= 3) add('lane', [lo, side * seed.off], [hi, side * seed.off])
    }
  }
  const laneAt = (s: number, side: number) => marks.filter((m) => m.kind === 'lane' && Math.sign(m.a[1]) === side && Math.min(m.a[0], m.b[0]) - 30 <= s && Math.max(m.a[0], m.b[0]) + 30 >= s).sort((x, y) => Math.abs(x.a[1]) - Math.abs(y.a[1]))[0]
  const centreAt = (s: number) => {
    const near = marks.filter((m) => m.kind === 'centre' && m.a[0] - 30 <= s && m.b[0] + 30 >= s)
    return near.length ? near.reduce((n, m) => n + (m.a[1] + m.b[1]) / 2, 0) / near.length : 0
  }

  // 3. Stop bars: lines square across one half of the street on the approach to a crossing.
  // Traffic keeps right: the west lanes run south and stop north of a crossing, the east lanes south of one.
  for (const l of seen) {
    if (used.has(l) || l.angle < 80 || l.run < 2.5 || Math.abs(l.p[1]) > 1.2 || !between(Math.abs(l.q[1]), 2.6, 4.8)) continue
    const s = (l.p[0] + l.q[0]) / 2,
      side = l.q[1] < 0 ? -1 : 1
    if (!crossings.some((c) => between((s - c) * side, 0, 25))) continue
    used.add(l)
    const lane = laneAt(s, side)
    add('stop', [s, centreAt(s) + side * 0.3], [s, lane ? lane.a[1] : l.q[1]])
  }

  // 4. Parking bays: stripes at about 45 degrees, side by side. The stripes of a bay share the
  // angle and the spacing measured across it, and run between the same two offsets.
  const nominal = Math.tan(((streetPaint?.stallAngle ?? 45) * Math.PI) / 180),
    ref = 8
  for (const side of [-1, 1] as const)
    for (const slant of [-1, 1] as const) {
      const pool = seen.filter((l) => !used.has(l) && l.side === side && l.slant === slant && between(l.angle, 30, 62))
      // The station where a stripe, carried along its bay's angle, crosses the offset `ref`.
      const station = (l: Seen, tan: number) => (l.p[0] + l.q[0]) / 2 + (slant * (ref - l.off)) / tan
      const full = pool.filter((l) => l.run >= 2.5).sort((x, y) => station(x, nominal) - station(y, nominal))
      const groups: Seen[][] = []
      for (const l of full) {
        const last = groups.at(-1)
        if (last && station(l, nominal) - station(last.at(-1)!, nominal) <= 9.5) last.push(l)
        else groups.push([l])
      }
      for (const group of groups) {
        if (group.length < 3) continue
        const long = group.filter((l) => l.run >= 5)
        const angle = median((long.length >= 2 ? long : group).map((l) => l.angle)),
          tan = Math.tan((angle * Math.PI) / 180)
        const row = [...group].sort((x, y) => station(x, tan) - station(y, tan))
        const gaps = row.slice(1).map((l, i) => station(l, tan) - station(row[i], tan)).filter((g) => between(g, 2.6, 4.8))
        if (gaps.length < 2) continue
        let [start, pitch] = [station(row[0], tan), median(gaps)]
        const slot = (l: Seen) => Math.round((station(l, tan) - start) / pitch)
        ;[start, pitch] = fit(row.map(slot), row.map((l) => station(l, tan)))
        // A stripe more than 0.9 m off the bay's spacing is something else.
        let members = row.filter((l) => Math.abs(station(l, tan) - start - pitch * slot(l)) <= 0.9)
        if (members.length < 3) continue
        ;[start, pitch] = fit(members.map(slot), members.map((l) => station(l, tan)))
        members = members.filter((l) => Math.abs(station(l, tan) - start - pitch * slot(l)) <= 0.9)
        if (members.length < 3 || !between(pitch, 2.6, 4.8)) continue
        const slots = new Set(members.map(slot))
        const lowest = Math.min(...slots),
          highest = Math.max(...slots)
        for (const l of members) used.add(l)
        // Shorter pieces at the same slant count as sight of a stripe where they fall on the bay's spacing.
        for (const l of pool) {
          if (used.has(l)) continue
          const i = slot(l)
          if (i < lowest - 1 || i > highest + 1 || Math.abs(station(l, tan) - start - pitch * i) > 0.8) continue
          used.add(l)
          slots.add(i)
        }
        const sized = long.filter((l) => members.includes(l))
        const ends = sized.length >= 2 ? sized : members
        const inner = part(ends.map((l) => Math.abs(l.p[1])), 0.2),
          outer = part(ends.map((l) => Math.abs(l.q[1])), 0.8)
        let stripes = 0
        for (const i of [...slots].sort((x, y) => x - y)) {
          const at = start + pitch * i
          const a: P = [at + (slant * (inner - ref)) / tan, side * inner]
          if (add('stall', a, kept(a, [at + (slant * (outer - ref)) / tan, side * outer]))) stripes++
        }
        bays.push({ side, slant, angle, pitch, from: start + pitch * Math.min(...slots), to: start + pitch * Math.max(...slots), inner, outer, stripes })
      }
    }

  // 5. Any other long line the lidar shows clear of the rest: drawn straight, as measured.
  // A line square across the travel lanes that is no stop bar is left out: what it marks is not known.
  for (const l of seen.filter((l) => !used.has(l) && l.run >= 4.5 && !(l.angle > 75 && Math.abs(l.p[1]) < 2)).sort((x, y) => y.run - x.run)) {
    const end = kept(l.p, l.q),
      mid: P = [(l.p[0] + end[0]) / 2, (l.p[1] + end[1]) / 2]
    // One that runs along a stroke already drawn is the same paint seen twice.
    const beside = marks.some((m) => {
      const turn = Math.abs(Math.atan2(end[1] - l.p[1], end[0] - l.p[0]) - Math.atan2(m.b[1] - m.a[1], m.b[0] - m.a[0])) % Math.PI
      return Math.min(turn, Math.PI - turn) < 0.3 && far(mid, m.a, m.b) < 0.8
    })
    if (!beside && add('line', l.p, end, white, 3)) used.add(l)
  }
  return (fitted = { marks, left: seen.filter((l) => !used.has(l)).map((l) => l.line), bays })
}

const lidar = (basis: string, confidence: Provenance['confidence']): Provenance => ({
  source: sourceTitle(streetPaint?.source ?? 'usgs-lidar-2025'),
  date: streetPaint?.date ?? '2025',
  confidence,
  basis,
})
/** How far a film of paint lies above the paving under it. The web scene also draws it in front. */
const lift = 0.005
/** A stroke of paint laid on the paving, following it up onto an apron or a rise. */
export function stroke(t: Tools, a: P, b: P, width: number, paint: string, above = lift) {
  const run = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (run < 0.01) return
  const px = (-(b[1] - a[1]) / run) * (width / 2),
    py = ((b[0] - a[0]) / run) * (width / 2)
  // The paving changes height at the gutter line and where one kerb run meets the next, so the
  // stroke is cut a hand's width either side of each, and rides over the step at the higher level.
  const stops = new Set<number>()
  for (let i = 0, n = Math.ceil(run / 0.5); i <= n; i++) stops.add(i / n)
  const steps: [number, number][] = []
  const side = a[1] + b[1] < 0 ? -1 : 1,
    clear = Math.min(0.49, (width / 2 + 0.07) / run)
  const cut = (u: number) => {
    if (u <= 0 || u >= 1) return
    const pair: [number, number] = [Math.max(0, u - clear), Math.min(1, u + clear)]
    steps.push(pair)
    for (const v of pair) stops.add(v)
  }
  for (const r of (cache ??= kerbRuns())) {
    if (r.side !== side) continue
    if (Math.abs(b[1] - a[1]) > 0.01) {
      const u = (side * r.gutter - a[1]) / (b[1] - a[1]),
        s = a[0] + (b[0] - a[0]) * u
      if (s >= r.from && s < r.to) cut(u)
    }
    if (Math.abs(b[0] - a[0]) > 0.01) for (const s of [r.from, r.to]) cut((s - a[0]) / (b[0] - a[0]))
  }
  const along = [(b[0] - a[0]) / run, (b[1] - a[1]) / run]
  const at = [...stops].sort((x, y) => x - y).map((u) => {
    const s = a[0] + (b[0] - a[0]) * u,
      d = a[1] + (b[1] - a[1]) * u
    // As high as the paving under any part of the stroke's width here.
    let z = 0
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ])
      z = Math.max(z, paved(s + px * i + along[0] * 0.03 * j, d + py * i + along[1] * 0.03 * j))
    return { u, s, d, z: z + above }
  })
  for (const [lo, hi] of steps) {
    const pair = at.filter((p) => p.u === lo || p.u === hi)
    const z = Math.max(...at.filter((p) => p.u >= lo && p.u <= hi).map((p) => p.z))
    for (const p of pair) p.z = z
    for (const p of at) if (p.u > lo && p.u < hi) p.z = z
  }
  let from = 0
  for (let i = 1; i < at.length; i++) {
    // One face for each stretch at a single slope.
    const next = at[i + 1]
    const bends = !next || Math.abs((next.z - at[i].z) / ((next.s - at[i].s) ** 2 + (next.d - at[i].d) ** 2 || 1) ** 0.5 - (at[i].z - at[from].z) / ((at[i].s - at[from].s) ** 2 + (at[i].d - at[from].d) ** 2 || 1) ** 0.5) > 1e-4
    if (!bends) continue
    const u = at[from],
      v = at[i]
    t.quad(paint, [u.s + px, u.d + py, u.z], [v.s + px, v.d + py, v.z], [v.s - px, v.d - py, v.z], [u.s - px, u.d - py, u.z])
    from = i
  }
}

export function surface(road: Tools) {
  const paint = road.group('Lane paint and parking')
  paint.part.lay = 'paint'
  paint.part.from = lidar(
    'Centre lines, lane lines, stop bars and parking stripes fitted to the paint lines read from the brightness of lidar ground returns. A lane line is drawn straight at its measured offset. The stripes of one parking bay share the angle and spacing measured across that bay. Widths are the usual ones: the lidar cannot resolve them. Fragments that fit none of these are not drawn. The centre line is yellow as the dated street views show it; every other line is white.',
    'estimated',
  )
  for (const m of markings().marks) stroke(paint, m.a, m.b, m.width, m.paint)
  const paving = road.group('Kerb, apron and walk')
  paving.part.from = lidar(
    'Gutter and kerb lines from lidar ground heights, every 2 m. Where the lidar shows no step the paving is drawn as a gentle rise to the walk. The walk is drawn flat and 15 cm up everywhere.',
    'estimated',
  )
  const joints = road.group('Paving joints')
  joints.part.lay = 'paint'
  joints.part.from = { source: 'No source', date: streetPaint?.date ?? '2025', confidence: 'interpreted', basis: 'Scored joints every 1.5 m across the walk, drawn so that it reads as concrete paving. The joints are not surveyed.' }
  const score = '#b3ad9f'
  for (const r of kerbRuns()) {
    const mid = (r.from + r.to) / 2,
      long = r.to - r.from,
      k = r.side
    // Where the walk begins.
    const edge = r.kerb !== null ? r.kerb + 0.28 : r.gutter + rise
    if (r.kerb !== null) {
      // A flush concrete apron from the gutter to the kerb, then the step up to the walk.
      if (r.kerb - r.gutter > 0.05) paving.box(apron, mid, (k * (r.gutter + r.kerb)) / 2, 0, long, r.kerb - r.gutter, film)
      paving.box(curb, mid, k * (r.kerb + 0.14), 0, long, 0.28, step + 0.016)
      paving.box(walk, mid, (k * (r.kerb + 0.28 + reach)) / 2, 0, long, reach - r.kerb - 0.28, step)
    } else {
      // No kerb: the paving rises evenly from the gutter to the walk.
      const at = (s: number, d: number, z: number): V => [s, k * d, z]
      // Wound to face up on both sides of the street, so a renderer that shades one face lights it.
      const ramp = [at(r.from, r.gutter, film), at(r.to, r.gutter, film), at(r.to, edge, step), at(r.from, edge, step)] as [V, V, V, V]
      paving.quad(apron, ...(k > 0 ? ramp : (ramp.reverse() as [V, V, V, V])))
      paving.box(walk, mid, (k * (edge + reach)) / 2, 0, long, reach - edge, step)
    }
    const z = step + lift
    for (let s = Math.ceil(r.from / 1.5) * 1.5; s < r.to; s += 1.5) joints.quad(score, [s - 0.012, k * (edge + 0.04), z], [s + 0.012, k * (edge + 0.04), z], [s + 0.012, k * (edge + 6), z], [s - 0.012, k * (edge + 6), z])
    for (const back of [1.5, 3]) joints.quad(score, [r.from, k * (edge + back - 0.012), z], [r.to, k * (edge + back - 0.012), z], [r.to, k * (edge + back + 0.012), z], [r.from, k * (edge + back + 0.012), z])
  }
  const blue = road.group('Disabled parking spaces')
  blue.part.lay = 'paint'
  const spaces = onStreet.filter((p) => p.type === 'disabled')
  if (spaces.length)
    blue.part.from = {
      source: sourceTitle(spaces[0].source),
      date: spaces[0].date ?? '2026',
      confidence: 'measured',
      basis: 'A blue square marks each space the City records as disabled, at the City point. The painted symbol is not drawn.',
    }
  for (const p of spaces) {
    const d = p.offset - Math.sign(p.offset) * 1.6
    const z = paved(p.station, d) + lift * 2
    for (const [half, tint, up] of [
      [0.72, white, 0],
      [0.65, '#3f6fb0', 0.002],
    ] as const)
      blue.quad(tint, [p.station - half, d - half, z + up], [p.station + half, d - half, z + up], [p.station + half, d + half, z + up], [p.station - half, d + half, z + up])
  }
}

/**
 * A person 1.8 m tall and a car 4.5 m long, 1.8 m wide and 1.45 m high, for checking the
 * scene's scale. They stand by the east kerb of the 200 block. A debug aid, not part of the record.
 */
export const figures = { person: 1.8, car: [4.5, 1.8, 1.45] as const, station: 100 }
export function scaleFigures(model: Model) {
  const from: Provenance = { source: 'Scale reference', date: '2026', confidence: 'interpreted', basis: 'A debug aid for checking that one unit is one metre. Not a record of anything on the street.' }
  const person = new Tools(model, 'Scale figure • person 1.8 m')
  person.part.from = from
  const s = figures.station,
    d = 12.9
  const paintP = '#d4552f'
  // Legs, body, shoulders and head: 1.8 m to the crown.
  for (const k of [-1, 1]) person.rod(paintP, [s, d + k * 0.1, step], [s, d + k * 0.1, step + 0.86], 0.07, 0.085, 8)
  person.rod(paintP, [s, d, step + 0.84], [s, d, step + 1.46], 0.17, 0.2, 10)
  person.rod(paintP, [s, d, step + 1.46], [s, d, step + 1.54], 0.2, 0.06, 10)
  person.rod(paintP, [s, d, step + 1.56], [s, d, step + figures.person], 0.1, 0.1, 10)
  // A 2 m staff with a band every half metre.
  for (let i = 0; i < 4; i++) person.rod(i % 2 ? '#fdfaf0' : '#2a2f33', [s + 0.6, d, step + i * 0.5], [s + 0.6, d, step + (i + 1) * 0.5], 0.025, 0.025, 6)
  const car = new Tools(model, 'Scale figure • car 4.5 m')
  car.part.from = from
  const [long, wide, high] = figures.car
  const cd = 6.9
  car.box('#3f6fb0', s, cd, 0.2, long, wide, 0.62)
  car.box('#35628f', s - 0.15, cd, 0.82, long * 0.52, wide * 0.9, high - 0.82)
  for (const u of [-1, 1]) for (const v of [-1, 1]) car.box('#22262a', s + u * long * 0.31, cd + v * (wide / 2 - 0.11), 0, 0.64, 0.22, 0.64)
}
