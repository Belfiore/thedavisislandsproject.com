import { Tools, type Model, type Provenance, circle, dark, curb } from './parts'
import { present } from '../../content/village'
import { surveyed } from '../../content/streetscape'
import { furnished } from './looks'
import { lighting, planting } from './props'
import { surface } from './ground'
import { furniture as surveyedFurniture } from './furniture'
import { type V, street, length } from './route'

export function inside(east: number, south: number) {
  const [s, d] = street(east, south)
  return s > -8 && s < length + 8 && Math.abs(d) < 18
}
const yellow = '#edb633',
  paint = '#faf7e9',
  iron = '#394344'
export const crossings = [0, 174.2, length]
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
function junction(t: Tools, s: number) {
  const terra = ['#ad6954', '#a86150', '#b1715b', '#ae715c']
  t.box('#905e50', s, 0, -0.031, 17.55, 17.8, 0.05)
  for (let i = -28; i < 28; i++)
    t.line(terra[(i + 28) % 4], s + i * 0.311, -8.75, s + i * 0.311, 8.75, 0.304, 0.021)
  for (const side of [-1, 1]) {
    for (const p of [4.7, 8.34]) {
      t.line(paint, s + side * p, -5.1, s + side * p, 5.1, 0.15, 0.036)
      t.line(paint, s - 4.78, side * p, s + 4.78, side * p, 0.15, 0.035)
    }
    t.line(paint, s + side * 10.6, 0, s + side * 10.6, side * 4.2, 0.36, 0.036)
    for (const dir of [-1, 1]) {
      const xy = ([u, v]: number[]) => [s + dir * u, side * v]
      t.slab(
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
      )
      t.slab(
        '#7a874e',
        [
          [9, 6],
          [13.5, 6],
          [15, 6.45],
          [17.6, 10.3],
          [17.6, 11.35],
          [8.8, 11.35],
        ].map(xy),
        0.159,
        0.202,
      )
      t.box('#ad5134', s + dir * 6.7, side * 5.86, 0.16, 1.6, 0.6, 0.017)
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
  t.rod(dark, [s, d, 0.13], [s, d, 5.44], 0.084, 0.052, 10)
  t.rod(iron, [s, d, 0.16], [s, d, 0.75], 0.19, 0.1, 10)
  const arm = (i: number): V => [s, d - Math.sign(d) * i * 0.18, 5.1 + 0.29 * Math.sin(i * 0.43)]
  for (let j = 0; j < 7; j++) t.rod(dark, arm(j), arm(j + 1), 0.032)
  const v = arm(7)[1]
  t.rod(dark, [s, v, 4.7], [s, v, 5.13], 0.13, 0.043)
  t.rod(dark, [s, v, 4.58], [s, v, 4.81], 0.34, 0.095, 16)
  t.rod('#e7d6a6', [s, v, 4.54], [s, v, 4.59], 0.19, 0.285, 16)
}
function stop(t: Tools, s: number, side: number) {
  const x = s + side * 11.6,
    y = side * 5.42
  t.rod(iron, [x, y, 0.14], [x, y, 2.84], 0.049)
  const pt = (i: number, r: number, p: number): V => [
    x + side * p,
    y + r * Math.cos(circle(i + 0.5, 8)),
    2.56 + r * Math.sin(circle(i + 0.5, 8)),
  ]
  for (let i = 0; i < 8; i++) {
    t.quad(paint, pt(i, 0.48, 0.061), pt(i + 1, 0.48, 0.061), [x + side * 0.061, y, 2.56])
    t.quad('#b4392b', pt(i, 0.446, 0.065), pt(i + 1, 0.446, 0.065), [x + side * 0.065, y, 2.56])
  }
  // Lettering corners go through the same street-to-scene mapping as every face.
  const corner = (u: number, h: number): V => t.point(x + side * 0.081, y + side * u, h)
  t.part.signs.push({
    text: 'STOP',
    color: paint,
    corners: [corner(-0.337, 2.46), corner(0.337, 2.46), corner(0.337, 2.66), corner(-0.337, 2.66)],
  })
}

function palm(t: Tools, x: number, d: number, h: number) {
  t.rod('#887358', [x, d, 0.15], [x, d, h], 0.23, 0.135, 11)
  for (let i = 0; i < 19; i++) {
    const a = i * 2.39996,
      span = 2.2 + 0.9 * Math.cos(i * 2),
      sway = 0.9 + (1.8 * i) / 19
    const pt = (u: number, w = 0, b = 0): V => [
      x + Math.cos(a) * u * span + w * Math.sin(a),
      d + Math.sin(a) * span * u - w * Math.cos(a),
      h + u * (sway - 3.4 * u) + b,
    ]
    for (let j = 0; j < 9; j++) {
      const u = j / 9,
        v = (j + 1) / 9,
        c = ['#657530', '#536b37', '#718541', '#889744'][i % 4]
      for (const k of [-1, 1])
        t.quad(
          c,
          pt(u),
          pt(v),
          pt(v + 0.04, k * 0.31 * Math.sin(v * Math.PI), -0.17),
          pt(u + 0.07, k * 0.31 * Math.sin(u * Math.PI), -0.13),
        )
    }
  }
}
function oak(t: Tools, x: number, d: number, r: number) {
  // Branch fans and dappled leaf sprays. Stable positions keep desktop and Blender aligned.
  let seed = 1 + Math.round(x * 267)
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  t.rod('#665644', [x, d, 0], [x + 0.24, d, 3.53], r * 0.077, r * 0.045, 11)
  for (let j = 0; j < 13; j++) {
    const angle = j * 2.4 + x,
      radius = r * (0.21 + 0.6 * rand())
    const u = x + Math.cos(angle) * radius,
      v = d + Math.sin(angle) * radius,
      h = 5.6 + (1 - radius / r) * 2.8 + rand() * 1.3
    const fork: V = [x + 0.24 + (u - x) * 0.53, d + (v - d) * 0.46, 3.45 + rand() * 0.92]
    t.rod('#645441', [x + 0.21, d, 2.5 + rand() * 0.72], fork, r * 0.035, 0.084, 7)
    for (let k = 0; k < 4; k++) {
      const a = angle + k * 1.57
      const X = u + r * 0.21 * Math.cos(a),
        Y = v + r * 0.21 * Math.sin(a),
        H = h + rand() * 1.7 - 0.98
      const bough: V = [X, Y, H]
      t.rod('#695b46', fork, bough, 0.087, 0.022, 5)
      const spread = r * (0.24 + 0.13 * rand())
      // Dense leaf sprays, as in the first street study. The whole street stays under the triangle budget.
      for (let i = 0; i < 57; i++) {
        const az = rand() * 6.283,
          dip = rand() * 2 - 1,
          rad = spread * Math.sqrt(1 - dip * dip) * Math.sqrt(rand())
        const l = X + rad * Math.cos(az),
          m = Y + rad * Math.sin(az),
          n = H + dip * spread * 0.82
        const size = spread * (0.12 + 0.17 * rand()),
          tilt = rand() * 6.283
        const c = ['#334830', '#3d5932', '#4c6935', '#607b3c', '#6f8b43', '#80954b'][
          Math.floor((dip + 1) * 1.65 + rand() * 2.6)
        ]
        const pt = (q: number, z: number): V => [
          l + size * Math.cos(q + tilt),
          m + size * Math.sin(q + tilt),
          n + size * z,
        ]
        t.quad(c, pt(0, -0.29), pt(1.57, 0.5), pt(3.14, 0.44), pt(4.71, -0.42))
      }
    }
  }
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
  if (today) sidewalk.part.from = first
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
    for (const [a, b] of k < 0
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
  for (const s of crossings) {
    const crossing = road.group('Brick crossing • ' + Math.round(s) + ' m')
    if (today) crossing.part.from = { ...first, basis: 'Brick paving and corner kerbs read by eye from the dated views. The 2025 lidar shows a crossing at this station.' }
    junction(crossing, s)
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
    oak(trees, s, d, r)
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
    palm(trees, s, d, h)
}
