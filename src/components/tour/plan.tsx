// The tour's map, drawn as plain SVG from the site's own data (scripts/compile-tour.ts). Nothing is
// fetched, so it works with no signal. North is up. A view is a center in metres and a scale in
// pixels a metre; every label and pin keeps its size at any scale.
import { memo, useId, useMemo } from 'react'
import { tourMap, type Flat } from '@/content/tour'

export type XY = readonly [x: number, y: number]
export type View = { x: number; y: number; k: number }
export type Size = { w: number; h: number }
export type Mark = { at: XY; text: string; look: 'go' | 'here' | 'stop' | 'done' | 'turn' | 'cue' | 'along'; label?: string }
export type Scene = {
  /** What has to be in view: places in metres. */
  hold: readonly XY[]
  /** Never closer than this many metres across. */
  least: number
  subject?: readonly Flat[]
  ground?: readonly Flat[]
  name?: string
  lost?: readonly { label: string; ring: Flat }[]
  stand?: { at: XY; facing: number }
  route?: readonly { line: Flat; foot: boolean }[]
  /** Streets that the words name: their names go on the map before any others. */
  streets?: readonly string[]
  marks?: readonly Mark[]
  /** Move marks that would sit on each other a little apart. Closer in, each returns to its own place. */
  spread?: boolean
  /** Names over the water, on the map of the whole route. */
  waters?: boolean
}
export type Me = { at: XY; within: number }

export const pairs = (line: Flat): XY[] => {
  const out: XY[] = []
  for (let i = 0; i < line.length; i += 2) out.push([line[i], line[i + 1]])
  return out
}
const d = (line: Flat, closed = false) => 'M' + pairs(line).map(([x, y]) => x + ' ' + y).join('L') + (closed ? 'Z' : '')

/** The view that holds a scene in a window of this size, clear of its edges. */
export function fitted(scene: Scene, { w, h }: Size, edge = 38): View {
  const xs = scene.hold.map((p) => p[0]),
    ys = scene.hold.map((p) => p[1])
  const west = Math.min(...xs),
    east = Math.max(...xs),
    south = Math.min(...ys),
    north = Math.max(...ys)
  const k = Math.min((w - 2 * edge) / Math.max(east - west, 1), (h - 2 * edge) / Math.max(north - south, 1), Math.min(w, h * 1.4) / scene.least)
  const view = { x: (west + east) / 2, y: (south + north) / 2, k: Math.max(k, 0.03) }
  if (scene.stand) {
    // The pin stays out of the bottom third, which a phone's main button can cover, as long as the rest stays in the window.
    const low = h / 2 + (view.y - scene.stand.at[1]) * view.k - h * 0.67,
      room = h / 2 - (north - view.y) * view.k - 16
    view.y -= Math.max(0, Math.min(low, room)) / view.k
  }
  return view
}

const drawn = {
  land: tourMap.land.map((r) => d(r, true)).join(''),
  parks: tourMap.parks.map((r) => d(r, true)).join(''),
  water: tourMap.water.map((r) => d(r, true)).join(''),
  tarmac: tourMap.tarmac.map((r) => d(r, true)).join(''),
  lots: tourMap.areas.filter((a) => a.name === 'Parking').map((a) => d(a.ring, true)).join(''),
  courts: tourMap.areas.filter((a) => a.name !== 'Parking').map((a) => d(a.ring, true)).join(''),
  piers: tourMap.piers.map((r) => d(r)).join(''),
  paths: tourMap.paths.map((r) => d(r)).join(''),
  big: tourMap.roads.filter((r) => r.big).map((r) => d(r.line)).join(''),
  small: tourMap.roads.filter((r) => !r.big && r.name).map((r) => d(r.line)).join(''),
  lanes: tourMap.roads.filter((r) => !r.name).map((r) => d(r.line)).join(''),
  buildings: tourMap.buildings.map((r) => d(r, true)).join(''),
}
/** The buildings of the stops. The compiler keeps them out of the others, because one of them is filled in on each map. The rest stand there too. */
const landmarks = Object.entries(tourMap.spots).flatMap(([slug, s]) => (slug === 'bridges' || !s.subject.length ? [] : [s.subject]))

/** The ground: the same for every map, so it is drawn once and only moved. `k` sets the least widths. */
const Ground = memo(function Ground({ k, detail }: { k: number; detail: boolean }) {
  const wide = (m: number, px: number) => Math.max(m, px / k)
  return (
    <g strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d={drawn.land} className="mapLand" fillRule="evenodd" strokeWidth={1.2 / k} />
      <path d={drawn.parks} className="mapPark" />
      <path d={drawn.water} className="mapPool" />
      <path d={drawn.tarmac} className="mapTarmac" />
      {detail && <path d={drawn.lots} className="mapLot" />}
      {detail && <path d={drawn.courts} className="mapCourt" strokeWidth={0.8 / k} />}
      {detail && <path d={drawn.piers} className="mapPier" strokeWidth={wide(1.8, 1)} />}
      {detail && <path d={drawn.paths} className="mapPath" strokeWidth={wide(1.6, 1)} />}
      {detail && <path d={drawn.lanes} className="mapLane" strokeWidth={wide(4, 0.8)} />}
      <path d={drawn.small + drawn.big} className="mapKerb" strokeWidth={wide(9.6, 2.4) + 1.6 / k} />
      <path d={drawn.small} className="mapRoad" strokeWidth={wide(8, 1.4)} />
      <path d={drawn.big} className="mapRoad" strokeWidth={wide(11, 2.6)} />
      {detail && <path d={drawn.buildings} className="mapHouse" strokeWidth={0.6 / k} />}
    </g>
  )
})

type Box = { x: number; y: number; r: number }
const FONT = 12
const widthOf = (text: string, font = FONT) => text.length * font * 0.54

/** Each street once, its mapped pieces joined end to end. Where it divides around an island in the road, the line goes on and does not come back up the other side. */
const streets: { name: string; line: XY[] }[] = (() => {
  const out: { name: string; line: XY[] }[] = [],
    meet = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3
  /** The piece that goes on from the end of a line with the least turn. */
  const onward = (line: XY[], pieces: XY[][]) => {
    const end = line.at(-1)!,
      came = line.findLast((p) => !meet(p, end)) ?? line[0]
    let best: { i: number; more: XY[]; turn: number } | null = null
    pieces.forEach((piece, i) => {
      for (const p of [piece, [...piece].reverse()]) {
        const to = meet(p[0], end) && p.find((q) => !meet(q, end))
        if (!to) continue
        const turn = Math.abs(Math.atan2(to[1] - end[1], to[0] - end[0]) - Math.atan2(end[1] - came[1], end[0] - came[0])),
          least = Math.min(turn, 2 * Math.PI - turn)
        if (least < 2 && (!best || least < best.turn)) best = { i, more: p.slice(1), turn: least }
      }
    })
    return best as { i: number; more: XY[] } | null
  }
  for (const name of new Set(tourMap.roads.map((r) => r.name).filter(Boolean))) {
    const pieces = tourMap.roads.filter((r) => r.name === name).map((r) => pairs(r.line))
    while (pieces.length) {
      let line = pieces.shift()!
      // On from one end, then on from the other.
      for (let end = 0; end < 2; end++) {
        for (let next = onward(line, pieces); next; next = onward(line, pieces)) {
          line = [...line, ...next.more]
          pieces.splice(next.i, 1)
        }
        line = [...line].reverse()
      }
      out.push({ name, line })
    }
  }
  return out
})()

/** A name on the map, and the piece of street it is written along. */
type Named = { name: string; text: string; line: XY[]; long: number }
const touching = (mine: readonly Box[], others: readonly Box[]) => others.some((b) => mine.some((m) => Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r))
const reading = ({ line }: Named, r: number): Box[] => sprinkled(line, 12, r)
/** Dots along a line, to keep other things off it. */
function sprinkled(line: readonly XY[], every: number, r: number): Box[] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every))
    return Array.from({ length: n }, (_, t): Box => ({ x: a[0] + ((b[0] - a[0]) * (t + 0.5)) / n, y: a[1] + ((b[1] - a[1]) * (t + 0.5)) / n, r }))
  })
}
/** The way a street sign writes it, for a street with little of it in the window. */
const short = (name: string) => name.replace(/ Boulevard$/, ' Blvd').replace(/ Avenue$/, ' Ave').replace(/ Street$/, ' St').replace(/ Drive$/, ' Dr').replace(/ Place$/, ' Pl').replace(/ Circle$/, ' Cir')
type Choice = Named & { bend: number; mid: number }
/** The places along a street where its name would be in the window, the straightest first, and of those the nearest to the middle. */
function placesFor(street: (typeof streets)[number], view: View, { w, h }: Size, most: number, text = street.name): Choice[] {
  const line = street.line.map(([x, y]): XY => [(x - view.x) * view.k + w / 2, (view.y - y) * view.k + h / 2]),
    far = [0]
  // How far along the street each of its points is.
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  const all = far.at(-1)!,
    need = widthOf(text) + 10,
    step = Math.max(8, all / 500),
    found: Choice[] = []
  const at = (s: number): [XY, number] => {
    let i = 1
    while (i < line.length - 1 && far[i] < s) i++
    const t = (s - far[i - 1]) / (far[i] - far[i - 1] || 1)
    return [[line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t], i]
  }
  const seen = (p: XY) => p[0] > 8 && p[0] < w - 8 && p[1] > 10 && p[1] < h - 10
  for (let s = 0; s + need <= all; s += step) {
    const [a, i] = at(s),
      [b, j] = at(s + need)
    if (!seen(a) || !seen(b)) continue
    const part = [a, ...line.slice(i, j), b],
      chord = Math.hypot(b[0] - a[0], b[1] - a[1]),
      bend = Math.max(...part.map((p) => aside(p, a, b)))
    // Letters come apart or run together where a street turns a corner.
    if (bend > most || chord < need * 0.9 || sharp(part)) continue
    // Read from the left, and up a street that runs north.
    const turned = b[0] < a[0] - 1 || (Math.abs(b[0] - a[0]) <= 1 && b[1] > a[1])
    found.push({ name: street.name, text, line: turned ? part.reverse() : part, long: need, bend, mid: Math.hypot((a[0] + b[0]) / 2 - w / 2, (a[1] + b[1]) / 2 - h / 2) })
  }
  return found.sort((a, b) => Math.round(a.bend / 2) - Math.round(b.bend / 2) || a.mid - b.mid)
}
const sharp = (line: readonly XY[]) =>
  line.slice(2).some((c, i) => {
    const [a, b] = [line[i], line[i + 1]],
      turn = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))
    return Math.min(turn, 2 * Math.PI - turn) > 0.45 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1 && Math.hypot(c[0] - b[0], c[1] - b[1]) > 1
  })
/** The same place, to one side of the street, on one even curve: beside a street that wavers, the letters would run into each other. */
const shifted = (c: Choice, by: number): Choice => {
  const [a, b] = [c.line[0], c.line.at(-1)!],
    far = [0]
  for (let i = 1; i < c.line.length; i++) far.push(far[i - 1] + Math.hypot(c.line[i][0] - c.line[i - 1][0], c.line[i][1] - c.line[i - 1][1]))
  const half = far.at(-1)! / 2,
    i = Math.max(1, far.findIndex((f) => f >= half)),
    t = (half - far[i - 1]) / (far[i] - far[i - 1] || 1),
    // The curve from end to end that goes through the middle of the street's own line.
    pull = [0, 1].map((n) => 2 * (c.line[i - 1][n] + (c.line[i][n] - c.line[i - 1][n]) * t) - (a[n] + b[n]) / 2)
  return {
    ...c,
    line: Array.from({ length: 9 }, (_, n): XY => {
      const u = n / 8,
        [x, y] = [0, 1].map((m) => (1 - u) ** 2 * a[m] + 2 * u * (1 - u) * pull[m] + u ** 2 * b[m]),
        [dx, dy] = [0, 1].map((m) => (1 - u) * (pull[m] - a[m]) + u * (b[m] - pull[m])),
        long = Math.hypot(dx, dy) || 1
      return [x - (dy / long) * by, y + (dx / long) * by]
    }),
  }
}
const lengthOf = (line: readonly XY[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0)
const middleOf = ({ line }: Named): XY => [(line[0][0] + line.at(-1)![0]) / 2, (line[0][1] + line.at(-1)![1]) / 2]
/** Writes a name in the first place that is clear, and keeps later ones off it. */
function put(choices: readonly Choice[], out: Named[], taken: Box[], way: readonly Box[], leaves?: (mine: Box[]) => boolean) {
  // A name that the words use may sit a little closer to its neighbours.
  const room = leaves ? 5 : 7
  const one = choices.find((c) => {
    const [x, y] = middleOf(c)
    if (out.some((o) => o.name === c.name && Math.hypot(middleOf(o)[0] - x, middleOf(o)[1] - y) < 340)) return false
    const mine = reading(c, room)
    return !touching(mine, taken) && !touching(mine, way) && (!leaves || leaves(mine))
  })
  if (one) {
    out.push(one)
    taken.push(...reading(one, room))
  }
  return !!one
}
const along = ([x, y]: XY, turn: number, width: number): Box[] => {
  const n = Math.max(2, Math.ceil(width / 14)),
    a = (turn * Math.PI) / 180
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x + Math.cos(a) * width * (i / n - 0.5), y: y + Math.sin(a) * width * (i / n - 0.5), r: 8 }))
}
/** Room for a level label beside a place: right, left, under, over, whichever is free and inside the window, and off the line of the walk if there is such a side. */
function beside([x, y]: XY, text: string, gap: number, { w, h }: Size, taken: Box[], way: Box[] = [], font = 13, only = false) {
  const wide = widthOf(text, font)
  const tries: { x: number; y: number; anchor: 'start' | 'end' | 'middle' }[] = [
    { x: x + gap, y: y + 4, anchor: 'start' },
    { x: x - gap, y: y + 4, anchor: 'end' },
    { x, y: y + gap + 9, anchor: 'middle' },
    { x, y: y - gap, anchor: 'middle' },
    { x: x + gap * 0.75, y: y - gap * 0.6, anchor: 'start' },
    { x: x + gap * 0.75, y: y + gap * 0.6 + 9, anchor: 'start' },
    { x: x - gap * 0.75, y: y - gap * 0.6, anchor: 'end' },
    { x: x - gap * 0.75, y: y + gap * 0.6 + 9, anchor: 'end' },
  ]
  const box = (t: (typeof tries)[number]) => along([t.anchor === 'start' ? t.x + wide / 2 : t.anchor === 'end' ? t.x - wide / 2 : t.x, t.y - 4], 0, wide)
  const inside = (t: (typeof tries)[number]) => {
    const middle = t.anchor === 'start' ? t.x + wide / 2 : t.anchor === 'end' ? t.x - wide / 2 : t.x
    return middle - wide / 2 > 4 && middle + wide / 2 < w - 4 && t.y > 14 && t.y < h - 8
  }
  // Its own pin is not in its way.
  const others = taken.filter((b) => b.x !== x || b.y !== y)
  const clear = tries.filter((t) => inside(t) && !touching(box(t), others)),
    good = clear.find((t) => !touching(box(t), way)) ?? clear[0] ?? (only ? undefined : tries.find(inside))
  if (good) taken.push(...box(good))
  return good
}

function part(marks: { px: XY }[], least: number) {
  for (let round = 0; round < 30; round++)
    marks.forEach((a, i) =>
      marks.slice(i + 1).forEach((b) => {
        const dx = b.px[0] - a.px[0],
          dy = b.px[1] - a.px[1],
          gap = Math.hypot(dx, dy) || 1,
          push = (least - gap) / 2 / gap
        if (push <= 0) return
        a.px = [a.px[0] - dx * push, a.px[1] - dy * push]
        b.px = [b.px[0] + dx * push, b.px[1] + dy * push]
      }),
    )
}

/** How far a place is from the straight between two others. */
export function aside(p: XY, a: XY, b: XY) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
    t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1])
}
const small = (look: Mark['look']) => look === 'turn' || look === 'cue' || look === 'along'
const WATERS: { name: string; at: XY; turn: number }[] = [
  { name: 'Hillsborough Bay', at: [-640, 640], turn: 0 },
  { name: 'Seddon Channel', at: [615, 907], turn: 62 },
]
const SCALES = [50, 100, 200, 300, 500, 1000, 2000, 5280]

export function Plan({ scene, view, size, me, detail = true }: { scene: Scene; view: View; size: Size; me?: Me | null; detail?: boolean }) {
  const { w, h } = size,
    { k } = view,
    id = 'street' + useId().replace(/\W/g, '')
  const px = (p: XY): XY => [(p[0] - view.x) * k + w / 2, (view.y - p[1]) * k + h / 2]
  // The ground's line widths change in steps, so that a pinch does not redraw it at every move.
  const step = 2 ** (Math.round(Math.log2(k) * 2) / 2)
  const over = useMemo(() => {
    const taken: Box[] = [
      // The corners: the scale, the arrow and the credit.
      { x: 50, y: h - 16, r: 44 },
      { x: 24, y: 24, r: 20 },
      ...[14, 44, 74, 104].map((x) => ({ x: w - x, y: h - 10, r: 14 })),
      { x: w - 32, y: 32, r: 26 },
    ]
    const marks = (scene.marks ?? []).map((m) => ({ ...m, px: px(m.at) }))
    // The line of the walk, a dot every few pixels. A label should not hide it, least of all at the first turn.
    const way: Box[] = scene.spread ? [] : (scene.route ?? []).flatMap((r) => sprinkled(pairs(r.line).map(px), 9, 2.5))
    for (const m of marks) taken.push({ x: m.px[0], y: m.px[1], r: small(m.look) ? 11 : 16 })
    const stand = scene.stand && px(scene.stand.at)
    if (stand) taken.push({ x: stand[0], y: stand[1], r: 16 })
    if (scene.waters) for (const water of WATERS) taken.push(...along(px(water.at), water.turn, widthOf(water.name, 16)))
    const labels: { text: string; x: number; y: number; anchor: 'start' | 'end' | 'middle'; look: string }[] = []
    const shown = scene.subject?.length ? scene.subject : scene.ground
    if (scene.name && shown?.length) {
      const all = shown.flatMap(pairs).map(px),
        xs = all.map((p) => p[0]),
        ys = all.map((p) => p[1])
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      const wide = widthOf(scene.name, 14),
        hold = (x: number) => Math.min(Math.max(x, wide / 2 + 6), w - wide / 2 - 6),
        [left, right, top, bottom] = [Math.max(x0, 0), Math.min(x1, w), Math.max(y0, 0), Math.min(y1, h)]
      // In the middle of it, or wherever else on it the pin and the numbers leave room.
      const spots = [0.5, 0.3, 0.7, 0.15, 0.85].flatMap((v) => [0.5, 0.3, 0.7, 0.12, 0.88].map((u): XY => [hold(left + (right - left) * u), top + (bottom - top) * v]))
      const [x, y] = spots.find((at) => !along(at, 0, wide).some((m) => taken.some((b) => Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r))) ?? spots[0]
      labels.push({ text: scene.name, x, y: y + 5, anchor: 'middle', look: 'mapName' })
      taken.push(...along([x, y], 0, wide))
    }
    // The streets that the words name choose first: along a bend if they have to, shorter if they have to, and last of all over the line of the walk.
    const names: Named[] = [],
      pins = [...(stand ? [{ px: stand, label: 'Stand here', gap: 17 }] : []), ...marks.filter((m) => m.label && m.look !== 'along').map((m) => ({ px: m.px, label: m.label!, gap: 19 }))],
      // A pin that has a clear side for its own words keeps one.
      clear = (p: (typeof pins)[number], full: Box[]) => !!beside(p.px, p.label, p.gap, size, [...full], way, 13, true),
      leaves = (mine: Box[]) => pins.every((p) => clear(p, [...taken, ...mine]) || !clear(p, taken))
    for (const name of scene.streets ?? []) {
      const pieces = streets.filter((s) => s.name === name),
        places = (text: string) => pieces.flatMap((s) => placesFor(s, view, size, 30, text)),
        [whole, brief] = [places(name), places(short(name))]
      // On the street, on it and shorter, over the line of the walk, just beside the street, and last of all a little farther off.
      // Not on a map so small that a little farther off is the next street.
      const off = (by: number, over = way): [Choice[], Box[]][] => (by / k > 92 ? [] : [whole, brief]).flatMap((c) => [by, -by].map((b): [Choice[], Box[]] => [c.map((one) => shifted(one, b)).filter((one) => lengthOf(one.line) >= one.long - 4), over]))
      const tries: [Choice[], Box[]][] = [[whole, way], [brief, way], [whole, []], [brief, []], ...off(13), ...off(19), ...off(19, [])]
      tries.some(([choices, over]) => put(choices, names, taken, over, leaves))
    }
    for (const l of scene.lost ?? []) {
      const ring = pairs(l.ring).map(px),
        c: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
      const spot = beside(c, l.label, 26, size, taken, way, 12)
      if (spot) labels.push({ text: l.label, ...spot, look: 'mapGone' })
    }
    if (stand && scene.stand) {
      const spot = beside(stand, 'Stand here', 17, size, taken, way)
      if (spot) labels.push({ text: 'Stand here', ...spot, look: 'mapHere' })
    }
    for (const m of marks) {
      if (!m.label) continue
      if (m.look === 'along') continue
      const spot = beside(m.px, m.label, 19, size, taken, way)
      if (spot) labels.push({ text: m.label, ...spot, look: m.look === 'go' ? 'mapHere to' : 'mapHere' })
    }
    // Then something to see on the way.
    for (const m of marks) {
      if (m.look !== 'along' || !m.label) continue
      const spot = beside(m.px, m.label, 13, size, taken, way, 12, true)
      if (spot) labels.push({ text: m.label, ...spot, look: 'mapAlong' })
    }
    // Then the other streets, those with the most room first. A long one may be named twice on a wide map.
    const rest = streets.map((s) => placesFor(s, view, size, 3.5)).filter((c) => c.length)
    for (const choices of rest.sort((a, b) => b.length - a.length)) while (put(choices, names, taken, way));
    // Then the parking lots and the courts, where they have room for a word.
    const shapes: { text: string; at: XY }[] = []
    if (detail)
      for (const area of tourMap.areas) {
        const ring = pairs(area.ring).map(px),
          xs = ring.map((p) => p[0]),
          ys = ring.map((p) => p[1]),
          across = Math.max(...xs) - Math.min(...xs),
          at: XY = [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2],
          wide = widthOf(area.name, 11.5)
        if (across < wide * 0.55 || at[0] < wide / 2 + 6 || at[0] > w - wide / 2 - 6 || at[1] < 14 || at[1] > h - 14) continue
        if (shapes.some((s) => s.text === area.name && Math.hypot(s.at[0] - at[0], s.at[1] - at[1]) < 150)) continue
        const mine = along(at, 0, wide)
        if (touching(mine, taken) || touching(mine, way)) continue
        taken.push(...mine)
        shapes.push({ text: area.name, at })
      }
    return { marks, stand, labels, streets: names, shapes }
    // px is made of the view and the size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, view.x, view.y, k, w, h, detail])

  const feet = [...SCALES].reverse().find((f) => (f / 3.28084) * k <= Math.min(110, w * 0.3)) ?? 50,
    bar = (feet / 3.28084) * k
  const facing = scene.stand ? (scene.stand.facing * Math.PI) / 180 : 0
  const cone = (() => {
    if (!over.stand) return ''
    const r = Math.min(86, Math.max(56, 40 * k)),
      half = 0.46
    const [x, y] = over.stand,
      at = (a: number) => `${(x + Math.sin(a) * r).toFixed(1)} ${(y - Math.cos(a) * r).toFixed(1)}`
    return `M${x} ${y}L${at(facing - half)}A${r} ${r} 0 0 1 ${at(facing + half)}Z`
  })()
  const [mx, my] = me ? px(me.at) : [0, 0]
  return (
    <svg className="mapSvg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
      <rect width={w} height={h} className="mapBay" />
      <g transform={`translate(${w / 2 - view.x * k} ${h / 2 + view.y * k}) scale(${k} ${-k})`}>
        <Ground k={step} detail={detail} />
        {detail && <path d={landmarks.flatMap((s) => (s === scene.subject ? [] : s.map((r) => d(r, true)))).join('')} className="mapHouse mapStops" strokeWidth={0.6 / k} />}
        {scene.ground && <path d={scene.ground.map((r) => d(r, true)).join('')} className="mapSite" strokeWidth={1.4 / k} />}
        {scene.subject && <path d={scene.subject.map((r) => d(r, true)).join('')} className="mapSubject" strokeWidth={1.4 / k} />}
        {scene.lost?.map((l) => <path key={l.label} d={d(l.ring, true)} className="mapLost" strokeWidth={1.8 / k} strokeDasharray={`${5 / k} ${3.5 / k}`} />)}
        {scene.route && (
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path d={scene.route.map((r) => d(r.line)).join('')} className="mapWayUnder" strokeWidth={8 / k} />
            {scene.route.map((r, i) => (
              <path key={i} d={d(r.line)} className={r.foot ? 'mapWay' : 'mapWay ride'} strokeWidth={4.2 / k} />
            ))}
          </g>
        )}
      </g>
      {scene.waters &&
        WATERS.map((water) => {
          const [x, y] = px(water.at),
            half = widthOf(water.name, 16) / 2,
            a = (water.turn * Math.PI) / 180,
            [dx, dy] = [Math.abs(Math.cos(a)) * half, Math.abs(Math.sin(a)) * half]
          // Whole or not at all.
          if (x - dx < 6 || x + dx > w - 6 || y - dy < 14 || y + dy > h - 14) return null
          return (
            <text key={water.name} className="mapWaterName" transform={`translate(${x} ${y}) rotate(${water.turn})`} textAnchor="middle">
              {water.name}
            </text>
          )
        })}
      {over.shapes.map((s) => (
        <text key={s.text + s.at.join()} className="mapArea" x={s.at[0]} y={s.at[1]} dy="0.35em" textAnchor="middle" fontSize={11.5}>
          {s.text}
        </text>
      ))}
      {over.streets.map((s, i) => (
        <g key={s.name + i}>
          <path id={id + i} d={d(s.line.flatMap((p) => [+p[0].toFixed(1), +p[1].toFixed(1)]))} fill="none" />
          <text className="mapStreet" fontSize={FONT} dy={FONT * 0.34} textAnchor="middle">
            <textPath href={'#' + id + i} startOffset="50%">
              {s.text}
            </textPath>
          </text>
        </g>
      ))}
      {cone && <path d={cone} className="mapCone" />}
      {me && (
        <g className="mapMe">
          {/* A ring wider than the map would only turn it blue. */}
          {me.within * k < Math.max(w, h) * 0.6 && <circle cx={mx} cy={my} r={Math.max(me.within * k, 9)} className="mapWithin" />}
          <circle cx={mx} cy={my} r={7} className="mapDot" />
        </g>
      )}
      {over.stand && (
        <g className="mapStand">
          <circle cx={over.stand[0]} cy={over.stand[1]} r={10} />
          <circle cx={over.stand[0]} cy={over.stand[1]} r={3.4} className="mapEye" />
        </g>
      )}
      {over.marks.map((m, i) => (
        <g key={i} className={'mapMark ' + m.look}>
          <circle cx={m.px[0]} cy={m.px[1]} r={m.look === 'along' ? 5.5 : small(m.look) ? 8.5 : m.look === 'here' || m.look === 'go' ? 13 : 11.5} />
          <text x={m.px[0]} y={m.px[1]} dy="0.35em" textAnchor="middle" fontSize={small(m.look) ? 11 : 13}>
            {m.text}
          </text>
        </g>
      ))}
      {over.labels.map((l) => (
        <text key={l.text} className={l.look} x={l.x} y={l.y} textAnchor={l.anchor}>
          {l.text}
        </text>
      ))}
      <g className="mapNorth" transform="translate(24 24)">
        <circle r={14} />
        <path d="M0 -9L4.2 1.5L0 -0.8L-4.2 1.5Z" />
        <text y={10.5} textAnchor="middle" fontSize={9.5}>
          N
        </text>
      </g>
      <g className="mapScale" transform={`translate(12 ${h - 12})`}>
        <path d={`M0 -5V0H${bar.toFixed(1)}V-5`} />
        <text x={bar / 2} y={-6} textAnchor="middle" fontSize={11}>
          {feet === 5280 ? '1 mile' : feet.toLocaleString('en-US') + ' ft'}
        </text>
      </g>
    </svg>
  )
}
