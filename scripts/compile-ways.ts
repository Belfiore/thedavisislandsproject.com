// Where the people, the bicycles and the cars that move on today's map keep on every street and path
// (src/atlas/life/ways.ts reads it): the real sidewalks, clear of trunks, poles, hedges, walls and
// parked cars, and the drives a trip can begin and end in. It takes a while to find and never changes
// between two builds, so it is found here and not by every page that is opened.
//   tsx scripts/compile-ways.ts     after compile-scene, compile-grounds and compile-bridges
import { readFileSync, writeFileSync } from 'node:fs'
import { local } from '../src/atlas/geo'
import type { AtlasData } from '../src/atlas/geo'
import { dense, tidy, type XZ } from '../src/atlas/paths'
import { driven, network, travelled, widths, type Edge } from '../src/atlas/life/roads'
import { keeps, keyOf, pack, wheelStep, type Ways } from '../src/atlas/life/ways'
import { paintedMiddle } from '../src/atlas/life/village'
import { street } from '../src/atlas/street/route'
import type { Bridges } from '../src/content/bridges'
import type { Flat, Grounds } from '../src/content/grounds'
import type { Grove } from '../src/content/scene'

const read = <V>(path: string) => JSON.parse(readFileSync(path, 'utf8')) as V
const grounds = read<Grounds>('src/content/grounds.generated.json'),
  grove = read<Grove>('src/content/trees.generated.json'),
  scene = read<{ canopy: Grove | null; buildings: { ring: [number, number][] }[] }>('src/content/scene.generated.json'),
  isle = read<{ buildings: { ring: [number, number][] }[] }>('src/content/island.generated.json'),
  atlas = read<AtlasData>('public/atlas.json'),
  bridges = read<Bridges>('public/bridges.json')
const net = network(atlas, travelled, 90, undefined, bridges)

// The ground, a quarter of a meter at a time: what each spot is paved as.
const cell = 0.25
const [west, north, east, south] = net.x.reduce((b, x, j) => [Math.min(b[0], x - 60), Math.min(b[1], net.z[j] - 60), Math.max(b[2], x + 60), Math.max(b[3], net.z[j] + 60)], [Infinity, Infinity, -Infinity, -Infinity])
const across = Math.ceil((east - west) / cell),
  down = Math.ceil((south - north) / cell)
const what = new Uint8Array(across * down)
const [road, walk, paved, drive, house] = [1, 2, 4, 8, 16]
const at = (x: number, z: number) => {
  const i = Math.floor((x - west) / cell),
    j = Math.floor((z - north) / cell)
  return i < 0 || j < 0 || i >= across || j >= down ? 0 : what[j * across + i]
}
/** Lays a shape on the ground, or takes its holes out of what was laid. */
function fill(rings: XZ[][], bit: number) {
  let top = Infinity,
    foot = -Infinity
  for (const ring of rings) for (const [, z] of ring) [top, foot] = [Math.min(top, z), Math.max(foot, z)]
  for (let j = Math.max(0, Math.floor((top - north) / cell)); j <= Math.min(down - 1, Math.floor((foot - north) / cell)); j++) {
    const z = north + (j + 0.5) * cell
    const cuts: number[] = []
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const [ax, az] = ring[i],
          [bx, bz] = ring[(i + 1) % ring.length]
        if (az > z !== bz > z) cuts.push(ax + ((z - az) / (bz - az)) * (bx - ax))
      }
    cuts.sort((a, b) => a - b)
    for (let k = 0; k + 1 < cuts.length; k += 2) for (let i = Math.max(0, Math.round((cuts[k] - west) / cell)); i < Math.min(across, Math.round((cuts[k + 1] - west) / cell)); i++) what[j * across + i] |= bit
  }
}
const ringOf = (flat: Flat): XZ[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2] / 10, flat[i * 2 + 1] / 10])
const shape = (r: Flat, h?: Flat[]) => [ringOf(r), ...(h ?? []).map(ringOf)]
for (const r of grounds.roads) fill(shape(r.r, r.h), road)
for (const p of grounds.paving) fill(shape(p.r, p.h), p.u === 'driveway' || p.u === 'parking' || p.u === 'service' ? drive | paved : p.u === 'road' ? road : p.u === 'walk' ? walk : paved)
for (const b of [...scene.buildings, ...isle.buildings]) fill([b.ring.map((p) => local(p))], house)

/** What stands on the ground: lines and round things, found by the square of eight meters they are in. */
type Thing = { ax: number; az: number; bx: number; bz: number; r: number }
const side = 8
const things = new Map<string, Thing[]>()
const walks = new Map<string, Thing[]>()
const put = (into: Map<string, Thing[]>, t: Thing, reach: number) => {
  for (let i = Math.floor((Math.min(t.ax, t.bx) - reach) / side); i <= Math.floor((Math.max(t.ax, t.bx) + reach) / side); i++)
    for (let j = Math.floor((Math.min(t.az, t.bz) - reach) / side); j <= Math.floor((Math.max(t.az, t.bz) + reach) / side); j++) {
      const key = i + ',' + j
      const list = into.get(key)
      if (list) list.push(t)
      else into.set(key, [t])
    }
}
const cellOf = (into: Map<string, Thing[]>, x: number, z: number) => into.get(Math.floor(x / side) + ',' + Math.floor(z / side))
const post = (x: number, z: number, r: number) => put(things, { ax: x, az: z, bx: x, bz: z, r }, r + 2)
const rail = (line: XZ[], r: number) => line.forEach((p, i) => i && put(things, { ax: line[i - 1][0], az: line[i - 1][1], bx: p[0], bz: p[1], r }, r + 2))
for (const { kinds, trees } of [grove, scene.canopy].filter((g) => !!g))
  for (const [x, z, high, wide, base, kind, , ex = 0, ez = 0] of trees) {
    const low = kinds[kind] === 'shrub' || kinds[kind] === 'areca' || base <= 6
    // A shrub takes its whole width. A tree takes its trunk, which is as thick as the drawn one at the most.
    post(x / 10 + ex / 10, z / 10 + ez / 10, low ? Math.min(2, wide / 10) : Math.min(0.55, 0.14 + high / 10 / 45))
  }
for (let i = 0; i + 4 < (grounds.poles?.length ?? 0); i += 5) post(grounds.poles![i] / 10, grounds.poles![i + 1] / 10, 0.2)
for (const l of grounds.lamps ?? []) for (let i = 0; i + 3 < l.p.length; i += 4) post(l.p[i] / 10, l.p[i + 1] / 10, 0.15)
for (const b of grounds.barriers) {
  const line = ringOf(b.p)
  rail(line, (b.w ?? 1) / 20 + 0.03)
}
for (let i = 0; i + 4 < (grounds.planting?.shrubs.length ?? 0); i += 5) post(grounds.planting!.shrubs[i] / 10, grounds.planting!.shrubs[i + 1] / 10, grounds.planting!.shrubs[i + 3] / 10)
for (const p of grounds.pillars ?? []) for (let i = 0; i + 4 < p.p.length; i += 5) post(p.p[i] / 10, p.p[i + 1] / 10, p.p[i + 3] / 20)
const long = [4.7, 4.8, 5.6],
  broad = [0.91, 0.95, 1]
const parkedCars: { x: number; z: number; c: number; s: number; h: number; w: number }[] = []
for (let i = 0; i + 4 < (grounds.cars?.length ?? 0); i += 5) {
  const [x, z, bearing, body] = grounds.cars!.slice(i, i + 4)
  const c = Math.sin((bearing * Math.PI) / 180),
    s = -Math.cos((bearing * Math.PI) / 180)
  const h = long[body] / 2 - broad[body]
  put(things, { ax: x / 10 - c * h, az: z / 10 - s * h, bx: x / 10 + c * h, bz: z / 10 + s * h, r: broad[body] }, 3)
  parkedCars.push({ x: x / 10, z: z / 10, c, s, h: long[body] / 2, w: broad[body] })
}
for (const w of grounds.walks) {
  const line = ringOf(w.p)
  line.forEach((p, i) => i && put(walks, { ax: line[i - 1][0], az: line[i - 1][1], bx: p[0], bz: p[1], r: w.w / 20 }, w.w / 20 + 2))
}
const off = (t: Thing, x: number, z: number) => {
  const dx = t.bx - t.ax,
    dz = t.bz - t.az
  const l = dx * dx + dz * dz
  const k = l ? Math.min(1, Math.max(0, ((x - t.ax) * dx + (z - t.az) * dz) / l)) : 0
  return Math.hypot(x - t.ax - dx * k, z - t.az - dz * k) - t.r
}
/** How far off the nearest thing is, up to two meters. */
const room = (x: number, z: number) => {
  let least = 2
  for (const t of cellOf(things, x, z) ?? []) least = Math.min(least, off(t, x, z))
  return least
}
/** Meters to the right of the middle of the sidewalk a place is on or beside, for someone who goes the way (dx, dz), and half the width of that walk. */
const onWalk = (x: number, z: number, dx: number, dz: number) => {
  let best: { across: number; half: number } | undefined,
    least = 0.4
  for (const t of cellOf(walks, x, z) ?? []) {
    const wx = t.bx - t.ax,
      wz = t.bz - t.az
    const l = Math.hypot(wx, wz)
    // One that runs across the way is crossed and not kept to.
    if (l < 0.05 || Math.abs(wx * dx + wz * dz) / l < 0.75) continue
    const d = off(t, x, z)
    if (d < least) {
      least = d
      best = { across: (Math.sign(wx * dx + wz * dz) * (-(x - t.ax) * wz + (z - t.az) * wx)) / l, half: t.r }
    }
  }
  return best
}

/** The cheapest way through a row of places, each with a choice of offsets: the change from one to the next costs as well. */
function through(count: number, offsets: number[], cost: (i: number, k: number) => number, move: (from: number, to: number, i: number) => number, reach: number) {
  let last = offsets.map((_, k) => cost(0, k))
  const via: Int16Array[] = []
  for (let i = 1; i < count; i++) {
    const back = new Int16Array(offsets.length)
    last = offsets.map((o, k) => {
      let best = Infinity
      for (let m = Math.max(0, k - reach); m <= Math.min(offsets.length - 1, k + reach); m++) {
        const c = last[m] + move(offsets[m], o, i)
        if (c < best) {
          best = c
          back[k] = m
        }
      }
      return best + cost(i, k)
    })
    via.push(back)
  }
  let k = last.indexOf(Math.min(...last))
  const out = [k]
  for (let i = count - 1; i > 0; i--) out.push((k = via[i - 1][k]))
  return out.reverse().map((n) => offsets[n])
}
const steps = (from: number, to: number, by: number) => Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by)
/** Each place of a line, with the way to its right. */
const rows = (line: XZ[], step: number) =>
  dense(line, step).map((p, i, all) => {
    const a = all[Math.max(0, i - 1)],
      b = all[Math.min(all.length - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return { p, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as XZ, r: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as XZ }
  })
/** Takes out the points of a line that add nothing. */
function thin(line: XZ[], by: number): XZ[] {
  if (line.length < 3) return line
  const [a, b] = [line[0], line[line.length - 1]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  let worst = 0,
    at = 0
  line.forEach((p, i) => {
    const d = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / l
    if (d > worst) [worst, at] = [d, i]
  })
  return worst <= by ? [a, b] : [...thin(line.slice(0, at + 1), by), ...thin(line.slice(at), by).slice(1)]
}
const smoothed = (list: number[]) => list.map((v, i) => (i && i < list.length - 1 ? (list[i - 1] + 2 * v + list[i + 1]) / 4 : v))

const isRoad = (e: Edge) => driven.includes(e.kind) && e.kind !== 'service'
let onReal = 0,
  onVerge = 0
/** The line of someone who walks a stretch one way, on its right. */
function footLine(line: XZ[], e: Edge): XZ[] {
  const row = rows(line, 2)
  const street = isRoad(e)
  const lane = e.kind === 'service'
  const half = widths[e.kind] / 2
  const offsets = street ? steps(1.6, 15.4, 0.2) : lane ? steps(0.4, 6, 0.2) : steps(-3, 3, 0.2)
  const costs = row.map(({ p, d, r }, i) => {
    // The middle of the junction at either end is everyone's: what is paved there says nothing about the walk along this street.
    const end = Math.min(i, row.length - 1 - i) * 2 < 7
    return offsets.map((o) => {
      const x = p[0] + r[0] * o,
        z = p[1] + r[1] * o
      const ground = at(x, z),
        clear = room(x, z),
        on = onWalk(x, z, d[0], d[1])
      let cost = clear < 0.3 ? 80 : clear < 0.5 ? 14 : clear < 0.62 ? 3 : 0
      if (ground & house) cost += 60
      if (on && !(ground & road && !end)) cost += Math.abs(on.across - (street ? 0.1 : Math.max(0.3, on.half * 0.6))) * (street ? 0.5 : 0.8)
      else if (ground & road) cost += end ? 1.2 : street ? 5 : 1
      else if (ground & (walk | paved)) cost += lane ? 0.4 : 1
      else cost += 1.7
      if (street) {
        // With no walk he keeps to the grass by the curb and out of the gardens.
        if (!on && !(ground & road)) cost += 0.22 * Math.max(0, o - half - 0.7)
        cost += Math.max(0, o - 13) * 0.6
      } else cost += Math.abs(o - (lane ? half + 0.4 : 0.35)) * (on ? 0.12 : 0.45)
      return cost
    })
  })
  const chosen = smoothed(through(row.length, offsets, (i, k) => costs[i][k], (a, b) => 1.1 * Math.abs(b - a) + 0.8 * (b - a) * (b - a), 6))
  row.forEach(({ p, d, r }, i) => {
    if (!street || i * 2 < 7 || (row.length - 1 - i) * 2 < 7) return
    if (onWalk(p[0] + r[0] * chosen[i], p[1] + r[1] * chosen[i], d[0], d[1])) onReal++
    else onVerge++
  })
  return thin(tidy(row.map(({ p, r }, i) => [p[0] + r[0] * chosen[i], p[1] + r[1] * chosen[i]] as XZ)), 0.07)
}
/** How far to the right of the street plan's line the paint has the middle in the Village, where it does not run down the middle: at each row, and undefined where the way is not in the Village. */
function painted(row: { p: XZ; r: XZ }[]): number[] | undefined {
  let moved = false
  const by = row.map(({ p, r }) => {
    const here = paintedMiddle(p[0], p[1])
    if (!here) return 0
    moved = true
    // The right of the way runs east across the street, or west.
    return Math.sign(street(p[0] + r[0], p[1] + r[1])[1] - here.across) * (here.middle - here.across)
  })
  return moved ? by : undefined
}
/** Meters to the right for what goes on wheels, where a parked car is in its way, or a tree or a bush that stands over the curb. */
function wheelLine(line: XZ[], half: number, keep: number, body: number, least: number): number[] | undefined {
  const row = rows(line, wheelStep)
  const offsets = steps(least, keep, 0.2)
  const by = painted(row)
  const tight = (i: number, own: number) => {
    const o = own + (by?.[i] ?? 0)
    // Between two places too: a car is longer than the step.
    let clear = 2
    for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) clear = Math.min(clear, room(row[i].p[0] + row[i].r[0] * o + row[i].d[0] * t * wheelStep, row[i].p[1] + row[i].r[1] * o + row[i].d[1] * t * wheelStep))
    return clear - body
  }
  if (row.every((_, i) => tight(i, keep) >= 0.3)) return by?.map((o) => Math.round((keep + o) * 10))
  const chosen = through(row.length, offsets, (i, k) => {
    const clear = tight(i, offsets[k])
    return (clear < 0.1 ? 60 : clear < 0.3 ? 6 : 0) + (keep - offsets[k]) * 1.2
  }, (a, b) => 1.5 * (b - a) * (b - a) + 0.2 * Math.abs(b - a), 5)
  return smoothed(chosen).map((o, i) => Math.round((o + (by?.[i] ?? 0)) * 10))
}
const ways: Ways = { built: new Date().toISOString().slice(0, 10), edges: {}, drives: [] }
for (const e of net.edges) {
  if (e.across) continue
  const own: Ways['edges'][string] = {}
  const back = e.line.slice().reverse()
  own.f = pack(footLine(e.line, e))
  own.g = pack(footLine(back, e))
  if (isRoad(e) && !e.oneway) {
    const half = widths[e.kind] / 2
    own.c = wheelLine(e.line, half, half * keeps.car, 0.95, -0.8)
    own.d = wheelLine(back, half, half * keeps.car, 0.95, -0.8)
    own.w = wheelLine(e.line, half, half * keeps.bicycle, 0.35, 0.2)
    own.v = wheelLine(back, half, half * keeps.bicycle, 0.35, 0.2)
    if (own.c || own.d) {
      const n = rows(e.line, wheelStep).length
      const c = own.c ?? Array(n).fill(half * keeps.car * 10),
        d = (own.d ?? Array(n).fill(half * keeps.car * 10)).slice().reverse()
      if (c.some((v, i) => v + d[i] < 22)) own.t = 1
    }
  }
  ways.edges[keyOf(e)] = own
}

// The drives with nothing in them. A car turns in square to the street, so its way in is looked for square to it: paved from the
// curb to where the car stands clear of the sidewalk, as wide as the car and a little, and with nothing in it.
const names = Object.keys(ways.edges)
let tried = 0
for (const e of net.edges) {
  const lot = e.kind === 'service'
  if (!driven.includes(e.kind) || e.oneway || e.across || e.bridge || e.over || e.length < 12) continue
  for (const which of [1, -1] as const) {
    let gone = 0,
      since = Infinity
    let best: { score: number; row: number[] } | undefined
    const close = () => {
      if (best) ways.drives.push(...best.row)
      best = undefined
    }
    for (let i = 1; i < e.line.length; i++) {
      const [ax, az] = e.line[i - 1],
        [bx, bz] = e.line[i]
      const l = Math.hypot(bx - ax, bz - az)
      const d: XZ = [(bx - ax) / l, (bz - az) / l],
        r: XZ = [-d[1] * which, d[0] * which]
      for (let s = 0; s < l; s += 0.5) {
        const along = gone + s
        since += 0.5
        if (along < (lot ? 4 : 9) || along > e.length - (lot ? 4 : 9)) continue
        const x = ax + d[0] * s,
          z = az + d[1] * s
        // Where the street ends on this side.
        let curb = 1.5
        while (curb < 7 && at(x + r[0] * curb, z + r[1] * curb) & road) curb += 0.25
        if (curb >= 7 || (!lot && curb < 2.4)) continue
        if (lot) curb = Math.max(curb, 2.2)
        let deep = curb + 0.5,
          misses = 0
        for (; deep < 26; deep += 0.5) {
          const paved = [-1.1, -0.5, 0, 0.5, 1.1].every((t) => {
            const g = at(x + r[0] * deep + d[0] * t, z + r[1] * deep + d[1] * t)
            return g & (drive | walk) && !(g & house)
          })
          // The strip between the curb and the walk is drawn as the walk or the apron: a gap of half a meter is let pass.
          if (!paved && !(onWalk(x + r[0] * deep, z + r[1] * deep, d[0], d[1]) || (deep < curb + 1.2 && ++misses < 3))) break
          if ([-1, 0, 1].some((t) => room(x + r[0] * deep + d[0] * t * 0.75, z + r[1] * deep + d[1] * t * 0.75) < 0.4)) break
        }
        tried++
        const nose = deep - 0.7
        // The walk lies up to 8.6 m or so off the middle of the street: the tail stands behind it.
        let clear = curb + 1
        for (let t = curb; t < Math.min(nose, 12); t += 0.25) if (onWalk(x + r[0] * t, z + r[1] * t, d[0], d[1])) clear = t + 0.5
        if (lot) clear = curb - 0.4
        if (nose - 5.4 < clear) continue
        // The way round into it, and out of it again, from either side: over the corner of the grass, and past no pole and no tree.
        const lane = lot ? 1 : (widths[e.kind] / 2) * keeps.car,
          bend = 5
        const round = [-1, 1].every((turn) =>
          [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].every((t) => {
            const q = (t * Math.PI) / 2
            const u = turn * (bend - bend * Math.sin(q)),
              v = lane + bend - bend * Math.cos(q)
            return room(x + d[0] * u + r[0] * v, z + d[1] * u + r[1] * v) > 1.15 && !(at(x + d[0] * u + r[0] * v, z + d[1] * u + r[1] * v) & house)
          }),
        )
        if (!round) continue
        if (since > 6) close()
        const score = nose + room(x + r[0] * (nose - 2.5), z + r[1] * (nose - 2.5))
        if (!best || score > best.score) {
          const stands = Math.min(nose, clear + (lot ? 6 : 11))
          best = { score, row: [names.indexOf(keyOf(e)), Math.round(along * 10), Math.round((x + r[0] * curb) * 10), Math.round((z + r[1] * curb) * 10), Math.round(r[0] * (stands - curb) * 10), Math.round(r[1] * (stands - curb) * 10), which] }
        }
        since = 0
      }
      gone += l
    }
    close()
  }
}
writeFileSync('src/content/ways.generated.json', JSON.stringify(ways))
const bends = Object.values(ways.edges).filter((e) => e.c || e.d).length
console.log(`ways: ${Object.keys(ways.edges).length} stretches; ${Math.round((100 * onReal) / (onReal + onVerge))}% of the way along the streets is on a real sidewalk; ${bends} stretches bend round a parked car, ${Object.values(ways.edges).filter((e) => e.t).length} of them one car wide; ${ways.drives.length / 7} free drives`)
