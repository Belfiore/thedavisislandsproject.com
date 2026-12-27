// Draws the East Davis buildings for one year from the street record.
// A building with a dated look for the year gets that look. One that stood but has no dated
// view is a plain block. One that was not there is left out. Nothing is carried back.
import { type Building, local } from '../geo'
import { building, present } from '../../content/village'
import { street, world, type V } from './route'
import { Tools, type Finish, type Model, type Provenance, dark, chalk, bronze } from './parts'
import { record, type Face, type Front, type Item, type Look } from './record'
import { appearance, bays, signed, viewDates, type Appearance } from './looks'
import { deckTone, lotBlock, meetAt, walls, type XY } from './outline'
import { coloursOf, surveySign } from '../../content/streetscape'
import { sceneBuilding, sourceTitle } from '../../content/scene'
import { confidenceOf } from './props'
import { wording } from './today'
import { kit, raise, type Lit, type Shop } from './shops'
import { shops as north } from './shop-fronts'
import { south } from './shop-fronts-south'
import { bayIsle as bayIsleToday } from './bay-isle'
import {
  Seen,
  arcade,
  barrel,
  canopy,
  door,
  gable,
  hip,
  iron,
  piers,
  roundel,
  sign,
  slope,
  stone,
  storefront,
  table,
  tile,
  windowBay,
} from './elements'

/** Paint for a building whose form is unknown in the year drawn. */
export const unknownPaint = '#d9ddd6'
const unknownEdge = '#7f8c86'
/** A nominal storey, used only for blocks of unknown form. It is not a measurement. */
export const nominal = 3.6
/** The height of the plain block that marks an earlier building of unknown form. */
export const earlierHeight = 3

// A frame along one wall. x is the station, y runs out from the wall toward the street. Today's faces are put in order to look
// out of the wall (elements.ts, Seen); an earlier year keeps them as they have always been drawn.
function along(model: Model, f: Front, wall: number, part: string, today = false) {
  const t = new (today ? Seen : Tools)(model, part, f.ways[0], (x, y, z) => world(x, f.side * (wall - y), z + 0.16))
  t.mirror = f.side < 0
  t.part.ref = f.building
  if (t instanceof Seen) t.way = [0, 1]
  return t
}
// A frame centred on a station, mirrored so that x reads left to right from the street.
function centred(model: Model, f: Front, s: number, wall: number, part: string, today = false, kx = 1, kz = (z: number) => z) {
  const t = new (today ? Seen : Tools)(model, part, f.ways[0], (x, y, z) => world(s + f.side * x * kx, f.side * (wall - y), kz(z) + 0.16))
  t.part.ref = f.building
  if (t instanceof Seen) t.way = [0, 1]
  return t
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
  for (let i = -10; i <= 10; i++) t.rod(chalk, [i * 0.4, 0.9, 3.15], [i * 0.4, 0.9, 3.08], 0.014, 0.023, 6)
}

// The Bay Isle front on East Davis and its return on Biscayne Avenue.
// `modern` adds what the December 2025 view shows: the awning, balcony and painted arch.
function bayIsle(model: Model, f: Front, wall: string, top: number, modern: boolean) {
  // The front measures 11.6 m between stations 136.8 and 148.4. Heights follow the lidar eave.
  const kz = (z: number) => (z <= 3.8 ? z : 3.8 + ((z - 3.8) * (top - 3.8)) / 4.9)
  const t = centred(model, f, 142.6, 17, 'Street elevation', false, 11.6 / 13.2, kz)
  t.box(wall, 0, 1.15, 3.73, 13.2, 2.4, 4.54)
  t.box(chalk, 0, 1.18, 7.92, 13.54, 2.6, 0.23)
  t.box(wall, 0, 1.18, 8.14, 13.3, 2.52, 0.49)
  t.box(chalk, 0, 1.2, 8.6, 13.51, 2.67, 0.1)
  arcade(t, 0, 2.35, 12.82, 5, 3.8, wall, 0.84)
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.564
    windowBay(t, x, 2.49, 0.22, 2.49, 0.19, 3)
    windowBay(t, x, i === -2 ? 1.47 : 1.01, i === -2 ? 4.15 : 4.9, i === -2 ? 2.59 : 1.75, 2.51, 2, chalk)
    t.box(chalk, x, 2.58, 6.69, 1.36, 0.25, 0.15)
  }
  for (const x of [-5.2, 5.2]) hip(t, x, 0.37, 3.72, 4.25, 8.69, 1.12)
  if (modern) {
    t.box(wall, -5.26, 2.86, 3.94, 2.76, 1.15, 0.19)
    for (let i = 0; i <= 16; i++) t.box(iron, -6.59 + i * 0.166, 3.41, 4.13, 0.03, 0.03, 0.87)
    t.box(iron, -5.26, 3.41, 5, 2.75, 0.05, 0.056)
    for (let i = 0; i < 18; i++) {
      const pt = (j: number, y: number): V => [-5.125 + 1.46 * Math.cos((Math.PI * j) / 18), y, 2.52 + 1.1 * Math.sin((Math.PI * j) / 18)]
      t.quad(dark, pt(i, 2.48), pt(i + 1, 2.48), pt(i + 1, 4.05), pt(i, 4.05))
      t.quad(dark, pt(i, 4.05), pt(i + 1, 4.05), [-5.125, 4.05, 2.5])
    }
    t.label('238', chalk, -5.125, 4.07, 2.96, 0.51, 0.24)
    for (let i = 0; i < 3; i++) t.box(['#357444', chalk, '#ae3829'][i], 4.4 + i * 0.73, 1.69, 0, 0.73, 0.23, 3.3)
    t.box('#463730', 5.13, 1.83, 0.99, 1.65, 0.12, 1.48)
    t.box(dark, 5.13, 1.91, 0.99, 2, 0.43, 0.09)
  }
  // The return on Biscayne: the south wall at station 162.9, offsets 31.7 to 44.6.
  const side = new Tools(model, 'Biscayne return', f.ways[0], (x, y, z) => world(162.9 + y, x * (12.9 / 15.3) - 38.15, kz(z) + 0.16))
  side.part.ref = f.building
  arcade(side, 0, 0.52, 15.3, 6, 3.87, wall, 0.82)
  for (let i = -2.5; i <= 2.5; i++) {
    windowBay(side, i * 2.55, 1.79, 0.33, 2.28, 0.12, 2)
    windowBay(side, i * 2.55, 1.04, 4.92, 1.78, 0.17, 2, chalk)
  }
  side.box(chalk, 0, 0.13, 7.98, 15.9, 0.55, 0.19)
}
function bank(model: Model, f: Front, wall: string) {
  // Arcade wing: stations 25.7 to 39.1 at 30.8 m. Entry block: 20.8 to 25.7 at 27.6 m.
  const wing = centred(model, f, 32.4, 30.8, 'Bank arcade')
  arcade(wing, 0, 0.95, 13, 4, 4.22, wall, 1.44)
  for (let i = -1.5; i <= 1.5; i++) windowBay(wing, 3.25 * i, 2.7, 0.33, 3.32, 0.14, 3, chalk)
  wing.box(chalk, 0, 0.95, 4.15, 13.4, 0.38, 0.24)
  wing.box(tile, 0, 0.9, 4.39, 13.4, 0.65, 0.31)
  const tower = centred(model, f, 23.25, 27.6, 'Bank entry block')
  arcade(tower, 0, 0.85, 4.5, 2, 4.17, wall, 1.1)
  tower.box(wall, 0, 0.41, 4.1, 4.9, 1.11, 0.95)
  tower.box(chalk, 0, 0.43, 4.97, 5.2, 1.54, 0.2)
  tower.box(wall, 0, -2.5, 4.4, 4.9, 5.94, 0.7)
  hip(tower, 0, -2.01, 5.4, 6.4, 5.17, 1.29)
  door(tower, 1.1, 0.1)
  windowBay(tower, -1.1, 1.7, 0.24, 2.96, 0.17, 2)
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
  // Original wave motifs stand in for the photo's window vinyl.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 30; i++) {
      const pt = (k: number, z: number): V => [-9.42 + k * 0.142, 0.54, 1.28 + 0.32 * Math.sin(k * 0.17) + j * 0.131 + z]
      t.quad([navy, blue, '#55b5cf'][j], pt(i, 0), pt(i + 1, 0), pt(i + 1, 0.12), pt(i, 0.12))
    }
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
        bar.box(j === 4 ? blue : bronze, x + i * 1.66, 0.677, 2.32 + j * 0.126, 1.21, 0.02, j === 4 ? 0.074 : 0.025)
    }
  }
  const terrace = t.group('Lawn and seating')
  terrace.box('#52763c', -3.04, 3.5, 0.012, 13.97, 6.9, 0.045)
  for (const x of [-8.3, -7, -4.86, -2.67, -1.34, 1.7]) {
    terrace.box(navy, x, 3.76, 0.53, 0.73, 0.63, 0.065)
    terrace.box(blue, x, 3.48, 0.53, 0.7, 0.05, 0.6)
    for (const dx of [-0.31, 0.31])
      for (const dir of [-1, 1]) terrace.rod(dark, [x + dx, 3.76 + dir * 0.32, 0.045], [x + dx, 3.76 - dir * 0.32, 0.56], 0.024)
  }
}
// Fuel canopy over an open forecourt. Its outline is mapped but it is not a closed building.
function fuel(model: Model, f: Front, osm: Building[]) {
  const way = osm.find((b) => b.id === 522962356)
  if (!way) return
  const t = new Tools(model, 'Fuel canopy', f.ways[1])
  t.part.ref = f.building
  const p = way.p.slice(0, -1).map((q) => street(...local(q)))
  const s = p.map((q) => q[0]),
    d = p.map((q) => q[1])
  const [a, b, near, far] = [Math.min(...s), Math.max(...s), Math.min(...d), Math.max(...d)]
  t.slab(chalk, p, 4.53, 5.09)
  for (const u of [a + 2, b - 2])
    for (const offset of [near + 2.9, (near + far) / 2, far - 2.9]) {
      t.box(chalk, u, offset, 0.03, 0.45, 0.45, 4.5)
      t.box(iron, u, offset, 0.1, 0.88, 0.86, 1.4)
    }
  for (const [i, c] of ['#cf502b', '#e49732', '#247350'].entries()) t.line(c, a, near, b, near, 0.08, 5.1 + i * 0.002)
}
// Drive-through canopy at 337: open arches under its own tile roof.
function drive(t: Tools, paint: string) {
  arcade(t, 272.25, 0.2, 15.1, 3, 3.45, paint, 1.15)
  for (const x of [264.9, 272.25, 279.6]) t.box(paint, x, -8.9, 0, 0.5, 0.5, 3.1)
  t.box(paint, 272.25, -4.4, 3.07, 15.5, 9.3, 0.38)
  hip(t, 272.25, -4.4, 16.1, 9.9, 3.45, 1.55)
}

type Context = { model: Model; f: Front; look: Look; face: Face; h: number; year: number; osm: Building[]; /** How far a measured front lies along the street from its outline on record. */ along?: number }
function draw(t: Tools, item: Item, c: Context) {
  const { f, look, h, year } = c
  const mid = 'from' in item ? (item.from + item.to) / 2 : 0,
    w = 'from' in item ? item.to - item.from : 0
  switch (item.kind) {
    case 'shop':
      return storefront(t, item.from, item.to, h, item)
    case 'units':
      for (const bay of bays(f, look)) {
        if (item.only && !item.only.includes(bay.unit.id)) continue
        const from = Math.max(bay.from, c.face.from),
          to = Math.min(bay.to, c.face.to)
        if (to - from > 1) storefront(t, from + 0.15, to - 0.15, h, item)
      }
      return
    case 'windows':
      return windowBay(t, mid, w, item.base, item.height, 0.32, item.panes, item.trim)
    case 'door':
      return door(t, item.at, 0.31, item.wood, item.paint)
    case 'slope':
      return slope(t, item.from, item.to, item.paint, item.base, item.rise, item.depth, item.out ?? 0.3, item.seams, item.valance)
    case 'barrel':
      return barrel(t, item.at, item.width, item.depth, item.base, item.paint)
    case 'canopy':
      return canopy(t, item.from, item.to, item.depth, item.height, item.paint, item.posts, 0.2, item.thick)
    case 'hip':
      return hip(t, mid, (item.out - item.back) / 2, w, item.out + item.back, item.base, item.rise, item.paint)
    case 'gable':
      return gable(t, item.from, item.to, item.base, item.rise, item.back, item.wall ?? look.paint, item.roof)
    case 'arcade':
      return arcade(t, mid, item.out, w, item.bays, item.height, item.paint ?? look.paint, item.rise)
    case 'panel':
      return t.box(item.paint, mid, (item.out ?? 0.3) / 2, item.base, w, item.out ?? 0.3, item.height)
    case 'block':
      return t.box(item.paint, mid, -item.back - item.depth / 2, item.base, w, item.depth, item.top - item.base)
    case 'piers':
      if (item.out) {
        for (let i = 0; i <= item.count; i++)
          t.box(item.paint, item.from + (w * i) / item.count, item.out, 0, item.width, item.width, item.height ?? h)
        return
      }
      return piers(t, item.from, item.to, item.count, item.width, item.height ?? h, item.paint)
    case 'sign': {
      // The wording is a research business. It appears only in a year that business was seen here.
      if (!signed(item.business, f.building, year)) return
      const spans = item.units ? bays(f, look).filter((b) => item.units!.includes(b.unit.id)) : []
      const at = item.at ?? (spans.length ? (spans[0].from + spans.at(-1)!.to) / 2 : (c.face.from + c.face.to) / 2)
      return sign(t, at, item.width, item.z, item.text, item.ink, item.board, item.height, item.out, item.letter)
    }
    case 'survey': {
      // A sign from the street survey. It belongs to the present street and to no earlier year.
      if (year !== present) return
      const row = surveySign(item.sign)!
      const spans = item.units ? bays(f, look).filter((b) => item.units!.includes(b.unit.id)) : []
      const at = item.at ?? (spans.length ? (spans[0].from + spans.at(-1)!.to) / 2 : (c.face.from + c.face.to) / 2) + (c.along ?? 0)
      const state = wording(item)
      const s = along(c.model, f, c.face.wall, 'Sign • ' + item.sign)
      s.part.from = {
        source: item.sign,
        date: state.seen,
        confidence: state.lettered ? confidenceOf(row.evidence) : 'interpreted',
        basis: state.why,
        refs: row.sources,
      }
      const w = item.width ?? row.width ?? 2,
        h = item.height ?? 0,
        y = item.out ?? 0.3
      if (item.posts) for (const k of [-1, 1]) s.rod(item.posts, [at + (k * w) / 2, y, 0], [at + (k * w) / 2, y, item.z + h / 2 + 0.08], 0.045, 0.045, 6)
      if (item.board && h) {
        if (item.frame) s.box(item.frame, at, y - 0.02, item.z - h / 2 - 0.06, w + 0.12, 0.1, h + 0.12)
        s.box(item.board, at, y, item.z - h / 2, w, 0.12, h)
        item.stripes?.forEach((paint, i) => s.box(paint, at, y + 0.065, item.z - h / 2 + 0.05 + i * 0.07, w - 0.1, 0.012, 0.05))
      }
      if (!state.lettered) return
      // Lines are stacked about the centre. The first is the name and stands tallest.
      const room = h ? h - (item.stripes ? 0.3 : 0.1) : Infinity
      const first = Math.min(item.letter ?? 0.3, room / (1 + 0.9 * (item.lines.length - 1)), ((w - 0.2) / item.lines[0].length) * 1.7)
      // A long second line shrinks to the panel width on its own.
      const sizes = item.lines.map((line, i) => Math.min(i ? first * 0.8 : first, ((w - 0.2) / line.length) * 1.7))
      const total = sizes.reduce((sum, size) => sum + size * 1.12, 0)
      let top = item.z + total / 2 + (item.stripes ? 0.1 : 0)
      item.lines.forEach((line, i) => {
        const size = sizes[i]
        s.label(line, item.inks?.[i] ?? item.ink, at, y + 0.075, top - (size * 1.12) / 2, Math.min(w - 0.2, line.length * size * 0.6), size, item.lean)
        top -= size * 1.12
      })
      return
    }
    case 'number':
      return t.label(item.text, item.ink, item.at, item.out ?? 0.4, item.z, item.text.length * 0.2, 0.24)
    case 'roundel':
      return roundel(t, item.at, item.z, item.r, item.paint)
    case 'tables': {
      const ground = new Tools(c.model, 'Outdoor seating', f.ways[0])
      ground.part.ref = f.building
      for (const [s, d] of item.at) table(ground, s, d, item.cloth)
      return
    }
    case 'special':
      if (item.name === 'bank') return bank(c.model, f, look.paint)
      if (item.name === 'bayIsle' || item.name === 'bayIsleEarly') return bayIsle(c.model, f, look.paint, h, item.name === 'bayIsle')
      if (item.name === 'fuel') return fuel(c.model, f, c.osm)
      if (item.name === 'drive') return drive(t, look.paint)
      if (item.name === 'littlePalm')
        // Drawn to the measured width of the 205 front. Its false front stands above the roof edge.
        // Today its top is brought down to the height the lidar gives the false front.
        return littlePalm(centred(c.model, f, year === present ? 44.55 : (c.face.from + c.face.to) / 2, c.face.wall - 0.02, 'Little Palm • 205', year === present, (year === present ? 7.7 : c.face.to - c.face.from) / 8.72, year === present ? (z) => (z > 3 ? 3 + (z - 3) * 0.72 : z) : undefined))
      // KIKI: the canopy's south edge meets the measured outline at station 326.9.
      return kiki(centred(c.model, f, 316.9, c.face.wall, 'Kiki’s • 340', year === present))
  }
}

/** The buildings of the boulevard as they stand today, measured one by one. For the present year alone. */
export const shops: Record<string, Shop> = { ...north, ...south, 'bld-0005': bayIsleToday }
/** Where the lamps of the shops hang, in the scene: the strings of lights, the goosenecks and the lamps under the roofs. Filled as today's street is built. */
export const shopLamps: Lit[] = []
/** What is still read from the look when a building has its own front: its lettering, and two fronts drawn from the owner's references. */
const kept = new Set<Item['kind']>(['survey', 'sign', 'number', 'special'])
/** Draws one building of today on its own measurements, and hangs the signs of the record on its walls. */
function measuredToday(model: Model, f: Front, look: Look, shell: Seen, shop: Shop, h: number, osm: Building[]) {
  const mark = model.length
  raise(kit(model, f, look, shop, shell, shopLamps))
  look.faces.forEach((recorded, i) => {
    const face = { ...recorded, wall: shop.walls[i] ?? recorded.wall }
    const c: Context = { model, f, look, face, h, year: present, osm, along: shop.along }
    for (const item of face.items) {
      if (!kept.has(item.kind) || (item.kind === 'special' && item.name !== 'kiki' && item.name !== 'littlePalm')) continue
      const hang = item.kind === 'sign' ? shop.hang?.[item.business] : undefined
      draw(along(model, f, face.wall, 'Street elevation', true), hang ? ({ ...item, ...hang } as Item) : item, c)
    }
  })
  for (const part of model.slice(mark)) part.shop = true
  // A frame that nothing was drawn in is no part of the building. A sign left plain keeps its part, which says why.
  for (let i = model.length - 1; i >= mark; i--) if (!model[i].faces.length && !model[i].signs.length && !model[i].name.startsWith('Sign • ')) model.splice(i, 1)
}

const parapet = 0.28
/** A face stretched to the parcel line at a shared wall, with the items that ran to its end. */
function fitted(f: Front, face: Face, year: number): Face {
  const from = meetAt(f, face.from, face.wall, year),
    to = meetAt(f, face.to, face.wall, year)
  if (from === face.from && to === face.to) return face
  const fit = (s: number) => (s === face.from ? from : s === face.to ? to : s)
  const items = face.items.map((item) => ('from' in item && 'to' in item ? ({ ...item, from: fit(item.from), to: fit(item.to) } as Item) : item))
  return { ...face, from, to, items }
}

export type Drawn = { building: string; way: number; appearance: Appearance }
/** Adds every East Davis building to the model as it may be shown for the year. */
export function buildings(model: Model, year = present, osm: Building[] = []): Drawn[] {
  if (year === present) shopLamps.length = 0
  return record.map((f) => {
    const a = appearance(f.building, year)
    const drawn = { building: f.building, way: f.ways[0], appearance: a }
    if (a.shown === 'absent' || a.shown === 'unrecorded') return drawn
    const b = building(f.building)!
    const shop = year === present ? shops[f.building] : undefined
    const Frame = shop ? Seen : Tools
    const shell = new Frame(
      model,
      b.address.replace(' E Davis Blvd', '') + ' • ' + (a.look ? 'walls' : 'form unknown'),
      f.ways[0],
      // Today's walls are laid out by station, offset from the middle of the street on the building's side, and height over the walk.
      shop && ((s, o, h) => world(s, f.side * o, h + 0.16)),
    )
    shell.part.ref = f.building
    // A shared wall stands on the parcel line from the year the pair was first seen touching, and in
    // no earlier year. A site where a different building stood keeps the outline as recorded.
    const ring: XY[] = walls(f, year)
    if (a.shown === 'earlier') {
      // A different building stood here, of unknown form: a plain low block on the lot, never
      // today's outline, with its top edges ruled so it reads as a placeholder.
      shell.part.ghost = true
      const lot = lotBlock(ring)
      shell.slab(unknownPaint, lot, 0.16, 0.16 + earlierHeight)
      for (let i = 0; i < lot.length; i++) {
        const [u, v] = lot[i],
          [U, V] = lot[(i + 1) % lot.length]
        shell.line(unknownEdge, u, v, U, V, 0.12, earlierHeight + 0.165)
      }
      return drawn
    }
    if (!a.look) {
      // Standing, form unknown: a pale block with its edges ruled, so it reads as a placeholder.
      shell.part.ghost = true
      shell.slab(unknownPaint, ring, 0.16, 0.16 + nominal)
      for (let i = 0; i < ring.length; i++) {
        const [u, v] = ring[i],
          [U, V] = ring[(i + 1) % ring.length]
        shell.line(unknownEdge, u, v, U, V, 0.14, nominal + 0.165)
        shell.box(unknownEdge, u, v, 0.16, 0.12, 0.12, nominal)
      }
      return drawn
    }
    const look = a.look,
      h = a.height!.value
    if (shop && shell instanceof Seen) {
      const mark = model.length
      measuredToday(model, f, look, shell, shop, h, osm)
      today(model, f.building, shell, mark, a)
      return drawn
    }
    // The roof deck sits below a parapet with a coping, inside the surveyed wall height.
    const deck = h + 0.16 - parapet
    shell.slab(look.paint, ring, 0, deck, deckTone)
    for (let i = 0; i < ring.length; i++) {
      const [u, v] = ring[i],
        [U, V] = ring[(i + 1) % ring.length]
      shell.quad(look.paint, [u, v, deck], [U, V, deck], [U, V, h + 0.16], [u, v, h + 0.16])
      shell.line(stone, u, v, U, V, 0.17, h + 0.165)
    }
    for (const recorded of look.faces) {
      const face = fitted(f, recorded, year)
      const t = along(model, f, face.wall, 'Street elevation')
      for (const item of face.items) draw(t, item, { model, f, look, face, h: face.height ?? h, year, osm })
    }
    return drawn
  })
}
/** The present day only: on every part of the building, where its outline, height, roof and front come from. */
function today(model: Model, id: string, shell: Tools, mark: number, a: Appearance) {
  const data = sceneBuilding(id)
  if (!data) return
  const lidar = sourceTitle(data.height.source)
  for (const part of model.slice(mark))
    if (part.ref === id && /^Rooftop units$|^Roof • /.test(part.name))
      part.from = {
        source: `${lidar}; Hillsborough County aerial, winter 2022/23`,
        date: data.height.date ?? '2025',
        confidence: 'estimated',
        basis: 'Where each thing stands, its size and the height of its top are read from the lidar; its kind, the end its fans are at, the runs of pipe and the stains from the aerial, 8 cm to a pixel. How such a thing is made, its curb, louvres and guards, is the ordinary make.',
      }
  const dates = a.look ? viewDates(a.look) : []
  const from: Provenance = {
    source: `${sourceTitle(data.outline.source)}; ${lidar}`,
    date: dates.at(-1) ?? data.height.date ?? '2025',
    // The outline and height are measured. The front is read from dated views, which is an estimate.
    confidence: a.confidence.facade === 'measured' ? data.confidence : data.confidence === 'interpreted' ? 'interpreted' : 'estimated',
    basis:
      `Outline: City of Tampa, as in the research record ${id}. Height: ${a.height?.basis ?? 'lidar'} Front: ${a.label.toLowerCase()}` +
      (dates.length ? `, from dated views of ${dates[0]} to ${dates.at(-1)}` : '') +
      (a.survey ? `, with the street survey laid over it (${a.survey.rows.join(', ')}).` : '.') +
      (a.shared.length ? ' Shared walls are set on the parcel line: an interpretation.' : ''),
    refs: [id, ...(a.survey?.rows ?? [])],
  }
  shell.part.from ??= from
  const mine = [shell.part, ...model.slice(mark).filter((part) => part.ref === id)]
  for (const part of mine) part.from ??= from
  // Brick and stucco, where the survey's colour row names them for a colour drawn here.
  const named = surveyFinishes(id)
  if (named.length)
    for (const part of mine) {
      for (const [paint] of part.faces) {
        if (part.finish?.[paint]) continue
        const [r, g, b] = rgb(paint)
        const near = named.map((n) => ({ ...n, far: Math.hypot(r - n.rgb[0], g - n.rgb[1], b - n.rgb[2]) })).sort((x, y) => x.far - y.far)[0]
        if (near.far <= 24) (part.finish ??= {})[paint] = near.finish
      }
    }
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/**
 * The wall finishes the street survey names for a building: each colour it gives, with the word
 * beside it. "Buff brick (#C8A97E)" is brick; "cream stucco (#E6E1D3)" is stucco. Anything else is left plain.
 */
export function surveyFinishes(id: string): { hex: string; rgb: number[]; finish: Finish; row: string }[] {
  const row = coloursOf(id)
  if (!row) return []
  return row.facade.text.split(';').flatMap((phrase) => {
    const finish: Finish | undefined = /brick/i.test(phrase) ? 'brick' : /stucco/i.test(phrase) ? 'stucco' : undefined
    return finish ? [...phrase.matchAll(/#[0-9a-f]{6}/gi)].map(([hex]) => ({ hex: hex.toLowerCase(), rgb: rgb(hex), finish, row: row.id })) : []
  })
}
