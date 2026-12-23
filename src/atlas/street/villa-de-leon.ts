// The Villa de Leon (the Spanish Apartments of 1925), drawn by hand from what is recorded of it.
//
// Plan and heights: USGS lidar of 2025 (every mass read on its own) and the County aerial of
// January 2023. The court front, its windows, loggia, tower and fountain: two photographs on
// Wikimedia Commons, of 2006 and 2013 (Spanish_apartments_davis_island.jpg, CC BY-SA 3.0, and
// Villa_de_Leon.jpg). The street sides: Burgert Brothers views of 1926 and 1931 (Hillsborough
// County Public Library, hcplc-4270 and hcplc-9047). Rose pink with white trim: the owner,
// December 2026, and the photographs. The photographs were looked at, and are not in the map.
//
// Not photographed since 1931 are the two street sides, and since 1925 the back: windows there
// follow the old views, and on the back are believable and no more. The full reading, part by
// part with its source, is in data/scene/looks-by-hand-2026.json.
//
// Coordinates are metres east and north in the scene (north is -z), and heights are metres above
// the ground at the court.
import { type Finish, type Model, type Provenance, Tools } from './parts'
import { bars, cap, casement, cornice, dark, french, grown, hip, hoop, level, parapet, shed, sill, wall, type Hole, type XY } from './masonry'
import { Side, shaded } from './house'
import type { V } from './route'
import type { Plant } from '../flora'

export const villaDeLeon = 'osm-522963576'
const from: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses from the lidar. Court front from photographs of 2006 and 2013, street sides from views of 1926 and 1931, back estimated.',
}
/** The height of the lawn in the scene: y is up. */
const lawn = 0.5
const frame = (x: number, y: number, z: number): V => [x, lawn + z, -y]

export type Tint = { wall: string; trim: string; tile: string; deck: string }

// Corners of the walls. A tiled eave reaches 0.36 m past them.
const front = (m: number, back = 0): XY => [-161.55 + 0.968 * m + 0.25 * back, 1490.06 + 0.25 * m - 0.968 * back]
const P: Record<string, XY> = {
  // The boulevard side, from the gable to the east corner, and round the back.
  g2: [-152, 1510], a1: [-150.9, 1508.8], a2: [-144.35, 1501.8], a3: [-148.3, 1498], a4: [-148.45, 1494.6], a5: [-157.4, 1482.2],
  a6: [-160.3, 1481], a7: [-159.8, 1479.4], a8: [-164.2, 1478.2], a9: [-165.2, 1482], a10: [-171.9, 1484.7], a11: [-172.1, 1483.9], a12: [-180.45, 1487.75],
  // The side street, going north.
  s0: [-178.6, 1500], s1: [-178.25, 1502.2], w1: [-177.05, 1509.25], w2: [-170.95, 1508.25],
  // The court, from the north block round to the gable.
  c1: [-171.8, 1501.5], c2: [-172.3, 1495.6], c3: [-168.55, 1490.35], e1: [-155.3, 1494.35], e2: [-155.25, 1501.85], g1: [-158.35, 1504.95],
}
const [west, east] = [front(-4.2), front(4.2)]
const storey = [0.32, 3.6, 6.95, 10.15]
const eave = 10.2,
  roof = 10.65,
  coping = 11.5

export function drawVillaDeLeon(model: Model, id: number, tint: Tint) {
  const tools = (name: string) => {
    const t = new Tools(model, 'Villa de Leon • ' + name, id, frame)
    t.part.from = from
    const made: Record<string, Finish> = { [tint.wall]: 'stucco', [tint.tile]: 'barrel-tile', [tint.deck]: 'membrane' }
    t.part.finish = made
    return t
  }
  const { wall: pink, trim, tile, deck } = tint
  const cream = '#e3d9cc',
    iron = '#f3f1ea'
  const foot = -0.35

  // ---- The three-storey ring under its white roofs.
  const t = tools('walls')
  const plain = (a: XY, b: XY, top: number | [number, number], holes: Hole[] = []) => wall(t, pink, a, b, foot, top, holes)
  /** Windows given by their middle, a storey and a size, set in a wall and filled. */
  const windows = (a: XY, b: XY, top: number | [number, number], list: [m: number, floor: number, wide: number, high: number, up?: number][], leaves = 2) => {
    const holes = list.map(([m, floor, wide, high, up = 1]): Hole => ({ m, z: storey[floor] + up, wide, high }))
    const s = plain(a, b, top, holes)
    holes.forEach((h, i) => {
      casement(s, h, trim, h.wide > 1.3 ? leaves * 2 : h.wide < 0.6 ? 1 : leaves, 3, i % 3 === 1 ? 0.45 : i % 5 === 0 ? 0.3 : 0)
      sill(s, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.1, 0.12)
    })
    return s
  }
  const long = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])

  // The boulevard front, flat on the sidewalk: four axes of narrow windows, a pair near the south
  // end, and a small balcony on the second floor. Seen from outside, left is the east corner.
  {
    const w = long(P.a2, P.a1)
    const s = windows(P.a2, P.a1, coping, [
      ...[0, 1, 2].flatMap((f): [number, number, number, number, number?][] => [[1.7, f, 1.5, 1.55], [4.1, f, 0.8, 1.55], [w - 0.9, f, 0.8, 1.55]]),
      [6.4, 0, 0.8, 1.55], [6.4, 2, 0.8, 1.55], [6.4, 1, 1.1, 2.35, 0.05],
    ])
    s.block(trim, 5.6, 7.2, storey[1] - 0.12, storey[1] + 0.02, 0.62)
    bars(s, 5.62, 7.18, storey[1] + 0.02, storey[1] + 1, 0.6, '#3d3a36', 0.13)
  }
  windows(P.a3, P.a2, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.5, f, 0.8, 1.5], [3.9, f, 0.8, 1.5]]))
  windows(P.a4, P.a3, coping, [0, 1, 2].map((f): [number, number, number, number] => [1.7, f, 0.75, 1.2]))
  windows(P.a5, P.a4, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.9, f, 0.85, 1.45], [4.6, f, 1.55, 1.45], [7.6, f, 0.7, 0.95], [10.2, f, 0.85, 1.45], [13.3, f, 1.55, 1.45]]))
  windows(P.a6, P.a5, coping, [0, 1, 2].map((f): [number, number, number, number] => [1.5, f, 0.8, 1.45]))
  plain(P.a7, P.a6, coping)
  windows(P.a8, P.a7, coping, [0, 1, 2].map((f): [number, number, number, number] => [2.2, f, 1.4, 1.4]))
  windows(P.a9, P.a8, coping, [[1.9, 1, 0.7, 1.2], [1.9, 2, 0.7, 1.2]])
  windows(P.a10, P.a9, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.6, f, 0.85, 1.45], [4.4, f, 1.55, 1.45]]))
  plain(P.a11, P.a10, coping)
  windows(P.a12, P.a11, coping, [[1.6, 1, 0.85, 1.45], [1.6, 2, 0.85, 1.45], ...[0, 1, 2].flatMap((f): [number, number, number, number][] => [[5, f, 1.5, 1.45], [7.7, f, 0.8, 1.45]])])
  // The side street: four axes on each floor, single, single, pair, single, from the north.
  windows(P.s0, P.a12, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.3, f, 0.8, 1.5], [4, f, 0.8, 1.5], [7.3, f, 1.5, 1.5], [10.6, f, 0.8, 1.5]]))
  // The stair bay beside them: a door under a hood, two landing windows, a tall arched one above.
  {
    const holes: Hole[] = [{ m: 1.1, z: 0.35, wide: 1, high: 1.95, arch: 0.45 }, { m: 1.1, z: 3.9, wide: 0.62, high: 1.5 }, { m: 1.1, z: 6.5, wide: 0.62, high: 1.5 }, { m: 1.1, z: 9, wide: 0.72, high: 1.7, arch: 0.36 }]
    const s = plain(P.s1, P.s0, 12, holes)
    dark(s, holes[0], '#5a4334')
    holes.slice(1).forEach((h) => casement(s, h, trim, 1, 4))
    s.block(tile, 0.35, 1.85, 2.95, 3.1, 0.5)
  }

  // ---- The court front of the wings.
  /** A group of three windows on one sill between white piers, plain or round-arched. */
  const trio = (s: Side, m: number, z: number, wide: number, high: number, gap: number, arch = 0) => {
    const at = [-1, 0, 1].map((k): Hole => ({ m: m + k * (wide + gap), z, wide, high, arch: arch || undefined }))
    const total = wide * 3 + gap * 2
    sill(s, m - total / 2 - 0.18, m + total / 2 + 0.18, z, trim, 0.14, 0.2)
    for (const k of [-0.5, 0.5]) {
      const p = m + k * (wide + gap)
      s.block(trim, p - gap / 2, p + gap / 2, z, z + high, 0.03)
      s.block(trim, p - gap / 2 - 0.06, p + gap / 2 + 0.06, z + high - 0.13, z + high, 0.09)
    }
    if (arch) for (const k of [-1, 1]) s.block(trim, m + k * (total / 2 + 0.06) - 0.06, m + k * (total / 2 + 0.06) + 0.06, z + high - 0.13, z + high, 0.07)
    return at
  }
  const wing = (a: XY, b: XY, at: { group: number; single: number }) => {
    const probe = new Side(t, a, b)
    const low = trio(probe, at.group, 0.95, 0.72, 2, 0.36),
      high = trio(probe, at.group, 4.4, 0.78, 1.45, 0.3, 0.39)
    const rest: Hole[] = [
      { m: at.group, z: 7.85, wide: 1.55, high: 1.6 },
      { m: at.single, z: 7.85, wide: 0.95, high: 1.6 },
      { m: at.single, z: 4.45, wide: 0.95, high: 1.65 },
      { m: at.single, z: 0.55, wide: 0.95, high: 2.1 },
    ]
    const s = plain(a, b, eave, [...low, ...high, ...rest])
    low.forEach((h, i) => (i === 1 ? dark(s, h, shaded(trim, -0.04)) : casement(s, h, trim, 2, 4)))
    high.forEach((h) => casement(s, h, trim, 2, 3))
    rest.slice(0, 3).forEach((h, i) => {
      casement(s, h, trim, i ? 2 : 4, 3, i === 1 ? 0.4 : 0)
      sill(s, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.13, 0.16)
    })
    // The side door under its white hood, on two steps.
    dark(s, rest[3], '#4a3b31')
    s.block(trim, at.single - 0.75, at.single + 0.75, 2.8, 3, 0.42)
    s.block('#b9a08a', at.single - 0.8, at.single + 0.8, foot, 0.5, 0.75)
    s.block('#b9a08a', at.single - 0.8, at.single + 0.8, foot, 0.25, 1.1)
    // A room air conditioner in most of the groups, as in both photographs.
    for (const [m, z] of [[at.group, 1.05], [at.group, 4.5], [at.group + 0.4, 7.95]]) s.block('#c9c8bf', m - 0.34, m + 0.34, z, z + 0.42, 0.36, -0.1)
    return s
  }
  // Seen from the court, the east wing has its paired windows at the right, the west wing at the left.
  const eastWing = long(P.e2, P.e1)
  wing(P.e2, P.e1, { group: eastWing - 2.1, single: eastWing - 5.6 })
  const westWing = long(P.c3, P.c2)
  wing(P.c3, P.c2, { group: 2.1, single: westWing - 1.3 })
  windows(P.g1, P.e2, eave, [0, 1, 2].map((f): [number, number, number, number] => [2.2, f, 0.9, 1.6]))
  // The slanted bay on each side of the center: pairs of square casements over two barred windows.
  const slant = (a: XY, b: XY) => {
    const l = long(a, b),
      m = l / 2
    const up = [4.95, 8.35].flatMap((z) => [-0.78, 0.78].map((k): Hole => ({ m: m + k, z, wide: 0.95, high: 1.3 })))
    const down = [-0.95, 0.95].map((k): Hole => ({ m: m + k, z: 1.55, wide: 0.85, high: 1.3 }))
    const s = plain(a, b, coping, [...up, ...down])
    up.forEach((h) => casement(s, h, trim, 2, 2))
    for (const z of [4.95, 8.35]) {
      sill(s, m - 1.42, m + 1.42, z, trim, 0.14, 0.18)
      s.block(trim, m - 0.3, m + 0.3, z, z + 1.3, 0.03)
      s.block(trim, m - 0.17, m + 0.17, z, z + 1.3, 0.08)
    }
    s.block(trim, m - 1.38, m + 1.38, 9.65, 9.85, 0.07)
    down.forEach((h) => {
      casement(s, h, trim, 1, 2)
      sill(s, h.m - 0.55, h.m + 0.55, h.z, trim, 0.12, 0.16)
      bars(s, h.m - 0.4, h.m + 0.4, h.z, h.z + 1.3, 0.02, trim, 0.13)
    })
  }
  slant(P.e1, east)
  slant(west, P.c3)
  // Drain pipes, painted with the wall.
  for (const [x, y] of [grown([west, P.c3, P.c2], 0.09, true)[1], grown([P.e2, P.e1, east], 0.09, true)[1]]) t.rod(shaded(pink, -0.06), [x, y, foot], [x, y, eave], 0.055, 0.055, 6)

  // ---- The gable over the low wing: three round arches high in it, tiles to either side.
  const peak: XY = [-155.2, 1507.45]
  {
    const s0 = new Side(t, P.g2, P.g1)
    const m = long(P.g2, P.g1) / 2
    const three = trio(s0, m, 7.15, 0.72, 1.25, 0.3, 0.36)
    const s = plain(P.g2, P.g1, 9.05, three)
    three.forEach((h) => casement(s, h, trim, 2, 3))
    t.quad(pink, [...P.g2, 9.05], [...P.g1, 9.05], [...P.g1, eave], [...peak, 11.05])
    plain(P.a1, P.g2, [9.05, 9.05])
    // Its slope to the boulevard, and the end of the taller block above that.
    const slopes = tools('tiles')
    const [lo, hi]: [XY, XY] = [grown([P.a1, P.g2], 0.3, true)[0], grown([P.a1, P.g2], 0.3, true)[1]]
    const inner: XY = [-154, 1506.2]
    slopes.quad(tile, [...lo, 8.95], [...hi, 8.95], [...peak, 11.05], [...inner, 11.05])
    t.quad(pink, [...P.a1, 8.9], [...inner, 8.9], [...inner, coping], [...P.a1, coping])
    // A blue-gray skylight let into it, lying with the tiles.
    const run = [inner[0] - lo[0], inner[1] - lo[1]],
      along = [hi[0] - lo[0], hi[1] - lo[1]]
    const on = (u: number, v: number, up: number): V => [lo[0] + along[0] * u + run[0] * v, lo[1] + along[1] * u + run[1] * v, 8.95 + 2.1 * v + up]
    const lights = (u0: number, u1: number, v0: number, v1: number, up: number, color: string) => slopes.quad(color, on(u0, v0, up), on(u1, v0, up), on(u1, v1, up), on(u0, v1, up))
    lights(0.36, 0.86, 0.38, 0.72, 0.07, '#7b8488')
    lights(0.41, 0.81, 0.42, 0.68, 0.1, '#8fa9b0')
  }

  // ---- The tiled slopes along the court, and the white roofs behind them.
  const tiles = tools('tiles')
  const inEast: XY[] = [[-155.6, 1505.4], [-152.85, 1502.7], [-152.75, 1494.3]],
    outEast = grown([P.g1, P.e2, P.e1], 0.36, true)
  shed(tiles, tile, outEast, eave - 0.05, inEast, 11.05)
  tiles.quad(tile, [...outEast[0], eave - 0.05], [...inEast[0], 11.05], [...peak, 11.05])
  const inWest: XY[] = [[-171.35, 1488.75], [-175.5, 1495.55]],
    outWest = grown([P.c3, P.c2], 0.36, true)
  shed(tiles, tile, outWest, eave - 0.05, inWest, 11.05)
  for (const [a, b] of [[P.e2, P.e1], [P.g1, P.e2], [P.c3, P.c2]]) cornice(t, cream, [a, b], eave, 0.34, true)
  // The ends of the slopes against the bays, and their backs.
  t.quad(pink, [...P.e1, eave], [...inEast[2], roof], [...inEast[2], 11.05])
  t.quad(pink, [...P.c3, eave], [...inWest[0], roof], [...inWest[0], 11.05])
  hoop(t, deck, inEast, roof, inEast, 11.05, true)
  hoop(t, deck, inWest, roof, inWest, 11.05, true)
  const roofs = tools('roofs')
  const rim: XY[] = [P.s0, P.a12, P.a11, P.a10, P.a9, P.a8, P.a7, P.a6, P.a5, P.a4, P.a3, P.a2, P.a1]
  // The roof ends inside its walls, so that its edge never shows through them.
  const inside = (line: XY[]) => grown(line, -0.15, true)
  level(roofs, deck, [...inside(rim), [-154, 1506.2], ...inEast, ...inside([P.e1, east]), ...inside([west, P.c3]), ...inWest, [-172.4, 1495.6]], roof)
  level(tiles, tile, [inEast[0], peak, [-154, 1506.2]], 11.05)
  t.quad(deck, [...inEast[0], roof], [-154, 1506.2, roof], [-154, 1506.2, 11.05], [...inEast[0], 11.05])
  parapet(roofs, rim, roof, coping, deck, deck)
  parapet(roofs, [P.e1, east], roof, coping, pink, deck)
  parapet(roofs, [west, P.c3], roof, coping, pink, deck)

  // ---- The center: four storeys and three axes, and the tower out of its west third.
  const main = tools('center')
  main.part.finish = t.part.finish
  const high = 13.2,
    top = 16.4,
    width = 8.4,
    share = 3.45
  {
    // Seen from the court the east end is at the left.
    const doors = [1.15, 7.25].flatMap((m) => storey.slice(0, 3).map((z): Hole => ({ m, z, wide: 1.4, high: 2.45, deep: 0.2 })))
    const entry: Hole = { m: 4.2, z: 0.2, wide: 1.15, high: 2.4, deep: 0.5 },
      over: Hole = { m: 4.2, z: 4.55, wide: 0.95, high: 1.6 },
      third: Hole = { m: 4.2, z: 7.65, wide: 0.95, high: 1.6 }
    const loggia: Hole = { m: 2.55, z: 10.2, wide: 4.5, high: 2.05, deep: 0.95 }
    const s = wall(main, pink, east, west, foot, high, [...doors, entry, over, third, loggia])
    doors.forEach((h) => french(s, h, trim))
    casement(s, over, trim, 2, 3)
    casement(s, third, trim, 2, 3)
    sill(s, 3.62, 4.78, 7.65, trim, 0.13, 0.16)
    // The main door in its cast-stone surround.
    dark(s, entry, '#3a2c24')
    const stone = '#efe9dd'
    s.block(stone, 2.45, 3.62, 2.1, 4.05, 0.16)
    s.block(stone, 4.78, 5.95, 2.1, 4.05, 0.16)
    s.block(stone, 3.62, 4.78, 2.6, 4.05, 0.16)
    for (const [l, r] of [[3.36, 3.62], [4.78, 5.04]]) s.block(stone, l, r, foot, 2.6, 0.2)
    for (const m of [2.62, 5.78]) {
      main.rod(stone, s.at(m, 2.35, 0.24), s.at(m, 3.55, 0.24), 0.1, 0.09, 8)
      s.block(stone, m - 0.15, m + 0.15, 3.55, 3.72, 0.36)
      s.block(stone, m - 0.14, m + 0.14, 2.15, 2.35, 0.34)
      main.rod(stone, s.at(m, 1.85, 0.12), s.at(m, 2.15, 0.2), 0.03, 0.13, 8)
    }
    s.block(shaded(stone, -0.06), 2.5, 5.9, 3.72, 4.05, 0.24)
    s.block(stone, 2.36, 6.04, 4.05, 4.22, 0.42)
    s.block(stone, 2.42, 5.98, 4.22, 4.34, 0.32)
    for (const m of [2.55, 5.85]) s.block(stone, m - 0.12, m + 0.12, 4.34, 4.5, 0.26)
    for (const m of [3, 5.4]) {
      s.block(shaded(stone, -0.08), m - 0.19, m + 0.19, 2.95, 3.4, 0.21)
      main.rod('#4c4a44', s.at(m + (m < 4 ? 0.2 : -0.2), 2, 0.3), s.at(m + (m < 4 ? 0.2 : -0.2), 2.3, 0.3), 0.06, 0.08, 6)
    }
    // The frame of the window over it, square above and scrolled at the foot.
    for (const [l, r] of [[3.5, 3.72], [4.68, 4.9]]) s.block(stone, l, r, 4.34, 6.35, 0.1)
    s.block(stone, 3.42, 4.98, 6.15, 6.42, 0.16)
    for (const m of [3.42, 4.98]) main.rod(stone, s.at(m, 4.56, 0.02), s.at(m, 4.56, 0.16), 0.22, 0.22, 10)
    // The loggia: a white room of three bays behind its balustrade.
    const back = -(loggia.deep ?? 0)
    s.pane('#cfd0c8', 0.3, 4.8, 10.2, 12.25, back)
    for (const k of [0, 1, 2]) {
      const m = 1.05 + 1.5 * k
      s.pane(trim, m - 0.68, m + 0.68, 10.95, 12.1, back + 0.02)
      for (const q of [-0.45, 0, 0.45]) {
        s.pane('#5f7377', m + q - 0.19, m + q + 0.19, 11.03, 12.02, back + 0.03)
        s.pane('#b9c2bf', m + q - 0.19, m + q + 0.19, 11.4, 12.02, back + 0.035)
      }
    }
    // The flat lintel, the shoulders of each opening, columns with their capitals.
    s.block(trim, 0.2, 4.9, 12.05, 12.45, 0.06, -0.2)
    s.pane(trim, 0.3, 4.8, 12.05, 12.25, 0.02)
    for (const m of [0.36, 1.8, 3.3, 4.74]) {
      main.rod(trim, s.at(m, 11.02, -0.12), s.at(m, 11.78, -0.12), 0.09, 0.08, 8)
      s.block(trim, m - 0.16, m + 0.16, 11.78, 12.05, 0.05, -0.3)
      for (const k of [-1, 1]) if ((m > 1 || k > 0) && (m < 4 || k < 0)) main.quad(trim, s.at(m + k * 0.16, 12.05, 0), s.at(m + k * 0.42, 12.05, 0), s.at(m + k * 0.16, 11.82, 0))
      s.block(trim, m - 0.13, m + 0.13, 10.2, 11.02, 0.05, -0.25)
    }
    s.block(trim, 0.3, 4.8, 10.9, 11.02, 0.06, -0.2)
    s.block(trim, 0.3, 4.8, 10.16, 10.3, 0.06, -0.2)
    for (let i = 0; i < 24; i++) {
      const m = 0.3 + (4.5 * (i + 0.5)) / 24
      if ([1.8, 3.3].some((c) => Math.abs(c - m) < 0.15) || m < 0.5 || m > 4.6) continue
      main.rod(trim, s.at(m, 10.3, -0.06), s.at(m, 10.56, -0.06), 0.035, 0.055, 5)
      main.rod(trim, s.at(m, 10.56, -0.06), s.at(m, 10.9, -0.06), 0.055, 0.028, 5)
    }
    sill(s, 0.1, 5, 10.16, trim, 0.2, 0.2)
    for (const m of [1.8, 3.3]) {
      s.block(trim, m - 0.12, m + 0.12, 9.72, 9.96, 0.2)
      main.quad(trim, s.at(m - 0.12, 9.72, 0.2), s.at(m + 0.12, 9.72, 0.2), s.at(m + 0.05, 9.5, 0), s.at(m - 0.05, 9.5, 0))
    }
    cornice(main, cream, [front(4.2, 5.1), east, front(-4.2 + share)], high, 0.34, true)
  }
  const body: XY[] = [front(-4.2 + share), front(-4.2 + share, 5.1), front(4.2, 5.1), east]
  wall(main, pink, front(4.2, 5.1), east, roof - 0.2, high)
  wall(main, pink, front(-4.2 + share, 5.1), front(4.2, 5.1), roof - 0.2, high, [])
  const roofing = tools('tiles')
  // Hipped at the east, and running into the tower at the west.
  hip(roofing, tile, cream, [body[1], body[2], body[3], body[0]], high, 14.2, [0, 1])
  // The quarter curve where the bays' parapets sweep up to the center.
  for (const [a, b] of [[west, P.c3], [east, P.e1]]) {
    const l = long(a, b)
    const at = (m: number): XY => [a[0] + ((b[0] - a[0]) * m) / l, a[1] + ((b[1] - a[1]) * m) / l]
    for (let i = 0; i < 6; i++) {
      const on = (k: number): [number, number] => [0.95 * (1 - Math.cos((Math.PI / 2) * (k / 6))), 0.95 * (1 - Math.sin((Math.PI / 2) * (k / 6)))]
      const [p, q] = [on(i), on(i + 1)]
      main.quad(pink, [...at(p[0]), coping - 0.02], [...at(q[0]), coping - 0.02], [...at(q[0]), coping + q[1]], [...at(p[0]), coping + p[1]])
    }
  }

  // ---- The tower: three arches to a side under its own low tiled roof.
  const tower = tools('tower')
  const deep = 5.3
  const plan: XY[] = [front(-4.2), front(-4.2, deep), front(-4.2 + share, deep), front(-4.2 + share)]
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % 4]
    const l = long(a, b),
      m = l / 2
    const arches = [-0.74, 0, 0.74].map((k): Hole => ({ m: m + k, z: 13.95, wide: 0.6, high: 1.2, arch: 0.3, deep: 0.45 }))
    const s = wall(tower, pink, a, b, i === 3 ? high - 0.1 : roof - 0.2, top, arches)
    arches.forEach((h) => dark(s, h))
    sill(s, m - 1.32, m + 1.32, 13.95, trim, 0.16, 0.16)
    for (const k of [-0.37, 0.37]) {
      tower.rod(trim, s.at(m + k, 14, -0.07), s.at(m + k, 15, -0.07), 0.065, 0.06, 8)
      s.block(trim, m + k - 0.09, m + k + 0.09, 15, 15.16, 0.04, -0.16)
    }
    if (i === 3) {
      // The round cartouche under the sill, on the court side.
      tower.rod(trim, s.at(m, 13.42, 0), s.at(m, 13.42, 0.09), 0.27, 0.23, 12)
      s.block(trim, m - 0.22, m + 0.22, 13.08, 13.18, 0.07)
    }
    s.block(trim, 0, l, top - 0.34, top - 0.24, 0.06)
    const n = Math.max(7, Math.round(l / 0.42))
    for (let k = 0; k < n; k++) {
      const p = (l * (k + 0.5)) / n
      s.block(trim, p - 0.06, p + 0.06, top - 0.24, top - 0.05, 0.4)
    }
  })
  hip(roofing, tile, trim, plan, top, 16.95, [1, 1], 0.42)

  // ---- The belvedere over the west wing, with its three open bays to the north and the court.
  const look = tools('belvedere')
  const room: XY[] = [[-176.1, 1501.9], [-176.95, 1496.6], [-172.35, 1495.75], [-171.8, 1501.5]]
  room.forEach((a, i) => {
    const b = room[(i + 1) % 4]
    const l = long(a, b),
      m = l / 2
    const open: Hole[] = i === 1 ? [] : [-1.25, 0, 1.25].map((k): Hole => ({ m: m + k, z: 11.05, wide: 1, high: 1.25, deep: 0.35 }))
    const below: Hole[] = i === 3 ? [-0.65, 0.65].map((k): Hole => ({ m: m + k, z: 8.75, wide: 1, high: 1.2 })) : i === 2 ? [-1.5, 1.5].map((k): Hole => ({ m: m + k, z: 7.85, wide: 0.95, high: 1.6 })) : []
    const lower: Hole[] = i === 2 ? [0, 1].flatMap((f) => [-1.5, 1.5].map((k): Hole => ({ m: m + k, z: storey[f] + 0.9, wide: 0.95, high: 1.6 }))) : []
    const s = wall(look, pink, a, b, i === 2 ? foot : i === 3 ? 7 : roof - 0.3, 13, [...open, ...below, ...lower])
    open.forEach((h) => dark(s, h))
    ;[...below, ...lower].forEach((h) => {
      casement(s, h, trim, 2, 3)
      sill(s, h.m - 0.6, h.m + 0.6, h.z, trim, 0.12, 0.14)
    })
    if (open.length) sill(s, m - 1.95, m + 1.95, 11.05, trim, 0.13, 0.14)
    if (i === 3) s.block(trim, m - 1.25, m + 1.25, 9.97, 10.15, 0.08)
  })
  cornice(look, cream, room, 13, 0.34)
  hip(roofing, tile, cream, room, 13, 13.7)
  // The roof of the stair bay beside it, falling to the west.
  const stair: XY[] = [P.s1, P.s0, [-176.5, 1499.6], [-176.1, 1501.95]]
  for (const i of [1, 3]) wall(look, pink, stair[i], stair[(i + 1) % 4], roof - 0.3 - (i === 3 ? 4 : 0), i === 1 ? [12, 12.4] : [12.4, 12])
  shed(roofing, tile, grown([P.s1, P.s0], 0.3, true), 11.95, [[-176.05, 1502], [-176.55, 1499.4]], 12.5)

  // ---- The two-storey block at the north end of the west wing.
  const block = tools('north block')
  {
    const end = long(P.w2, P.w1)
    const entry: Hole = { m: end / 2, z: 0.25, wide: 1.15, high: 2.3, deep: 0.35 },
      above: Hole = { m: end / 2, z: 3.75, wide: 1.2, high: 2.35, deep: 0.2 }
    const s = wall(block, pink, P.w2, P.w1, foot, 7.3, [entry, above])
    const stone = '#efe9dd'
    dark(s, entry, '#4a3527')
    for (const k of [-1, 1]) {
      s.block(stone, end / 2 + k * 0.82 - 0.24, end / 2 + k * 0.82 + 0.24, foot, 2.75, 0.13)
      block.rod(stone, s.at(end / 2 + k * 0.82, 2.35, 0.1), s.at(end / 2 + k * 0.82, 2.75, 0.3), 0.06, 0.14, 8)
      block.rod('#d9d6cb', s.at(end / 2 + k * 1.35, 2.05, 0.18), s.at(end / 2 + k * 1.35, 2.35, 0.18), 0.07, 0.1, 6)
    }
    s.block(stone, end / 2 - 1.15, end / 2 + 1.15, 2.75, 3.05, 0.2)
    s.block(stone, end / 2 - 1.28, end / 2 + 1.28, 3.05, 3.2, 0.36)
    s.block('#b9a08a', end / 2 - 1.1, end / 2 + 1.1, foot, 0.22, 0.95)
    french(s, above, trim, false, false)
    s.block(trim, end / 2 - 1, end / 2 + 1, 3.58, 3.74, 0.6)
    bars(s, end / 2 - 0.98, end / 2 + 0.98, 3.74, 4.72, 0.58, '#3d3a36', 0.13)
    const side = (a: XY, b: XY, at: [number, number][]) => {
      const holes = at.flatMap(([m, wide]) => [0, 1].map((f): Hole => ({ m, z: storey[f] + 0.95, wide, high: 1.5 })))
      const w = wall(block, pink, a, b, foot, 7.3, holes)
      holes.forEach((h) => {
        casement(w, h, trim, h.wide > 1.2 ? 4 : 2, 3)
        sill(w, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.1, 0.12)
      })
    }
    side(P.w1, P.s1, [[1.9, 0.9], [4.9, 1.5]])
    side(P.c1, P.w2, [[1.7, 0.95], [4.9, 0.95]])
    cornice(block, cream, [P.c1, P.w2, P.w1, P.s1], 7.3, 0.34, true)
    // Hipped at the street, and running into the belvedere at the south.
    hip(roofing, tile, cream, [P.w1, P.s1, P.c1, P.w2], 7.3, 8.4, [1, 0])
  }

  // ---- The low wing and the corner pavilion at the boulevard end.
  const low = tools('corner pavilion')
  {
    const n: XY = [-157, 1515.25],
      k: XY = [-159.9, 1511.9],
      c: XY = [-162.9, 1509.4]
    const eaves = 4.25
    const ridge: [XY, XY] = [[-159.9, 1511.9], peak]
    const holes = [2, 4.6].map((m): Hole => ({ m, z: 1.2, wide: 0.9, high: 1.6 }))
    const s = wall(low, pink, P.g2, n, foot, eaves, holes)
    holes.forEach((h) => casement(s, h, trim, 2, 3))
    const court: Hole[] = [{ m: 1.7, z: 0.35, wide: 1.1, high: 2.2, deep: 0.3 }, { m: 4.4, z: 1.2, wide: 1, high: 1.6 }]
    const q = wall(low, pink, c, P.g1, foot, eaves, court)
    dark(q, court[0], '#4a3527')
    casement(q, court[1], trim, 2, 3)
    wall(low, pink, k, c, foot, [5.92, eaves])
    const over = (a: XY, b: XY) => grown([a, b], 0.34, true)
    const [b0, b1] = over(P.g2, n),
      [c0, c1] = over(c, P.g1)
    tiles.quad(tile, [...b0, eaves - 0.08], [...b1, eaves - 0.08], [...ridge[0], 5.95], [...ridge[1], 5.95])
    tiles.quad(tile, [...c0, eaves - 0.08], [...c1, eaves - 0.08], [...ridge[1], 5.95], [...ridge[0], 5.95])
    cap(tiles, shaded(tile, 0.08), [...ridge[0], 5.96], [...ridge[1], 5.96])
    hoop(tiles, shaded(tile, -0.3), [b0, b1], eaves - 0.15, [b0, b1], eaves - 0.08, true)
    hoop(tiles, shaded(tile, -0.3), [c0, c1], eaves - 0.15, [c0, c1], eaves - 0.08, true)
    // The pavilion: three square openings on the two street sides over one long sill.
    const square: XY[] = [[-160.15, 1518.1], [-162.75, 1515.3], [-160, 1512.45], [-157.25, 1515.3]]
    square.forEach((a, i) => {
      const b = square[(i + 1) % 4]
      const l = long(a, b),
        m = l / 2
      const street = i === 0 || i === 3
      const up = street ? [-1.05, 0, 1.05].map((d): Hole => ({ m: m + d, z: 4.75, wide: 0.82, high: 1.15 })) : i === 1 ? [{ m, z: 4.75, wide: 0.9, high: 1.15 }] : []
      const down: Hole[] = i === 0 ? [{ m, z: 0.35, wide: 1.2, high: 2.3, deep: 0.2 }] : i === 3 ? [{ m, z: 1.3, wide: 0.9, high: 1.5 }] : []
      const w = wall(low, pink, a, b, foot, 7.02, [...up, ...down])
      up.forEach((h) => casement(w, h, trim, 2, 2))
      if (street) sill(w, m - 1.6, m + 1.6, 4.75, trim, 0.13, 0.15)
      if (i === 0) french(w, down[0], trim)
      else down.forEach((h) => casement(w, h, trim, 2, 3))
      for (let d = 0; d < 8; d++) w.block(trim, (l * (d + 0.5)) / 8 - 0.05, (l * (d + 0.5)) / 8 + 0.05, 6.78, 6.95, 0.34)
    })
    hip(roofing, tile, trim, square, 7.02, 7.8)
  }

  // ---- What stands on the roofs, and the low rooms at the back.
  const upper = tools('rooftop')
  const stack = (x: number, y: number, size: number, base: number, to: number, turn: number) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const at = (u: number, v: number): XY => [x + u * c - v * s, y + u * s + v * c]
    const ring = (r: number): XY[] => [at(-r, -r), at(r, -r), at(r, r), at(-r, r)]
    upper.slab(pink, ring(size / 2), base, to - 0.42)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) upper.slab(pink, [at((u * size) / 2.4 - 0.07, (v * size) / 2.4 - 0.07), at((u * size) / 2.4 + 0.07, (v * size) / 2.4 - 0.07), at((u * size) / 2.4 + 0.07, (v * size) / 2.4 + 0.07), at((u * size) / 2.4 - 0.07, (v * size) / 2.4 + 0.07)], to - 0.42, to - 0.14)
    upper.slab('#c9b8a4', ring(size / 2 + 0.17), to - 0.14, to)
  }
  stack(-156.35, 1488.95, 1.05, roof, 16.3, 0.25)
  stack(-153.75, 1505.95, 1.05, roof, 12.45, 0.78)
  stack(-177.75, 1490.9, 0.8, roof, 12.9, 0.1)
  /** A group of panels leaning on a low frame: its foot from left to right, how deep, and how many. */
  const panels = (a: XY, b: XY, deepness: number, n: number) => {
    const s = new Side(upper, a, b)
    for (let i = 0; i < n; i++) {
      const [l, r] = [(s.long * i) / n + 0.03, (s.long * (i + 1)) / n - 0.03]
      upper.quad('#4a5459', s.at(l, roof + 0.18), s.at(r, roof + 0.18), s.at(r, roof + 0.62, -deepness), s.at(l, roof + 0.62, -deepness))
    }
    upper.quad('#9a9c98', s.at(0, roof, -deepness), s.at(s.long, roof, -deepness), s.at(s.long, roof + 0.62, -deepness), s.at(0, roof + 0.62, -deepness))
  }
  panels([-178.8, 1487.6], [-171.8, 1485.9], 1.9, 8)
  panels([-176.5, 1490.1], [-174, 1489.5], 2.2, 3)
  // The screened plant west of them: a lattice round the machines.
  const pen: XY[] = [[-179.35, 1498.2], [-179.75, 1491], [-177.1, 1490.8], [-176.8, 1498]]
  pen.forEach((a, i) => bars(new Side(upper, a, pen[(i + 1) % 4]), 0, long(a, pen[(i + 1) % 4]), roof + 0.05, roof + 1.15, 0, '#8d8f8a', 0.2))
  for (const [x, y] of [[-178.4, 1496.4], [-178.6, 1494.2], [-178.8, 1492]]) upper.box('#b6b9b4', x, y, roof + 0.1, 1, 0.9, 0.85)
  for (const [x, y] of [[-151, 1504.4], [-150, 1500], [-153.4, 1492.6], [-169, 1485.6]]) upper.rod('#d8d8d2', [x, y, roof], [x, y, roof + 0.55], 0.09, 0.09, 8)
  const annex: XY[] = [[-180.7, 1487.6], [-181.35, 1484.75], [-178.2, 1483.3], [-177.1, 1486.15]]
  annex.forEach((a, i) => wall(upper, pink, a, annex[(i + 1) % 4], foot, 2.95))
  level(upper, deck, annex, 2.95)
  hoop(upper, trim, grown(annex, 0.08), 2.8, grown(annex, 0.08), 2.96)
  court(tools('court'), tint)
}

/**
 * The court: lawn cut by flagstone walks that meet at the tiled fountain, the round patio, the
 * garden wall with its gate. Outlines from the County aerial of 2023, the fountain and its tiles
 * from the photograph of 2013, the gate from the one of 2006. Oak crowns hide the wall west of the
 * gate from above, so its line there is estimated.
 */
function court(t: Tools, { wall: pink, trim, tile }: Tint) {
  const stone = '#b7a99a',
    cement = '#a9a69d',
    turf = '#7f8d50'
  t.part.finish = { ...t.part.finish, [stone]: 'stone', [cement]: 'concrete', [turf]: 'grass', '#cbbfae': 'stone' }
  level(t, turf, [[-162.9, 1509.4], P.g1, P.e2, P.e1, east, west, P.c3, P.c2, P.c1, P.w2, [-171.2, 1509.6], [-176.9, 1510.8], [-176.6, 1513.6], [-170.6, 1518.4], [-167.5, 1519], [-164.5, 1517.2], [-162.75, 1515.3], [-160, 1512.45]], 0.03)
  // Paving a hand above the grass, each piece a little over the one before it.
  const strip = (color: string, line: XY[], wide: number, z: number) => {
    const [l, r] = [grown(line, -wide / 2, true), grown(line, wide / 2, true)]
    for (let i = 0; i + 1 < line.length; i++) t.quad(color, [...r[i], z], [...r[i + 1], z], [...l[i + 1], z], [...l[i], z])
    for (const edge of [l, r]) hoop(t, shaded(color, -0.18), edge, 0, edge, z, true)
  }
  strip(cement, [[-168.7, 1519.4], [-168.4, 1514], [-167.6, 1509], [-166.4, 1505.4], [-165.6, 1502.6]], 1.75, 0.08)
  strip(cement, [[-168.3, 1512.6], [-171, 1510.8], [-174, 1510.2]], 1.2, 0.075)
  strip(stone, [[-164.1, 1498.8], [-161.75, 1490.2]], 1.75, 0.082)
  strip(stone, [[-164.1, 1499.2], [-155.3, 1500.7]], 1.45, 0.084)
  strip(stone, [[-164.4, 1499], [-172.2, 1495.4]], 1.45, 0.086)
  const field: XY[] = [[-166.5, 1502.7], [-163.4, 1502.5], [-160.4, 1500.6], [-160.2, 1498.9], [-162, 1495.9], [-163.6, 1495.2], [-167.2, 1496.6], [-167.9, 1497.5], [-167.2, 1499.4], [-166.2, 1501.5]]
  level(t, stone, [...field].reverse(), 0.09)
  hoop(t, shaded(stone, -0.18), field, 0, field, 0.09)
  const round = (x: number, y: number, r: number, n: number, turn = 0): XY[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(turn + (i * 2 * Math.PI) / n), y + r * Math.sin(turn + (i * 2 * Math.PI) / n)])
  level(t, '#cbbfae', round(-166.85, 1493.35, 1.65, 24), 0.085)

  // The fountain: eight sides of patterned tile, blue on white, under a brown rim.
  const [fx, fy] = [-164.15, 1498.95]
  const basin = round(fx, fy, 1.38, 8, 0.13)
  const navy = '#26324f',
    ivory = '#d9d2bf',
    rust = '#6d4634'
  hoop(t, navy, basin, 0, basin, 0.92)
  basin.forEach((a, i) => {
    const s = new Side(t, a, basin[(i + 1) % 8])
    const n = 3,
      each = s.long / n
    for (let k = 0; k < n; k++)
      for (const z of [0.12, 0.5]) {
        const m = each * (k + 0.5)
        const spoke = (r: number, turn: number) => s.at(m + r * Math.cos(turn), z + 0.17 + r * Math.sin(turn), 0.012)
        for (let q = 0; q < 8; q++) t.quad(q % 2 ? ivory : '#7f93b4', s.at(m, z + 0.17, 0.012), spoke(0.14, (q * Math.PI) / 4), spoke(0.16, ((q + 0.5) * Math.PI) / 4), spoke(0.14, ((q + 1) * Math.PI) / 4))
      }
    s.block(rust, 0, s.long, 0.02, 0.09, 0.02)
  })
  hoop(t, rust, grown(basin, 0.05), 0.92, grown(basin, 0.05), 1)
  hoop(t, rust, grown(basin, 0.05), 1, grown(basin, -0.24), 1)
  hoop(t, navy, grown(basin, -0.24), 1, grown(basin, -0.24), 0.6)
  t.part.finish['#4f8f8c'] = 'pool'
  level(t, '#4f8f8c', grown(basin, -0.23), 0.84)
  const tan = '#b89a78'
  const turned: [z: number, r: number][] = [[0.8, 0.34], [1.02, 0.36], [1.1, 0.2], [1.5, 0.15], [1.62, 0.24], [1.72, 0.62], [1.84, 0.7], [1.86, 0.62], [1.8, 0.2], [2.1, 0.1], [2.2, 0.13], [2.3, 0.36], [2.38, 0.38], [2.39, 0.3], [2.36, 0.08], [2.55, 0.06], [2.66, 0.09], [2.74, 0.02]]
  for (let i = 0; i + 1 < turned.length; i++) hoop(t, tan, round(fx, fy, turned[i][1], 14), turned[i][0], round(fx, fy, turned[i + 1][1], 14), turned[i + 1][0])
  level(t, '#6fa3a0', round(fx, fy, 0.6, 14), 1.85)

  // Garden furniture on the patio, and the white iron chair in front of the fountain.
  const chair = (x: number, y: number, turn: number, color: string) => {
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const at = (u: number, v: number, z: number): V => [x + u * c - v * n, y + u * n + v * c, z]
    t.quad(color, at(-0.24, -0.24, 0.52), at(0.24, -0.24, 0.52), at(0.24, 0.24, 0.52), at(-0.24, 0.24, 0.52))
    t.quad(color, at(-0.24, 0.24, 0.52), at(0.24, 0.24, 0.52), at(0.24, 0.32, 0.98), at(-0.24, 0.32, 0.98))
    for (const [u, v] of [[-0.21, -0.21], [0.21, -0.21], [0.21, 0.21], [-0.21, 0.21]]) t.rod(color, at(u, v, 0.08), at(u, v, 0.52), 0.018, 0.018, 4)
  }
  t.rod('#8b4034', [-166.85, 1493.35, 0.76], [-166.85, 1493.35, 0.8], 0.5, 0.5, 14)
  t.rod('#3d3a36', [-166.85, 1493.35, 0.08], [-166.85, 1493.35, 0.78], 0.04, 0.04, 6)
  ;['#a83227', '#a83227', '#c98d84', '#2f3233'].forEach((c, i) => chair(-166.85 + 0.95 * Math.cos(i * 1.57 + 0.5), 1493.35 + 0.95 * Math.sin(i * 1.57 + 0.5), i * 1.57 + 0.5 - Math.PI / 2, c))
  chair(-164.6, 1500.7, 0.2, '#f1efe8')

  // Outside the gate, the dark red round let into the gray paving, and the six bins at the head of the shell lot behind.
  t.part.finish = { ...t.part.finish, '#7d3a33': 'paver', '#a8a499': 'paver' }
  level(t, '#a8a499', round(-171.4, 1523.6, 1.32, 28), 0.125)
  level(t, '#7d3a33', round(-171.4, 1523.6, 1.12, 28), 0.13)
  for (let i = 0; i < 6; i++) {
    const [x, y, c] = [-176.7 + i * 1.12, 1481 + i * -0.06, i < 3 ? '#2f4a86' : '#3c7a4a']
    t.box(c, x, y, 0.12, 0.62, 0.7, 0.92)
    t.box(shaded(c, -0.22), x, y, 1.04, 0.68, 0.78, 0.08)
  }

  // The garden wall under its row of tiles, from the corner pavilion round to the gate, and on to the west block.
  const pier: XY[] = [[-167.55, 1519.1], [-170.1, 1518.75]]
  const garden = (line: XY[], high: number) => {
    const [l, r] = [grown(line, -0.13, true), grown(line, 0.13, true)]
    hoop(t, pink, r, -0.3, r, high, true)
    hoop(t, pink, l, -0.3, l, high, true)
    for (let i = 0; i + 1 < line.length; i++) cap(t, tile, [...line[i], high], [...line[i + 1], high], 0.19)
  }
  garden([[-162.9, 1515.6], [-164.5, 1517.25], [-166, 1518.45], pier[0]], 1.35)
  garden([pier[1], [-173.4, 1517.2], [-176.4, 1514.2], [-177, 1509.5]], 1.35)
  for (const [x, y] of pier) {
    t.slab(pink, round(x, y, 0.36, 4, 0.9), -0.3, 2.1)
    t.slab(trim, round(x, y, 0.46, 4, 0.9), 2.1, 2.24)
  }
  // The two leaves of the white iron gate stand open: plain bars above, scrolls below.
  for (const [[x, y], to] of [[pier[0], [-167.3, 1517.6]], [pier[1], [-170.2, 1517.2]]] as [XY, XY][]) {
    const s = new Side(t, [x, y - 0.3], to)
    bars(s, 0.05, s.long, 0.1, 2.1, 0, '#f3f1ea', 0.14)
    s.pane('#f3f1ea', 0.05, s.long, 1.12, 1.17, 0.003)
  }
}

/** What grows in the court, from the two photographs: shrubs along the walls, bird of paradise by the bays, broad leaves by the gate. */
export const courtPlants: Plant[] = (
  [
    [-156.4, -1500.2, 0.55, 0.7], [-156.3, -1498.6, 0.6, 0.8], [-156.4, -1497, 0.45, 0.6], [-156.9, -1494.2, 0.8, 1.5], [-157.6, -1493.1, 0.7, 1.2],
    [-159.3, -1491.9, 0.4, 0.45], [-160, -1491.75, 0.4, 0.4], [-163.2, -1491, 0.45, 0.55], [-164.1, -1490.8, 0.55, 0.7], [-166.4, -1490.6, 0.6, 0.9], [-168, -1491.4, 0.7, 1],
    [-170.2, -1494, 0.6, 0.8], [-171.1, -1497.8, 0.8, 1.1], [-171, -1500.4, 0.7, 0.9], [-170.4, -1503.5, 0.9, 1.3], [-169.9, -1506.4, 1, 1.5],
    [-164.6, -1509.4, 1.1, 1.8], [-165.7, -1511.2, 1.2, 2.1], [-164.9, -1513.4, 1, 1.6], [-170.4, -1513.2, 0.9, 1.1], [-171.6, -1515.2, 1, 1.3], [-161.2, -1505.8, 0.7, 0.9], [-159.6, -1504.6, 0.6, 0.8],
  ] as const
).map(([x, z, size, tall], i) => ({ kind: 'shrub', x, z, size, tall, turn: i * 1.9, tone: (i * 0.37) % 1 }))

/**
 * The cars at the curb of the side street and one on the forecourt, as the aerial of winter
 * 2022 to 2023 saw them, in the figures of the cars in the drives (content/grounds.ts).
 */
export const kerbside = [
  [-1829, -15142, 11, 0, 76], [-1844, -15067, 11, 2, 4], [-1857, -14999, 11, 1, 9], [-1866, -14944, 11, 1, 12], [-1876, -14897, 11, 0, 50], [-1889, -14839, 12, 0, 2],
  [-1745, -15181, 4, 0, 62],
].flat()
