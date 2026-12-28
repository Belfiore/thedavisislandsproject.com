// The tour's map, drawn as plain SVG from the site's own data (scripts/compile-tour.ts). Nothing is
// fetched, so it works with no signal. North is up. A view is a center in metres and a scale in
// pixels a metre; every label and pin keeps its size at any scale.
import { memo, useMemo } from 'react'
import { tourMap, type Flat } from '@/content/tour'

export type XY = readonly [x: number, y: number]
export type View = { x: number; y: number; k: number }
export type Size = { w: number; h: number }
export type Mark = { at: XY; text: string; look: 'go' | 'here' | 'stop' | 'done' | 'turn' | 'cue'; label?: string }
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
  piers: tourMap.piers.map((r) => d(r)).join(''),
  paths: tourMap.paths.map((r) => d(r)).join(''),
  big: tourMap.roads.filter((r) => r.big).map((r) => d(r.line)).join(''),
  small: tourMap.roads.filter((r) => !r.big && r.name).map((r) => d(r.line)).join(''),
  lanes: tourMap.roads.filter((r) => !r.name).map((r) => d(r.line)).join(''),
  buildings: tourMap.buildings.map((r) => d(r, true)).join(''),
}
/** The ground: the same for every map, so it is drawn once and only moved. `k` sets the least widths. */
const Ground = memo(function Ground({ k, detail }: { k: number; detail: boolean }) {
  const wide = (m: number, px: number) => Math.max(m, px / k)
  return (
    <g strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d={drawn.land} className="mapLand" fillRule="evenodd" strokeWidth={1.2 / k} />
      <path d={drawn.parks} className="mapPark" />
      <path d={drawn.water} className="mapPool" />
      <path d={drawn.tarmac} className="mapTarmac" />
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

/** The street names that fit: each along the longest straight of its street in view, clear of the pins and of each other. */
function streetNames(view: View, { w, h }: Size, taken: Box[]) {
  const px = ([x, y]: XY): XY => [(x - view.x) * view.k + w / 2, (view.y - y) * view.k + h / 2]
  const found: { name: string; at: XY; turn: number; run: number }[] = []
  for (const road of tourMap.roads) {
    if (!road.name) continue
    const line = pairs(road.line).map(px)
    let from = 0
    for (let i = 1; i < line.length; i++) {
      // On, while the street stays within a few pixels of a straight line; a name on a longer chord would leave the street.
      if (i + 1 < line.length && line.slice(from + 1, i + 1).every((p) => aside(p, line[from], line[i + 1]) < 3.5)) continue
      const run = clip(line[from], line[i], w, h, 10)
      from = i
      if (!run) continue
      const [a, b] = run,
        length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < widthOf(road.name) + 14) continue
      let turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
      if (turn > 90) turn -= 180
      if (turn <= -90) turn += 180
      // Three places to try on a long straight, the middle first.
      for (const t of [0.5, 0.28, 0.72]) {
        const reach = length * Math.min(t, 1 - t)
        if (reach > widthOf(road.name) / 2 + 4) found.push({ name: road.name, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], turn, run: length * (t === 0.5 ? 1 : 0.8) })
      }
    }
  }
  const out: typeof found = [],
    boxes = [...taken]
  for (const one of found.sort((a, b) => b.run - a.run)) {
    if (out.some((o) => o.name === one.name && Math.hypot(o.at[0] - one.at[0], o.at[1] - one.at[1]) < 340)) continue
    const mine = along(one.at, one.turn, widthOf(one.name))
    if (boxes.some((b) => mine.some((m) => Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r))) continue
    boxes.push(...mine)
    out.push(one)
  }
  return out
}
/** How far a place is from the straight line through two others. */
const aside = (p: XY, a: XY, b: XY) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)
/** The part of a line inside the window, or nothing. */
function clip(a: XY, b: XY, w: number, h: number, edge: number): [XY, XY] | null {
  let from = 0,
    to = 1
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  for (const [p, q] of [
    [-dx, a[0] - edge],
    [dx, w - edge - a[0]],
    [-dy, a[1] - edge],
    [dy, h - edge - a[1]],
  ]) {
    if (p === 0) {
      if (q < 0) return null
    } else {
      const t = q / p
      if (p < 0) from = Math.max(from, t)
      else to = Math.min(to, t)
    }
  }
  return from < to ? [
    [a[0] + dx * from, a[1] + dy * from],
    [a[0] + dx * to, a[1] + dy * to],
  ] : null
}
const along = ([x, y]: XY, turn: number, width: number): Box[] => {
  const n = Math.max(2, Math.ceil(width / 14)),
    a = (turn * Math.PI) / 180
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x + Math.cos(a) * width * (i / n - 0.5), y: y + Math.sin(a) * width * (i / n - 0.5), r: 8 }))
}
/** Room for a level label beside a place: right, left, under, over, whichever is free and inside the window. */
function beside([x, y]: XY, text: string, gap: number, { w, h }: Size, taken: Box[], font = 13) {
  const wide = widthOf(text, font)
  const tries: { x: number; y: number; anchor: 'start' | 'end' | 'middle' }[] = [
    { x: x + gap, y: y + 4, anchor: 'start' },
    { x: x - gap, y: y + 4, anchor: 'end' },
    { x, y: y + gap + 9, anchor: 'middle' },
    { x, y: y - gap, anchor: 'middle' },
  ]
  const box = (t: (typeof tries)[number]) => along([t.anchor === 'start' ? t.x + wide / 2 : t.anchor === 'end' ? t.x - wide / 2 : t.x, t.y - 4], 0, wide)
  const inside = (t: (typeof tries)[number]) => {
    const middle = t.anchor === 'start' ? t.x + wide / 2 : t.anchor === 'end' ? t.x - wide / 2 : t.x
    return middle - wide / 2 > 4 && middle + wide / 2 < w - 4 && t.y > 14 && t.y < h - 8
  }
  // Its own pin is not in its way.
  const others = taken.filter((b) => b.x !== x || b.y !== y)
  const good = tries.find((t) => inside(t) && !box(t).some((m) => others.some((b) => Math.hypot(b.x - m.x, b.y - m.y) < b.r + m.r))) ?? tries.find(inside)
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

const WATERS: { name: string; at: XY; turn: number }[] = [
  { name: 'Hillsborough Bay', at: [-640, 640], turn: 0 },
  { name: 'Seddon Channel', at: [560, 1010], turn: 62 },
]
const SCALES = [50, 100, 200, 300, 500, 1000, 2000, 5280]

export function Plan({ scene, view, size, me, detail = true }: { scene: Scene; view: View; size: Size; me?: Me | null; detail?: boolean }) {
  const { w, h } = size,
    { k } = view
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
    if (scene.spread) part(marks, 26)
    for (const m of marks) taken.push({ x: m.px[0], y: m.px[1], r: m.look === 'turn' || m.look === 'cue' ? 11 : 16 })
    const stand = scene.stand && px(scene.stand.at)
    if (stand) taken.push({ x: stand[0], y: stand[1], r: 16 })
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
    for (const l of scene.lost ?? []) {
      const ring = pairs(l.ring).map(px),
        c: XY = [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]
      const spot = beside(c, l.label, 26, size, taken, 12)
      if (spot) labels.push({ text: l.label, ...spot, look: 'mapGone' })
    }
    if (stand && scene.stand) {
      const spot = beside(stand, 'Stand here', 17, size, taken)
      if (spot) labels.push({ text: 'Stand here', ...spot, look: 'mapHere' })
    }
    for (const m of marks) {
      if (!m.label) continue
      const spot = beside(m.px, m.label, 19, size, taken)
      if (spot) labels.push({ text: m.label, ...spot, look: m.look === 'go' ? 'mapHere to' : 'mapHere' })
    }
    return { marks, stand, labels, streets: streetNames(view, size, taken) }
    // px is made of the view and the size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, view.x, view.y, k, w, h])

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
          const [x, y] = px(water.at)
          return (
            <text key={water.name} className="mapWaterName" transform={`translate(${x} ${y}) rotate(${water.turn})`} textAnchor="middle">
              {water.name}
            </text>
          )
        })}
      {over.streets.map((s) => (
        <text key={s.name + s.at.join()} className="mapStreet" fontSize={FONT} transform={`translate(${s.at[0].toFixed(1)} ${s.at[1].toFixed(1)}) rotate(${s.turn.toFixed(1)})`} textAnchor="middle" dy={FONT * 0.34}>
          {s.name}
        </text>
      ))}
      {cone && <path d={cone} className="mapCone" />}
      {me && (
        <g className="mapMe">
          <circle cx={mx} cy={my} r={Math.max(me.within * k, 9)} className="mapWithin" />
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
          <circle cx={m.px[0]} cy={m.px[1]} r={m.look === 'turn' || m.look === 'cue' ? 8.5 : m.look === 'here' || m.look === 'go' ? 13 : 11.5} />
          <text x={m.px[0]} y={m.px[1]} dy="0.35em" textAnchor="middle" fontSize={m.look === 'turn' || m.look === 'cue' ? 11 : 13}>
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
