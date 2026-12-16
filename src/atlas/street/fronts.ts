import { type Building, local } from '../geo'
import { street, world, type V } from './route'
import { Tools, type Model, dark, chalk, glass, bronze } from './parts'

import { fronts } from './elevations'
const sand = '#e3cda2',
  stone = '#ded6c7',
  iron = '#43484d',
  buff = '#eaca85',
  tile = '#af5839',
  slate = '#506172'

// A storefront frame reads left to right from the pavement. Depth increases toward the viewer.
function frame(
  model: Model,
  id: number,
  s: number,
  side: number,
  d: number,
  part = 'Street elevation',
) {
  return new Tools(model, part, id, (x, y, z) => world(s + side * x, side * (d - y), z + 0.16))
}
function windowBay(
  t: Tools,
  x: number,
  w: number,
  base = 0.36,
  h = 2.25,
  y = 0.32,
  n = 4,
  trim = dark,
) {
  t.box(trim, x, y, base, w, 0.13, h)
  const step = (w - 0.09) / n
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * step
    t.box(i % 2 ? glass : '#354d53', u, y + 0.071, base + 0.075, step - 0.055, 0.024, h - 0.15)
    if (h > 1.7) {
      t.box('#537075', u, y + 0.087, base + h * 0.76, step - 0.064, 0.01, h * 0.15)
      t.box(trim, u, y + 0.098, base + h * 0.75, step - 0.055, 0.028, 0.035)
    }
  }
  t.box('#b7aea0', x, y + 0.01, base - 0.05, w + 0.11, 0.28, 0.07)
}
function door(t: Tools, x: number, y = 0.31, wood = false) {
  const trim = wood ? '#ad713f' : dark
  t.box('#423a30', x, y, 0, 1.24, 0.12, 2.48)
  t.box(trim, x, y + 0.065, 0.025, 1.14, 0.075, 2.38)
  t.box(glass, x, y + 0.11, wood ? 1.04 : 0.16, 0.94, 0.024, wood ? 1.21 : 2.1)
  if (wood) {
    for (let i = -5; i <= 5; i++)
      t.box(i % 2 ? '#bf8851' : '#b97a47', x + i * 0.081, y + 0.116, 0.15, 0.076, 0.02, 0.79)
    t.box('#cc975d', x, y + 0.13, 0.95, 0.96, 0.035, 0.045)
  }
  t.rod(dark, [x - 0.45, y + 0.2, 0.88], [x - 0.45, y + 0.2, 1.38], 0.024)
  for (const z of [0.88, 1.38]) t.rod(dark, [x - 0.45, y + 0.12, z], [x - 0.45, y + 0.21, z], 0.02)
}
function canopy(
  t: Tools,
  x: number,
  w: number,
  paint: string,
  rise = 0.75,
  depth = 1.65,
  y = 0.3,
  h = 2.83,
) {
  const l = x - w / 2,
    r = x + w / 2
  t.quad(paint, [l, y, h + rise], [r, y, h + rise], [r, y + depth, h], [l, y + depth, h])
  t.box(paint, x, y + depth, h - 0.18, w, 0.08, 0.19)
  for (const u of [l, r]) t.quad(paint, [u, y, h], [u, y, h + rise], [u, y + depth, h])
  for (let i = l + 0.04; i < r; i += 0.52)
    t.rod(paint, [i, y, h + rise], [i, y + depth, h], 0.017, 0.017, 5)
}
function shop(t: Tools, x: number, w: number, sign = '', awning = '', wall = stone, y = 0.25) {
  t.box(wall, x, y - 0.16, 0, w, 0.35, 3.86)
  windowBay(t, x - 0.73, w - 1.92, 0.31, 2.19, y + 0.105, Math.max(2, Math.round((w - 1.9) / 1.2)))
  door(t, x + w / 2 - 0.87, y + 0.12)
  if (awning) canopy(t, x, w - 0.12, awning, 0.77, 1.54, y + 0.24)
  if (sign) {
    t.box(wall, x, y + 0.21, 3.43, w - 0.35, 0.16, 0.57)
    t.label(sign, dark, x, y + 0.31, 3.73, Math.min(w - 0.57, sign.length * 0.29), 0.36)
  }
}
function littlePalm(t: Tools) {
  const white = '#f7f6ee',
    ink = '#232524'
  t.box(white, 0, 0.13, 0, 8.72, 0.46, 4.39)
  for (const x of [-4.11, 4.11]) {
    t.box(white, x, 0.385, 0, 0.46, 0.31, 4.65)
    t.box(chalk, x, 0.39, 4.64, 0.5, 0.36, 0.06)
  }
  for (const x of [-3, 1.64, 3.72]) t.box(white, x, 0.54, 0, 0.45, 0.53, 3.24)
  t.box(white, 0, 0.48, 3.15, 8.62, 0.81, 0.16)
  t.box('#cfcfc7', 0, 0.83, 3.31, 8.62, 0.16, 0.06)
  t.box(chalk, 0, 0.36, 4.35, 8.68, 0.13, 0.08)
  t.box(white, 2.73, 0.59, 0, 1.77, 0.57, 0.05)
  windowBay(t, -0.64, 3.88, 0.71, 1.64, 0.435, 4, ink)
  door(t, 2.75, 0.41, true)
  t.label('L I T T L E   P A L M   C A F É', ink, 2.07, 0.39, 3.88, 3.09, 0.215)
  t.label('2 0 5', ink, 2.75, 0.39, 2.83, 0.64, 0.22)
  t.box(bronze, 1.64, 0.83, 1.41, 0.16, 0.036, 0.18)
  for (const x of [-3, 1.64]) {
    t.box(ink, x, 0.815, 2.16, 0.14, 0.14, 0.3)
    t.rod('#ffdb91', [x, 0.932, 2.17], [x, 0.932, 2.39], 0.074)
    for (const z of [2.14, 2.38]) t.rod(ink, [x, 0.932, z], [x, 0.932, z + 0.055], 0.088)
    for (const dx of [-0.065, 0.065]) t.box(ink, x + dx, 0.977, 2.15, 0.012, 0.018, 0.28)
  }
  for (let i = -10; i <= 10; i++)
    t.rod(chalk, [i * 0.4, 0.9, 3.15], [i * 0.4, 0.9, 3.08], 0.014, 0.023, 6)
}
function hip(t: Tools, x: number, y: number, w: number, d: number, z: number, h: number, c = tile) {
  const ring: V[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [x + (a * w) / 2, y + (b * d) / 2, z])
  const p: V = [x - Math.max(0, (w - d) / 2), y, z + h],
    q: V = [2 * x - p[0], y, z + h]
  for (let i = 0; i < 4; i++) {
    const a = ring[i],
      b = ring[(i + 1) % 4],
      u = i === 0 || i === 1 ? q : p,
      v = i === 0 || i === 3 ? p : q
    t.quad(c, a, b, u, u === v || p[0] === q[0] ? undefined : v)
    t.rod(c, a, u, 0.065)
  }
}
// Segmental arches are open volumes, with a return, soffit and a projecting archivolt.
function arcade(
  t: Tools,
  x: number,
  y: number,
  w: number,
  bays: number,
  h: number,
  paint: string,
  rise: number,
) {
  const pitch = w / bays,
    spring = h - rise - 0.38
  t.box(paint, x, y - 0.12, h - 0.38, w, 0.39, 0.42)
  for (let i = 0; i <= bays; i++) {
    const u = x - w / 2 + pitch * i
    t.box(paint, u, y - 0.14, 0, 0.38, 0.48, spring)
    t.box(chalk, u, y - 0.145, spring - 0.14, 0.46, 0.56, 0.14)
    t.box(paint, u, y - 0.14, 0, 0.48, 0.56, 0.29)
    if (i === bays) break
    const at = (j: number, offset = 0, depth = 0.085): V => [
      u + pitch / 2 - (pitch / 2 - 0.19 + offset) * Math.cos((j * Math.PI) / 24),
      y + depth,
      spring + (rise + offset) * Math.sin((j * Math.PI) / 24),
    ]
    for (let j = 0; j < 24; j++) {
      const a = at(j),
        b = at(j + 1)
      t.quad(paint, a, b, [b[0], b[1], h - 0.37], [a[0], a[1], h - 0.37])
      t.quad(paint, a, b, at(j + 1, 0, -0.38), at(j, 0, -0.38))
      t.quad(chalk, at(j, 0, 0.1), at(j + 1, 0, 0.1), at(j + 1, 0.115, 0.1), at(j, 0.115, 0.1))
    }
  }
}

function bayIsle(t: Tools, wall: string) {
  t.box(wall, 0, 1.15, 3.73, 13.2, 2.4, 4.54)
  t.box(chalk, 0, 1.18, 7.92, 13.54, 2.6, 0.23)
  t.box(wall, 0, 1.18, 8.14, 13.3, 2.52, 0.49)
  t.box(chalk, 0, 1.2, 8.6, 13.51, 2.67, 0.1)
  arcade(t, 0, 2.35, 12.82, 5, 3.8, wall, 0.84)
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.564
    windowBay(t, x, 2.49, 0.22, 2.49, 0.19, 3)
    windowBay(
      t,
      x,
      i === -2 ? 1.47 : 1.01,
      i === -2 ? 4.15 : 4.9,
      i === -2 ? 2.59 : 1.75,
      2.51,
      2,
      chalk,
    )
    t.box(chalk, x, 2.58, 6.69, 1.36, 0.25, 0.15)
  }
  t.box(wall, -5.26, 2.86, 3.94, 2.76, 1.15, 0.19)
  for (let i = 0; i <= 16; i++) t.box(iron, -6.59 + i * 0.166, 3.41, 4.13, 0.03, 0.03, 0.87)
  t.box(iron, -5.26, 3.41, 5, 2.75, 0.05, 0.056)
  for (const x of [-5.2, 5.2]) hip(t, x, 0.37, 3.72, 4.25, 8.69, 1.12)
  for (let i = 0; i < 10; i++)
    for (const x of [-6.4, 6.4])
      t.box(chalk, x, 2.39, 4.1 + i * 0.38, i % 2 ? 0.31 : 0.5, 0.08, 0.37)
  // Black barrel canopy and the three-color service window are observations of finishes.
  for (let i = 0; i < 18; i++) {
    const pt = (j: number, y: number): V => [
      -5.125 + 1.46 * Math.cos((Math.PI * j) / 18),
      y,
      2.52 + 1.1 * Math.sin((Math.PI * j) / 18),
    ]
    t.quad(dark, pt(i, 2.48), pt(i + 1, 2.48), pt(i + 1, 4.05), pt(i, 4.05))
    t.quad(dark, pt(i, 4.05), pt(i + 1, 4.05), [-5.125, 4.05, 2.5])
  }
  t.label('238', chalk, -5.125, 4.07, 2.96, 0.51, 0.24)
  for (let i = 0; i < 3; i++)
    t.box(['#357444', chalk, '#ae3829'][i], 4.4 + i * 0.73, 1.69, 0, 0.73, 0.23, 3.3)
  t.box('#463730', 5.13, 1.83, 0.99, 1.65, 0.12, 1.48)
  t.box(dark, 5.13, 1.91, 0.99, 2, 0.43, 0.09)
  // Return facing Biscayne, set back along the second arm of the L.
  const side = new Tools(t.model, 'Biscayne return', t.id, (x, y, z) =>
    world(161.7 + y, x - 39.2, z + 0.16),
  )
  arcade(side, 0, 0.52, 15.3, 6, 3.87, wall, 0.82)
  for (let i = -2.5; i <= 2.5; i++) {
    windowBay(side, i * 2.55, 1.79, 0.33, 2.28, 0.12, 2)
    windowBay(side, i * 2.55, 1.04, 4.92, 1.78, 0.17, 2, chalk)
  }
  side.box(chalk, 0, 0.13, 7.98, 15.9, 0.55, 0.19)
  hip(side, -6.2, -1.45, 3.75, 3.9, 8.39, 1.12)
}
function bank(t: Tools, wall: string) {
  const wing = frame(t.model, t.id, 32.6, -1, 31.24, 'Bank arcade')
  arcade(wing, 0, 0.95, 12.43, 4, 4.22, wall, 1.44)
  for (let i = -1.5; i <= 1.5; i++) windowBay(wing, 3.1 * i, 2.62, 0.33, 3.32, 0.14, 3, chalk)
  wing.box(chalk, 0, 0.95, 4.15, 12.87, 0.38, 0.24)
  wing.box(tile, 0, 0.9, 4.82, 12.9, 0.65, 0.16)
  const tower = frame(t.model, t.id, 23.47, -1, 28.34, 'Bank entry tower')
  arcade(tower, 0, 0.85, 5.34, 2, 4.17, wall, 1.27)
  tower.box(wall, 0, 0.41, 4.1, 5.86, 1.11, 1.67)
  tower.box(chalk, 0, 0.43, 5.69, 6.2, 1.54, 0.24)
  tower.box(wall, 0, -2.5, 4.66, 5.86, 5.94, 1.15)
  hip(tower, 0, -2.01, 6.32, 6.58, 5.92, 1.18)
  door(tower, 1.31, 0.1)
  windowBay(tower, -1.3, 1.93, 0.24, 2.96, 0.17, 2)
  tower.label('Bank OZK', '#1c3342', 0.13, 1.01, 4.94, 3.68, 0.66)
}
function kiki(t: Tools) {
  // The southern projection shelters the patio. Only the rear rectangle is enclosed.
  const blue = '#2457ac',
    navy = '#233552'
  t.box(chalk, 0, 0.15, 0, 20, 0.34, 4.19)
  t.box(chalk, 0, 0.38, 3.51, 20.35, 1.15, 0.87)
  t.box(blue, 0, 0.971, 3.94, 20.37, 0.05, 0.32)
  windowBay(t, -7.3, 4.45, 0.14, 2.94, 0.41, 4)
  door(t, -4.41, 0.41)
  t.label('340', dark, -4.41, 0.48, 2.78, 0.58, 0.24)
  // Original wave motifs stand in for the photo's window vinyl.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 30; i++) {
      const pt = (k: number, z: number): V => [
        -9.42 + k * 0.142,
        0.54,
        1.28 + 0.32 * Math.sin(k * 0.17) + j * 0.131 + z,
      ]
      t.quad([navy, blue, '#55b5cf'][j], pt(i, 0), pt(i + 1, 0), pt(i + 1, 0.12), pt(i, 0.12))
    }
  t.label('K I K I', chalk, -7.27, 0.58, 1.41, 1.9, 0.38)
  const roof = t.group('Blue canopy • open patio')
  roof.box(dark, -6.6, 3.45, 3.63, 6.91, 6.97, 0.26)
  roof.box(chalk, -6.6, 3.45, 3.87, 7.04, 7.11, 0.55)
  roof.box(blue, -6.6, 7.02, 3.99, 7.06, 0.045, 0.31)
  for (const x of [-9.13, -4.03]) {
    roof.rod(dark, [x, 6.38, 0], [x, 6.38, 3.72], 0.083, 0.083, 12)
    roof.box('#a7afb1', x, 6.4, 0.04, 2.16, 0.31, 0.22)
  }
  for (let i = 0; i < 13; i++) {
    roof.box(iron, -9.7 + i * 0.51, 3.47, 3.55, 0.06, 6.78, 0.09)
    roof.rod('#ffda94', [-9.7 + i * 0.51, 6.85, 3.56], [-9.7 + i * 0.51, 6.85, 3.47], 0.038)
  }
  const bar = t.group('Service windows')
  for (let x = -0.15; x < 9; x += 6.61) {
    bar.box('#433b30', x, 0.39, 0.05, 6.01, 0.18, 3.19)
    bar.box('#71624c', x, 0.56, 0.1, 5.94, 0.42, 1.06)
    bar.box(chalk, x, 0.7, 1.12, 6, 0.62, 0.08)
    for (let i = -1; i <= 1; i++) {
      bar.box(dark, x + i * 1.66, 0.55, 2.19, 1.6, 0.15, 0.84)
      bar.box('#e9ddc4', x + i * 1.66, 0.64, 2.23, 1.5, 0.05, 0.75)
      for (let j = 0; j < 5; j++)
        bar.box(
          j === 4 ? blue : bronze,
          x + i * 1.66,
          0.677,
          2.32 + j * 0.126,
          1.21,
          0.02,
          j === 4 ? 0.074 : 0.025,
        )
    }
  }
  const terrace = t.group('Lawn and seating')
  terrace.box('#52763c', -3.04, 3.5, 0.012, 13.97, 6.9, 0.045)
  for (const x of [-8.3, -7, -4.86, -2.67, -1.34, 1.7]) {
    terrace.box(navy, x, 3.76, 0.53, 0.73, 0.63, 0.065)
    terrace.box(blue, x, 3.48, 0.53, 0.7, 0.05, 0.6)
    for (const dx of [-0.31, 0.31])
      for (const dir of [-1, 1])
        terrace.rod(
          dark,
          [x + dx, 3.76 + dir * 0.32, 0.045],
          [x + dx, 3.76 - dir * 0.32, 0.56],
          0.024,
        )
  }
  terrace.box(bronze, -6.18, 8.3, 0, 0.81, 0.12, 1.21)
  terrace.box(dark, -6.18, 8.37, 0.13, 0.74, 0.04, 1.04)
  terrace.label('ICE', chalk, -6.18, 8.41, 0.92, 0.42, 0.14)
  terrace.label('CREAM', chalk, -6.18, 8.41, 0.71, 0.63, 0.14)
  for (const [i, color] of ['#e59f64', '#eda7ae', '#80cde4'].entries())
    terrace.rod(
      color,
      [-6.18, 8.4, 0.29 + i * 0.113],
      [-6.18, 8.44, 0.29 + i * 0.113],
      0.075,
      0.075,
      14,
    )
}

export function buildings(model: Model, buildings: Building[]) {
  for (const b of buildings) {
    const f = fronts[b.id]
    if (!f) continue
    const [h, wall, side, a, end, d] = f,
      w = end - a,
      center = (a + end) / 2
    const shell = new Tools(model, 'Footprint and parapets', b.id)
    const p = b.p.slice(0, -1).map((q) => street(...local(q)))
    if (b.id === 522962286) {
      // Cut back the two street-facing canopy corners to the line of the shop wall.
      p.splice(0, p.length, [306, -26.1], [326.05, -26.1], [326, -35.3], [305.9, -35.3])
    }
    if (b.id === 522962356) {
      // Fuel canopy over an open forecourt. The mapped outline is not a closed building.
      shell.slab(chalk, p, 4.53, 5.09)
      for (const s of [205, 209])
        for (const offset of [23, 28, 33]) {
          shell.box(chalk, s, offset, 0.03, 0.45, 0.45, 4.5)
          shell.box(iron, s, offset, 0.1, 0.88, 0.86, 1.4)
        }
      for (const [i, c] of ['#cf502b', '#e49732', '#247350'].entries())
        shell.line(c, a, d, end, d, 0.08, 5.1 + i * 0.002)
      continue
    }
    shell.slab(wall, p, 0, h, '#bcbab0')
    for (let i = 0; i < p.length; i++) {
      const [u, v] = p[i],
        [U, V] = p[(i + 1) % p.length]
      shell.quad(wall, [u, v, h], [U, V, h], [U, V, h + 0.28], [u, v, h + 0.28])
      shell.line(stone, u, v, U, V, 0.17, h + 0.28)
    }
    const t = frame(model, b.id, center, side, d)
    switch (b.id) {
      case 522963693:
        bank(t, wall)
        break
      case 522963518:
        littlePalm(frame(model, b.id, 44.45, 1, 19.7, 'Little Palm • 205'))
        shop(t, 1.63, 7.6, '', '', buff)
        shop(t, 8.22, 5.5, 'MARGARITAS', '#473c2c', '#e8b960')
        break
      case 522963677:
        bayIsle(t, wall)
        break
      case 522962286:
        kiki(t)
        break
      case 522963672: {
        const span = w / 11
        const signs = [
          '',
          'FARRELL’S',
          'GRECIAN ISLAND',
          '',
          '',
          '',
          '',
          '',
          'ISLANDS PIZZA',
          'SPARTACO’S',
          '',
        ]
        for (let i = 0; i < 11; i++) {
          const x = (i - 5) * span
          shop(t, x, span, signs[i], '', chalk, i === 10 ? 0.22 : 0.56)
          t.box(chalk, x - span / 2 + 0.21, 1.37, 0, 0.43, 0.55, 3.35)
        }
        t.box(chalk, w / 2 - 0.21, 1.37, 0, 0.43, 0.55, 3.35)
        t.box(chalk, 0, 1.12, 3.04, w, 1.31, 0.19)
        canopy(t, 0, w, slate, 1.1, 1.74, 0.04, 3.79)
        break
      }
      case 522963679:
        for (const x of [-3.4, 3.4]) {
          shop(t, x, 6.69, '', '', chalk)
          windowBay(t, x, 2.68, 4.52, 1.75, 0.2, 3, chalk)
          canopy(t, x, 3.06, dark, 0.53, 0.84, 0.23, 6.05)
        }
        t.rod(dark, [0, 0.05, 5.5], [0, 0.24, 5.5], 1, 1, 32)
        t.label('OGGI', chalk, 0, 0.27, 5.5, 1.57, 0.47)
        canopy(t, 0, w, iron, 1, 2.16, 0.42, 3.15)
        break
      case 522963681:
        shop(t, 0, w, 'DAVIS ISLANDS PHARMACY', '', wall)
        canopy(t, 0, w, slate, 0.75, 1.49, 0.2, 3.94)
        break
      case 522962334:
        for (const i of [-1, 0, 1]) {
          const x = i * 10.46,
            paint = i === -1 ? '#387851' : wall
          shop(t, x, 10.22, i === -1 ? 'MOLLY MALONE’S' : i === 1 ? 'ANCHOR' : '', '', paint, 2.57)
          hip(t, x, 1.13, 10.35, 3.93, 4.05, 1.54, '#91b8cf')
          t.box(paint, x, 2.63, 3.91, 10.28, 0.66, 0.21)
        }
        t.box(wall, -16.37, -8, 0.02, 5.53, 9.16, 4.4)
        break
      case 522963692:
        shop(t, 0, w, 'THAI ISLAND', '#768257')
        break
      case 522963688:
        shop(t, 0, w, 'DI COFFEE BAR', dark, chalk)
        break
      case 522963691:
        shop(t, 0, w, '', dark)
        break
      case 522963686:
        for (let i = -1; i <= 1; i++)
          shop(t, (i * w) / 3, w / 3, i === -1 ? '220 EAST' : '', i === -1 ? '#3d5456' : '', wall)
        break
      case 522963684:
        shop(t, 0, w)
        for (let i = -1; i <= 1; i++) windowBay(t, 2.3 * i, 1.4, 4.67, 1.62, 0.22, 2, chalk)
        break
      case 522963675:
        shop(t, -3.43, 6.83, '', '', sand)
        shop(t, 3.43, 6.83, 'PLUM TREE', '#71503d', sand)
        break
      case 522962346:
        shop(t, 1.88, 13.33, '', '', chalk)
        for (const [i, c] of ['#ce5125', '#dc9134', '#367552'].entries())
          t.box(c, 1.88, 0.61, 3.42 + i * 0.14, 13.33, 0.3, 0.13)
        break
      default: {
        const n = Math.ceil(w / 9)
        for (let i = 0; i < n; i++) shop(t, ((i - (n - 1) / 2) * w) / n, w / n, '', '', wall)
        t.box(bronze, 0, 0.72, 3.32, w, 1.14, 0.21)
      }
    }
  }
}
