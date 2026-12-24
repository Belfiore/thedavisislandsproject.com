// 236 and 238, the Bay Isle building of 1925, as it stands today: two wings about a court on the corner of Biscayne Avenue.
// Drawn by hand from color photographs of 2006 and 2007 on Wikimedia Commons, which show all four fronts and the court
// (docs/pull-requests/atlas-fidelity-2/references.md), with the plan and the heights of the lidar of January 2025, the
// roof of the aerial of winter 2022/23 and the paints of the street survey of December 2025: the same yellow, white and
// black. The survey has the awning at the door black where the photographs have it purple.
//
// Everything repeats one bay: an arch on square piers with a white band where it springs and a white foot, a window with a
// sill over it, a pair of clay drain pipes through the parapet over that. The two towers and the corner of the court have
// French doors on iron balconies, and roofs of clay tiles over a white cornice hung with little arches.
import type { V } from './route'
import { Tools, dark } from './parts'
import { Seen, bar, entry, glazed, pierced, shadeOf, vault, type Hole } from './elements'
import { soft } from './today'
import { hoop, type XY } from './masonry'
import { backDoor, dumpster, hipped, hood, lantern, louvre, meters, post, railing, roofs, set, spout, type Kit, type Shop } from './shops'

const trim = soft('#F4F4F2'),
  iron = '#1a1a1a',
  shutter = '#2c2e31',
  terra = '#a4553a',
  floor = '#a07568',
  // The tiles are red-brown in the photographs of 2007 and a paler orange-brown in the aerial of 2023.
  clay = '#aa7c62'
// The heights of a front over the walk: where the arches spring, their crowns, the sills and heads above, the parapet.
const spring = 2.45,
  crown = 3.4,
  sill = 4.95,
  head = 6.55,
  top = 7.68,
  ceiling = 3.62,
  deep = 2.35
// One front, from the end the tower stands at: the arches as from and to, and the middle of each window over them.
const arches: [number, number][] = [[1, 3], [3.75, 5.8], [6.55, 8.5], [9.2, 11.1], [11.8, 13.75]]
const lights = [4.75, 7.3, 9.95, 12.5]

/** A shutter of one leaf, hinged at its head and propped out over the window behind it. */
function propped(t: Tools, x: number, wide = 1, out = 0.5) {
  const [a, b] = [x - wide / 2, x + wide / 2]
  bar(t, trim, a - 0.12, b + 0.12, sill - 0.14, sill, 0, 0.12)
  t.quad('#2e3a40', [a + 0.03, 0.01, sill], [b - 0.03, 0.01, sill], [b - 0.03, 0.01, head], [a + 0.03, 0.01, head])
  const at = (u: number, f: number, proud = 0): V => [u, 0.05 + out * (1 - f) + proud, sill + 0.12 + (head + 0.05 - sill - 0.12) * f]
  t.quad(shutter, at(a, 0), at(b, 0), at(b, 1), at(a, 1))
  // Its stiles and rails stand a little lighter than the louvres between them.
  const edge = '#3f4246'
  for (const [u, v] of [[a, a + 0.07], [x - 0.035, x + 0.035], [b - 0.07, b]]) t.quad(edge, at(u, 0, 0.02), at(v, 0, 0.02), at(v, 1, 0.02), at(u, 1, 0.02))
  for (const f of [0, 0.47, 0.955]) t.quad(edge, at(a, f, 0.02), at(b, f, 0.02), at(b, f + 0.045, 0.02), at(a, f + 0.045, 0.02))
  for (const u of [a, b]) t.quad(shadeOf(shutter, -0.2), at(u, 0), at(u, 1), [u, 0.02, sill + 0.12])
}
/** A window with its white frame and sill and no shutter, as on the front to the boulevard. */
function plain(t: Tools, x: number, caged = false) {
  const h: Hole = { from: x - 0.48, to: x + 0.48, base: sill, head }
  bar(t, trim, h.from - 0.14, h.to + 0.14, sill - 0.15, sill, 0, 0.12)
  glazed(t, h, 0.02, { trim, rows: 2, wide: 0.07 })
  if (!caged) return
  // The iron grille on one of them, and the little ornament over it.
  for (let i = 0; i <= 7; i++) bar(t, iron, x - 0.5 + i * 0.143, x - 0.488 + i * 0.143, sill - 0.02, head + 0.12, 0.2, 0.012)
  for (const z of [sill + 0.02, head + 0.08]) bar(t, iron, x - 0.54, x + 0.54, z, z + 0.03, 0, 0.21)
  scroll(t, x, head + 0.16, 0.42)
}
/** The white ornament over a French door: a shield between two scrolls. */
function scroll(t: Tools, x: number, z: number, wide = 1) {
  const y = 0.05
  const k = wide / 1.1
  const p = (u: number, v: number): V => [x + u * k, y, z + v * k]
  t.quad(trim, p(-0.16, 0), p(0.16, 0), p(0.22, 0.34), p(-0.22, 0.34))
  t.quad(trim, p(-0.22, 0.34), p(0.22, 0.34), p(0.1, 0.62), p(-0.1, 0.62))
  for (const s of [-1, 1]) {
    t.quad(trim, p(s * 0.18, 0), p(s * 0.56, 0), p(s * 0.42, 0.13), p(s * 0.2, 0.3))
    t.quad(trim, p(s * 0.42, 0.13), p(s * 0.56, 0), p(s * 0.6, 0.16), p(s * 0.5, 0.24))
  }
}
/** French doors on an iron balcony, under a white shelf on two brackets. */
function balcony(t: Tools, x: number, hooded = true) {
  const h: Hole = { from: x - 0.68, to: x + 0.68, base: 4.02, head: 6.2 }
  if (hooded) entry(t, h, 0.03, { trim, made: 'french', double: true, high: 2.18 })
  else {
    // The corner of the court has two narrow doors with a round light over each.
    for (const s of [-1, 1]) {
      const g: Hole = { from: x + s * 0.42 - 0.3, to: x + s * 0.42 + 0.3, base: 4.02, head: 6.45, arch: 0.3 }
      glazed(t, g, 0.02, { trim, rows: 4, wide: 0.07 })
    }
  }
  t.box(trim, x, 0.28, 3.86, 2, 0.56, 0.14)
  railing(t, [x - 0.96, 0.52], [x + 0.96, 0.52], 4.92, iron, 0.13, 4)
  for (const u of [-0.96, 0.96]) railing(t, [x + u, 0.02], [x + u, 0.52], 4.92, iron, 0.13, 4)
  if (!hooded) return
  bar(t, trim, x - 1.05, x + 1.05, 6.62, 6.76, 0, 0.34)
  bar(t, trim, x - 0.98, x + 0.98, 6.5, 6.62, 0, 0.24)
  for (const u of [-0.88, 0.88]) bar(t, trim, x + u - 0.09, x + u + 0.09, 6.2, 6.5, 0, 0.18)
}
/** The white cornice under the tiles of a tower, hung with little arches. */
function corbels(t: Tools, from: number, to: number, z: number) {
  bar(t, trim, from, to, z - 0.3, z, 0, 0.16)
  const n = Math.round((to - from) / 0.56)
  const w = (to - from) / n
  for (let i = 0; i < n; i++) {
    const a = from + i * w
    // Between two pendants the band is cut by a half round, drawn as the wall's shadow under it.
    for (const [u, v, lo] of [[0, 0.2, 0.62], [0.2, 0.36, 0.42], [0.64, 0.8, 0.42], [0.8, 1, 0.62]]) t.quad(trim, [a + u * w, 0.09, z - lo], [a + v * w, 0.09, z - lo], [a + v * w, 0.09, z - 0.28], [a + u * w, 0.09, z - 0.28])
  }
}
/**
 * One of the four long fronts. `at` turns a distance from the tower's end into a place along the frame's wall, and `inner`
 * is how far the wall behind the arches runs, from and to, in the same distances.
 */
function front(k: Kit, t: Tools, long: number, at: (u: number) => number, { shaded, inner, corner, blind = [] as number[] }: { shaded: boolean; inner: [number, number]; corner?: boolean; blind?: number[] }) {
  const { paint } = k.shop
  ;(t.part.finish ??= {})[paint] = 'stucco'
  const span = (a: number, b: number): [number, number] => (at(a) < at(b) ? [at(a), at(b)] : [at(b), at(a)])
  const holes = arches.filter(([, b]) => b < long - 0.3).map(([a, b]): Hole => {
    const [from, to] = span(a, b)
    return { from, to, base: 0, head: crown, arch: crown - spring }
  })
  const [from, to] = span(0, long)
  pierced(t, paint, from, to, -0.1, top, holes, 0, 0.42)
  // The piers: a white foot, and a white band where the arches spring.
  const ordered = [...holes].sort((a, b) => a.from - b.from)
  const edges = [from, ...ordered.flatMap((h) => [h.from, h.to]), to]
  for (let i = 0; i < edges.length; i += 2) {
    bar(t, trim, edges[i] - (i ? 0.03 : 0), edges[i + 1] + (i + 2 < edges.length ? 0.03 : 0), -0.1, 0.42, 0, 0.035)
    bar(t, trim, edges[i] - (i ? 0.03 : 0), edges[i + 1] + (i + 2 < edges.length ? 0.03 : 0), spring - 0.13, spring + 0.02, 0, 0.04)
  }
  // The covered walk behind them: a wall with white-framed shop windows and doors, a ceiling, a red floor.
  const [a, b] = span(...inner)
  const back: Hole[] = []
  holes.forEach((h, i) => {
    if (blind.includes(i) || h.from < a || h.to > b) return
    back.push({ from: h.from + 0.1, to: h.to - 0.1, base: 0, head: 3.1 })
  })
  pierced(t, paint, a, b, 0, ceiling, back, -deep, 0.12)
  ;[...back].sort((p, q) => p.from - q.from).forEach((h, i) => {
    const mid = h.from + (h.to - h.from) * 0.52
    const [door, window] = i % 2 ? [{ ...h, from: mid }, { ...h, to: mid }] : [{ ...h, to: h.from + (h.to - h.from) * 0.48 }, { ...h, from: h.from + (h.to - h.from) * 0.48 }]
    entry(t, door, -deep - 0.1, { trim, made: 'half', paint: trim })
    t.quad(paint, [window.from, -deep - 0.1, 0], [window.to, -deep - 0.1, 0], [window.to, -deep - 0.1, 0.55], [window.from, -deep - 0.1, 0.55])
    glazed(t, { ...window, base: 0.55 }, -deep - 0.1, { trim, transom: 2.35 })
  })
  t.quad('#e9dfbd', [from, 0, ceiling], [to, 0, ceiling], [to, -deep, ceiling], [from, -deep, ceiling])
  t.quad(floor, [from, 0, 0.025], [to, 0, 0.025], [to, -deep, 0.025], [from, -deep, 0.025])
  // Above: the French doors in the tower, then the windows, with a pair of drains over each.
  balcony(t, at(2))
  scroll(t, at(2), 6.8, 1.15)
  lights.filter((x) => x < long - 0.6).forEach((x, i) => {
    if (shaded) propped(t, at(x))
    else plain(t, at(x), i === 1)
    for (const u of [-0.17, 0.17]) t.rod(terra, [at(x) + u, 0, 7.22], [at(x) + u, 0.16, 7.2], 0.075, 0.075, 7)
  })
  // The end away from the court has white blocks up its edge, long and short in turn.
  if (corner) for (let i = 0; i < 13; i++) {
    const [p, q] = span(long - (i % 2 ? 0.42 : 0.68), long)
    bar(t, trim, p, q, 0.42 + i * 0.56, 0.42 + (i + 1) * 0.56, 0, 0.05)
  }
}
/** The parapet of a wing where a tower's roof stands over it. */
const tower = { eave: 8.36, over: 0.42 }

export const bayIsle: Shop = {
  ground: 0.2,
  paint: soft('#E8D28A'),
  made: 'stucco',
  walls: [15.2, 15.2, 15.2, 15.2],
  peak: 9.6,
  masses: [
    { s: [132.7, 146], o: [15.2, 31.5], top: [7.2, 7.25], deck: roofs.shops, up: { f: 7.88, n: 7.88, s: 7.88 }, cap: trim, open: 'fsb' },
    { s: [132.7, 146], o: [31.5, 45.9], top: [7.25, 7.3], deck: '#e5e5e0', up: { n: 7.88, b: 7.88 }, cap: trim, open: 'fs' },
    { s: [146, 162.1], o: [31.5, 45.9], top: [7.25, 7.3], deck: roofs.shops, up: { f: 7.88, s: 7.88, b: 7.88 }, cap: trim, open: 'fns' },
  ],
  things: [
    ['fan', 137, 26.8, 1, 1, 8.1], ['pack', 137.5, 29.8, 1.6, 2.3, 8.9, { fans: 2 }], ['pad', 141, 32, 1.2, 1.2, 7.4, { tone: '#cfcbbf' }], ['cond', 137.3, 40.4, 1.25, 1.25, 8.4], ['pack', 149, 39.8, 1.5, 2.2, 8.9, { fans: 2 }], ['pad', 156.7, 42.4, 1.7, 1.7, 7.42, { tone: '#b9b6ab' }], ['cond', 156.7, 42.4, 0.9, 0.9, 8.3],
    ['stack', 140.2, 22, 0.16, 0.16, 7.7], ['stack', 143, 37.4, 0.16, 0.16, 7.8], ['stack', 153, 35.4, 0.16, 0.16, 7.8], ['stack', 134.4, 34.6, 0.2, 0.2, 7.8],
  ],
  lines: [['pipe', '#a2a5a0', 0.08, 7.5, [137.5, 31.2], [137.4, 39.6]], ['pipe', '#a2a5a0', 0.08, 7.5, [150, 39.8], [155.8, 42.2]], ['seam', '#b3ab9a', 0.35, 0, [135.9, 15.8], [136.1, 45.4]]],
  marks: [['#c9c3b3', 134.4, 22, 2.4, 10], ['#cfcabb', 142, 26, 5, 6], ['#c5bfae', 140, 44, 11, 2], ['#c8c2b2', 154, 44.4, 13, 1.6], ['#d1ccbe', 154, 35, 9, 4], ['#bdb6a5', 137.4, 33.4, 2, 2.6], ['#cac4b4', 148.4, 42.6, 3, 2]],
  front(k) {
    const { paint } = k.shop
    // The boulevard: from the court's corner at the south to the blocks at the north. The third arch from there is walled up behind.
    front(k, k.wall(15.2), 13.3, (u) => 146 - u, { shaded: false, inner: [deep, 13.1], corner: true, blind: [3] })
    // The two sides of the court, and Biscayne Avenue.
    front(k, k.end(146, 's', 'Court elevation'), 14.25, (u) => 15.2 + u, { shaded: true, inner: [deep, 14.25] })
    front(k, k.wall(31.5, 'Court elevation'), 14.3, (u) => 162.1 - u, { shaded: true, inner: [deep, 14.3] })
    const biscayne = k.end(162.1, 's', 'Biscayne elevation')
    front(k, biscayne, 14.4, (u) => 31.5 + u, { shaded: true, inner: [deep, 14.2], corner: true, blind: [3, 4] })
    // The iron between the piers on Biscayne.
    for (const [a, b] of arches.slice(1)) railing(biscayne, [31.5 + a, -0.2], [31.5 + b, -0.2], 0.95, iron, 0.14, 0)
    // The towers: walls a storey's head over the parapet, the hanging arches on every side that shows, and a low roof of tiles.
    const body = k.body
    ;(body.part.finish ??= {})[clay] = 'barrel-tile'
    const up = tower.eave - 0.1
    const boxes: [s: [number, number], o: [number, number]][] = [[[141.3, 146], [15.2, 19.7]], [[157.5, 162.1], [31.5, 36]]]
    for (const [s, o] of boxes) {
      const ring: XY[] = [[s[0], o[0]], [s[1], o[0]], [s[1], o[1]], [s[0], o[1]]]
      hoop(body, paint, ring, 7, ring, up)
      const mid = [(s[0] + s[1]) / 2, (o[0] + o[1]) / 2]
      hipped(body, clay, s, o, tower.eave, [mid[0], mid[1] - 0.15, 9.2], [mid[0], mid[1] + 0.15, 9.2], tower.over, trim)
    }
    corbels(k.wall(15.2, 'Tower cornice'), 141.3, 146, up)
    corbels(k.end(146, 's', 'Tower cornice'), 15.2, 19.7, up)
    corbels(k.wall(31.5, 'Tower cornice'), 157.5, 162.1, up)
    corbels(k.end(162.1, 's', 'Tower cornice'), 31.5, 36, up)
    corner(k)
    // The black barrel of cloth over the way in, on two posts at the walk, with the number on its front.
    const cloth = k.wall(15.2, 'Entrance awning')
    vault(cloth, 142.15, 144.9, 2.5, 0.75, 2.7, '#1c1d1f', { skirt: 0.34, n: 14, front: '#232427' })
    for (const x of [142.22, 144.83]) post(cloth, dark, x, 2.62, 2.5, 0.08)
    cloth.label('238', trim, 143.52, 2.735, 2.62, 0.62, 0.24)
    for (const s of [141.6, 145.45]) lantern(k.wall(15.2, 'Lamps at the door'), s, 2.75)
    // The red floor of the court, and tables on it.
    const court = k.body.group('Court')
    court.part.lay = 'paint'
    court.part.finish = { [floor]: 'paver' }
    court.quad(floor, [146, 18.9, 0.02], [150.6, 18.9, 0.02], [150.6, 31.5, 0.02], [146, 31.5, 0.02])
    court.quad(floor, [150.6, 27.4, 0.02], [158.8, 27.4, 0.02], [158.8, 31.5, 0.02], [150.6, 31.5, 0.02])
    const tables = k.body.group('Outdoor seating')
    for (const [s, o, a] of [[148.2, 21.6, 0.4], [148.6, 25, 0.9], [151.8, 29.2, 0.2], [155.4, 29.4, 0.7]]) set(tables, s, o, { r: 0.42, top: '#6f7375', chair: '#2c2f31', seats: 4, turn: a })
  },
  back(k) {
    const { paint } = k.shop
    const t = k.rear(45.9)
    // Ordinary windows and doors, for no picture shows this side. The hoods are where the lidar has something standing out.
    for (const s of [134.6, 139, 143.4, 152.6, 158.6]) {
      glazed(t, { from: s - 0.45, to: s + 0.45, base: sill, head: head - 0.1 }, 0.02, { trim, rows: 2 })
      bar(t, trim, s - 0.55, s + 0.55, sill - 0.12, sill, 0, 0.09)
    }
    for (const s of [149, 151, 156]) {
      backDoor(t, s)
      hood(t, s - 0.7, s + 0.7, 2.45, 0.7, shadeOf(paint, -0.2))
    }
    backDoor(t, 137.2)
    louvre(t, 141.4, 1.7, 0.9, 0.5)
    meters(t, 144.6, 4.4, 4)
    spout(t, 133.3, 7, trim)
    spout(t, 161.4, 7, trim)
    const side = k.end(132.7, 'n')
    for (const o of [19, 24, 28, 32, 36.5]) for (const u of [-0.55, 0.55]) propped(side, o + u, 0.85)
    dumpster(k.body.group('Yard at the back'), 146.8, 47.2, 1.8, 1.2, 1.35, '#3d5a47')
  },
}
/** The corner of the court, cut across: the way in under a round awning, twin doors on a balcony over it, and a vent like a clover leaf. */
function corner(k: Kit) {
  const { paint } = k.shop
  const body = k.body
  const [p, q]: [XY, XY] = [[146, 29], [148.5, 31.5]]
  const long = Math.hypot(q[0] - p[0], q[1] - p[1])
  const [ux, uy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]
  const t = new Seen(k.model, 'Court corner', k.f.ways[0], (x, y, z) => body.point(p[0] + ux * x + uy * y, p[1] + uy * x - ux * y, z))
  t.way = [0, 1]
  t.mirror = true
  t.part.ref = k.f.building
  ;(t.part.finish ??= {})[paint] = 'stucco'
  const mid = long / 2
  const gate: Hole = { from: mid - 0.75, to: mid + 0.75, base: 0, head: 2.6 }
  pierced(t, paint, 0, long, -0.1, 8, [gate], 0, 0.3)
  entry(t, gate, -0.28, { trim, made: 'french', double: true })
  vault(t, mid - 0.95, mid + 0.95, 2.5, 0.7, 0.95, '#1c1d1f', { skirt: 0.18 })
  balcony(t, mid, false)
  for (const [u, v] of [[-0.17, 0], [0.17, 0], [0, 0.17], [0, -0.17]]) t.rod(trim, [mid + u, 0, 7.2 + v], [mid + u, 0.07, 7.2 + v], 0.21, 0.21, 12)
  bar(t, '#8b8a80', mid - 0.17, mid + 0.17, 7.03, 7.37, 0.05, 0.03)
  bar(t, trim, -0.1, long + 0.1, 7.82, 8.06, 0, 0.14)
  // Its roof: a low eight-sided cap of tiles standing over both parapets.
  const [c, r]: [XY, number] = [[145.5, 31.95], 2.75]
  const ring = Array.from({ length: 8 }, (_, i): XY => [c[0] + r * Math.cos(((i + 0.5) * Math.PI) / 4), c[1] + r * Math.sin(((i + 0.5) * Math.PI) / 4)])
  const wall = ring.map(([x, y]): XY => [c[0] + (x - c[0]) * 0.87, c[1] + (y - c[1]) * 0.87])
  hoop(body, paint, wall, 7, wall, 7.95)
  hoop(body, trim, ring, 7.9, ring, 8.06)
  hoop(body, shadeOf(trim, -0.12), wall, 7.9, ring, 7.9)
  ring.forEach((a, i) => body.quad(clay, [...a, 8.06], [...ring[(i + 1) % 8], 8.06], [c[0], c[1], 8.85]))
}
