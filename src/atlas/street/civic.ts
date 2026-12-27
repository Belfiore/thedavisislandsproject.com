// The island's public and club houses, drawn by hand: the Administration Building that the developer sold his lots from in
// 1925, Fire Station 17, the Garden Club and the Junior League. The ground round them is in data/scene/places/civic.json.
//
// What each is drawn from:
// - the lidar of January 2025, seen from above and from every side: all roofs and their heights, the walls, awnings, stairs,
//   porches and posts that stand under them, chimneys and machines;
// - the County's aerial photograph of the winter of 2022 to 2023: the colors of the roofs, and the grounds;
// - photographs: of the Administration Building in 1926 and 1927, of the fire station in 1973, of the Garden Club in 1958.
//   They show how the fronts were made. No photograph of today is held for any of the four, and none at all of the league.
// So the shapes are measured and today's. What only an old photograph shows, and the lidar does not deny, is drawn as it
// shows. Windows and doors where no source has any are the usual ones for the building's age and count as estimated, and so
// do the colors of the walls, which are the record's defaults.
//
// Each building has axes of its own: meters along its front from left to right as seen from the street, meters back from
// there, and meters over the ground beside it. The Administration Building, whose parts stand at two angles, keeps the axes
// of the scene, with north for south.
import { ShapeUtils, Vector2 } from 'three'
import { shaded, Side } from './house'
import { bars, cap, casing, doors, grown, hoop, ledge, level, pane, panes, parapet, post, railing, rollup, wall, type Glazing, type Hole, type XY } from './masonry'
import type { Draw, Models } from './models'
import { Tools, type Confidence, type Finish, type Model, type Provenance } from './parts'
import { condenser, exhaust, packaged, stack } from './rooftop'
import type { V } from './route'
import { sunlit } from './surround'

/** The lawns of the scene. */
const lawn = 0.5

/** The axes of a building: where they begin, east and south in the scene, and which way its front runs from left to right. */
type Axes = { x: number; z: number; way: XY }
const spot = ({ x, z, way: [e, s] }: Axes) => (u: number, v: number, h: number): V => [x + e * u + s * v, lawn + h, z + s * u - e * v]
/** A place of the scene on a building's own axes. */
export const onto = ({ x, z, way: [e, s] }: Axes, east: number, south: number): XY => [(east - x) * e + (south - z) * s, (east - x) * s - (south - z) * e]

export const ids = { administration: 'city-772077', station: 'city-440603', garden: 'city-43088', league: 'city-134638', quarters: ['out-790-51', 'out-796-48', 'out-801-45', 'out-807-42'] }
export const axes = {
  station: { x: 756.6, z: 46.1, way: [0.5293, 0.8484] },
  garden: { x: 283.92, z: -1132.47, way: [0.3066, 0.9518] },
  league: { x: 364.02, z: -1056.19, way: [0.4344, 0.9007] },
} satisfies Record<string, Axes>

// ---- What the four are put together from.
const made = (list: Record<string, Finish>) => ({ '#262c30': 'metal', ...list }) as Record<string, Finish>
/** Opens the parts of one building: one maker for each, under one name, with one record and one list of finishes. */
function kit(model: Model, name: string, id: number, point: (x: number, y: number, z: number) => V, finish: Record<string, Finish>) {
  return (part: string, from: Provenance) => {
    const t = new Tools(model, name + ' • ' + part, id, point)
    t.part.from = from
    t.part.finish = finish
    return t
  }
}
const source = (basis: string, date = '2025', confidence: Confidence = 'interpreted'): Provenance => ({ source: 'USGS 3DEP lidar, January 2025, with the County’s aerial photograph and record', date, confidence, basis })

/** A plane of a roof through its corners, each with its height. */
function sheet(t: Tools, color: string, at: V[]) {
  for (const [a, b, c] of ShapeUtils.triangulateShape(at.map(([x, y]) => new Vector2(x, y)), [])) t.quad(color, at[a], at[b], at[c])
}
/** An upright face cut to a line: places along a wall and heights, in turn round the face. */
function board(s: Side, color: string, at: XY[], out = 0) {
  for (const [a, b, c] of ShapeUtils.triangulateShape(at.map(([x, y]) => new Vector2(x, y)), [])) s.t.quad(color, s.at(...at[a], out), s.at(...at[b], out), s.at(...at[c], out))
}
/** The board along an eave, `deep` meters down from the edge of the roof. */
function fascia(t: Tools, color: string, line: V[], deep = 0.17) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [p, q] = [line[i], line[i + 1]]
    t.quad(color, [p[0], p[1], p[2] - deep], [q[0], q[1], q[2] - deep], q, p)
  }
}
/** The underside of an eave: from its edge back to the wall, level or along the slope. */
function soffit(t: Tools, color: string, edge: V[], back: V[], deep = 0.17) {
  const down = ([x, y, z]: V): V => [x, y, z - deep]
  for (let i = 0; i + 1 < edge.length; i++) t.quad(color, down(edge[i]), down(edge[i + 1]), back[i + 1], back[i])
}
const box = (w: number, e: number, s: number, n: number): XY[] => [[w, s], [e, s], [e, n], [w, n]]
/** Something square on a roof: its middle, its size, and how it is turned. */
function square([x, y]: XY, wide: number, deep: number, way: XY = [1, 0]): XY[] {
  const [c, s] = way
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as XY[]).map(([p, q]) => [x + (p * wide * c) / 2 - (q * deep * s) / 2, y + (p * wide * s) / 2 + (q * deep * c) / 2])
}

type Pane = Hole & Partial<Glazing> & { /** Boards or stone round it, and the sill under it. */ trim?: string; sill?: string }
/** A window back in its opening, with its sill. */
function glaze(s: Side, h: Pane, frame: string) {
  pane(s, h.m, h.z, h.wide, h.high, -(h.deep ?? 0.16), { frame, border: 0.06, leaves: 1, tone: panes.room, sky: 0.28, ...h })
  if (h.trim) casing(s, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.09, h.trim, 0.025)
  if (h.sill) ledge(s, h.m - h.wide / 2, h.m + h.wide / 2, h.z, 0, h.sill, 0.09, 0.08, 0.08)
}
/** A wall with its windows and doors: what is no window is told by `door`. */
type Way = Hole & { door: Parameters<typeof doors>[6] }
function front(t: Tools, color: string, a: XY, b: XY, top: number, frame: string, windows: Pane[] = [], ways: Way[] = [], foot = -0.3): Side {
  const s = wall(t, color, a, b, foot, top, [...windows, ...ways])
  for (const h of windows) glaze(s, h, frame)
  for (const h of ways) doors(s, h.m, h.z, h.wide, h.high, -(h.deep ?? 0.16), h.door)
  return s
}
/** A step or a landing before a door, down to the ground. */
function step(s: Side, m: number, wide: number, out: number, top: number, color: string) {
  const n = Math.max(1, Math.round(top / 0.17))
  for (let k = 0; k < n; k++) s.block(k ? shaded(color, -0.04) : color, m - wide / 2 - (k ? 0.12 : 0), m + wide / 2 + (k ? 0.12 : 0), -0.25, top - (top * k) / n, out + 0.3 * k)
}

// ---- The Administration Building.
/** The middle of the round tower, the radius of its wall and of its eave, and its heights. */
export const tower = { at: [-79.8, 1428.65] as XY, r: 2.43, eave: 2.82, sill: 5.72, spring: 6.32, head: 7.02, top: 7.5, point: 8.55, floor: 5.02, door: 187 }
/** The five windows of the front under their awnings: how far along it from its south end. */
export const awnings = [1.75, 4.25, 6.9, 9.5, 12.05]
/** The stair against the north wall: where its lowest and its highest tread lie, east in the scene, and how high they are. */
export const stair = { foot: -88.8, top: -82.1, low: 0.4, wall: 1427.4, edge: 1429.05 }

const administration: Draw = (model, id, tint) => {
  const { wall: stucco, trim, tile, deck } = tint
  const p = {
    frame: '#e9e6dc',
    // The aerial has a dull blue along the front, in the shade of the eave: the awnings.
    cloth: '#4a6473',
    pole: '#8d9294',
    // In the aerial the ridges are a soft line a little lighter than the tiles beside them.
    ridge: shaded(tile, 0.1),
    brick: '#8c5a4a',
    pots: '#c3b3a2',
    canopy: sunlit('#77756e'),
    concrete: '#c4beb0',
    leaf: '#4e5a55',
    iron: '#34373a',
    timber: '#5b4a3d',
    band: shaded(stucco, -0.12),
    unit: '#b7bab7',
    sail: '#3f5684',
  }
  const finish = made({ [stucco]: 'stucco', [trim]: 'stucco', [shaded(stucco, -0.08)]: 'stucco', [p.band]: 'stucco', [tile]: 'barrel-tile', [p.ridge]: 'barrel-tile', [deck]: 'membrane', [p.canopy]: 'membrane', [p.concrete]: 'concrete', [p.unit]: 'metal', [p.iron]: 'metal', [p.pole]: 'metal', [p.timber]: 'wood' })
  const part = kit(model, 'Administration Building', id, (x, y, z) => [x, lawn + z, -y], finish)
  const seen = source('Roofs, walls, the stair, the awnings and the canopy as measured. The windows and doors under the awnings are not seen by anything held here and are estimated, as are the colors of the walls.')
  const old = source('The tower stands as measured. Its open arcade, the band under it and the arch of the stair are drawn from the photograph of 1926 (Hillsborough County Public Library 4286): nothing newer shows them.', '1926 and 2025')

  // -- The long low part on the northwest, behind its parapet.
  const w = part('walls', seen)
  const [north, south, west] = [stair.wall, 1421.7, -96.95]
  const rim = 4.85
  // Under three small awnings, the first over the door at the foot of the stair.
  const under: number[] = [-89.7, -92.55, -95.1]
  const N = (x: number) => -80.6 - x
  const back = front(w, stucco, [-80.6, north], [west, north], rim, p.frame, under.slice(1).map((x) => ({ m: N(x), z: 0.95, wide: 1.1, high: 1.6, leaves: 2, rows: 2, sill: trim })), [{ m: N(under[0]), z: 0.42, wide: 1, high: 2.05, door: { kind: 'panel', leaf: p.leaf, frame: p.frame } }])
  front(w, stucco, [west, north], [west, south], rim, p.frame, [{ m: north - 1424.38, z: 1.15, wide: 3.05, high: 1.55, leaves: 4, rows: 2, sill: trim }])
  front(w, stucco, [west, south], [-91.5, south], rim, p.frame, [{ m: 1.75, z: 1, wide: 1.5, high: 1.55, leaves: 2, rows: 2, sill: trim }])
  const roofs = part('roofs', seen)
  level(roofs, deck, [[west, south], [-87.5, south], [-85, 1419.65], [-79.7, 1424.7], [-81.9, north], [west, north]], 4.5)
  parapet(roofs, [[-81.9, north], [west, north], [west, south], [-87.3, south]], 4.5, rim, trim, stucco, 0.25)
  for (const [i, x] of under.entries()) awning(back, N(x), 1.3, i ? [2.15, 3.1] : [2.62, 3.1], 0.9, 'slope')

  /** Cloth over an opening: a plain slope with closed sides, or the quarter of a drum with a rounded crown. */
  function awning(s: Side, m: number, wide: number, [low, high]: [number, number], out: number, kind: 'slope' | 'dome') {
    const [l, r] = [m - wide / 2, m + wide / 2]
    const n = kind === 'dome' ? 5 : 1
    const at = (k: number): XY => (kind === 'dome' ? [low + (high - low) * Math.sin((k * Math.PI) / 2 / n), out * Math.cos((k * Math.PI) / 2 / n)] : [k ? high : low, k ? 0.02 : out])
    const c = s.t
    for (let k = 0; k < n; k++) {
      const [[z0, o0], [z1, o1]] = [at(k), at(k + 1)]
      // The crown of a dome draws in toward the wall on both sides too.
      const pull = (z: number) => (kind === 'dome' ? ((z - low) / (high - low)) ** 2 * wide * 0.16 : 0)
      c.quad(shaded(p.cloth, k * 0.03), s.at(l + pull(z0), z0, o0), s.at(r - pull(z0), z0, o0), s.at(r - pull(z1), z1, o1), s.at(l + pull(z1), z1, o1))
      for (const [side, way] of [[l, 1], [r, -1]]) c.quad(shaded(p.cloth, -0.12), s.at(side + way * pull(z0), z0, 0.02), s.at(side + way * pull(z0), z0, o0), s.at(side + way * pull(z1), z1, o1), s.at(side + way * pull(z1), z1, 0.02))
    }
    s.pane(shaded(p.cloth, -0.08), l, r, low - 0.16, low, out)
    for (const side of [l, r]) c.quad(shaded(p.cloth, -0.16), s.at(side, low - 0.16, 0.02), s.at(side, low - 0.16, out), s.at(side, low, out), s.at(side, low, 0.02))
  }

  // -- The tiled roof between the parts: a hip over the front, a strip of it on to the tower, two lower skirts to the south.
  const [r1, r2]: V[] = [[-79.83, 1419.49, 6.1], [-76.83, 1416.25, 6.1]]
  const corner: V = [-69.4, 1416.02, 4.1]
  const valley: V = [-70.44, 1414.94, 4.12]
  const [n1, n2]: V[] = [[-85, 1419.65, 4.67], [-79.7, 1424.7, 4.68]]
  const [s1, s2]: V[] = [[-76.94, 1410.89, 4.68], [-72.56, 1415.02, 4.7]]
  const eave: V[] = [corner, [-80.3, 1427.68, 4.1]]
  sheet(roofs, tile, [r1, r2, corner, eave[1], [-81.9, north, 4.66], n2])
  sheet(roofs, tile, [r1, n2, n1])
  sheet(roofs, tile, [r2, s1, s2, valley, corner])
  const skirtEnd: V[] = [[-70.22, 1403.66, 4.7], [-69.2, 1401.6, 3.6]]
  const low: V[] = [[-82.35, 1412.5, 3.6], [-70.47, 1400.07, 3.6]]
  sheet(roofs, tile, [r1, n1, [-82.5, 1414.4, 4.05], low[0], low[1], skirtEnd[0], [-76.22, 1410.13, 4.7], s1, r2])
  sheet(roofs, tile, [skirtEnd[0], low[1], skirtEnd[1]])
  const strip: V[] = [[-66.95, 1409.05, 4.74], [-65.85, 1410.05, 4.15]]
  sheet(roofs, tile, [s2, strip[0], strip[1], valley])
  for (const [a, b] of [[r1, r2], [r1, n2], [r1, n1], [r2, corner], [r2, s1], [skirtEnd[0], low[1]], [n2, [-81.9, north, 4.66] as V]]) cap(roofs, p.ridge, [a[0], a[1], a[2] + 0.02], [b[0], b[1], b[2] + 0.02], 0.09)
  // The gutter along the front shows as a light line in the aerial.
  for (const line of [eave, [strip[1], valley], [low[1], low[0]]] as V[][]) {
    fascia(roofs, trim, line, 0.14)
    fascia(roofs, shaded(tile, -0.3), line.map(([x, y, z]): V => [x, y, z + 0.012]), 0.06)
  }
  // Its walls. The front has five windows, each under a rounded awning.
  const along: XY = [-0.679, 0.734]
  const frontFoot: XY = [-69.75, 1415.98]
  front(
    w,
    stucco,
    frontFoot,
    [frontFoot[0] + along[0] * 14.4, frontFoot[1] + along[1] * 14.4],
    4.02,
    p.frame,
    awnings.map((m) => ({ m, z: 0.75, wide: 1.4, high: 2.15, leaves: 2, rows: 4, sky: 0.12, sill: trim })),
  )
  const cloth = part('awnings', seen)
  for (const m of awnings) awning(new Side(cloth, frontFoot, [frontFoot[0] + along[0] * 14.4, frontFoot[1] + along[1] * 14.4]), m, 1.65, [2.95, 3.48], 0.8, 'dome')
  soffit(roofs, shaded(trim, -0.1), eave, [[...frontFoot, 3.96], [frontFoot[0] + along[0] * 14.4, frontFoot[1] + along[1] * 14.4, 3.96]], 0.12)
  // The hedge side on the southwest, under oaks: nothing shows it. Its windows and its door are estimated.
  const rear: [XY, XY] = [[-82.05, 1412.55], [-70.5, 1400.45]]
  front(w, stucco, ...rear, 3.55, p.frame, [{ m: 1.7, z: 1.05, wide: 1.6, high: 1.45, leaves: 2, rows: 2, sill: trim }, { m: 4.4, z: 1.75, wide: 0.7, high: 0.75, sill: trim }, { m: 8.6, z: 1.05, wide: 1.6, high: 1.45, leaves: 2, rows: 2, sill: trim }, { m: 10.9, z: 1.05, wide: 1.6, high: 1.45, leaves: 2, rows: 2, sill: trim }, { m: 14.4, z: 1.05, wide: 1.1, high: 1.45, leaves: 1, rows: 2, sill: trim }], [{ m: 6.25, z: 0.17, wide: 0.95, high: 2.05, door: { kind: 'plank', leaf: p.leaf, frame: p.frame } }])
  step(new Side(w, ...rear), 6.25, 1.3, 0.9, 0.17, p.concrete)
  soffit(roofs, shaded(trim, -0.1), low, [[...rear[0], 3.44], [...rear[1], 3.44]], 0.12)

  // -- The low corner with a skirt of tile over the entry from the west drive, on two posts.
  const nook: XY[] = [[-91.5, south], [-91.5, 1420.5], [-88.45, 1417.3], [-85.9, 1419.8], [-85, 1419.65], [-87.5, south]]
  level(roofs, deck, nook, 4.14)
  parapet(roofs, [[-91.5, south], [-91.5, 1420.5], [-88.45, 1417.3]], 4.14, 4.36, trim, stucco, 0.2)
  for (const [a, b] of [[[-91.5, south], [-87.5, south]], [[-87.5, south], [-85, 1419.65]]] as [XY, XY][]) roofs.quad(stucco, [...a, 4.1], [...b, 4.1], [...b, a[0] < -90 ? rim : 4.6], [...a, rim])
  const lip: V[] = [[-93.15, south, 3.93], [-93.15, 1419.78, 3.93], [-89.75, 1416.15, 3.93]]
  const crest: V[] = [[-91.5, south, 4.62], [-91.5, 1420.5, 4.62], [-88.45, 1417.3, 4.62]]
  for (const i of [0, 1]) roofs.quad(tile, lip[i], lip[i + 1], crest[i + 1], crest[i])
  cap(roofs, p.ridge, lip[1], crest[1], 0.08)
  for (const i of [0, 1]) roofs.quad(stucco, crest[i], crest[i + 1], [crest[i + 1][0], crest[i + 1][1], 4.3], [crest[i][0], crest[i][1], 4.3])
  fascia(roofs, trim, lip, 0.2)
  soffit(roofs, shaded(p.timber, 0.35), lip, crest.map(([x, y]): V => [x, y, 3.73]), 0.2)
  front(w, stucco, [-91.5, south], [-91.5, 1420.5], 4.62, p.frame)
  const entry = front(w, stucco, [-91.5, 1420.5], [-88.45, 1417.3], 4.62, p.frame, [{ m: 0.62, z: 0.5, wide: 0.55, high: 1.75, sky: 0 }, { m: 3.8, z: 0.5, wide: 0.55, high: 1.75, sky: 0 }], [{ m: 2.21, z: 0.12, wide: 1.9, high: 2.3, door: { kind: 'glass', leaf: p.leaf, frame: p.frame, leaves: 2 } }])
  step(entry, 2.21, 3.9, 1.5, 0.12, p.concrete)
  for (const [x, y] of [[-93, 1419.75], [-90, 1416.4]]) w.slab(stucco, square([x, y], 0.34, 0.34, [0.684, -0.729]), -0.3, 3.75)

  // -- The part with the rounded end.
  const bay: XY = [-88.2, 1412.2]
  const arc = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i): XY => [bay[0] + 3.62 * Math.cos(((from + ((to - from) * i) / n) * Math.PI) / 180), bay[1] + 3.62 * Math.sin(((from + ((to - from) * i) / n) * Math.PI) / 180)])
  // From the corner by the porch round by the west to the wall of the main roof.
  const turn = arc(150, 348, 11)
  const bow: XY[] = [[-88.45, 1417.3], [-90.6, 1415.35], ...turn, [-82.35, 1412.5]]
  const crown = 4.75
  for (let i = 0; i + 1 < bow.length; i++) {
    const [a, b] = [bow[i], bow[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    // The lidar has a band of glass on the round of it, from 1.2 to 2.75 m.
    const lit = i >= 2 && i <= 5
    const s = front(w, stucco, a, b, crown, p.frame, lit ? [{ m: long / 2, z: 1.2, wide: long - 0.16, high: 1.55, leaves: 1, rows: 2, sill: trim }] : i === 9 ? [{ m: long / 2, z: 1.2, wide: 0.85, high: 1.4, rows: 2, sill: trim }] : [])
    if (i === 0) glaze(s, { m: 1.5, z: 1.2, wide: 1.1, high: 1.4, deep: -0.02, leaves: 2, rows: 2, trim, sill: trim }, p.frame)
  }
  level(roofs, deck, [...bow, [-82.6, 1414.6], [-85.9, 1419.8]], 4.42)
  parapet(roofs, bow, 4.42, crown, trim, stucco, 0.24)
  // Where it stands over the low corner and the tile.
  for (const [a, b, z] of [[[-85.9, 1419.8], [-88.45, 1417.3], 4.1], [[-82.6, 1414.6], [-85.9, 1419.8], 4]] as [XY, XY, number][]) roofs.quad(stucco, [...a, z], [...b, z], [...b, crown], [...a, crown])
  parapet(roofs, [[-82.35, 1412.5], [-82.6, 1414.6], [-85.9, 1419.8], [-88.45, 1417.3]], 4.42, crown, trim, stucco, 0.2)

  // -- The southeast part between the two skirts, and the lower end of it.
  const [q1, q2]: XY[] = [[-71.4, 1405.3], [-67.1, 1409.2]]
  level(roofs, deck, [[-76.22, 1410.13], [-70.22, 1403.66], q1, q2, [-66.95, 1409.05], [-72.56, 1415.02], [-76.94, 1410.89]], 4.45)
  roofs.slab(stucco, [[-71.45, 1405.2], [-71.2, 1405], [-66.9, 1408.95], [-67.15, 1409.2]], 3.7, 4.95, trim)
  const tail: XY[] = [[-70.4, 1403.8], [-69.2, 1402], [-68.4, 1402.6], [-64.6, 1406.4], [-66.95, 1409.05]]
  level(roofs, deck, [[-71.3, 1405.1], ...tail], 3.74)
  // A thick white wall closes its far end, as wide as the wing, and a thinner one runs back along each side of it.
  parapet(roofs, tail.slice(1, 4), 3.74, 4.4, trim, stucco, 0.42)
  parapet(roofs, tail.slice(3), 3.74, 4.4, trim, stucco, 0.22)
  parapet(roofs, [[-71.45, 1405.2], tail[1]], 3.74, 4.4, trim, stucco, 0.22)
  const tip = front(w, stucco, tail[1], tail[3], 4.4, p.frame, [{ m: 1.5, z: 1.05, wide: 1.1, high: 1.4, leaves: 2, rows: 2, sill: trim }], [{ m: 4.4, z: 0.17, wide: 0.95, high: 2.05, door: { kind: 'plank', leaf: p.leaf, frame: p.frame } }])
  step(tip, 4.4, 1.3, 0.9, 0.17, p.concrete)
  front(w, stucco, tail[3], tail[4], 4.4, p.frame, [{ m: 1.75, z: 1.05, wide: 1.1, high: 1.4, leaves: 2, rows: 2, sill: trim }])
  front(w, stucco, [-70.5, 1400.45], [-69.2, 1402], 3.55, p.frame)
  // Under the skirt on the boulevard side, with the door that the lidar shows an awning over.
  const inner = front(w, stucco, [-66.5, 1409.5], [-70.75, 1414.65], 4.05, p.frame, [{ m: 2.9, z: 1.05, wide: 1.3, high: 1.45, leaves: 2, rows: 2, sill: trim }, { m: 5.3, z: 1.05, wide: 1.3, high: 1.45, leaves: 2, rows: 2, sill: trim }], [{ m: 0.85, z: 0.45, wide: 0.95, high: 1.95, door: { kind: 'glass', leaf: p.leaf, frame: p.frame } }])
  awning(new Side(cloth, inner.at(0, 0).slice(0, 2) as XY, inner.at(inner.long, 0).slice(0, 2) as XY), 0.85, 1.3, [2.45, 2.95], 1.1, 'slope')

  // -- The flat cover before the southeast windows, open on posts, and the low terrace beside it.
  const cover: XY[] = [[-70.1, 1417.1], [-65.75, 1409.65], [-61.6, 1413.6], [-67.5, 1419.8]]
  const shade = part('canopy', source('A flat gray cover at 3.5 m, by the lidar and the aerial photograph. Nothing was returned from its sides, so it is drawn open on posts. The posts are estimated.'))
  shade.slab(shaded(p.canopy, -0.25), cover, 3.36, 3.5, p.canopy)
  hoop(shade, trim, grown(cover, 0.02), 3.33, grown(cover, 0.02), 3.52)
  for (const [x, y] of [[-67.5, 1419.55], [-64.65, 1416.55], [-61.85, 1413.6], [-63.75, 1411.75], [-69.7, 1417.1]]) shade.box(p.pole, x, y, -0.3, 0.1, 0.1, 3.66)
  shade.slab(p.concrete, [[-66, 1410.3], [-64.5, 1407.6], [-60.4, 1411], [-62.1, 1413.2]], -0.3, 0.46)

  // -- What stands on the roofs.
  const top = part('roof equipment', seen)
  const lean: XY = [0.679, -0.734]
  // The chimney: its head is red brick round a pale bed of mortar with two small flues in it, by the aerials of 2018 to 2023.
  const stem = square([-72.4, 1411.8], 0.78, 1.36, lean)
  top.slab(stucco, stem, 4.3, 6.72)
  top.slab(p.brick, grown(stem, 0.06), 6.72, 7.28)
  top.slab(shaded(p.pots, -0.12), grown(stem, -0.1), 7.28, 7.36, p.pots)
  for (const k of [-0.3, 0.3]) level(top, '#4c423d', square([-72.4 - lean[1] * k, 1411.8 + lean[0] * k], 0.26, 0.3, lean), 7.37)
  packaged(top, square([-85.15, 1417.25], 2.3, 1.55, lean), 4.42, 5.64, { fans: 1 })
  packaged(top, square([-83.35, 1414.05], 1.9, 1.7, lean), 4.42, 5.56, { turn: true, fans: 1 })
  packaged(top, square([-71.5, 1408.3], 2, 1.7, lean), 4.45, 5.52, { fans: 1 })
  // This one stands half under a crown: a square cabinet and the box of its duct, by the aerial.
  condenser(top, square([-88.4, 1425.45], 1, 1.7), 4.5, 5.35)
  top.slab(p.unit, square([-87.05, 1425.4], 1.25, 1.35), 4.5, 5.15)
  stack(top, [-91.9, 1424.2], 0.06, 4.5, 4.85)
  stack(top, [-83.6, 1422.6], 0.06, 4.5, 4.9)

  play(part('play yards', source('The blue sail, the platforms and the slide stand where the aerial photograph and the lidar have them, and are as high. Their make is estimated.')))
  climb(part('stair', old))
  belfry(part('round tower', old))

  /** Two small play yards on brown mulch: a blue sail over the one on the north, a climbing platform in each, and a store by the drive. */
  function play(t: Tools) {
    const sail: V[] = [[-99.3, 1437.8, 2.9], [-93.6, 1440, 4], [-91.3, 1434.2, 2.8], [-97.1, 1431.7, 3.9]]
    const middle: V = [-95.3, 1436, 3.2]
    for (let i = 0; i < 4; i++) {
      const [a, b] = [sail[i], sail[(i + 1) % 4]]
      // Each edge hangs in a little toward the middle.
      const sag: V = [((a[0] + b[0]) / 2) * 0.88 + middle[0] * 0.12, ((a[1] + b[1]) / 2) * 0.88 + middle[1] * 0.12, (a[2] + b[2]) / 2 - 0.08]
      t.quad(p.sail, a, sag, middle)
      t.quad(shaded(p.sail, -0.04), sag, b, middle)
      t.rod(p.pole, [a[0], a[1], -0.2], [a[0], a[1], a[2] + 0.12], 0.06, 0.06, 6)
    }
    const platform = ([x, y]: XY, way: XY, roof: string, slide: string, out: number) => {
      const deck = square([x, y], 1.5, 1.5, way)
      t.slab('#8f8a7c', deck, 1.12, 1.2)
      for (const [u, v] of deck) t.rod('#6f7a55', [u, v, -0.1], [u, v, 2.55], 0.05, 0.05, 5)
      const top: V = [x, y, 3.05]
      for (let i = 0; i < 4; i++) t.quad(roof, [...grown(deck, 0.15)[i], 2.5], [...grown(deck, 0.15)[(i + 1) % 4], 2.5], top)
      const at = (m: number, n: number, z: number): V => [x + way[0] * m - way[1] * n, y + way[1] * m + way[0] * n, z]
      for (const [n, m] of [[-0.3, 0.3]]) t.quad(slide, at(0.75, n, 1.2), at(0.75, m, 1.2), at(0.75 + out, m, 0.22), at(0.75 + out, n, 0.22))
      for (const n of [-0.3, 0.3]) t.quad(shaded(slide, -0.12), at(0.75, n, 1.2), at(0.75 + out, n, 0.22), at(0.75 + out, n, 0.45), at(0.75, n, 1.45))
      for (let k = 0; k < 4; k++) t.rod('#8d9294', at(-0.75 - 0.12 * (4 - k), -0.35, 0.28 * (k + 0.6)), at(-0.75 - 0.12 * (4 - k), 0.35, 0.28 * (k + 0.6)), 0.025, 0.025, 4)
    }
    platform([-91.6, 1440.6], [0.75, -0.66], '#7d6a4c', '#a8453a', 1.9)
    platform([-60.6, 1401.2], [0.94, 0.34], '#6d7a52', '#2f69ad', 2.4)
    // The store beside the drive, 2.7 m high by the lidar, its roof bright white on the aerial of 2023.
    const store = box(-96, -92.2, 1404.7, 1407.4)
    t.slab('#cfc9bb', store, -0.2, 2.45)
    t.slab('#cfc9bb', grown(store, 0.12), 2.45, 2.68, '#f3f1e9')
    doors(new Side(t, [-96, 1407.4], [-96, 1404.7]), 1.35, 0.05, 1.5, 2.05, 0.03, { kind: 'plank', leaf: '#bdb6a6', frame: '#a9a394', leaves: 2 })
  }
  /** The stair up the north wall to the roof and the tower, its cheek sloping with it over a half arch. */
  function climb(t: Tools) {
    const { foot, top, low, wall: y0, edge } = stair
    const n = 27,
      rise = (tower.floor - low) / n,
      run = (top - foot) / (n - 1)
    const inside = edge - 0.24
    for (let k = 0; k < n; k++) {
      const [x, z] = [foot + run * k, low + rise * (k + 1)]
      t.quad(shaded(p.concrete, -0.12), [x, inside, z - rise], [x, y0, z - rise], [x, y0, z], [x, inside, z])
      t.quad(p.concrete, [x, y0, z], [x, inside, z], [x + run, inside, z], [x + run, y0, z])
    }
    // The landing it starts from, which is the step of the door under the first awning too.
    t.slab(p.concrete, box(-90.7, foot, y0, edge), -0.3, low)
    for (const [k, by] of [[1, 0.32], [2, 0.64]]) t.slab(shaded(p.concrete, -0.04 * k), box(-90.7 - by, foot, y0, edge), -0.3, low - 0.133 * k)
    // The cheek, seen from the north with the tower at its left. The arch under it is a quarter of an oval that begins at the tower.
    const s = new Side(t, [top + 0.1, edge], [foot - 0.1, edge])
    const at = (x: number) => top + 0.1 - x
    const arch = Array.from({ length: 10 }, (_, i): XY => {
      const a = (Math.PI / 2) * (i / 9)
      return [0.95 + 3.2 * Math.sin(a), 3.37 * Math.cos(a) - (i === 9 ? 0.3 : 0)]
    })
    const under: XY[] = [[0.3, -0.3], [0.3, 2.6], [0.42, 3.02], [0.65, 3.28], ...arch]
    // From the pier at the foot up beside the treads, and in two curls to the sill of the tower.
    const over: XY[] = [[at(foot) + 0.1, 1.38], [at(foot) - 0.2, 1.38], [at(-83.05), 4.93], [at(-82.75), 4.93], [at(-82.68), 5.12], [at(-82.5), 5.2], [at(-82.42), 5.5], [0, tower.sill]]
    const outline: XY[] = [[0, -0.3], ...under, [at(foot) + 0.1, -0.3], ...over]
    for (const out of [0, -0.24]) board(s, stucco, outline, out)
    for (let i = 0; i + 1 < under.length; i++) t.quad(shaded(stucco, -0.08), s.at(...under[i]), s.at(...under[i + 1]), s.at(...under[i + 1], -1.6), s.at(...under[i], -1.6))
    // Its white coping, and the end of it.
    for (let i = 0; i + 1 < over.length; i++) {
      const [[m0, z0], [m1, z1]] = [over[i], over[i + 1]]
      t.quad(trim, s.at(m0, z0 + 0.02, 0.04), s.at(m1, z1 + 0.02, 0.04), s.at(m1, z1 + 0.02, -0.28), s.at(m0, z0 + 0.02, -0.28))
      for (const out of [0.04, -0.28]) t.quad(trim, s.at(m0, z0 - 0.1, out), s.at(m1, z1 - 0.1, out), s.at(m1, z1 + 0.02, out), s.at(m0, z0 + 0.02, out))
    }
    t.quad(stucco, [foot, edge, -0.3], [foot, inside, -0.3], [foot, inside, 1.38], [foot, edge, 1.38])
    // Beside its head the wall of the house steps up to the tower, as the lidar still shows, and an iron rail guards the roof.
    const guard = new Side(t, [-81.9, y0 + 0.02], [-86.6, y0 + 0.02])
    board(guard, stucco, [[0, 4.6], [1.05, 4.6], [1.05, 4.98], [0.75, 5.02], [0.45, 5.2], [0.3, 5.7], [0, 5.72]])
    board(guard, stucco, [[0, 4.6], [1.05, 4.6], [1.05, 4.98], [0.75, 5.02], [0.45, 5.2], [0.3, 5.7], [0, 5.72]], -0.25)
    bars(guard, 1.05, guard.long, rim, rim + 0.82, -0.12, p.iron, 0.17)
    for (const m of [1.05, 2.9, guard.long]) t.rod(p.iron, guard.at(m, rim - 0.1, -0.12), guard.at(m, rim + 1.05, -0.12), 0.025, 0.025, 4)
  }

  /** The tower: a plain drum, a band of diamonds, an open arcade whose arches cross one another, and a low cone of tile. */
  function belfry(t: Tools) {
    const { at: [cx, cy], r, sill, spring, head, top, point, floor, door } = tower
    const on = (deg: number, by: number, z: number): V => [cx + by * Math.cos((deg * Math.PI) / 180), cy + by * Math.sin((deg * Math.PI) / 180), z]
    const round = (by: number, n = 60): XY[] => Array.from({ length: n }, (_, i) => on((i * 360) / n, by, 0).slice(0, 2) as XY)
    const drum = round(r)
    hoop(t, stucco, drum, -0.3, drum, sill - 0.37)
    hoop(t, p.band, drum, sill - 0.37, drum, sill)
    for (const z of [sill - 0.4, sill - 0.05]) hoop(t, trim, round(r + 0.035), z, round(r + 0.035), z + 0.055)
    for (let i = 0; i < 54; i++) {
      const a = (i * 360) / 54
      t.quad(shaded(trim, -0.02), on(a - 2.1, r + 0.02, sill - 0.21), on(a, r + 0.02, sill - 0.32), on(a + 2.1, r + 0.02, sill - 0.21), on(a, r + 0.02, sill - 0.1))
    }
    // The way in from the stair is a round arch as wide as a bay and a half; sixteen narrow bays share the rest.
    const half = 14.6,
      bays = 16,
      pace = (360 - 2 * half) / bays,
      thick = 0.2
    const inside = r - thick
    const pier = (k: number) => door + half + pace * k
    // The sill all round but for the door, with its inner face down to the floor.
    const rest = Array.from({ length: bays * 2 + 1 }, (_, i) => pier(i / 2))
    for (let i = 0; i + 1 < rest.length; i++) {
      const [a, b] = [rest[i], rest[i + 1]]
      t.quad(trim, on(a, r + 0.035, sill), on(b, r + 0.035, sill), on(b, inside, sill), on(a, inside, sill))
      t.quad(stucco, on(a, inside, floor), on(b, inside, floor), on(b, inside, sill), on(a, inside, sill))
    }
    level(t, p.concrete, round(inside, 18), floor)
    // A pier at each side of every bay.
    const slim = 2.3
    for (let k = 0; k <= bays; k++) {
      const a = pier(k),
        wide = k % bays ? slim : slim * 1.25
      for (const by of [r, inside]) t.quad(stucco, on(a - wide, by, sill), on(a + wide, by, sill), on(a + wide, by, spring), on(a - wide, by, spring))
      for (const side of [a - wide, a + wide]) t.quad(shaded(stucco, -0.08), on(side, r, sill), on(side, inside, sill), on(side, inside, spring), on(side, r, spring))
    }
    // An arch springs from each pier to the next but one, so that two cross in the middle of every bay and leave a point below and a small opening over each pier.
    const wide = 0.115,
      up = head - spring - 0.04
    for (let k = -1; k < bays; k++) {
      const c = pier(k + 1)
      const n = 10
      for (let i = 0; i < n; i++) {
        const [a0, a1] = [(Math.PI * i) / n, (Math.PI * (i + 1)) / n]
        if (k === -1 && i < n / 2) continue
        if (k === bays - 1 && i >= n / 2) continue
        const place = (a: number, more: number, by: number) => on(c - Math.cos(a) * (pace + more * 24), by, spring + Math.sin(a) * (up + more))
        const [i0, i1, o0, o1] = [place(a0, -wide / 2, r), place(a1, -wide / 2, r), place(a0, wide / 2, r), place(a1, wide / 2, r)]
        t.quad(stucco, i0, o0, o1, i1)
        t.quad(shaded(stucco, -0.08), i0, i1, place(a1, -wide / 2, inside), place(a0, -wide / 2, inside))
        t.quad(stucco, place(a0, -wide / 2, inside), place(a0, wide / 2, inside), place(a1, wide / 2, inside), place(a1, -wide / 2, inside))
      }
    }
    // Over the door the wall is whole down to its round arch.
    const crown = 0.62
    for (let i = 0; i < 8; i++) {
      const at = (k: number): [number, number] => [door - half + slim + ((2 * half - 2 * slim) * k) / 8, spring + crown * Math.sqrt(Math.max(0, 1 - ((k - 4) / 4) ** 2))]
      const [[a, za], [b, zb]] = [at(i), at(i + 1)]
      for (const by of [r, inside]) t.quad(stucco, on(a, by, za), on(b, by, zb), on(b, by, head), on(a, by, head))
      t.quad(shaded(stucco, -0.08), on(a, r, za), on(b, r, zb), on(b, inside, zb), on(a, inside, za))
    }
    // The band over the arcade, its molding, the ceiling, and the roof in eight slopes.
    hoop(t, stucco, drum, head - 0.06, drum, top - 0.1)
    hoop(t, stucco, round(inside, 18), head - 0.06, round(inside, 18), top - 0.1)
    hoop(t, trim, round(r + 0.05), top - 0.28, round(r + 0.09), top - 0.12)
    level(t, p.timber, round(inside, 18), top - 0.12)
    const eight = Array.from({ length: 8 }, (_, i) => on(i * 45 + 90, tower.eave, top).slice(0, 2) as XY)
    level(t, p.timber, eight, top - 0.1)
    hoop(t, shaded(tile, -0.3), eight, top - 0.1, eight, top)
    for (let i = 0; i < 8; i++) {
      t.quad(tile, [...eight[i], top], [...eight[(i + 1) % 8], top], [cx, cy, point])
      cap(t, p.ridge, [...eight[i], top + 0.02], [cx, cy, point + 0.02], 0.075)
    }
    t.rod(p.ridge, [cx, cy, point - 0.05], [cx, cy, point + 0.12], 0.13, 0.05, 8)
  }
}

// ---- Fire Station 17.
/** On the station's axes: the bay for the engines, the wing at each side of it as its roof lies, the tower the hoses were hung in, and the cover behind. */
export const station = {
  bay: { l: 0.05, r: 10.6, back: 23.5, eave: 4.92, crown: 5.22 },
  northwest: { l: -8.1, r: 0.05, front: 2.35, back: 21.1, top: 3.68 },
  southeast: { l: 10.6, r: 23.8, front: 2.6, back: 21.3, top: 3.68 },
  tower: { l: 10.2, r: 13.95, front: 19.55, back: 23.3, top: 9.8 },
  cover: { l: 6.6, r: 11, front: 23.5, back: 32.9, top: 5.4 },
  // Where two returns of the lidar stand alone at 7.9 m, and where the photograph of 1973 has the pole.
  pole: { at: [753.15, 45.08] as XY, top: 8.1 },
}
/** The letters over the doors in 1973: what each word says, its middle and its width. */
export const letters: [string, number, number][] = [['FIRE', 1.72, 1.4], ['STATION', 5.2, 2.95], ['NO.17', 8.78, 1.5]]

const fireStation: Draw = (model, id, tint) => {
  const { wall: brick, trim, deck } = tint
  const p = {
    frame: '#dfe0dc',
    leaf: '#d8d9d5',
    letters: '#26282a',
    panel: '#b9bdb9',
    fascia: trim,
    under: shaded(trim, -0.14),
    concrete: '#c6c1b4',
    steel: '#b4b7b6',
    door: '#6b7072',
    ribs: sunlit('#a9aca9'),
    dark: '#2c3133',
    unit: '#c5c8c5',
    flag: ['#a8322f', '#eeece4', '#2f3f66'],
  }
  const finish = made({ [brick]: 'brick', [trim]: 'stucco', [p.leaf]: 'metal', [p.panel]: 'metal', [deck]: 'membrane', [p.concrete]: 'concrete', [p.steel]: 'metal', [p.ribs]: 'metal-seam' })
  const part = kit(model, 'Fire Station 17', id, spot(axes.station), finish)
  const seen = source('Every roof, the tower, the cover behind, the hoods on the bay’s side and the flagpole as measured. The frame round the bay, the windows with their panels, the entry and the letters are drawn from two photographs of 1973 (University of South Florida, Burgert and others 9532 and 9533). The doors of the bay stood open then: those drawn are the usual ones and are estimated, as are the sides and the back.', '1973 and 2025')
  const { bay, northwest: nw, southeast: se, tower: hose, cover } = station
  const w = part('walls', seen)
  const g = part('bay', seen)
  const r = part('roofs', seen)

  // -- The bay: a white frame stands before it, and the doors lie back between its piers.
  const deep = 1.25,
    pier = 0.42
  const [l, e] = [bay.l + 0.12, bay.r - 0.12]
  const beam = bay.eave - 0.62
  for (const u of [l, e - pier]) g.slab(trim, box(u, u + pier, 0, 0.5), -0.3, bay.eave - 0.1)
  g.slab(trim, box(l, e, 0, 0.5), beam, bay.eave - 0.1)
  g.quad(p.under, [l, 0.5, beam], [e, 0.5, beam], [e, deep, beam], [l, deep, beam])
  for (const [text, u, wide] of letters) lettered(g, p.letters, text, u, -0.03, beam + 0.05, wide, 0.32)
  // The wall that holds the doors, and the sides of the recess before it.
  const middle = (l + e) / 2
  const ways: Hole[] = [-1, 1].map((k) => ({ m: middle - bay.l + k * 2.42, z: 0.02, wide: 4.25, high: beam - 0.1, deep: 0.2 }))
  const s = wall(g, trim, [bay.l, deep], [bay.r, deep], -0.3, bay.eave - 0.12, ways)
  for (const h of ways) {
    rollup(s, h.m, h.z, h.wide, h.high, -0.2, 'plain', p.leaf)
    // Two rows of lights at the height of a driver's eye.
    for (const row of [1, 2]) for (let k = 0; k < 5; k++) s.pane(panes.room, h.m - h.wide / 2 + 0.16 + k * 0.81, h.m - h.wide / 2 + 0.85 + k * 0.81, h.z + (h.high / 4) * row + 0.16, h.z + (h.high / 4) * (row + 1) - 0.16, -0.185)
  }
  for (const u of [bay.l, bay.r]) wall(w, brick, ...((u === bay.l ? [[u, nw.front + 0.9], [u, 0.3]] : [[u, 0.3], [u, se.front + 0.9]]) as [XY, XY]), -0.3, bay.eave - 0.14)
  // Lanterns on the frame's piers, as in 1973.
  for (const u of [l + pier / 2, e - pier / 2]) {
    g.box(p.dark, u, -0.09, 2.75, 0.16, 0.16, 0.34)
    g.box('#e8dcb8', u, -0.09, 2.8, 0.18, 0.18, 0.2)
  }

  // -- The strips of glass along both sides of the bay, over the roofs of the wings, between white posts.
  for (const [a, b, wing] of [[[bay.l, bay.back], [bay.l, 1.3], nw], [[bay.r, 1.3], [bay.r, hose.front], se]] as [XY, XY, typeof nw][]) {
    const side = new Side(w, a, b)
    side.pane(brick, 0, side.long, wing.top - 0.1, wing.top + 0.22, 0)
    side.pane(panes.room, 0, side.long, wing.top + 0.22, bay.eave - 0.14, -0.05)
    side.pane(panes.sky, 0, side.long, bay.eave - 0.5, bay.eave - 0.14, -0.04)
    const n = Math.round(side.long / 1.9)
    for (let i = 0; i <= n; i++) post(side, Math.min(side.long - 0.08, Math.max(0.08, (side.long * i) / n)), 0, 0.14, 0.24, wing.top, bay.eave - 0.12, trim)
  }
  // Three round hoods stand out of the glass on the southeast: the exhaust of the engines' room.
  for (const v of [5.4, 12.6, 17.5]) {
    g.rod(p.steel, [bay.r, v, 4.38], [bay.r + 0.55, v, 4.38], 0.2, 0.2, 10)
    g.rod(p.steel, [bay.r + 0.55, v, 4.42], [bay.r + 0.72, v, 4.25], 0.3, 0.34, 10)
  }

  // -- The roof of the bay, a little higher along its middle, and the thin flat ones of the wings.
  const crest: V[] = [[middle, -0.25, bay.crown], [middle, bay.back + 0.1, bay.crown]]
  r.quad(deck, [bay.l - 0.22, -0.25, bay.eave], crest[0], crest[1], [bay.l - 0.22, bay.back + 0.1, bay.eave])
  r.quad(deck, crest[0], [bay.r + 0.22, -0.25, bay.eave], [bay.r + 0.22, bay.back + 0.1, bay.eave], crest[1])
  const rim = box(bay.l - 0.24, bay.r + 0.24, -0.27, bay.back + 0.12)
  hoop(r, p.fascia, rim, bay.eave - 0.16, rim, bay.eave + 0.01)
  for (const v of [-0.27, bay.back + 0.12]) r.quad(p.fascia, [bay.l - 0.24, v, bay.eave], [bay.r + 0.24, v, bay.eave], [middle, v, bay.crown])
  level(r, p.under, rim, bay.eave - 0.16)
  for (const [wing, inside] of [[nw, 1], [se, -1]] as const) {
    const ring = box(wing.l, wing.r, wing.front, wing.back)
    level(r, deck, ring, wing.top)
    hoop(r, p.fascia, ring, wing.top - 0.24, ring, wing.top + 0.02)
    level(r, p.under, ring, wing.top - 0.24)
    void inside
  }

  // -- The wings: light brick, and tall windows in pairs with a blank panel under each.
  const eave = 0.9
  const high = nw.top - 0.24
  const [near, far] = [nw.l + eave, se.r - eave]
  /** Panes over panels: `n` of them side by side. */
  const tall = (side: Side, m: number, n: number, each = 0.92) => {
    const [a, b] = [m - (n * each) / 2, m + (n * each) / 2]
    for (let i = 0; i < n; i++) {
      const c = a + each * (i + 0.5)
      side.pane(p.frame, a + each * i, a + each * (i + 1), 0.42, 2.92, -0.08)
      side.pane(p.panel, c - each / 2 + 0.05, c + each / 2 - 0.05, 0.47, 1.24, -0.065)
      side.pane(panes.room, c - each / 2 + 0.05, c + each / 2 - 0.05, 1.32, 2.87, -0.065)
      side.pane(panes.sky, c - each / 2 + 0.05, c + each / 2 - 0.05, 2.35, 2.87, -0.06)
    }
    ledge(side, a, b, 0.42, -0.08, trim, 0.05, 0.08, 0.05)
  }
  const pair = (m: number, n = 2, each = 0.92): Hole => ({ m, z: 0.42, wide: n * each, high: 2.5, deep: 0.08 })
  // The northwest wing: a pair of windows at the corner, brick, and the entry beside the bay, back in the wall.
  const lobby = { m: bay.l - near - 1.75, wide: 1.9 }
  const nwFront = wall(w, brick, [near, nw.front + eave], [bay.l, nw.front + eave], -0.3, high, [pair(1.35), { m: lobby.m, z: 0.12, wide: lobby.wide, high: 2.75, deep: 0.55 }])
  tall(nwFront, 1.35, 2)
  doors(nwFront, lobby.m - 0.42, 0.12, 1.02, 2.15, -0.54, { kind: 'glass', leaf: p.door, frame: p.frame })
  nwFront.pane(p.frame, lobby.m + 0.09, lobby.m + 0.95, 0.12, 2.27, -0.55)
  nwFront.pane(panes.room, lobby.m + 0.17, lobby.m + 0.87, 0.22, 2.2, -0.535)
  nwFront.pane(p.frame, lobby.m - 0.95, lobby.m + 0.95, 2.27, 2.87, -0.55)
  nwFront.pane(panes.sky, lobby.m - 0.87, lobby.m + 0.87, 2.35, 2.79, -0.535)
  step(nwFront, lobby.m, 2.6, 1.6, 0.12, p.concrete)
  // The white wall that ends the front at the corner and holds up the eave.
  w.slab(trim, box(near - 0.75, near - 0.55, nw.front + 0.1, nw.front + eave + 0.4), -0.3, high)
  w.quad(trim, [near - 0.55, nw.front + eave + 0.2, -0.3], [near, nw.front + eave + 0.2, -0.3], [near, nw.front + eave + 0.2, high], [near - 0.55, nw.front + eave + 0.2, high])
  // The southeast wing: three pairs with brick between.
  const seFront = wall(w, brick, [bay.r, se.front + eave], [far, se.front + eave], -0.3, high, [1.75, 6.35, 10.85].map((m) => pair(m)))
  for (const m of [1.75, 6.35, 10.85]) tall(seFront, m, 2)
  // The sides and the back, which nothing shows.
  const plain = { wide: 1.15, high: 1.2, z: 1.45, leaves: 1, rows: 2, sash: true, sill: trim }
  const side = (a: XY, b: XY, windows: number[], ways: number[] = []) => {
    const own = front(w, brick, a, b, high, p.frame, windows.map((m) => ({ m, ...plain })), ways.map((m) => ({ m, z: 0.12, wide: 1, high: 2.1, door: { kind: 'slab' as const, leaf: p.door, frame: p.frame } })))
    for (const m of ways) step(own, m, 1.5, 1.1, 0.12, p.concrete)
    return own
  }
  const deepest = nw.back - eave
  side([near, deepest], [near, nw.front + eave], [2, 4.6, 7.2, 9.8, 12.4, 15])
  // On the southeast the County's photograph of 2018, which leans, shows long dark strips with white brick between them: panes
  // over panels as on the front, four, two and four together.
  const strips: [number, number][] = [[6 - se.front - eave, 4], [12.7 - se.front - eave, 2], [17.7 - se.front - eave, 4]]
  const seSide = wall(w, brick, [far, se.front + eave], [far, se.back - eave], -0.3, high, strips.map(([m, n]) => pair(m, n)))
  for (const [m, n] of strips) tall(seSide, m, n)
  side([bay.l, deepest], [near, deepest], [1.7, 5.4], [3.5])
  side([far, se.back - eave], [hose.r, se.back - eave], [2, 4.6, 7.2])
  w.quad(brick, [bay.l, deepest, -0.3], [bay.l, bay.back, -0.3], [bay.l, bay.back, nw.top], [bay.l, deepest, nw.top])
  // A long low frame of pale concrete stands off the northwest wall, in bays with beds inside: where the aerial and the lidar have it.
  {
    const out = nw.l - 1.2
    const bays = [6.9, 11.3, 15.6, 19.15]
    for (const [a, b] of [[[out, bays[0]], [out, bays[3]]], ...bays.map((v) => [[out, v], [near, v]])] as [XY, XY][]) {
      const c = new Side(w, a, b)
      c.block(p.concrete, 0, c.long, -0.1, 0.24, 0.1, -0.1)
    }
  }

  // -- Behind: two doors out to the yard, since the engines drove through, one of them under the cover.
  const behind: Hole[] = [2.72, 7.55].map((m) => ({ m: bay.r - m - 0.05, z: 0.02, wide: 4.25, high: 4.1, deep: 0.2 }))
  const rear = wall(g, brick, [bay.r, bay.back], [bay.l, bay.back], -0.3, bay.eave - 0.14, behind)
  for (const h of behind) {
    rollup(rear, h.m, h.z, h.wide, h.high, -0.2, 'plain', p.leaf)
    for (let k = 0; k < 5; k++) rear.pane(panes.room, h.m - h.wide / 2 + 0.16 + k * 0.81, h.m - h.wide / 2 + 0.85 + k * 0.81, h.z + (h.high / 4) * 2 + 0.16, h.z + (h.high / 4) * 3 - 0.16, -0.185)
    casing(rear, h.m - h.wide / 2, h.m + h.wide / 2, h.z, h.z + h.high, 0.12, trim)
  }
  const c = part('rear cover', seen)
  const [lo, hi] = [cover.top - 0.12, cover.top]
  // Its sheets run out from the bay in some fifteen ribs, white, with the pans between them gray with dirt: from above it is striped.
  const ribs = 15
  for (let k = 0; k < ribs; k++) {
    const each = (cover.r - cover.l) / ribs
    const [u0, u1, u2] = [0, 0.54, 1].map((t) => cover.l + each * (k + t))
    const rib = (u: number, w: number, up: number): V => [u, w, (w === cover.front ? hi : lo) + up]
    c.quad('#efede6', rib(u0, cover.front, 0.05), rib(u1, cover.front, 0.05), rib(u1, cover.back, 0.05), rib(u0, cover.back, 0.05))
    c.quad('#99978c', rib(u1, cover.front, 0.012), rib(u2, cover.front, 0.012), rib(u2, cover.back, 0.012), rib(u1, cover.back, 0.012))
    for (const u of [u0, u1]) c.quad('#c4c1b7', rib(u, cover.front, 0.012), rib(u, cover.front, 0.05), rib(u, cover.back, 0.05), rib(u, cover.back, 0.012))
  }
  hoop(c, trim, box(cover.l, cover.r, cover.front, cover.back), lo - 0.18, box(cover.l, cover.r, cover.front, cover.back), lo + 0.02)
  c.quad(p.under, [cover.l, cover.front, lo - 0.1], [cover.r, cover.front, lo - 0.1], [cover.r, cover.back, lo - 0.1], [cover.l, cover.back, lo - 0.1])
  for (const v of [cover.front + 4.4, cover.back - 0.3]) for (const u of [cover.l + 0.2, cover.r - 0.2]) c.box(p.steel, u, v, -0.3, 0.16, 0.16, lo + 0.2)

  // -- The hose tower. The photographs of 1973 show it plain to the boulevard: light brick between white strips at its corners,
  // under a thin gray cap, and in the side over the bay's roof one tall narrow louver. The County's photograph of 2018, which
  // leans, shows its southeast side plain too. The aerial of 2023 has a small awning over the door at its back that the lidar of
  // January 2025 no longer finds.
  const tall_ = box(hose.l, hose.r, hose.front, hose.back)
  hoop(w, brick, tall_, -0.3, tall_, hose.top - 0.22)
  w.slab(p.under, grown(tall_, 0.1), hose.top - 0.24, hose.top, deck)
  for (const [i, a] of tall_.entries()) {
    const s = new Side(w, a, tall_[(i + 1) % 4])
    for (const m of [0, s.long - 0.32]) s.pane(trim, m, m + 0.32, -0.3, hose.top - 0.24, 0.02)
  }
  {
    const s = new Side(w, [hose.l, hose.back], [hose.l, hose.front])
    const [l, r, foot, head] = [1.42, 2.2, bay.eave + 0.35, hose.top - 0.4]
    s.pane(p.frame, l - 0.07, r + 0.07, foot - 0.07, head + 0.07, 0.015)
    s.pane(p.dark, l, r, foot, head, 0.022)
    for (let z = foot + 0.16; z < head - 0.1; z += 0.3) s.pane(shaded(p.panel, -0.3), l, r, z, z + 0.1, 0.03)
  }
  stack(w, [13.05, 22.7], 0.12, hose.top, hose.top + 0.3)
  const up = new Side(w, [hose.r, hose.back], [hose.l, hose.back])
  front(w, brick, [hose.r, hose.back + 0.01], [hose.l, hose.back + 0.01], 3, p.frame, [], [{ m: 1.9, z: 0.12, wide: 1, high: 2.1, door: { kind: 'slab', leaf: p.door, frame: p.frame } }])
  up.pane(p.frame, 1.3, 2.45, 7.6, 8.9, 0.02)
  for (let i = 0; i < 6; i++) up.pane(shaded(p.panel, -0.35), 1.36, 2.39, 7.68 + i * 0.2, 7.8 + i * 0.2, 0.03)
  // Two returns of the lidar stand 0.7 m over its roof, near the back: a short mast.
  const [ax0, ay0] = onto(axes.station, 782.15, 42.98)
  g.rod(p.steel, [ax0, ay0, hose.top], [ax0, ay0, hose.top + 0.7], 0.05, 0.04, 6)

  // -- On the wings' roofs, by the aerial and the lidar: a run of duct with a round fan, a hatch, vents.
  const top = part('roof equipment', seen)
  const place = (x: number, z: number) => onto(axes.station, x, z)
  const duct = [place(768.6, 32), place(770.4, 35.6)]
  const [ux, uy] = [duct[1][0] - duct[0][0], duct[1][1] - duct[0][1]].map((n) => n / Math.hypot(duct[1][0] - duct[0][0], duct[1][1] - duct[0][1]))
  top.slab(shaded(p.steel, -0.15), square([duct[0][0] - ux * 0.3, duct[0][1] - uy * 0.3], 1.6, 0.8, [ux, uy]), nw.top, nw.top + 0.75)
  top.slab(p.steel, square([(duct[0][0] + duct[1][0]) / 2 + ux * 0.4, (duct[0][1] + duct[1][1]) / 2 + uy * 0.4], 2.7, 0.62, [ux, uy]), nw.top + 0.1, nw.top + 0.6)
  exhaust(top, place(770.6, 36), 0.34, nw.top, nw.top + 0.65)
  top.slab('#6d7678', square(place(765.5, 38.6), 0.75, 0.9), nw.top, nw.top + 0.28)
  for (const [x, z] of [[764.2, 34.5], [767.2, 38], [762.2, 37.5], [763.6, 41]]) stack(top, place(x, z), 0.05, nw.top, nw.top + 0.35)
  for (const [u, v] of [[13.4, 7.2], [16.8, 12.6], [20.6, 9.4], [18.9, 16.8]]) stack(top, [u, v], 0.05, se.top, se.top + 0.35)
  for (const [u, v] of [[3.4, 9.5], [6.9, 14.1]]) stack(top, [u, v], 0.06, bay.eave + 0.15, bay.eave + 0.6)

  // -- The pole with its flag, by the bay as in 1973, and the white gas tank on the north lawn.
  const yard = part('yard', seen)
  const [px, py] = place(...station.pole.at)
  yard.rod('#d9dad6', [px, py, -0.2], [px, py, station.pole.top], 0.06, 0.03, 7)
  yard.rod('#c9a24a', [px, py, station.pole.top], [px, py, station.pole.top + 0.14], 0.07, 0.03, 7)
  yard.rod(p.concrete, [px, py, -0.2], [px, py, 0.12], 0.3, 0.26, 10)
  flag(yard, [px, py], station.pole.top - 0.18, p.flag)
  const [tx, ty] = place(766.05, 26.3)
  const [ax, ay] = [place(767, 25.75)[0] - place(765, 26.9)[0], place(767, 25.75)[1] - place(765, 26.9)[1]].map((n) => n / 2.31)
  const tank = (k: number, z: number): V => [tx + ax * k, ty + ay * k, z]
  yard.rod('#ecebe4', tank(-0.85, 0.72), tank(0.85, 0.72), 0.38, 0.38, 12)
  for (const k of [-1, 1]) yard.rod('#ecebe4', tank(0.85 * k, 0.72), tank(1.1 * k, 0.72), 0.38, 0.16, 12)
  for (const k of [-0.6, 0.6]) yard.slab(p.concrete, square([tx + ax * k, ty + ay * k], 0.2, 0.6, [ax, ay]), -0.1, 0.42)
  for (const [x, z] of [[765.3, 25.1], [766.1, 24.7]]) {
    const [u, v] = place(x, z)
    yard.rod('#d8b640', [u, v, -0.1], [u, v, 0.95], 0.07, 0.07, 6)
  }
  // Along the edge of the back yard nine dark bollards, by their shadows. On the lawn a mast of 17 m with a flat round head and
  // two panels to the sun at twelve, most likely a warning siren, and a pole of 15 m with an arm at nine. What each carries is not
  // recorded. The mast is as thick as its shadow in the aerial, and has six sides, broad enough to throw one here: without it the
  // shadows of its head and its panels lie on the grass by themselves.
  for (const [x, z] of [[775.2, 29.7], [778.0, 28.1], [780.7, 26.4], [784.3, 24.2], [786.7, 22.7], [789.1, 21.3], [791.4, 19.9], [793.8, 18.4], [796.2, 16.9]]) {
    const [u, v] = place(x, z)
    yard.rod('#4a4d4b', [u, v, -0.1], [u, v, 1], 0.08, 0.08, 6)
  }
  const [mu, mv] = place(778.5, 23.2)
  yard.rod(p.steel, [mu, mv, -0.1], [mu, mv, 16.3], 0.225, 0.21, 6)
  yard.rod(p.steel, [mu, mv, 16.3], [mu, mv, 16.55], 0.24, 0.52, 10)
  yard.rod(p.steel, [mu, mv, 16.55], [mu, mv, 17.2], 0.52, 0.5, 10)
  {
    // The two panels, side by side on one frame that falls toward the south.
    const [a, b, c, d] = ([[778.2, 23.35, 12.45], [779.4, 22.72, 12.45], [779.93, 23.72, 11.3], [778.73, 24.35, 11.3]] as V[]).map(([x, z, up]): V => [...place(x, z), up])
    const at = (u: number, v: number, up = 0): V => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u + (d[k] - a[k]) * v + (k === 2 ? up : 0)) as V
    yard.quad(p.steel, a, b, c, d)
    for (const u of [0.03, 0.52]) yard.quad('#39444f', at(u, 0.04, 0.02), at(u + 0.45, 0.04, 0.02), at(u + 0.45, 0.96, 0.02), at(u, 0.96, 0.02))
    yard.rod(p.steel, [mu, mv, 11.75], at(0.5, 0.5, -0.02), 0.05, 0.05, 5)
  }
  yard.box(p.unit, mu, mv - 0.24, 1.1, 0.5, 0.3, 0.8)
  const [wu, wv] = place(786.05, 18.8)
  yard.rod('#8a7a66', [wu, wv, -0.1], [wu, wv, 15.35], 0.17, 0.11, 7)
  yard.rod(p.steel, [wu, wv, 9], [...place(786.5, 19.7), 9.12], 0.04, 0.04, 5)
  // Three long boxes on wheels, side by side by the cover: in the lidar of January 2025, as the four units on the lawn, and not in
  // the photograph of two years before. Each has a roof as flat as a table, 2.6 to 3 m up, and at the outer end of the longest the
  // bar it is towed by. So they are trailers, and were taken for canopies. The third runs in under the cover: how far is estimated,
  // and so are their paint, wheels and doors.
  for (const [from, to, high] of [[[777.95, 31.1], [788.25, 24.7], 2.62], [[781.95, 34.2], [790.3, 29.55], 3.03], [[787.25, 35.95], [792.15, 33.15], 2.93]] as [XY, XY, number][]) {
    const [a, b] = [place(...from), place(...to)]
    const whole = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ex, ey] = [(b[0] - a[0]) / whole, (b[1] - a[1]) / whole]
    const at = (m: number, off: number): XY => [a[0] + ex * m - ey * off, a[1] + ey * m + ex * off]
    const body = [at(0, -1.24), at(whole, -1.24), at(whole, 1.24), at(0, 1.24)]
    hoop(yard, '#e4e4df', body, 0.62, body, high - 0.08)
    yard.slab('#b9bbb7', grown(body, 0.03), high - 0.1, high, '#eeeeea')
    hoop(yard, '#8f9492', grown(body, 0.02), 0.58, grown(body, 0.02), 0.72)
    for (const off of [-1.27, 1.27]) {
      yard.quad('#d3d4cf', [...at(whole * 0.62, off), 0.8], [...at(whole * 0.62 + 0.9, off), 0.8], [...at(whole * 0.62 + 0.9, off), high - 0.35], [...at(whole * 0.62, off), high - 0.35])
      for (const m of [0.34, 0.43]) {
        const [near, far] = [at(whole * m, off * 0.98), at(whole * m, off * 0.78)]
        yard.rod('#2c2e2e', [...near, 0.38], [...far, 0.38], 0.38, 0.38, 10)
      }
    }
    // The frame it is drawn by, and the foot it rests on.
    for (const off of [-0.8, 0.8]) yard.rod('#4b4f4e', [...at(whole, off), 0.6], [...at(whole + 1.35, 0), 0.6], 0.06, 0.06, 4)
    yard.rod('#4b4f4e', [...at(whole + 1.2, 0), 0], [...at(whole + 1.2, 0), 0.75], 0.05, 0.05, 5)
  }
  // The box beside the tank, taken for the generator that runs on the gas.
  const [gx, gy] = place(768.5, 27.8)
  yard.slab(p.concrete, square([gx, gy], 1.9, 1.9), -0.1, 0.12)
  packaged(yard, square([gx, gy], 1.5, 1.45), 0.12, 1.3, { fans: 1 })
}
/** The capitals and the figures on the front of the station, as strokes in a square from the lower left. */
const strokes: Record<string, XY[][]> = {
  F: [[[0, 0], [0, 1], [1, 1]], [[0, 0.52], [0.8, 0.52]]],
  I: [[[0.5, 0], [0.5, 1]]],
  R: [[[0, 0], [0, 1], [0.75, 1], [1, 0.87], [1, 0.63], [0.75, 0.5], [0, 0.5]], [[0.5, 0.5], [1, 0]]],
  E: [[[1, 0], [0, 0], [0, 1], [1, 1]], [[0, 0.52], [0.8, 0.52]]],
  S: [[[0, 0.12], [0.2, 0], [0.8, 0], [1, 0.14], [1, 0.38], [0.8, 0.5], [0.2, 0.52], [0, 0.64], [0, 0.86], [0.2, 1], [0.8, 1], [1, 0.88]]],
  T: [[[0.5, 0], [0.5, 1]], [[0, 1], [1, 1]]],
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.36], [0.8, 0.36]]],
  O: [[[0.25, 0], [0.75, 0], [1, 0.22], [1, 0.78], [0.75, 1], [0.25, 1], [0, 0.78], [0, 0.22], [0.25, 0]]],
  N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  '.': [[[0.5, 0], [0.5, 0.16]]],
  1: [[[0.5, 0], [0.5, 1], [0.2, 0.8]]],
  7: [[[0, 1], [1, 1], [0.35, 0]]],
}
/** Separate letters set on a wall, spread over `wide` meters. They are drawn as the thing they are, for the island's buildings carry no painted signs. */
function lettered(t: Tools, color: string, text: string, u: number, v: number, z: number, wide: number, high: number) {
  const [each, pace, half] = [high * 0.62, (wide - high * 0.62) / (text.length - 1), 0.03]
  ;[...text].forEach((c, i) => {
    const left = u - wide / 2 + pace * i
    for (const line of strokes[c])
      for (let k = 0; k + 1 < line.length; k++) {
        const [[a, b], [c0, d]] = [line[k], line[k + 1]].map(([p, q]): XY => [left + p * each, z + q * high])
        const long = Math.hypot(c0 - a, d - b)
        const [ex, ez] = [((c0 - a) / long) * half, ((d - b) / long) * half]
        t.quad(color, [a - ex + ez, v, b - ez - ex], [c0 + ex + ez, v, d + ez - ex], [c0 + ex - ez, v, d + ez + ex], [a - ex - ez, v, b - ez + ex])
      }
  })
}
/** The flag of the country, hanging a little from the wind: three waves of stripes and the blue in its corner. */
function flag(t: Tools, [x, y]: XY, top: number, [red, white, blue]: string[]) {
  const [wide, high] = [1.75, 1.0]
  const at = (k: number, z: number): V => [x - 0.04 - k * wide * 0.97, y + Math.sin(k * 5.2) * 0.13 * k, top - z * high - k * k * 0.16]
  const steps = 5
  for (let i = 0; i < 13; i++)
    for (let k = 0; k < steps; k++) {
      const inBlue = i < 7 && k < 2
      t.quad(inBlue ? blue : i % 2 ? white : red, at(k / steps, (i + 1) / 13), at((k + 1) / steps, (i + 1) / 13), at((k + 1) / steps, i / 13), at(k / steps, i / 13))
    }
}

/**
 * The four long units on the station's lawn. They stand in the lidar of January 2025 and not in the aerial of two years
 * before, inside a wire fence with decks between them: quarters put there after the storms of the autumn of 2024. Whether
 * they are there yet is not known, and nothing newer shows the ground without them. The lidar has their size and height.
 * Their skirts, doors, windows and steps are the usual ones of such a unit.
 */
const quarters = (k: number): Draw => (model, id, tint, b) => {
  // Its four corners, whatever the outline adds between them: the long side runs beside the southeast wing.
  const at = b.ring.map(([lon, lat]) => onto(axes.station, (lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18))
  const [us, vs] = [0, 1].map((n) => at.map((q) => q[n]))
  const mean = (list: number[]) => (Math.min(...list) + Math.max(...list)) / 2
  const [cu, cv] = [mean(us), mean(vs)]
  const [halfU, halfV] = [(Math.max(...us) - Math.min(...us)) / 2, (Math.max(...vs) - Math.min(...vs)) / 2]
  const p = { skin: '#dcdcd6', skirt: '#b3b2ab', trim: '#c7c8c3', frame: '#eeeeea', door: '#8b9294', deck: '#a08c70', unit: '#b9bcb7' }
  const finish = made({ [p.skin]: 'siding', [p.deck]: 'wood', [p.unit]: 'metal', [tint.deck]: 'membrane' })
  const t = kit(model, 'Fire Station 17 • quarters ' + (k + 1), id, spot(axes.station), finish)('unit', source('A long low unit of the winter of 2024 to 2025, as large and as high as the lidar has it. Not in the aerial photograph of two years before. Its doors, windows, colors and steps are the usual ones and are estimated.'))
  const [floor, top] = [0.95, 4.28]
  const wide = halfU * 2 > halfV * 2
  // `long` runs along the unit from its left end as seen from the long side with the doors.
  const [L, D] = wide ? [halfU, halfV] : [halfV, halfU]
  const put = (m: number, n: number): XY => (wide ? [cu + m, cv + n] : [cu - n, cv + m])
  const faces: [XY, XY][] = [[put(-L, -D), put(L, -D)], [put(L, -D), put(L, D)], [put(L, D), put(-L, D)], [put(-L, D), put(-L, -D)]]
  faces.forEach(([a, b], i) => {
    const ends = i % 2 === 1
    const windows: Pane[] = ends ? [] : (i === 0 ? [2.1, 6.9, 11.2, 15.7] : [1.6, 4.4, 8.2, 13.6, 16.4]).filter((m) => m < 2 * L - 0.8).map((m) => ({ m, z: floor + 1.1, wide: 0.85, high: 1.15, sash: true, trim: p.frame }))
    const ways: Way[] = i === 0 ? [4.6, 13.4].map((m) => ({ m, z: floor, wide: 0.95, high: 2.05, deep: 0.06, door: { kind: 'plank' as const, leaf: p.door, frame: p.frame } })) : []
    const s = front(t, p.skin, a, b, top - 0.1, p.frame, windows, ways, floor - 0.15)
    s.pane(p.skirt, 0, s.long, -0.2, floor - 0.15, -0.06)
    s.pane(p.trim, 0, s.long, floor - 0.2, floor - 0.08, 0.03)
    for (const m of [0.05, s.long - 0.05]) s.pane(p.trim, m - 0.05, m + 0.05, floor - 0.15, top - 0.1, 0.025)
    for (const h of ways) {
      s.block(p.deck, h.m - 0.8, h.m + 0.8, floor - 0.12, floor, 1.25)
      for (let n = 0; n < 4; n++) s.t.quad(p.deck, s.at(h.m + 0.8 + n * 0.28, floor - 0.19 * (n + 1), 0.15), s.at(h.m + 1.08 + n * 0.28, floor - 0.19 * (n + 1), 0.15), s.at(h.m + 1.08 + n * 0.28, floor - 0.19 * (n + 1), 1.2), s.at(h.m + 0.8 + n * 0.28, floor - 0.19 * (n + 1), 1.2))
      railing(s, [h.m - 0.78, 1.22], [h.m + 0.8, 1.22], floor, p.deck, 'balusters', 0.95)
      for (const m of [h.m - 0.74, h.m + 0.74]) post(s, m, 1.18, 0.09, 0.09, -0.2, floor, p.deck)
    }
    // Each has its air conditioner hung on the end.
    if (i === 1) {
      post(s, s.long / 2 - 0.5, 0.2, 0.95, 0.4, floor + 0.75, top - 0.45, p.unit)
      s.pane('#4a4f50', s.long / 2 - 0.88, s.long / 2 - 0.12, floor + 0.9, floor + 1.7, 0.41)
    }
  })
  const roof = [put(-L, -D), put(L, -D), put(L, D), put(-L, D)]
  t.slab(p.trim, grown(roof, 0.05), top - 0.12, top, tint.deck)
}

// ---- The Garden Club.
/** On the club's axes: its low gable along the drive, the porch that comes forward from the middle of it, and the hall behind under one plane that falls to the water. */
export const garden = { front: 22.72, ridge: [3.9, 4.35] as XY, eave: 3.37, porch: { l: 6.05, r: 16.75, out: -2.33, eave: 2.76 }, hall: { v: 6.3, high: 4.6, back: 29.1, low: 4.1 }, notch: { v: 18.45, l: 3.2, r: 19.5 } }

const gardenClub: Draw = (model, id, tint) => {
  const { wall: siding } = tint
  // The aerial of January 2023: the roof in front is a pale sage gray, the big one behind it almost white. The flights of 2017 to
  // 2022 show the front the same, and the back still dark over its middle.
  const [shingle, deck] = ['#aeb09f', '#d0d3cc']
  const p = { white: '#f1f0ea', frame: '#f4f3ee', under: '#d9d8d0', shutter: '#6f7d74', door: '#e4e2d8', floor: '#c6bfb1', iron: '#efeee8', steel: '#b4b7b6', ridge: shaded(shingle, -0.06), leaf: '#8a938f' }
  const finish = made({ [siding]: 'siding', [shingle]: 'shingle', [p.ridge]: 'shingle', [deck]: 'membrane', [p.floor]: 'concrete', [p.white]: 'plain' })
  const part = kit(model, 'Garden Club', id, spot(axes.garden), finish)
  const seen = source('Both roofs with their steps, the walls and the porch as measured. The door and the windows of the front, their shutters and the thin iron posts are drawn from the photograph of April 1958 (Hillsborough County Public Library 8352). Nothing shows the sides and the back: their windows and doors are estimated.', '1958 and 2025')
  const r = part('roofs', seen)
  const w = part('walls', seen)
  const { front: long, ridge: [rv, rh], eave, porch, hall, notch } = garden

  // -- The gable: its front slope runs on down over the porch.
  const top: V[] = [[0, rv, rh], [long, rv, rh]]
  sheet(r, shingle, [[0, 0, eave], [porch.l, 0, eave], [porch.l, porch.out, porch.eave], [porch.r, porch.out, porch.eave], [porch.r, 0, eave], [long, 0, eave], top[1], top[0]])
  r.quad(shingle, top[0], top[1], [long, hall.v + 0.05, 3.76], [0, hall.v + 0.05, 3.76])
  cap(r, p.ridge, top[0], top[1], 0.07)
  // Behind the ridge a low paler wedge leads the rain along the step to the end of the roof. Every aerial since 2017 shows it.
  const behind = (u: number, v: number): V => [u, v, rh - ((rh - 3.76) * (v - rv)) / (hall.v + 0.05 - rv) + 0.025]
  r.quad(shaded(shingle, 0.09), behind(5.5, hall.v), behind(12.5, 4.75), behind(long - 0.4, hall.v))
  const edge: V[] = [[0, 0, eave], [porch.l, 0, eave], [porch.l, porch.out, porch.eave], [porch.r, porch.out, porch.eave], [porch.r, 0, eave], [long, 0, eave]]
  fascia(r, p.white, edge, 0.2)
  // The ends of the gable: boards along the slope, siding between them and the wall.
  for (const u of [0, long]) {
    fascia(r, p.white, [[u, 0, eave], [u, rv, rh], [u, hall.v, 3.76]], 0.2)
    const x = u ? long - 0.6 : 0.6
    w.quad(siding, [x, 1, 2.6], [x, hall.v, 2.6], [x, hall.v, 3.7], [x, rv, rh - 0.12])
    w.quad(siding, [x, 1, 2.6], [x, rv, rh - 0.12], [x, 1, 3.5])
    r.quad(p.under, [u, 0, eave - 0.2], [u, rv, rh - 0.2], [x, rv, rh - 0.2], [x, 0, eave - 0.2])
    r.quad(p.under, [u, rv, rh - 0.2], [u, hall.v, 3.56], [x, hall.v, 3.56], [x, rv, rh - 0.2])
  }
  for (const [a, b] of [[0, porch.l], [porch.r, long]]) r.quad(p.under, [a, 0, eave - 0.2], [b, 0, eave - 0.2], [b, 1, eave - 0.2], [a, 1, eave - 0.2])
  r.quad(p.under, [porch.l, porch.out, porch.eave - 0.12], [porch.r, porch.out, porch.eave - 0.12], [porch.r, 1.6, porch.eave - 0.05], [porch.l, 1.6, porch.eave - 0.05])

  // -- The front: an end wall at each side with two shuttered windows, and the porch between them with the door and a window to each side of it.
  const [near, line, recess] = [0.6, 1, 1.6]
  const shuttered = (s: Side, m: number) => {
    const o = { m, z: 0.95, wide: 1.05, high: 1.35 }
    for (const at of [m - 0.525 - 0.27, m + 0.525 + 0.27]) {
      s.pane(p.shutter, at - 0.22, at + 0.22, o.z - 0.05, o.z + o.high + 0.05, 0.035)
      for (let i = 1; i < 9; i++) s.pane(shaded(p.shutter, -0.22), at - 0.17, at + 0.17, o.z + i * 0.15 - 0.02, o.z + i * 0.15 + 0.012, 0.045)
    }
    return o
  }
  const sash = { leaves: 1, rows: 4, sill: p.white, trim: p.white }
  for (const [a, b, at] of [[near, porch.l, [1.35, 3.85]], [porch.r, long - near, [1.6, 4]]] as [number, number, number[]][]) {
    const s = front(w, siding, [a, line], [b, line], 3.3, p.frame, at.map((m) => ({ ...sash, m, z: 0.95, wide: 1.05, high: 1.35 })))
    for (const m of at) shuttered(s, m)
    s.pane(p.floor, 0, s.long, -0.3, 0.14, 0.015)
  }
  for (const [u, way] of [[porch.l, 1], [porch.r, -1]]) front(w, siding, way > 0 ? [u, line] : [u, recess], way > 0 ? [u, recess] : [u, line], 2.9, p.frame)
  const deep = front(w, siding, [porch.l, recess], [porch.r, recess], 2.75, p.frame, [{ ...sash, m: 2.95, z: 0.85, wide: 1.25, high: 1.45, leaves: 2 }, { ...sash, m: 9.3, z: 0.75, wide: 1.6, high: 1.6, leaves: 2 }], [{ m: 6.3, z: 0.16, wide: 1.05, high: 2.1, deep: 0.35, door: { kind: 'glass', leaf: p.door, frame: p.white } }])
  casing(deep, 6.3 - 0.525, 6.3 + 0.525, 0.16, 2.26, 0.1, p.white)
  w.box('#33373a', porch.l + 5.35, recess - 0.1, 1.95, 0.14, 0.14, 0.3)
  // Its floor, one step over the walk, and four posts of open ironwork.
  w.slab(p.floor, box(porch.l + 0.1, porch.r - 0.1, porch.out + 0.2, recess), -0.3, 0.15)
  for (const u of [porch.l + 0.25, 9.7, 13.2, porch.r - 0.25]) filigree(u, porch.out + 0.42)
  function filigree(u: number, v: number) {
    const [z0, z1, half] = [0.15, porch.eave - 0.14, 0.15]
    for (const by of [-half, half]) w.box(p.iron, u + by, v, z0, 0.035, 0.035, z1 - z0)
    // The leaves and stems between the two uprights, as crossed bars at this size.
    const n = 8,
      tall = (z1 - z0) / n
    for (let i = 0; i < n; i++)
      for (const way of [-1, 1]) {
        const [a, b]: XY[] = [[u - half * way, z0 + tall * i], [u + half * way, z0 + tall * (i + 1)]]
        w.quad(p.iron, [a[0], v, a[1]], [b[0], v, b[1]], [b[0], v, b[1] + 0.045], [a[0], v, a[1] + 0.045])
      }
  }
  // A white downspout at each corner of the front, as in 1958.
  for (const u of [near + 0.08, long - near - 0.08]) w.box(p.white, u, line - 0.06, -0.1, 0.08, 0.08, 3.25)

  // -- The hall: one pale plane falling to the water, with a deep boxed edge all round.
  const at = (v: number) => hall.high + ((hall.low - hall.high) * (v - hall.v)) / (hall.back - hall.v)
  const plan: XY[] = [[0, hall.v], [long, hall.v], [long, notch.v], [notch.r, notch.v], [notch.r, hall.back], [notch.l, hall.back], [notch.l, notch.v], [0, notch.v]]
  sheet(r, deck, plan.map(([u, v]): V => [u, v, at(v)]))
  const ring = [...plan, plan[0]].map(([u, v]): V => [u, v, at(v) + 0.02])
  fascia(r, p.white, ring, 0.55)
  const wallAt = grown(plan, -0.65)
  const inner = [...wallAt, wallAt[0]].map(([u, v]): V => [u, v, at(v) - 0.53])
  soffit(r, p.under, ring.map(([u, v, z]): V => [u, v, z - 0.55]), inner, 0)
  // Which way each wall looks: south, east, north, in the order of the outline.
  const room = { z: 0.9, wide: 1.5, high: 1.6, leaves: 2, rows: 2, sill: p.white, trim: p.white }
  const out: Way['door'] = { kind: 'glass', leaf: p.leaf, frame: p.frame, leaves: 2 }
  const walls: [number, Pane[], Way[]][] = [
    [1, [{ m: 2.4, ...room }, { m: 5.4, ...room, wide: 1.1 }, { m: 10, ...room }], [{ m: 7.6, z: 0.16, wide: 1, high: 2.1, door: { kind: 'plank', leaf: p.leaf, frame: p.frame } }]],
    [2, [], []],
    [3, [{ m: 2.2, ...room, wide: 1.1 }, { m: 7.6, ...room }], [{ m: 4.9, z: 0.16, wide: 1.7, high: 2.15, door: out }]],
    // To the water: wide panes, and a pair of glass doors at the north end, clear of the hedge that the lidar finds along this wall.
    [4, [{ m: 2.4, ...room, z: 0.55, wide: 2.6, high: 2.05, leaves: 3, rows: 1 }, { m: 6, ...room, z: 0.55, wide: 2.6, high: 2.05, leaves: 3, rows: 1 }, { m: 9.6, ...room, z: 0.55, wide: 2.6, high: 2.05, leaves: 3, rows: 1 }], [{ m: 13.1, z: 0.16, wide: 1.8, high: 2.2, door: out }]],
    [5, [{ m: 2.6, ...room }, { m: 6.4, ...room, z: 1.55, wide: 0.8, high: 0.9 }], [{ m: 8.6, z: 0.16, wide: 0.95, high: 2.1, door: { kind: 'plank', leaf: p.leaf, frame: p.frame } }]],
    [6, [], []],
    [7, [{ m: 1.9, ...room, wide: 1.1 }, { m: 5, ...room }, { m: 9.7, ...room }], []],
  ]
  for (const [i, windows, ways] of walls) {
    const [a, b] = [wallAt[i], wallAt[(i + 1) % wallAt.length]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const s = front(w, siding, a, b, Math.min(at(a[1]), at(b[1])) - 0.5, p.frame, windows.filter((h) => h.m + h.wide / 2 < long - 0.15), ways.filter((h) => h.m + h.wide / 2 < long - 0.15))
    s.pane(p.floor, 0, s.long, -0.3, 0.14, 0.015)
    for (const h of ways) step(s, h.m, h.wide + 0.9, 1.3, 0.16, p.floor)
  }
  // The step between the two roofs shows as a low wall over the shingles.
  r.quad(p.white, [0, hall.v, 3.7], [long, hall.v, 3.7], [long, hall.v, at(hall.v)], [0, hall.v, at(hall.v)])

  // -- On the roofs: the flue with its round white cap and five small vents, all on the front roof. The big one is bare.
  const place = (x: number, z: number) => onto(axes.garden, x, z)
  const flue = place(289.82, -1130.74)
  stack(r, flue, 0.17, 3.7, 4.95, p.white)
  for (const [u, v] of [[2.5, 1.75], [5, 1.6], [5.5, 2.35], [7.2, 2.05], [16.6, 2.2]]) {
    const z = eave + ((rh - eave) * v) / rv
    stack(r, [u, v], 0.07, z - 0.05, z + 0.3)
  }
  // The machine beside the south wall, on its slab.
  const [mx, my] = place(298.8, -1113.3)
  w.slab(p.floor, square([mx, my], 1.6, 2.7), -0.2, 0.1)
  packaged(w, square([mx, my], 1.3, 2.4), 0.1, 1.27, { fans: 2 })
  // The rows of short posts that keep cars off the lawns, one north of the drive and on to the water, one round the field on
  // the south, by their shadows. The lidar finds them 0.7 to 0.9 m high.
  const yard = part('yard', source('The posts, the bins, the benches and the light pole as the aerial photograph shows them, and the posts and the pole as high as the lidar finds them. The other heights are estimated.', '2022 and 2025'))
  const rows: XY[][] = [[[246.5, -1138], [266.4, -1150.7], [271.5, -1153], [284.6, -1157.1], [305.9, -1163], [325.2, -1169.4]], [[306.3, -1062.9], [309.1, -1074.6], [314.7, -1078.4]], [[317.9, -1080.6], [330.8, -1088.3], [328.5, -1096.6]]]
  for (const row of rows) posted(row)
  // A gate of pipe where each row lets a mower through, between two higher posts.
  for (const [a, b] of [[[325.6, -1169.7], [331.4, -1171.6]], [[314.7, -1078.4], [317.9, -1080.6]]] as XY[][]) {
    const [m, n] = [place(...a), place(...b)]
    for (const [u, v] of [m, n]) yard.rod('#8a7a66', [u, v, -0.1], [u, v, 1.15], 0.1, 0.1, 6)
    for (const z of [0.35, 0.95]) yard.rod(p.steel, [...m, z], [...n, z], 0.035, 0.035, 4)
  }
  function posted(row: XY[]) {
    let along = 0
    for (let i = 0; i + 1 < row.length; i++) {
      const [a, b] = [row[i], row[i + 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (; along < long; along += 1.62) {
        const [u, v] = place(a[0] + ((b[0] - a[0]) * along) / long, a[1] + ((b[1] - a[1]) * along) / long)
        yard.rod('#8a7a66', [u, v, -0.1], [u, v, 0.78], 0.09, 0.09, 5)
      }
      along -= long
    }
  }
  // The pole that lights the field, 8.9 m, with a lamp to each side.
  const [lu, lv] = place(338.4, -1083.1)
  yard.rod(p.steel, [lu, lv, -0.1], [lu, lv, 8.8], 0.1, 0.06, 7)
  for (const z of [-1083.75, -1081.75]) {
    const [u, v] = place(338.45, z)
    yard.rod(p.steel, [lu, lv, 8.72], [u, v, 8.78], 0.035, 0.035, 4)
    yard.slab('#dcddd8', square([u, v], 0.45, 0.65, [Math.cos(1.25), Math.sin(1.25)]), 8.72, 8.88)
  }
  for (const [x, z, a, b, high, tone] of [[262, -1145.7, 2.3, 1.5, 1.35, '#3f4b45'], [264.1, -1143.9, 1.6, 1.1, 1.2, '#3a3f3e'], [255.7, -1141.7, 0.65, 0.75, 1.05, '#55705a'], [257.2, -1143, 0.65, 0.75, 1.05, '#55705a'], [258, -1141.6, 0.65, 0.75, 1.05, '#55705a']] as [number, number, number, number, number, string][])
    yard.slab(tone, square(place(x, z), a, b, [Math.cos(1.85), Math.sin(1.85)]), 0, high, shaded(tone, 0.08))
  for (const [x, z, turn] of [[286.6, -1102.2, 0.3], [287.3, -1100.6, 0.5], [291.9, -1096.6, 1.4], [297.3, -1098.4, 0.2]]) {
    const at = place(x, z)
    const way: XY = [Math.cos(turn), Math.sin(turn)]
    yard.slab('#dcd8cc', square(at, 1.5, 0.5, way), 0.38, 0.45)
    for (const k of [-0.6, 0.6]) yard.slab('#c9c5b9', square([at[0] + way[0] * k, at[1] + way[1] * k], 0.12, 0.42, way), -0.1, 0.38)
  }
}

// ---- The Junior League.
/**
 * On the league's axes, whose first is across the main gable and whose second runs along its ridge from the west: the main
 * gable, open in a porch at both ends; the two wings across it near the water; the low wing on the south, bent round a corner
 * to the main gable, where its `arm` begins and has its ridge; and the low wing on the northwest, bent likewise, whose north
 * arm has a flat top.
 */
export const league = { half: 5.92, eave: 3.74, ridge: 6.18, long: 22.17, porch: { west: 1.9, east: 2.9 }, posts: [-5.1, -1.85, 1.75, 5.1], cross: { v0: 10.5, v1: 19.78, ridge: 5.68, end: 13.68, hip: 9.1 }, south: { l: 6.45, r: 13.72, front: -7.95, back: 8.62, eave: 2.78, ridge: 4.3, arm: { from: 1.98, ridge: 5.32 } }, chimney: { at: [-0.4, 5.9] as XY, top: 8.05 } }

const juniorLeague: Draw = (model, id, tint) => {
  const { wall: block, trim, tile: shingle } = tint
  const white = sunlit('#e4e3dc')
  const p = { white: '#f1efe7', frame: '#eceae2', under: '#dcd8cd', floor: '#c9c3b5', door: '#5e4a3b', leaf: '#77807c', ridge: shaded(shingle, -0.07), hood: '#f3f2ec', base: shaded(block, -0.1) }
  const finish = made({ [block]: 'block', [p.base]: 'block', [shingle]: 'shingle', [p.ridge]: 'shingle', [white]: 'membrane', [p.floor]: 'concrete', [p.hood]: 'metal' })
  const part = kit(model, 'Junior League', id, spot(axes.league), finish)
  const seen = source('Every roof, the porch with its four posts, the walls, the chimney and the cover over the south door as measured. No photograph of the building is held: its windows and doors and the colors of its walls are the usual ones for a clubhouse of 1962 and are estimated.')
  const r = part('roofs', seen)
  const w = part('walls', seen)
  const { half, eave, ridge, long, porch, cross, chimney } = league
  const slope = (faces: V[][]) => faces.forEach((f) => sheet(r, shingle, f))
  const crest = (...lines: [V, V][]) => lines.forEach(([a, b]) => cap(r, p.ridge, a, b, 0.07))

  // -- The main gable, from end to end.
  slope([[[-half, 0, eave], [0, 0, ridge], [0, long, ridge], [-half, long, eave]], [[0, 0, ridge], [half, 0, eave], [half, long, eave], [0, long, ridge]]])
  crest([[0, 0, ridge], [0, long, ridge]])
  for (const v of [0, long]) fascia(r, p.white, [[-half, v, eave], [0, v, ridge], [half, v, eave]], 0.22)
  for (const u of [-half, half]) fascia(r, p.white, [[u, 0, eave], [u, long, eave]], 0.2)
  // -- The wings across it: each a gable from the main ridge with a hip at its end.
  const m = (cross.v0 + cross.v1) / 2
  for (const k of [-1, 1]) {
    const [a, b]: V[] = [[k * 1.2, m, cross.ridge], [k * cross.hip, m, cross.ridge]]
    const [c, d]: V[] = [[k * cross.end, cross.v0, 3.8], [k * cross.end, cross.v1, 3.8]]
    const [e, f]: V[] = [[k * (half + 0.02), cross.v0, 3.8], [k * (half + 0.02), cross.v1, 3.8]]
    slope([[a, b, c, e], [a, b, d, f], [b, c, d]])
    crest([a, b], [b, c], [b, d])
    fascia(r, p.white, [e, c, d, f], 0.2)
  }
  // -- The low wing on the south: a hip along the drive that bends round to the main gable, so the two are one roof with a
  // valley in its corner. Between them a notch is left at the west end only, two meters deep.
  const { south: sw } = league
  {
    const u = (sw.l + sw.r) / 2,
      { arm } = sw
    const [a, b]: V[] = [[u, sw.front + 3.65, sw.ridge], [u, arm.ridge, sw.ridge]]
    // Where the arm's ridge runs into the slope of the main gable, and the feet of its two slopes under that eave.
    const top: V = [half * (1 - (sw.ridge - eave) / (ridge - eave)) - 0.12, arm.ridge, sw.ridge]
    const [inner, notch, link, heel]: V[] = [[sw.l, arm.from, sw.eave], [half - 0.12, arm.from, sw.eave], [half - 0.12, sw.back, 2.98], [sw.r, sw.back, 2.98]]
    const [c, d]: V[] = [[sw.l, sw.front, sw.eave], [sw.r, sw.front, sw.eave]]
    slope([[c, d, a], [d, heel, b, a], [heel, link, top, b], [inner, c, a, b], [notch, inner, b, top]])
    crest([a, b], [b, top], [a, c], [a, d], [b, heel])
    fascia(r, p.white, [notch, inner, c, d, heel, link], 0.18)
  }
  // -- The low wing on the northwest: an arm to the west with a hip, an arm to the north whose top is cut off flat and white.
  {
    const [u0, u1, v0, vt] = [-13.8, -6.55, -7.95, 5.8]
    const [a, b]: V[] = [[-10.2, v0 + 3.65, 4.3], [-10.2, 2.3, 4.3]]
    const flat: V[] = [[-15, 2.3, 4.26], [-10.2, 2.3, 4.26], [-10.2, vt, 4.26], [-15, vt, 4.26]]
    const end: V = [-half + 0.1, vt, 4.3]
    const [c, d]: V[] = [[u0, v0, 2.82], [u1, v0, 2.82]]
    const bend: V = [u0, -1, 2.8]
    const [n0, n1]: V[] = [[-18.44, -1, 2.76], [-18.44, 8.8, 2.76]]
    slope([
      [c, d, a],
      [a, [-10.2, vt, 4.3], [u1, 1.95, 2.8], d],
      [c, a, b, bend],
      [bend, b, flat[0], n0],
      [n0, flat[0], flat[3], n1],
      [n1, flat[3], end, [-half + 0.1, 8.8, 3]],
      [[-10.2, vt, 4.3], end, [-half + 0.1, 1.3, 2.7], [u1, 1.95, 2.8]],
      // The strip between this wing and the main eave: the shingles run on under it without a gap on the aerial.
      [[u1, -0.05, 2.82], [-half + 0.15, -0.05, 2.76], [-half + 0.15, 1.35, 2.7], [u1, 1.95, 2.8]],
    ])
    sheet(r, white, flat)
    crest([a, b], [a, c], [a, d], [flat[0], n0], [flat[3], n1], [flat[2], end])
    hoop(r, p.white, flat.map(([u, v]): XY => [u, v]), 4.2, flat.map(([u, v]): XY => [u, v]), 4.32)
    fascia(r, p.white, [d, c, bend, n0, n1, [-half, 8.8, 3]], 0.18)
    fascia(r, p.white, [[u1, 0, 2.82], d], 0.18)
    for (const [u, v] of [[-13.6, 3.3], [-13.2, 3.9], [-12.8, 4.4], [-11.4, 3]]) stack(r, [u, v], 0.07, 4.26, 4.52)
  }
  // Between the low wings and the ones across lie two narrow flat roofs, white from the air.
  for (const k of [-1, 1]) r.slab(p.white, k > 0 ? box(half - 0.62, 13.4, 8.6, cross.v0 + 0.5) : box(-13.4, 0.62 - half, 8.6, cross.v0 + 0.5), 2.85, 3, white)

  // -- The chimney of the main room.
  const [cu, cv] = chimney.at
  const flue = box(cu - 0.62, cu + 0.62, cv - 0.72, cv + 0.72)
  r.slab(block, flue, 5.6, chimney.top - 0.14)
  r.slab(p.hood, grown(flue, 0.1), chimney.top - 0.14, chimney.top)
  for (const [u, v] of [[-3.2, 9.3], [3.4, 8.2], [-2.6, 19.2]]) stack(r, [u, v], 0.055, ridge - Math.abs(u) * 0.412, ridge - Math.abs(u) * 0.412 + 0.35)

  // -- Its walls.
  const pic = { z: 0.55, wide: 2.2, high: 2.2, leaves: 2, rows: 1, sill: p.white, trim: p.white }
  const mid = { z: 0.95, wide: 1.6, high: 1.35, leaves: 2, rows: 2, sill: p.white, trim: p.white }
  const small = { z: 1.5, wide: 0.8, high: 0.85, leaves: 1, rows: 1, sill: p.white, trim: p.white }
  const plain = (at: number, wide = 0.95): Way => ({ m: at, z: 0.16, wide, high: 2.1, door: { kind: wide > 1.2 ? 'glass' : 'plank', leaf: p.leaf, frame: p.frame, leaves: wide > 1.2 ? 2 : 1 } })
  const run = (a: XY, b: XY, top: number, windows: Pane[] = [], ways: Way[] = []) => {
    const s = front(w, block, a, b, top, p.frame, windows, ways)
    for (const h of ways) step(s, h.m, h.wide + 0.7, 1.2, 0.16, p.floor)
    return s
  }
  const g = half - 0.62
  // The west end: a porch on four posts under the gable, the entry behind its middle.
  const gable = (at: number, way: number) => {
    const [a, b]: XY[] = way > 0 ? [[g, at], [-g, at]] : [[-g, at], [g, at]]
    const s = new Side(w, a, b)
    board(s, block, [[0, eave - 0.3], [s.long, eave - 0.3], [s.long, eave + 0.05], [s.long / 2, ridge - 0.16], [0, eave + 0.05]])
    return s
  }
  gable(porch.west, -1)
  const entry = run([-g, porch.west], [g, porch.west], eave - 0.3, [{ m: 2, ...pic, high: 2.3 }, { m: 8.6, ...pic, high: 2.3 }], [])
  // A pair of paneled doors with a narrow light at each side.
  doors(entry, g, 0.16, 1.9, 2.3, 0.03, { kind: 'panel', leaf: p.door, frame: p.white, leaves: 2, border: 0.1 })
  for (const at of [g - 1.3, g + 1.3]) pane(entry, at, 0.16, 0.5, 2.3, 0.02, { frame: p.white, border: 0.07, leaves: 1, tone: panes.room, rows: 4 })
  w.slab(p.floor, box(-g, g, -0.1, porch.west), -0.3, 0.16)
  w.slab(shaded(p.floor, -0.05), box(-1.6, 1.5, -0.45, -0.1), -0.3, 0.05)
  /** A beam on square posts, under the open end of the gable. */
  const portico = (v: number, posts: number[]) => {
    w.slab(p.white, box(-half + 0.35, half - 0.35, v - 0.14, v + 0.14), eave - 0.32, eave - 0.06)
    for (const u of posts) {
      w.box(p.white, u, v, -0.2, 0.24, 0.24, eave - 0.1)
      w.box(p.white, u, v, 0.1, 0.34, 0.34, 0.22)
      w.box(p.white, u, v, eave - 0.46, 0.34, 0.34, 0.14)
    }
  }
  portico(0.28, league.posts)
  // Low walls of block hold a bed between the outer posts, by the returns at 0.4 m.
  for (const [a, b] of [[-5, -2.05], [1.95, 5]]) {
    w.slab(p.base, box(a, b, -0.35, 0.1), -0.3, 0.38, '#5d5138')
  }
  r.quad(p.under, [-half, 0, eave - 0.21], [half, 0, eave - 0.21], [half, porch.west, eave - 0.21], [-half, porch.west, eave - 0.21])
  // The east end, to the water: a deeper porch, posts at its corners.
  gable(long - porch.east, 1)
  run([g, long - porch.east], [-g, long - porch.east], eave - 0.3, [{ m: 1.9, ...pic, wide: 2.6 }, { m: 2 * g - 1.9, ...pic, wide: 2.6 }], [{ ...plain(g, 2.4), high: 2.3 }])
  portico(long - 0.4, [-5.15, -1.75, 1.75, 5.15])
  w.slab(p.floor, box(-g, g, long - porch.east, long), -0.3, 0.16)
  r.quad(p.under, [-half, long, eave - 0.21], [half, long, eave - 0.21], [half, long - porch.east, eave - 0.21], [-half, long - porch.east, eave - 0.21])
  // The wings across: their outer three sides.
  const [c0, c1, ce] = [cross.v0 + 0.55, cross.v1 - 0.62, cross.end - 0.5]
  // South wing: to the water at the left, the lawn on the south, and the side over the low roof.
  run([ce, c0], [ce, c1], 3.6, [{ m: 2, ...mid }, { m: 6, ...mid }])
  run([ce, c1], [g, c1], 3.6, [{ m: 2, ...pic }, { m: 5.6, ...pic }])
  w.quad(block, [g, c0, 2.8], [ce, c0, 2.8], [ce, c0, 3.6], [g, c0, 3.6])
  // North wing.
  run([-ce, c1], [-ce, c0], 3.6, [{ m: 2, ...mid }, { m: 6, ...mid }])
  run([-g, c1], [-ce, c1], 3.6, [{ m: 2.1, ...mid }, { m: 6.1, ...pic }])
  w.quad(block, [-g, c0, 2.8], [-ce, c0, 2.8], [-ce, c0, 3.6], [-g, c0, 3.6])
  // The narrow links.
  run([-13.1, c0], [-13.1, 8.2], 2.85, [], [plain(1.3)])
  run([13.1, 8.2], [13.1, c0], 2.85, [], [plain(1.4)])
  // Low south wing: the court side, the drive, and the south with the covered door.
  const lowTop = 2.7
  run([sw.l + 0.5, sw.arm.from + 0.5], [sw.l + 0.5, sw.front + 0.5], lowTop, [{ m: 1.7, ...mid }, { m: 5.4, ...mid }, { m: 8, ...small }])
  run([g, sw.arm.from + 0.5], [sw.l + 0.5, sw.arm.from + 0.5], lowTop)
  run([sw.l + 0.5, sw.front + 0.5], [sw.r - 0.5, sw.front + 0.5], lowTop, [{ m: 1.6, ...mid }, { m: 4.6, ...mid }])
  const south = run([sw.r - 0.5, sw.front + 0.5], [sw.r - 0.5, 8.2], lowTop, [{ m: 1.5, ...small }, { m: 6.6, ...mid }, { m: 9.9, ...mid }, { m: 12.7, ...small }, { m: 14.6, ...mid }], [plain(3.6, 1.7)])
  // A white cover on four posts over that door, 2.65 m high, with ribs across it.
  {
    const [l, e, out] = [2.35, 4.85, 3.1]
    south.t.quad(p.hood, south.at(l, 2.5, out), south.at(e, 2.5, out), south.at(e, 2.66, 0), south.at(l, 2.66, 0))
    south.pane(p.hood, l, e, 2.36, 2.5, out)
    for (const m of [l, e]) south.t.quad(p.hood, south.at(m, 2.5, 0), south.at(m, 2.36, out), south.at(m, 2.5, out), south.at(m, 2.66, 0))
    for (let i = 0; i < 9; i++) south.t.quad('#cfd3d0', south.at(l + 0.1, 2.505 + (0.16 * i) / 9 + 0.012, out - (out * i) / 9 - 0.1), south.at(e - 0.1, 2.505 + (0.16 * i) / 9 + 0.012, out - (out * i) / 9 - 0.1), south.at(e - 0.1, 2.51 + (0.16 * i) / 9 + 0.012, out - (out * i) / 9 - 0.18), south.at(l + 0.1, 2.51 + (0.16 * i) / 9 + 0.012, out - (out * i) / 9 - 0.18))
    for (const m of [l + 0.08, e - 0.08]) post(south, m, out - 0.1, 0.09, 0.09, -0.2, 2.4, p.hood)
  }
  // Low northwest wing: the drive, the court, and round the north arm.
  run([-13.3, -7.45], [-7.05, -7.45], lowTop, [{ m: 1.6, ...mid }, { m: 4.6, ...mid }])
  run([-7.05, -7.45], [-7.05, porch.west + 0.4], lowTop, [{ m: 1.7, ...mid }, { m: 6.9, ...mid }], [plain(4.3)])
  run([-13.3, -0.5], [-13.3, -7.45], lowTop, [{ m: 1.7, ...mid }, { m: 4.9, ...small }])
  run([-17.94, -0.5], [-13.3, -0.5], lowTop, [{ m: 3.2, ...small }], [plain(1.4)])
  run([-17.94, 8.3], [-17.94, -0.5], lowTop, [{ m: 1.9, ...mid }, { m: 4.5, ...small }, { m: 7, ...mid }])
  run([-13.1, 8.3], [-17.94, 8.3], lowTop, [{ m: 2.4, ...mid }])
  // The main room stands over the low roofs on both sides.
  for (const u of [-g, g]) w.quad(block, [u, porch.west, 2.6], [u, long - porch.east, 2.6], [u, long - porch.east, eave - 0.1], [u, porch.west, eave - 0.1])
  for (const [u, k] of [[-half, 1], [half, -1]]) r.quad(p.under, [u, 0, eave - 0.2], [u, long, eave - 0.2], [u + k * 0.62, long, eave - 0.2], [u + k * 0.62, 0, eave - 0.2])
  // The undersides of the other eaves, level.
  const flat = (ring: XY[], z: number) => level(r, p.under, ring, z)
  for (const k of [-1, 1]) flat(k > 0 ? box(half, cross.end, cross.v0, cross.v1) : box(-cross.end, -half, cross.v0, cross.v1), 3.6)
  flat([[sw.l, sw.front], [sw.r, sw.front], [sw.r, sw.back], [g, sw.back], [g, sw.arm.from], [sw.l, sw.arm.from]], 2.62)
  flat([[-13.8, -7.95], [-6.55, -7.95], [-6.55, 1.5], [-6, 1.5], [-6, 8.8], [-18.44, 8.8], [-18.44, -1], [-13.8, -1]], 2.6)
  void trim
}

export const models: Models = {
  [ids.administration]: administration,
  [ids.station]: fireStation,
  [ids.garden]: gardenClub,
  [ids.league]: juniorLeague,
  ...Object.fromEntries(ids.quarters.map((one, k) => [one, quarters(k)])),
}
