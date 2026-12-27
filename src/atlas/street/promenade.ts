import { Tools, type Model, type Provenance, circle, dark, curb } from './parts'
import { present } from '../../content/village'
import { surveyed } from '../../content/streetscape'
import { furnished } from './looks'
import { broadleaf, lantern, lighting, palmCrown, planting } from './props'
import { markings, surface } from './ground'
import { furniture as surveyedFurniture } from './furniture'
import { type V, street, length, crossings } from './route'

export function inside(east: number, south: number) {
  const [s, d] = street(east, south)
  return s > -8 && s < length + 8 && Math.abs(d) < 18
}
const yellow = '#edb633',
  paint = '#faf7e9',
  iron = '#394344'
export { crossings }
// Side, north and south extents and estimated count. Runs break at curb cuts.
export const parking = [
  [1, 18, 83, 18],
  [1, 93, 152, 17],
  [-1, 41, 61, 5],
  [-1, 93, 151, 16],
  [-1, 204, 254, 15],
  [1, 222, 236, 3],
  [1, 245, 261, 4],
  [1, 280, 298, 4],
  [-1, 279, 293, 3],
  [-1, 306, 328, 5],
]
/** A ring moved inward by `by` metres, corner by corner. */
function inset(ring: number[][], by: number) {
  const n = ring.length
  // Which way round the ring runs decides which side is inward.
  const turn = Math.sign(ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * p[1], 0)) || 1
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n],
      c = ring[(i + 1) % n]
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1,
      l2 = Math.hypot(c[0] - p[0], c[1] - p[1]) || 1
    const mx = -(p[1] - a[1]) / l1 - (c[1] - p[1]) / l2,
      my = (p[0] - a[0]) / l1 + (c[0] - p[0]) / l2
    const k = Math.max(mx * mx + my * my, 0.8)
    return [p[0] + ((mx * 2) / k) * by * turn, p[1] + ((my * 2) / k) * by * turn]
  })
}
/** A low rounded shrub. */
function mound(t: Tools, x: number, y: number, z: number, r: number, h: number, paint: string, top: string) {
  t.rod(paint, [x, y, z], [x, y, z + h * 0.55], r * 0.92, r, 7)
  t.rod(top, [x, y, z + h * 0.55], [x, y, z + h], r, r * 0.36, 7)
}
/**
 * One brick crossing: the paver field with its concrete edging, the crosswalk lines, and at each
 * corner the kerb, a raised planting bed and the warning pad of the ramp. `bars` says whether the
 * stop bar read by eye is drawn on one approach; today the lidar's own bar takes its place.
 */
function junction(road: Tools, s: number, from: Provenance | undefined, bars: (side: number) => boolean) {
  const name = Math.round(s) + ' m'
  const field = road.group('Brick crossing • ' + name)
  field.part.lay = 'pavers'
  const edge = road.group('Crossing kerbs and beds • ' + name)
  const lines = road.group('Crossing lines • ' + name)
  lines.part.lay = 'paint'
  if (from) {
    field.part.from = from
    lines.part.from = { ...from, basis: 'Crosswalk lines read by eye from the dated views.' }
    edge.part.from = { ...from, basis: 'Corner kerbs, planting beds and ramps read by eye from the dated views. The shrubs in the beds are illustrative.' }
  }
  // Pavers inside a concrete band 28 cm wide. The two never overlap, so neither hides the other.
  const long = 17.55,
    wide = 17.8,
    band = 0.28,
    top = 0.02
  // Today's is the tone of the aerial of 2023, a worn gray-brown. Earlier years keep the red they were drawn in.
  field.box(from ? '#ab9080' : '#a9634f', s, 0, -0.031, long - band * 2, wide - band * 2, top + 0.031)
  for (const k of [-1, 1]) {
    edge.box('#cbc4b6', s + k * (long / 2 - band / 2), 0, -0.031, band, wide, top + 0.031)
    edge.box('#cbc4b6', s, k * (wide / 2 - band / 2), -0.031, long - band * 2, band, top + 0.031)
  }
  for (const side of [-1, 1]) {
    for (const p of [4.7, 8.34]) {
      lines.line(paint, s + side * p, -5.1, s + side * p, 5.1, 0.2, top + 0.005)
      lines.line(paint, s - 4.78, side * p, s + 4.78, side * p, 0.2, top + 0.006)
    }
    if (bars(side)) lines.line(paint, s + side * 10.6, side * 0.3, s + side * 10.6, side * 4.2, 0.4, 0.005)
    for (const dir of [-1, 1]) {
      const xy = ([u, v]: number[]) => [s + dir * u, side * v]
      edge.slab(
        curb,
        [
          [4.9, 9.7],
          [5.28, 7.3],
          [6.17, 6],
          [7.38, 5.26],
          [9.5, 4.94],
          [13.6, 4.94],
          [15.8, 5.46],
          [18.1, 9.4],
          [20.1, 10.45],
          [20.1, 15.3],
          [4.9, 15.3],
        ].map(xy),
        0.02,
        0.158,
        '#c8c2b6',
      )
      // The bed: a low wall round a floor of mulch, planted.
      const bed = [
        [9, 6],
        [13.5, 6],
        [15, 6.45],
        [17.6, 10.3],
        [17.6, 11.35],
        [8.8, 11.35],
      ].map(xy)
      const within = inset(bed, 0.16)
      const rim = 0.33,
        soil = 0.27
      for (let i = 0; i < bed.length; i++) {
        const j = (i + 1) % bed.length
        const at = (p: number[], z: number): V => [p[0], p[1], z]
        edge.quad('#d6d0c2', at(bed[i], 0.158), at(bed[j], 0.158), at(bed[j], rim), at(bed[i], rim))
        edge.quad('#e0dacc', at(bed[i], rim), at(bed[j], rim), at(within[j], rim), at(within[i], rim))
        edge.quad('#cfc9bb', at(within[j], soil), at(within[i], soil), at(within[i], rim), at(within[j], rim))
      }
      edge.slab('#d6d0c2', within, soil - 0.04, soil, '#5e4c3a')
      // Shrubs at fixed places along the bed, so every visit and the Blender scene show the same.
      const greens = ['#4a6534', '#587540', '#3f5a31', '#6a8446']
      for (let i = 0; i < 7; i++) {
        const u = 9.9 + i * 1.08 + ((i * 7) % 3) * 0.12,
          v = 7.1 + ((i * 5) % 4) * 0.62 + Math.max(0, u - 14.2) * 1.05
        const size = 0.42 + ((i * 3) % 5) * 0.07
        const [x, y] = xy([u, Math.min(v, 10.75)])
        mound(edge, x, y, soil, size, size * 1.25, greens[i % 4], greens[(i + 1) % 4])
      }
      // The ramp's warning pad.
      edge.box('#ad5134', s + dir * 6.7, side * 5.86, 0.16, 1.6, 0.6, 0.017)
      edge.box('#9b472e', s + dir * 6.7, side * 5.86, 0.16, 1.68, 0.68, 0.012)
    }
  }
}
function rack(t: Tools, s: number, d: number) {
  for (let i = 0; i < 6; i++) {
    const x = s + i * 0.88
    for (const side of [-1, 1])
      t.rod(iron, [x, d + side * 0.39, 0.156], [x, d + side * 0.39, 0.75], 0.037)
    const p = (j: number): V => [
      x,
      d + 0.39 * Math.cos((j * Math.PI) / 10),
      0.75 + 0.39 * Math.sin((j * Math.PI) / 10),
    ]
    for (let j = 0; j < 10; j++) t.rod(iron, p(j), p(j + 1), 0.038, 0.038, 6)
  }
}
function light(t: Tools, s: number, d: number) {
  lantern(t, s, d, 5.44, dark, -Math.sign(d))
}
/** A stop sign on a square post: a red octagon in a white border, plain metal behind. */
function stop(t: Tools, s: number, side: number) {
  const x = s + side * 11.6,
    y = side * 5.42,
    steel = '#8a8d8e'
  t.box(steel, x, y, 0.14, 0.055, 0.055, 2.94)
  t.box('#70747a', x, y, 0.14, 0.12, 0.12, 0.04)
  const pt = (i: number, r: number, p: number): V => [
    x + side * p,
    y + r * Math.cos(circle(i + 0.5, 8)),
    2.56 + r * Math.sin(circle(i + 0.5, 8)),
  ]
  for (let i = 0; i < 8; i++) {
    // The back, the edge, the white border and the red face. Border and face share one plane and never overlap.
    t.quad('#b4b7b6', pt(i + 1, 0.48, 0.034), pt(i, 0.48, 0.034), [x + side * 0.034, y, 2.56])
    t.quad('#b4b7b6', pt(i, 0.48, 0.034), pt(i + 1, 0.48, 0.034), pt(i + 1, 0.48, 0.046), pt(i, 0.48, 0.046))
    t.quad(paint, pt(i, 0.48, 0.046), pt(i + 1, 0.48, 0.046), pt(i + 1, 0.44, 0.046), pt(i, 0.44, 0.046))
    t.quad('#b4392b', pt(i, 0.44, 0.046), pt(i + 1, 0.44, 0.046), [x + side * 0.046, y, 2.56])
  }
  // Lettering corners go through the same street-to-scene mapping as every face.
  const corner = (u: number, h: number): V => t.point(x + side * 0.066, y + side * u, h)
  t.part.signs.push({
    text: 'STOP',
    color: paint,
    corners: [corner(-0.337, 2.46), corner(0.337, 2.46), corner(0.337, 2.66), corner(-0.337, 2.66)],
  })
}

/**
 * The lots that open on the walk between the shops today, as far back as the walk is drawn, and the lines painted on them.
 * Read from the County's aerial of winter 2022/23. The lots of 304 and 311 are pale concrete like the walk, so nothing is laid there.
 */
function lots(t: Tools) {
  t.part.from = { source: 'Hillsborough County aerial photograph of 2023', date: '2022-12', confidence: 'estimated', basis: 'Edges, tones and lines of the lots read by eye from the photograph. What lies under trees is drawn on from what shows beside them.' }
  const lay = (color: string, ring: number[][]) => t.slab(color, ring, 0.148, 0.167)
  const stroke = (x0: number, y0: number, x1: number, y1: number, wide = 0.105) => t.line(paint, x0, y0, x1, y1, wide, 0.171)
  // Beside 202: new black asphalt, a row of bays along the walk and one at the back.
  lay('#5b5a59', [[12, -28.7], [40, -28.7], [40, -15.6], [12, -15.6]])
  for (const s of [14.7, 17.7, 21.4, 25.9]) stroke(s, -15.7, s, -19.2)
  stroke(14.7, -19.2, 25.9, -19.2)
  for (const s of [26.6, 29.6, 31.1, 34.6, 37.3]) stroke(s, -23.8, s, -27.7)
  // Before 220: old gray asphalt. The tables of the patio stand on the last of its bays.
  lay('#8a867e', [[63.2, -27.3], [92.9, -27.3], [92.9, -15.6], [63.2, -15.6]])
  for (let i = 0; i < 9; i++) stroke(65.9 + i * 2.68, -19.2, 65.9 + i * 2.68, -24.7)
  for (let i = 0; i < 7; i++) stroke(69.05 + i * 2.68, -23.95, 70.85 + i * 2.68, -23.95, 0.17)
  // Between 201 and 209, with slanting bays on its south side.
  lay('#98948a', [[28, 15], [34.5, 15], [39.8, 19.2], [39.8, 28.7], [23.3, 28.7], [23.3, 19.2]])
  for (let i = 0; i < 3; i++) stroke(34.5, 18.7 + i * 3.3, 38.8, 22 + i * 3.3)
  // The lanes of 337 and the lot south of it.
  lay('#938f86', [[260, 15], [274, 15], [274, 21.5], [264.3, 21.5], [264.3, 28.7], [246.4, 28.7], [246.4, 27], [256, 21]])
  lay('#a39d91', [[309.4, 15], [331, 15], [331, 28.7], [303.6, 28.7], [303.6, 19.4], [309.4, 19.4]])
  for (const d of [23.4, 25.9, 28.5]) stroke(303.8, d, 309, d)
}
/**
 * The roadway and, from the first dated view of the present layout, its markings and furniture.
 * Earlier years show the carriageway and pavements alone: their layout then is not recorded.
 */
export function promenade(model: Model, year = present) {
  const road = new Tools(model, 'Boulevard • pavement')
  road.box('#716f6d', length / 2, 0, -0.09, length + 19, 21.2, 0.09)
  if (!furnished(year)) {
    const plain = road.group('Pavements • layout not recorded')
    for (const k of [-1, 1]) plain.box('#c8c2b6', length / 2, k * 19.6, 0, length + 19, 18.2, 0.15)
    return
  }
  // Today's street is drawn from measurements. Earlier furnished years keep the layout read by
  // eye from the dated views, which is approximate and is never mixed with the survey.
  const today = surveyed(year)
  const first: Provenance = { source: 'First street study, from dated street views', date: '2022 to 2025', confidence: 'interpreted', basis: 'Read by eye from the dated views; not measured.' }
  if (today) {
    road.part.from = { source: 'USGS 3DEP lidar 2025', date: '2025', confidence: 'estimated', basis: 'The carriageway between the gutter lines the lidar shows.' }
    surface(road)
  } else {
    const strip = road.group('Lane paint and parking')
    for (const [a, b] of [
      [9.1, 164.4],
      [183.9, length - 9.2],
    ])
      for (const k of [-1, 1]) {
        strip.line(yellow, a, 0.124 * k, b, 0.124 * k, 0.102)
        strip.line(paint, a, 3.74 * k, b, 3.74 * k, 0.12)
      }
    for (const [side, a, b, count] of parking) {
      for (let i = 0; i <= count; i++) {
        const x = a + 2 + ((b - a - 4) * i) / count
        strip.line(paint, x + side * 1.86, side * 5.04, x - side * 1.86, side * 10.15, 0.11)
      }
    }
    for (const [k, start, end] of [
      [-1, 185, 201],
      [1, 186, 196],
      [1, 216, 222],
      [-1, 256, 263],
      [1, 264, 276],
      [-1, 151.4, 156.9],
    ]) {
      for (let s = start; s < end; s += 2.2)
        strip.line(paint, s, 3.8 * k, s - k * 2.4, k * 7.86, 0.21)
    }
    for (let s = 187; s < 199; s += 2.8) strip.rod('#dfaf3f', [s, -5.57, 0.02], [s, -5.57, 1], 0.046)
  }
  const sidewalk = road.group(today ? 'Driveways' : 'Curb, sidewalk and driveways')
  if (today) lots(sidewalk)
  for (const k of [-1, 1]) {
    if (!today)
      for (const [a, b] of [
        [9.5, 164.6],
        [183.9, 337.1],
      ]) {
        sidewalk.box('#c8c2b6', (a + b) / 2, k * 19.6, 0, b - a, 18.2, 0.15)
        sidewalk.box(curb, (a + b) / 2, k * 10.51, 0, b - a, 0.29, 0.166)
        for (let s = a; s < b; s += 2.22)
          sidewalk.line('#a39f95', s, k * 10.7, s, k * 27, 0.016, 0.155)
        sidewalk.line('#ada79a', a, k * 13, b, k * 13, 0.02, 0.157)
      }
    for (const [a, b] of today
      ? []
      : k < 0
      ? [
          [18, 39],
          [63, 91],
          [199, 204],
          [263, 302],
        ]
      : [
          [25, 39],
          [196, 203],
          [213, 219],
          [238, 243],
          [301, 327],
        ]) {
      sidewalk.box('#88847e', (a + b) / 2, k * 19.5, 0.148, b - a, 18.33, 0.019)
      for (let s = a + 1; s < b - 1; s += 2.85)
        sidewalk.line(paint, s, k * 20.7, s, k * 25.75, 0.105, 0.171)
    }
  }
  const furniture = road.group('Racks, lamps and signs')
  if (today) furniture.part.from = first
  // Today the lidar's own stop bars are drawn. One read by eye stands only where the lidar shows none.
  const measured = today ? markings().marks.filter((m) => m.kind === 'stop') : []
  for (const s of crossings) {
    junction(
      road,
      s,
      today ? { ...first, basis: 'Brick paving read by eye from the dated views. The 2025 lidar shows a crossing at this station.' } : undefined,
      (side) => s + side * 10 > 0 && s + side * 10 < length && !measured.some((m) => Math.sign(m.b[1]) === side && Math.abs(m.a[0] - s - side * 10.6) < 8),
    )
    for (const k of [-1, 1]) if (s + k * 10 > 0 && s + k * 10 < length) stop(furniture, s, k)
  }
  rack(furniture, 155, 8.25)
  rack(furniture, 11, 9.3)
  if (today) {
    // Today's street: every tree, pole and piece of furniture stands where the street survey puts it.
    lighting(model)
    planting(model)
    surveyedFurniture(model)
    return
  }
  // Before the survey year the planting and lamps are those of the first street study, read by
  // eye from the dated views. They are approximate and are never mixed with the survey.
  for (const s of [18, 39, 65, 97, 124, 149, 193, 222, 258, 287, 326])
    for (const k of [-1, 1]) light(furniture, s + k * 2.7, 11.17 * k)
  const trees = road.group('Street planting')
  for (const [s, d, r] of [
    [11, 8, 5.6],
    [15, -9, 4.6],
    [34, 12, 5],
    [53, -11, 4.65],
    [86, 12, 3.83],
    [111, 11.42, 3.27],
    [115, -12, 3.75],
    [134.4, -11.23, 4.16],
    [147, 11.4, 4.81],
    [162, 9.3, 4.6],
    [188, 8, 4.4],
    [193, -11.45, 4.2],
    [214, 11.7, 4.2],
    [237, -12, 4.26],
    [247, 12, 4.66],
    [270, -13, 4.6],
    [300, 12, 4.45],
    [335, 8, 4],
  ])
    broadleaf(trees, r, 64, r > 4.3, s, d, 0.15, 1 + Math.round(s * 267))
  for (const [s, d, h] of [
    [12, -7, 6],
    [24, -26, 6.7],
    [30, -26, 5.5],
    [36, -26, 6.23],
    [40.5, 15.6, 5.12],
    [80, -13.2, 10],
    [96, 11.8, 5],
    [153, -12, 5.9],
    [188, -8, 7.1],
    [202, 14.2, 9],
    [231, -15.7, 4],
    [275, -12.9, 8.3],
    [304, -16, 5.6],
    [331, -13.2, 6.2],
  ])
    palmCrown(trees, h, s, d, 0.15, 977 + Math.round(s * 31))
}
