// Every building of East Davis Boulevard as it stands today, one after another: what was measured on it, and what its
// front and its back are made of. How it is drawn is in shops.ts, where the sources are named too. The numbers of a
// roof are lidar heights; the heights in a front are meters over the walk before it.
//
// After dark: no picture shows the street at night. The strings of lights and the lamps over the names are the survey's. The
// lamps under the roofs and the light that falls from the windows on the walk are the ordinary ones of such a shop, stronger
// before a restaurant than before an office. The record has no shop's hours, so none is said to close earlier than another.
import type { V } from './route'
import { Tools, dark, chalk } from './parts'
import { awning, bar, bulb, entry, festoon, glazed, parasol, pierced, plate, roundTable, seat, shadeOf, type Hole } from './elements'
import { soft } from './today'
import { type XY } from './masonry'
import { backDoor, bowed, dumpster, fence, hipped, hood, lit, louvre, meters, planting, post, roofs, set, shopfront, spout, surround, white, type Kit, type Shop } from './shops'

const black = '#222222',
  bronze = '#3b342e',
  timber = '#8a6a4a',
  steel = '#b3b6b1',
  silver = '#d5d7d3',
  buff = soft('#C9B48A'),
  charcoal = '#3b3a37',
  // Clay tiles, between the red of the street's record and the paler orange-brown the aerial has.
  clay = '#aa7c62'

export const shops: Record<string, Shop> = {}

// 201 · a low beige office. The lidar has its bays standing out from the front and from the south side up to the roof.
shops['bld-0018'] = {
  ground: 0.35,
  paint: soft('#D8CDB4'),
  walls: [17.7, 19.3],
  masses: [
    // One roof in one plane over all of them: the edge runs round the outside, and nothing stands where they meet.
    { s: [10.3, 12.3], o: [17.7, 21.2], top: [3.55, 3.55], deck: roofs['201'], cap: soft('#4A3B30'), open: 'fs' },
    { s: [12.3, 16.9], o: [17.7, 19.3], top: [3.55, 3.55], deck: roofs['201'], cap: soft('#4A3B30'), open: 'fbn' },
    { s: [12.3, 16.9], o: [19.3, 21.2], top: [3.55, 3.55], deck: roofs['201'], cap: soft('#4A3B30'), open: 'fbns' },
    { s: [12.3, 16.9], o: [21.2, 42.4], top: [3.55, 3.5], deck: roofs['201'], cap: soft('#4A3B30'), open: 'fs' },
    { s: [16.9, 23.2], o: [19.3, 42.4], top: [3.55, 3.5], deck: roofs['201'], cap: soft('#4A3B30'), open: 'fn' },
  ],
  things: [['stack', 15.2, 26.5, 0.14, 0.14, 4], ['stack', 20.5, 34, 0.14, 0.14, 4]],
  marks: [['#cbbfa8', 19.6, 24, 4.4, 5], ['#c6baa4', 15, 33, 3.6, 7], ['#e9e6dc', 20.3, 37.4, 4.2, 5.4], ['#bfb39d', 21.4, 30, 1.6, 6], ['#eae7de', 14.6, 20.6, 3.8, 2.6]],
  front(k) {
    const { paint } = k.shop
    const fascia = soft('#4A3B30')
    const north = k.wall(17.7)
    shopfront(north, paint, 10.3, 16.9, 2.5, [{ from: 10.6, to: 13.55, trim: bronze, head: 2.4 }, { from: 13.55, to: 16.6, trim: bronze, head: 2.4 }])
    const south = k.wall(19.3)
    shopfront(south, paint, 16.9, 23.2, 2.5, [{ from: 19, to: 21, door: 'mid', wide: 1.05, trim: bronze, head: 2.4, back: 0.9, panes: 1, sill: 0.02 }])
    bowed(south, paint, bronze, 17.2, 18.75, 0.5, 2.5)
    bowed(south, paint, bronze, 21.2, 22.75, 0.5, 2.5)
    for (const [t, a, b] of [[north, 10.2, 17], [south, 16.9, 23.35]] as [Tools, number, number][]) {
      bar(t, fascia, a, b, 2.5, 3.24, 0, 0.55)
      for (let x = a + 0.4; x < b - 0.1; x += 0.61) bar(t, shadeOf(fascia, -0.25), x, x + 0.03, 2.52, 3.22, 0.55, 0.012)
    }
    const side = k.end(23.2, 's')
    for (const d of [22.5, 28.3, 34, 39.5]) bowed(side, paint, bronze, d - 0.8, d + 0.8, 0.45, 3.1)
    bar(side, fascia, 19.3, 42.4, 2.75, 3.24, 0, 0.12)
    for (const d of [24.5, 31, 38]) bar(k.end(12.3, 'n'), '#2e3a40', d - 0.6, d + 0.6, 0.95, 2.1, 0, 0.03)
    k.glow(south, [[20, -0.5, 2.3]], 0.55)
    k.spill(south, [[20, 1.3]], 2.4)
  },
  back(k) {
    const t = k.rear(42.4)
    backDoor(t, 18.4, soft('#4A3B30'))
    louvre(t, 20.6, 1.5, 0.8, 0.5)
    meters(t, 21.6, 3)
    const g = k.body.group('Condensers at the back')
    for (const s of [14.6, 16.1]) k.unit(g, 'cond', s, 43.4, 0.95, 0.95, 2.8 - 0.35)
  },
}

// 202 · the bank: a tiled tower over its entry, a low wing with four arches beside it, and the banking hall behind.
shops['bld-0019'] = {
  ground: 0.36,
  paint: soft('#B9C0C4'),
  made: 'stucco',
  walls: [27.4, 30.8],
  peak: 7.05,
  masses: [
    { s: [27.2, 39.8], o: [30.8, 35.9], top: [4.3, 4.3], deck: roofs.bank, cap: white, open: 'fb' },
    { s: [21.5, 39.8], o: [36, 44.5], top: [4.95, 4.7], deck: roofs.bank, up: { n: 5.1, s: 5.1, f: 5.2 }, cap: '#dcdcd6' },
  ],
  things: [['cond', 36.2, 33.6, 1.4, 1.2, 5.6], ['pack', 34.5, 39.2, 1.3, 2.1, 6.4], ['box', 33.6, 39.4, 0.5, 1, 5.4], ['box', 33, 43.7, 0.5, 0.5, 5.3], ['stack', 26, 40.5, 0.16, 0.16, 5.4], ['stack', 29.6, 38.4, 0.12, 0.12, 5.3]],
  lines: [['pipe', '#a2a5a0', 0.07, 5, [34.5, 41], [34.6, 43.6], [38.8, 43.7]], ['pipe', '#a2a5a0', 0.07, 5, [36.2, 34.4], [36.2, 35.7]]],
  marks: [['#cfc9ba', 30, 41, 6, 3], ['#d2ccbe', 37.4, 39, 2.6, 5], ['#cdc7b8', 24, 42.4, 3.4, 2.4], ['#d0cabc', 30.6, 33.6, 5, 2.4]],
  front(k) {
    const { paint } = k.shop
    const trim = soft('#F2F2F0')
    // The tower: one arch over the way in, and its door behind.
    const tower = k.wall(27.4, 'Bank entry block')
    const gate: Hole = { from: 22.75, to: 25.65, base: 0, head: 3.75, arch: 1.4 }
    pierced(tower, paint, 21.2, 27.2, 0, 5.4, [gate], 0, 1.5)
    surround(tower, trim, gate, 0.26)
    tower.quad(paint, [22.75, -1.5, 0], [25.65, -1.5, 0], [25.65, -1.5, 3.75], [22.75, -1.5, 3.75])
    entry(tower, { from: 23.25, to: 25.15, base: 0, head: 2.75 }, -1.46, { trim: chalk, double: true })
    tower.quad('#cfc8b8', [22.75, 0, 0.015], [25.65, 0, 0.015], [25.65, -1.5, 0.015], [22.75, -1.5, 0.015])
    const body = k.body
    for (const s of [21.2, 27.2]) body.quad(paint, [s, 27.4, -0.3], [s, 37.2, -0.3], [s, 37.2, 5.4], [s, 27.4, 5.4])
    body.quad(paint, [21.2, 37.2, 4], [27.2, 37.2, 4], [27.2, 37.2, 5.4], [21.2, 37.2, 5.4])
    bar(tower, trim, 21.1, 27.3, 5.12, 5.4, 0, 0.12)
    ;(body.part.finish ??= {})[clay] = 'barrel-tile'
    hipped(body, clay, [21.2, 27.2], [27.4, 37.2], 5.5, [24.2, 30.4, 6.5], [24.2, 34.3, 6.5], 0.4, trim)
    // The wing: four arches with white surrounds, glass set back in each.
    const wing = k.wall(30.8, 'Bank arcade')
    const arches = [0, 1, 2, 3].map((i): Hole => ({ from: 27.75 + i * 3.08, to: 30.05 + i * 3.08, base: 0.3, head: 3.3, arch: 1.1 }))
    pierced(wing, paint, 27.2, 39.8, 0, 3.94, arches, 0, 0.4)
    for (const h of arches) {
      surround(wing, trim, h, 0.2)
      bar(wing, trim, h.from - 0.22, h.to + 0.22, 0.18, 0.3, 0, 0.1)
      glazed(wing, h, -0.4, { trim: chalk, panes: 2, rows: 2 })
    }
    bar(wing, trim, 27.2, 39.9, 3.62, 3.82, 0, 0.09)
        // The coping of tiles between the low roof and the hall's.
    body.quad(clay, [27.2, 35.85, 4.72], [39.85, 35.85, 4.72], [39.85, 36.15, 4.98], [27.2, 36.15, 4.98])
    body.quad(clay, [27.2, 36.45, 4.74], [39.85, 36.45, 4.74], [39.85, 36.15, 4.98], [27.2, 36.15, 4.98])
    k.glow(tower, [[24.2, -0.7, 3.3]], 0.9)
    k.spill(tower, [[24.2, 1.4]], 3.4)
    k.spill(wing, arches.map((h): XY => [(h.from + h.to) / 2, 1]), 2.4)
    const side = k.end(21.5, 'n')
    for (const d of [39.2, 42.2]) {
      const h: Hole = { from: d - 0.75, to: d + 0.75, base: 0.9, head: 2.9, arch: 0.6 }
      bar(side, trim, h.from - 0.12, h.to + 0.12, 0.78, 0.9, 0, 0.08)
      glazed(side, h, 0.02, { trim: chalk, panes: 2 })
    }
  },
  back(k) {
    const t = k.rear(44.5)
    backDoor(t, 24.4)
    backDoor(t, 35.4)
    louvre(t, 29, 1.6, 0.9, 0.5)
    meters(t, 27.2, 4)
    spout(t, 22.2, 4.3, '#c9ccca')
    spout(t, 39.2, 4.3, '#c9ccca')
    // A white wall round the service yard.
    const yard = k.body.group('Service yard')
    for (const [a, b] of [[[33.4, 44.5], [33.4, 46.1]], [[33.4, 46.1], [36.6, 46.1]], [[38, 44.5], [38, 46.1]]] as [XY, XY][]) yard.slab(white, [[a[0] - 0.09, a[1] - 0.09], [b[0] + 0.09, a[1] - 0.09], [b[0] + 0.09, b[1] + 0.09], [a[0] - 0.09, b[1] + 0.09]], -0.3, 1.6, '#dfded8')
  },
}

// 205 to 209 · three roofs side by side. 205 has its false front and flat canopy, 209 a covered patio along the walk.
shops['bld-0020'] = {
  ground: 0.2,
  paint: buff,
  walls: [20.05, 20.6],
  peak: 6.7,
  hang: { 'biz-0054': { z: 4.42, out: 0.12, at: 55, width: 3.3, letter: 0.34 } },
  masses: [
    { s: [40.7, 48.4], o: [20, 44.7], top: [3.5, 3.4], deck: roofs['205'], wall: soft('#D8C27A'), up: { f: 4.2 }, cap: '#e4ddc9', open: 'f' },
    { s: [48.4, 55.5], o: [20.6, 32.5], top: [4.5, 4.45], deck: roofs.tar, up: { f: 4.9, n: [4.75, 4.6] }, cap: '#d8d2c2', open: 'f' },
    { s: [55.5, 62.6], o: [20.6, 42.5], top: [4.75, 4.6], deck: '#464441', up: { f: 4.95 }, cap: '#d8d2c2', open: 'f' },
    { s: [48.4, 54.1], o: [32.5, 43], top: [3.45, 3.4], deck: '#b7b4a9' },
    { s: [54.1, 55.5], o: [32.5, 39.2], top: [3.45, 3.4], deck: '#b7b4a9' },
    { s: [48.4, 52.3], o: [43, 44.7], top: [3.4, 3.4], deck: '#b7b4a9' },
    { s: [54.1, 55.5], o: [39.2, 45.1], top: [3.05, 2.9], deck: '#e4e4df', cover: 'metal-seam' },
    { s: [52.3, 54.1], o: [43, 45.1], top: [3.05, 2.95], deck: '#e4e4df', cover: 'metal-seam' },
    { s: [62.45, 63.5], o: [19.6, 21.5], top: [6.6, 6.6], deck: '#8e8674', wall: buff, up: { f: 6.7, b: 6.7, n: 6.7, s: 6.7 }, cap: '#cfc6b0' },
  ],
  things: [
    ['pack', 61.6, 30.6, 1.75, 2.1, 5.7], ['cond', 61.6, 34.2, 0.9, 1.1, 5.5], ['fan', 61.9, 37.6, 1.1, 1.1, 6.1], ['box', 60, 40.2, 0.6, 1.1, 4.95, { tone: '#dfe0dc' }], ['box', 61.2, 40.1, 0.8, 0.8, 5.3],
    ['pack', 51.6, 33.6, 1.4, 2, 4.7], ['fan', 54.6, 33.9, 0.9, 0.9, 5], ['box', 54.8, 35.9, 0.9, 0.35, 4.2], ['fan', 48.95, 36.7, 1.05, 1.05, 5], ['box', 50, 36.7, 0.5, 0.5, 4.5],
    ['box', 43.7, 37.3, 0.6, 0.6, 4.2], ['stack', 45.2, 28.4, 0.14, 0.14, 4], ['stack', 52.6, 25.4, 0.14, 0.14, 5], ['stack', 50.4, 29.6, 0.2, 0.2, 5.1],
  ],
  lines: [
    ['pipe', '#8d8a82', 0.08, 5, [58.3, 21.2], [58.6, 24], [59.1, 33], [59.1, 39.3]], ['pipe', '#8d8a82', 0.07, 5, [57.2, 30.6], [60.7, 30.5]], ['pipe', '#dcdcd6', 0.1, 5, [56.2, 36.4], [62.3, 36.3]],
    ['pipe', '#8d8a82', 0.07, 5, [57, 36.3], [60.2, 31.8]], ['pipe', '#8d8a82', 0.07, 5, [56.3, 36], [57.2, 38.5], [58, 39.6]], ['pipe', '#8f928e', 0.09, 4, [41.2, 37.5], [44, 37.5]],
  ],
  marks: [
    ['#77736a', 45.4, 22.6, 5.2, 4], ['#8f8b81', 43.4, 30, 4, 7], ['#c2beb2', 45.6, 35, 3.6, 5.4], ['#e6e4de', 55.65, 26.6, 0.6, 12, true], ['#5f4d42', 50.6, 23.8, 3.4, 2.6], ['#66564a', 53, 28, 2.6, 4.4], ['#5b4b41', 51, 30.6, 2.2, 1.6],
    ['#575150', 58.2, 26, 2.8, 5], ['#5d5552', 60, 39.6, 3.6, 3], ['#4f4947', 60.8, 24, 2.6, 4.4], ['#8c877c', 48.9, 42.4, 0.7, 4], ['#8c877c', 52.2, 40.6, 0.9, 5.4], ['#c9c6bc', 50.4, 38.6, 2.6, 3],
  ],
  front(k) {
    const cover = k.wall(20.6, 'Street elevation')
    const high = 4.7
    // 209: dark shop windows under the cover, the buff brick of its parapet over them, and the frame its name hangs in.
    shopfront(cover, charcoal, 48.4, 62.5, 2.75, [{ from: 48.8, to: 51.9, trim: black }, { from: 51.9, to: 56.9, door: 'mid', double: true, trim: black, panes: 1 }, { from: 56.9, to: 59.6, trim: black }, { from: 59.6, to: 62.3, trim: black }])
    cover.quad(buff, [48.4, 0, 2.75], [62.5, 0, 2.75], [62.5, 0, high], [48.4, 0, high])
    ;(cover.part.finish ??= {})[buff] = 'brick'
    ;(k.body.part.finish ??= {})[buff] = 'brick'
    bar(cover, soft('#333333'), 53.25, 56.75, 3.92, 4.94, 0, 0.1)
    bar(cover, '#b9cdb0', 53.33, 56.67, 4, 4.86, 0.1, 0.02)
    const roof = k.wall(20.6, 'Patio cover')
    ;(roof.part.finish ??= {})['#e2e3de'] = 'metal-seam'
    plate(roof, 48.5, 57.6, 0, 3.9, [3.72, 3.42], 0.09, { top: '#e2e3de', under: '#c9cbc6' })
    // South of the white sheets the cover goes on as an arbor of weathered boards to the next shop: ten of them across, on a frame of
    // four beams, over a dark lining that shows between them (aerial). The lidar finds it level at 3.5 meters.
    const [weathered, beam, lining] = ['#94846f', '#6f6151', '#4f463c']
    roof.part.finish[weathered] = 'wood'
    roof.part.finish[beam] = 'wood'
    plate(roof, 57.62, 62.5, 0.45, 3.85, [3.42, 3.42], 0.04, { top: lining, under: lining })
    for (const x of [57.68, 62.44]) roof.box(beam, x, 2.15, 3.4, 0.14, 3.6, 0.18)
    for (const y of [0.42, 3.88]) roof.box(beam, 60.06, y, 3.36, 4.9, 0.14, 0.2)
    for (let i = 0; i < 10; i++) roof.box(weathered, 57.99 + i * 0.46, 2.15, 3.52, 0.3, 3.75, 0.06)
    bar(roof, timber, 48.5, 62.5, 3.22, 3.42, 3.7, 0.12)
    for (const x of [48.65, 50.5, 53.3, 56, 59, 62.35]) post(roof, timber, x, 3.76, 3.24, 0.13)
    const strings = k.wall(20.6, 'String lights')
    lit(strings)
    k.glow(strings, festoon(strings, [48.6, 50.5, 53.3, 56, 59, 62.4].map((x): V => [x, 3.9, 3.3]), { sag: 0.12, every: 0.62 }))
    k.glow(strings, festoon(strings, [[53.2, 0.16, 5], [56.8, 0.16, 5]], { sag: 0.04, every: 0.5 }))
    const tables = k.wall(20.6, 'Outdoor seating')
    for (const [x, y] of [[50.2, 2.2], [53.4, 2.4], [57.6, 2.4], [60.8, 2.2]]) set(tables, x, y, { r: 0.42, top: timber, chair: '#2f3336', seats: 4, turn: 0.78 })
    k.spill(cover, [[50.4, 2.6], [54.2, 2.6], [58, 2.6], [61, 2.6]], 3.4)
    // The two lanterns on the piers of 205 (fronts.ts).
    const lanterns = k.wall(20.03, 'Lanterns of 205')
    k.glow(lanterns, [[41.55, 0.95, 2.3], [46.19, 0.95, 2.3]], 0.6)
    k.spill(lanterns, [[42, 1.8], [46.2, 1.8]], 2.9)
  },
  back(k) {
    const a = k.rear(44.7)
    backDoor(a, 42.4)
    backDoor(a, 49.6, '#7f8583')
    louvre(a, 45, 1.7, 0.9, 0.5)
    meters(a, 46.4, 2.9, 2)
    const b = k.rear(42.5)
    backDoor(b, 58.4, '#7f8583')
    louvre(b, 60.6, 2, 0.7, 0.45)
    spout(b, 62.1, 4.3, '#b8ae98')
    backDoor(k.rear(45.1), 53.3, '#7f8583', 0.9)
    // A low blue-gray awning over the side door, and a yellow cover on something in the yard: both are in the aerial.
    awning(k.end(40.7, 'n'), 38, 40.2, 2.95, 2.6, 0.75, { cloths: ['#8494a1'], valance: 0.14 })
    const yard = k.body.group('Yard at the back')
    yard.slab('#b9b4a6', [[60.8, 42.7], [62.9, 42.7], [62.9, 44.7], [60.8, 44.7]], -0.25, 1.86, '#d9b84a')
    dumpster(yard, 57, 45.6, 1.8, 1.1, 1.3, '#3d5a47')
    dumpster(yard, 47, 45.5, 0.6, 0.7, 1.05, '#2f4c3a')
    dumpster(yard, 46.2, 45.5, 0.6, 0.7, 1.05, '#33495e')
  },
}

// 210 · one low building with a green ribbed shed roof on white piers over its patio.
shops['bld-0021'] = {
  ground: 0.2,
  paint: soft('#DED6C7'),
  walls: [18],
  masses: [
    { s: [39.95, 47.5], o: [18, 32.4], top: [3.5, 3.45], deck: roofs['210'], up: { f: 4.1 }, wall: soft('#DED6C7'), cap: '#c9ccca', open: 'f' },
    { s: [41.5, 46.4], o: [32.4, 40.2], top: [3.45, 3.4], deck: roofs['210'] },
    { s: [41.3, 44.6], o: [40.2, 44], top: [3.1, 3], deck: '#dcdad4' },
    { s: [44.6, 46.6], o: [40.2, 44], top: [2.6, 2.4], deck: '#7a4a3c', cover: 'metal-seam' },
  ],
  things: [['stack', 44, 24.4, 0.14, 0.14, 4], ['stack', 41.6, 28.4, 0.2, 0.2, 4.1], ['fan', 43.9, 36.4, 0.85, 0.85, 4.5], ['cond', 42.8, 42, 0.85, 0.85, 3.95]],
  lines: [['pipe', '#a2a5a0', 0.07, 4, [43.9, 37.2], [43, 40]]],
  marks: [['#8c8a84', 42.1, 29.7, 1.4, 1.1], ['#9b9992', 45.6, 29, 1.1, 1.5], ['#c6c3ba', 43.4, 20, 4, 1.6], ['#cfcdc6', 45.2, 36, 1.2, 3]],
  front(k) {
    const t = k.wall(18)
    const gray = soft('#A9ADAD')
    shopfront(t, k.shop.paint, 39.95, 47.5, 3.2, [{ from: 40.1, to: 42, trim: dark, panes: 1 }, { from: 42, to: 45.4, door: 'mid', trim: dark, panes: 1, wide: 1 }, { from: 45.4, to: 47.35, trim: dark, panes: 1 }])
    t.quad(gray, [39.95, 0.01, 3.2], [47.5, 0.01, 3.2], [47.5, 0.01, 3.9], [39.95, 0.01, 3.9])
    const roof = k.wall(18, 'Patio roof')
    const green = soft('#7FA37A')
    ;(roof.part.finish ??= {})[green] = 'metal-seam'
    plate(roof, 39.9, 47.5, 0.02, 2.5, [3.2, 2.68], 0.06, { top: green, edge: shadeOf(green, -0.18), under: '#dfe1db' })
    bar(roof, white, 39.95, 47.45, 2.46, 2.66, 2.2, 0.12)
    for (const x of [40.1, 41.95, 43.75, 45.55, 47.35]) post(roof, white, x, 2.26, 2.48, 0.2)
    const tables = k.wall(18, 'Outdoor seating')
    for (const [x, s] of [[41.1, 0], [43, 1], [44.8, 0], [46.5, 1]] as const) set(tables, x, 1.35, { r: 0.38, top: '#7d8183', chair: '#2f3336', seats: 2, turn: s ? 0.4 : -0.3 })
    k.glow(roof, [41.1, 43.75, 46.4].map((x): V => [x, 1.4, 2.65]), 0.75)
    k.spill(roof, [[41.4, 2], [43.75, 2], [46.1, 2]], 3)
  },
  back(k) {
    const t = k.rear(44)
    backDoor(t, 42.6)
    backDoor(t, 45.6, '#7f8583', 0.9)
    meters(k.rear(40.2), 45.1, 3, 1)
    dumpster(k.body.group('Yard at the back'), 40.4, 40.6, 0.6, 0.7, 1.05, '#2f4c3a')
  },
}

// 211 and 213 · buff brick under a white coated roof, a flat canopy along the walk, white caps on the parapet.
shops['bld-0022'] = {
  ground: 0.25,
  paint: soft('#C8A97E'),
  made: 'brick',
  walls: [19.9],
  masses: [{ s: [62.65, 77.95], o: [19.9, 39.1], top: [4.25, 4.05], deck: roofs['211'], up: { f: 4.7, n: [4.45, 4.25], s: [4.45, 4.25] }, cap: white, open: 'f' }],
  things: [
    ['pack', 65.7, 29.3, 1.2, 1.9, 5.25], ['box', 64.75, 29.7, 0.5, 0.7, 4.9], ['pack', 69.6, 27.3, 1.25, 1.85, 5.25], ['box', 68.6, 27.6, 0.5, 0.7, 4.9], ['pack', 75.3, 27.3, 1.2, 1.85, 5.25], ['box', 74.3, 27.6, 0.5, 0.7, 4.9],
    ['pad', 65.1, 37.9, 1.5, 1.6, 4.25, { tone: '#cfccc3' }], ['stack', 71, 38.2, 0.2, 0.2, 4.6], ['stack', 76.9, 37.8, 0.2, 0.2, 4.6], ['stack', 67.2, 34, 0.12, 0.12, 4.5], ['stack', 73, 33.4, 0.12, 0.12, 4.5],
  ],
  lines: [['pipe', '#a2a5a0', 0.07, 5, [65.7, 30.4], [65.9, 38.6]], ['pipe', '#a2a5a0', 0.07, 5, [69.6, 28.4], [70.2, 38.6]], ['pipe', '#a2a5a0', 0.07, 5, [75.3, 28.4], [75.5, 38.6]]],
  marks: [['#c9c5ba', 66.6, 23.4, 3.4, 1.6], ['#cfccc3', 73.8, 37.4, 4, 1.4], ['#b9b4a7', 69.8, 30.2, 1.2, 1.8], ['#bdb8ab', 65.6, 31.6, 1, 1.4], ['#bfbaad', 75.3, 29.2, 1, 1.3]],
  front(k) {
    const { paint } = k.shop
    const t = k.wall(19.9)
    const wood = '#7a5638'
    ;(t.part.finish ??= {})[paint] = 'brick'
    t.part.finish[wood] = 'wood'
    shopfront(t, paint, 62.65, 77.95, 4.45, [
      { from: 63.2, to: 66.4, trim: bronze, panes: 2 },
      { from: 66.4, to: 70.25, door: 'to', made: 'panel', paint: wood, trim: bronze, back: 0.45, panes: 1 },
      { from: 70.55, to: 74.4, door: 'from', made: 'panel', paint: wood, trim: bronze, back: 0.45, panes: 1 },
      { from: 74.4, to: 77.5, trim: bronze, panes: 2 },
    ])
    // The parapet steps up over the middle, and its piers have caps of their own.
    bar(t, paint, 68, 73, 4.45, 4.62, -0.2, 0.2)
    bar(t, white, 67.95, 73.05, 4.6, 4.72, -0.24, 0.3)
    for (const x of [68, 73, 77.7]) {
      t.box(paint, x, -0.1, 4.3, 0.5, 0.32, 0.38)
      t.box(white, x, -0.1, 4.68, 0.6, 0.42, 0.08)
    }
    const roof = k.wall(19.9, 'Canopy')
    plate(roof, 62.9, 77.9, 0, 3.8, [3.02, 2.84], 0.14, { top: '#c6baa1', edge: '#34373a', under: '#e2ded3' })
    for (const x of [63.05, 66.75, 70.4, 74.1, 77.75]) {
      roof.rod('#34373a', [x, 3.6, 0], [x, 3.6, 2.85], 0.045, 0.045, 6)
      bar(roof, '#34373a', x - 0.04, x + 0.04, 2.75, 2.85, 0, 3.6)
    }
    for (const x of [68.6, 72.2]) k.lantern(k.wall(19.9, 'Lamps at the doors'), x - 0.95 * Math.sign(70.4 - x), 1.95)
    k.spill(roof, [[64.8, 2.6], [68.6, 2.6], [72.2, 2.6], [76, 2.6]], 2.8)
  },
  back(k) {
    // The bays of the back wall step in and out by a meter, with doors under small white hoods where it steps back.
    const { paint, ground } = k.shop
    const t = k.rear(39.1)
    const high = 4.05 - ground
    for (const [a, b] of [[62.65, 64], [65.5, 66.4], [68.9, 69.8], [71.3, 73.7], [77.1, 77.95]]) k.block(t, paint, a, b, 0, 1.2, -0.3, high - 0.35, '#d8d5cc')
    for (const [a, b] of [[64, 65.6], [70, 71.3], [74, 76]]) hood(t, a, b, 2.4, 1.3, white)
    backDoor(t, 64.8)
    backDoor(t, 70.6)
    backDoor(t, 75)
    louvre(t, 67.6, 1.5, 1.1, 0.6)
    meters(k.rear(40.3), 72, 3.2, 2)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 75.3, 45, 0.6, 0.7, 1.05, '#2f4c3a')
    dumpster(yard, 74.5, 45, 0.6, 0.7, 1.05, '#33495e')
    fence(yard, [77.7, 41], [77.7, 45.6], 1.8, '#8f8a80')
  },
}
// 212 to 216 · a cream parapet over a striped awning on five white piers; two roofs of different height behind it.
shops['bld-0023'] = {
  ground: 0.2,
  paint: soft('#E6E1D3'),
  made: 'stucco',
  walls: [18],
  hang: { 'biz-0036': { z: 3.86, out: 0.06, letter: 0.3 } },
  masses: [
    { s: [47.5, 55], o: [18, 37.6], top: [4.15, 4.1], deck: roofs['212'], up: { f: 4.6 }, cap: white, open: 'f' },
    { s: [55, 57], o: [18, 23], top: [4.4, 4.4], deck: '#908f89', up: { f: 4.6 }, cap: white, open: 'f' },
    { s: [57, 62.9], o: [18, 23], top: [3.55, 3.5], deck: roofs['214'], up: { f: 4.6 }, cap: white, open: 'fb' },
    { s: [56, 62.9], o: [23, 36.4], top: [3.5, 3.45], deck: roofs['214'], open: 'f' },
  ],
  things: [
    ['pack', 51.6, 31.7, 1.9, 1.2, 5.2, { turn: true }], ['pack', 59.8, 29.7, 1.2, 2, 4.7], ['pad', 59.4, 27.4, 0.9, 0.7, 3.7, { tone: '#c7c4ba' }], ['box', 61, 33, 0.5, 0.5, 4.5], ['stack', 51.9, 26.2, 0.3, 0.3, 4.75],
    ['box', 62.3, 18.75, 0.8, 0.7, 4.1, { tone: '#8f928e' }], ['stack', 49.4, 22.4, 0.14, 0.14, 4.7], ['stack', 58, 33.8, 0.14, 0.14, 4.1],
  ],
  lines: [
    ...[21.2, 24.3, 27.3, 30.4, 33.4].map((o): NonNullable<Shop['lines']>[number] => ['seam', '#4f504c', 0.14, 0, [47.8, o], [54.9, o]]),
    ['pipe', '#8d8a82', 0.07, 5, [51.6, 32.5], [51.4, 37.2]], ['pipe', '#a2a5a0', 0.07, 5, [59.8, 30.9], [59.6, 36]],
  ],
  marks: [
    ['#7b5f49', 52, 21.9, 1.9, 1.6, true], ['#5b7793', 52.1, 24, 1.7, 1.5, true], ['#6c5a4b', 50, 28.6, 2, 2.4], ['#9a9b95', 53.4, 34.6, 2.4, 3.6], ['#d6d5cf', 60, 25, 4.4, 3], ['#96948c', 58, 28.2, 2, 3.4], ['#9a7a5f', 58.7, 29.6, 0.9, 1.6], ['#a3a198', 61.4, 30, 1.6, 5],
  ],
  front(k) {
    const { paint } = k.shop
    const t = k.wall(18)
    const front = '#33363a'
    shopfront(t, front, 47.5, 62.9, 2.95, [
      { from: 47.8, to: 51.2, trim: dark, panes: 2 }, { from: 51.2, to: 54.9, door: 'to', trim: dark, panes: 2, back: 0.5 },
      { from: 55.6, to: 59.2, door: 'from', trim: dark, panes: 2, back: 0.5 }, { from: 59.2, to: 62.6, trim: dark, panes: 2 },
    ])
    t.quad(paint, [47.5, 0, 2.95], [62.9, 0, 2.95], [62.9, 0, 4.4], [47.5, 0, 4.4])
    ;(t.part.finish ??= {})[paint] = 'stucco'
    const cloth = k.wall(18, 'Striped awning')
    awning(cloth, 47.55, 62.85, 3.15, 2.55, 2.45, { cloths: ['#1a1a1a', '#f2f2f2'], wide: 0.3, valance: 0.24, bars: 5 })
    for (let i = 0; i < 5; i++) post(cloth, '#f4f4f2', 47.9 + i * 3.65, 2.3, 2.5, 0.32)
    const lamps = k.wall(18, 'Lamps on the parapet')
    for (const x of [48.3, 51.8, 55.3, 58.9, 62.5]) k.lamp(lamps, x, 4.15)
    k.spill(lamps, [[49.4, 2.9], [53, 2.9], [57.2, 2.9], [61, 2.9]], 3.2)
    const tables = k.wall(18, 'Outdoor seating')
    for (const [x, y] of [[49.6, 1.25], [53, 1.25], [57.2, 1.25], [60.8, 1.25]]) set(tables, x, y, { r: 0.38, top: '#6f7375', chair: '#2f3336' })
    for (const [x, y] of [[59, 3.4], [54.4, 3.4]]) {
      set(tables, x, y, { r: 0.42, top: '#6f7375', chair: '#2f3336', seats: 4 })
      parasol(tables, x, y, 0, '#74777a')
    }
  },
  back(k) {
    // Shades on posts behind both shops, as the lidar of 2025 has them. The aerial has timber rims round gray-blue cloth.
    const t = k.body.group('Shades at the back')
    const cloth = '#8a97a0'
    for (const [s0, s1, o0, o1, a, b] of [[49, 52.8, 37.7, 43, 3.3, 3], [57, 60, 36.6, 42.7, 2.95, 2.85], [60.1, 62.9, 40.5, 42.7, 2.95, 2.9]] as const) {
      plate(t, s0, s1, o0, o1, [a, b], 0.05, { top: cloth, edge: timber, under: '#6f7b84' })
      for (const s of [s0 + 0.1, s1 - 0.1]) for (const o of [o0 + 0.15, o1 - 0.1]) post(t, timber, s, o, b, 0.1, -0.25)
    }
    t.quad('#c9ccc8', [47.8, 43, 2.3], [53, 43, 2.3], [53, 44.2, 2.75], [47.8, 44.2, 2.75])
    t.quad('#c9ccc8', [47.8, 45.4, 2.3], [53, 45.4, 2.3], [53, 44.2, 2.75], [47.8, 44.2, 2.75])
    for (const s of [47.9, 52.9]) for (const o of [43.1, 45.3]) post(t, steel, s, o, 2.3, 0.08, -0.25)
    for (const [x, y] of [[50.8, 40.2], [58.5, 39.4], [61.4, 41.5]]) set(t, x, y, { r: 0.45, top: timber, seats: 4, z: -0.2 })
    const a = k.rear(37.6)
    backDoor(a, 48.6, '#7f8583')
    louvre(a, 53.6, 1.8, 0.8, 0.5)
    const b = k.rear(36.4)
    backDoor(b, 58, '#7f8583')
    meters(b, 61.4, 3.2, 1)
    planting(k.body.group('Hedge at the back'), 54.5, 64.6, 43.1, 44.8, -0.25, 0.8, 1.5)
  },
}

// 215 A to C · red brick piers under a deep flat roof, a red cloth hanging from its edge.
shops['bld-0024'] = {
  ground: 0.2,
  paint: soft('#9B4A3A'),
  made: 'brick',
  walls: [17.4],
  masses: [{ s: [78, 92.1], o: [19.3, 43], top: [3.55, 3.45], deck: roofs['215'], cap: '#c9c1b0', open: 'f' }],
  things: [
    ['pack', 87.2, 24.7, 1.7, 1.8, 4.7, { turn: true }], ['fan', 86.5, 31.9, 0.9, 0.9, 4.9], ['cond', 90.7, 30.8, 0.9, 0.9, 4.7], ['cond', 90.7, 33.2, 0.9, 0.9, 4.7], ['cond', 90.6, 34.7, 1.05, 1.05, 4.6], ['box', 90.8, 36.4, 0.6, 1.6, 4.2, { tone: '#c6c9c5' }],
    ['fan', 81.4, 39.8, 0.85, 0.85, 4.7], ['box', 89, 41.8, 0.8, 0.8, 4.5], ['box', 89.7, 32, 0.35, 0.9, 4.1, { tone: '#d9dbd8' }], ['stack', 83, 28, 0.14, 0.14, 4.1], ['stack', 80.6, 34.4, 0.14, 0.14, 4.1],
  ],
  lines: [['pipe', '#8d8a82', 0.07, 4, [90.6, 37.4], [90.6, 42.6]], ['pipe', '#8d8a82', 0.07, 4, [87.4, 25.7], [87.6, 34], [90, 34.2]], ['pipe', '#a2a5a0', 0.06, 4, [81.4, 38.8], [82, 30]]],
  marks: [['#e2e0da', 91.3, 22.9, 1.2, 1.6, true], ['#857c6e', 82, 24, 5, 5], ['#8a8071', 88.6, 28, 3.6, 3], ['#bbb2a1', 81, 31, 4.4, 4.4], ['#8e8475', 85, 38, 4, 5], ['#7c7365', 90, 39.6, 2.4, 3], ['#b9b0a0', 88, 20.6, 5, 1.8]],
  front(k) {
    const { paint } = k.shop
    const t = k.wall(19.3)
    const piers: number[] = [78, 84.2, 89.1, 92.1]
    shopfront(t, '#d9d2c4', 78, 92.1, 3.05, [
      { from: 78.45, to: 83.8, door: 'to', trim: silver, panes: 2, sill: 0.45 }, { from: 84.6, to: 88.75, door: 'to', trim: silver, panes: 2, sill: 0.45 }, { from: 89.5, to: 91.7, door: 'to', trim: silver, panes: 1, sill: 0.45 },
    ])
    ;(t.part.finish ??= {})[paint] = 'brick'
    // Piers of red brick between the shops, and a low wall of it under each window.
    piers.forEach((x, i) => k.block(t, paint, Math.max(78, x - 0.36), Math.min(92.1, x + 0.36), 0, i % 3 ? 0.32 : 1.9, 0, 3.05))
    const roof = k.wall(19.3, 'Roof over the walk')
    ;(roof.part.finish ??= {})[roofs['215']] = 'membrane'
    plate(roof, 78, 92.1, 0, 1.9, [3.05, 3.05], 0.3, { top: roofs['215'], edge: '#d8d1c0', under: '#e6e2d8' })
    const red = soft('#B22A2A')
    const cloth = k.wall(17.4, 'Red awning')
    awning(cloth, 84.3, 92, 3.02, 2.42, 0.16, { cloths: [red], valance: 0.2, y: 0.02 })
    const under = k.wall(19.3, 'Lamps under the roof')
    lit(under)
    for (const x of [81, 86.7, 90.6]) under.quad(bulb, [x - 0.15, 1, 3.04], [x + 0.15, 1, 3.04], [x + 0.15, 1.3, 3.04], [x - 0.15, 1.3, 3.04])
    k.glow(under, [81, 86.7, 90.6].map((x): V => [x, 1.15, 2.95]), 0.85)
    k.spill(under, [[81, 2], [86.4, 2], [90.4, 2]], 3.3)
  },
  back(k) {
    const t = k.rear(43)
    for (const x of [80.4, 86.2, 90.2]) backDoor(t, x)
    louvre(t, 83, 1.6, 0.8, 0.5)
    louvre(t, 88.4, 1.6, 0.8, 0.5)
    meters(t, 81.8, 3, 3)
    spout(t, 78.5, 3.2, '#a4553f')
  },
}

/**
 * 218 and 220. The aerial and the lidar show the cover the survey calls "dark canopy over front patio with string
 * lights": a charcoal cloth over the south side of the patio, on the left hand of one who stands in the street, between
 * the tables and the side wall of 230. It is lowest along its open side and rises toward that wall. No source shows what
 * carries it, so the posts are the ordinary steel ones, where the seams of the cloth fall. The City's outline takes this
 * cover for a wing of the building, which is why a blank wall stood here before.
 */
shops['bld-0025'] = {
  ground: 0.22,
  paint: soft('#EDEAE0'),
  walls: [26.9, 15],
  masses: [
    { s: [62.9, 93.2], o: [26.9, 43], top: [4.15, 4.05], deck: roofs['218'], cap: '#d9d4c8', open: 'fs' },
    { s: [78.8, 86.5], o: [43, 45.5], top: [3, 2.9], deck: '#dcd9d1' },
  ],
  things: [
    ['cond', 84.7, 32.4, 1.6, 1.3, 5.6], ['cond', 80.2, 36.8, 1.65, 1.3, 5.6], ['cond', 88.8, 38.5, 1.35, 1.65, 5.5], ['pack', 71.95, 39.5, 2.4, 1.6, 5.15, { turn: true }], ['fan', 86.2, 39.8, 0.95, 0.95, 5.7, { tone: '#d8dad6' }],
    ['box', 78.8, 42.4, 0.8, 0.8, 4.8, { tone: '#e6e7e3' }], ['box', 64.8, 41.8, 0.55, 0.55, 5], ['stack', 64.4, 33.8, 0.34, 0.34, 4.6], ['box', 92.2, 29.2, 0.6, 0.6, 4.6, { tone: '#e6e7e3' }], ['box', 89.3, 42.4, 0.45, 0.45, 4.6],
    ['pad', 64.5, 40, 0.8, 0.8, 4.2, { tone: '#cdc7ba' }], ['pad', 68, 32.4, 0.9, 0.9, 4.2, { tone: '#cdc7ba' }], ['stack', 76.4, 30.2, 0.14, 0.14, 4.7], ['stack', 70.6, 34.6, 0.14, 0.14, 4.7],
  ],
  lines: [
    ['pipe', '#a2a5a0', 0.08, 5, [86.3, 33.2], [92.7, 34], [92.4, 42.5]], ['pipe', '#a2a5a0', 0.08, 5, [84, 33], [79, 40]], ['duct', '#8a5b42', 0.45, 4.9, [86.2, 40.3], [86.2, 42.3]], ['duct', '#8a5b42', 0.4, 4.7, [83.6, 41], [85.4, 41.6]],
    ['seam', '#8f897a', 0.07, 0, [72.6, 27], [88.6, 42.9]],
  ],
  marks: [
    ['#8f8676', 70, 30, 7, 3.4], ['#c6bfb1', 76, 34.6, 6, 4], ['#8a8172', 82.6, 29.4, 4.4, 2.4], ['#90664e', 86.4, 41.4, 2.2, 1.5], ['#887e6f', 90.6, 31.6, 3, 4], ['#c9c2b4', 66.8, 37, 4.4, 4.6], ['#8d8474', 75, 40.6, 4, 2.4], ['#7f7566', 84.6, 35.4, 2.4, 2.8], ['#99907f', 80, 39.4, 3, 2.4],
  ],
  front(k) {
    const { paint } = k.shop
    const t = k.wall(26.9)
    const top = 3.88
    shopfront(t, paint, 62.9, 93.2, top, [
      { from: 63.4, to: 66.8, trim: dark, panes: 2, sill: 0.55 }, { from: 66.8, to: 70.9, trim: dark, panes: 3, sill: 0.55 }, { from: 70.9, to: 74.6, door: 'to', trim: dark, panes: 2, sill: 0.55 },
      { from: 77.6, to: 79.5, door: 'mid', trim: dark, wide: 1.05, panes: 1, sill: 0.02 }, { from: 79.9, to: 82.7, trim: dark, panes: 2, sill: 0.75 }, { from: 82.7, to: 85.5, trim: dark, panes: 2, sill: 0.75 }, { from: 85.5, to: 88.4, trim: dark, panes: 2, sill: 0.75 },
    ])
    // 218: a long white cloth down from the edge of the roof, its ends cut on a slope.
    const cloth = k.wall(26.9, 'White awning')
    const pale = '#f2f2f0'
    const [y, foot] = [1, 2.98]
    cloth.quad(pale, [65.7, 0.03, top - 0.08], [74.2, 0.03, top - 0.08], [74.5, y, foot], [65.4, y, foot])
    cloth.quad(pale, [65.4, y, foot], [74.5, y, foot], [74.5, y + 0.01, foot - 0.28], [65.4, y + 0.01, foot - 0.28])
    for (const [a, b] of [[65.7, 65.4], [74.2, 74.5]]) {
      cloth.quad(pale, [a, 0.03, top - 0.08], [b, y, foot], [b, y, foot - 0.28], [b, 0.03, foot - 0.28])
    }
    bar(cloth, steel, 65.45, 74.45, foot - 0.03, foot, y - 0.05, 0.03)
    const lamps = k.wall(26.9, 'Lamps on the edge of the roof')
    for (const x of [79.1, 80.8, 83.2, 85.1, 86.5, 92.3]) k.lamp(lamps, x, top - 0.02)
    k.spill(lamps, [[65, 1.6], [69, 1.6], [73, 1.6], [79.5, 1.6], [84.2, 1.6]], 3.2)
    patio220(k)
  },
  back(k) {
    const t = k.rear(43)
    backDoor(t, 66, '#8d8f8a')
    backDoor(t, 75.6, '#8d8f8a')
    louvre(t, 69, 2.6, 1.1, 0.5)
    k.block(t, '#dfe1dd', 71.9, 72.8, 0, 0.6, 0.3, 1.5)
    meters(t, 77, 3.4, 2)
    spout(t, 63.4, 3.8, '#d9d4c8')
    const low = k.rear(45.5)
    backDoor(low, 81.4, '#8d8f8a')
    louvre(low, 84.6, 1.4, 0.7, 0.5)
    // The yard beside the low part: a stair against the wall and a fence round it.
    const yard = k.body.group('Service yard')
    for (let i = 0; i < 7; i++) yard.box('#8f9490', 90.5, 45.2 - i * 0.24, -0.2 + i * 0.28, 0.8, 0.26, 0.05)
    for (const s of [90.1, 90.9]) yard.quad('#6f7471', [s, 45.4, 0.75], [s, 43.5, 2.8], [s, 43.5, 2.86], [s, 45.4, 0.81])
    fence(yard, [86.6, 45.4], [92, 45.4], 1.9, '#9a958a')
    dumpster(yard, 87.8, 44.4, 1.5, 1, 1.25, '#3d5a47')
  },
}
/** The patio before 220: the cover on its left-hand side, its lights, its tables and its planters. */
function patio220(k: Kit) {
  const at = (name: string) => k.wall(0, name)
  // In this frame the second number is minus the offset, so that places can be read off the plan.
  const o = (d: number) => -d
  const low = 2.62,
    ink = soft('#2B2B2B'),
    cloth = '#3f434a'
  const roof = at('Dark canopy over the patio')
  const [s0, s1] = [89.65, 93.15]
  const seams = [15.6, 18, 20.4, 22.8, 25.2]
  const lift = (s: number) => low + 0.06 + ((s - s0) / (s1 - s0)) * 0.44
  for (let i = 1; i < seams.length; i++) {
    const [a, b] = [o(seams[i - 1]), o(seams[i])]
    const paint = i % 2 ? cloth : shadeOf(cloth, 0.05)
    // The cloth hangs a little between its bars.
    const m = (a + b) / 2
    roof.quad(paint, [s0, a, lift(s0)], [s1, a, lift(s1)], [s1, m, lift(s1) - 0.05], [s0, m, lift(s0) - 0.05])
    roof.quad(paint, [s0, m, lift(s0) - 0.05], [s1, m, lift(s1) - 0.05], [s1, b, lift(s1)], [s0, b, lift(s0)])
    roof.quad(paint, [s0, a, lift(s0)], [s0, b, lift(s0)], [s0 - 0.01, b, low - 0.2], [s0 - 0.01, a, low - 0.2])
  }
  // The valance along the street, following the rise of the cloth.
  roof.quad(cloth, [s0, o(15.6), lift(s0)], [s1, o(15.6), lift(s1)], [s1, o(15.6) + 0.01, lift(s1) - 0.3], [s0, o(15.6) + 0.01, lift(s0) - 0.26])
  // The second piece, lower and a shade lighter, over the way in at the wall.
  const back = shadeOf(cloth, 0.12)
  roof.quad(back, [88.75, o(25.2), 2.62], [93.15, o(25.2), 2.86], [93.15, o(26.88), 2.98], [88.75, o(26.88), 2.74])
  roof.quad(back, [88.75, o(25.2), 2.62], [88.75, o(26.88), 2.74], [88.74, o(26.88), 2.5], [88.74, o(25.2), 2.4])
  roof.quad(back, [88.75, o(25.2), 2.62], [89.7, o(25.2), 2.68], [89.7, o(25.2), 2.44], [88.75, o(25.2), 2.4])
  // Its frame: posts along the open side, a rail over them, and a bar under each seam to the wall of 230.
  const steelwork = '#34373a'
  for (const d of seams) {
    post(roof, steelwork, s0 + 0.05, o(d) - (d < 16 ? 0.06 : 0), lift(s0) - 0.02, 0.075)
    roof.rod(steelwork, [s0 + 0.05, o(d) - 0.03, lift(s0) - 0.05], [s1, o(d) - 0.03, lift(s1) - 0.05], 0.022, 0.022, 4)
  }
  roof.rod(steelwork, [s0 + 0.05, o(15.65), low], [s0 + 0.05, o(25.2), low], 0.024, 0.024, 4)
  // The lights: along the open side and the street edge, and back and forth under the cloth.
  const strings = at('String lights')
  lit(strings)
  k.glow(strings, festoon(strings, seams.map((d): V => [s0 - 0.05, o(d) + (d < 16 ? 0.02 : 0), 2.44]), { sag: 0.2, every: 0.5, bulb }), 0.3, { at: [88.6, o(20.6), 0.15], reach: 7 })
  k.glow(strings, festoon(strings, [[s0, o(15.55), 2.42], [91.4, o(15.55), 2.62], [s1, o(15.55), 2.8]], { sag: 0.12, every: 0.5, bulb }))
  k.glow(strings, festoon(strings, [[s0, o(18), 2.5], [s1, o(19.2), 2.85], [s0, o(20.4), 2.5], [s1, o(21.6), 2.85], [s0, o(22.8), 2.5], [s1, o(24), 2.85], [s0, o(25.1), 2.5]], { sag: 0.14, every: 0.6, bulb }))
  // The furniture, each piece where the aerial has it. The aerial shows the round tops; the chairs are read as dark.
  const t = at('Outdoor seating')
  for (const d of [16.9, 18.9, 21.05, 23.15]) {
    roundTable(t, 89.05, o(d), 0, 0.35, 1.05, '#e4dcc8', '#3a3d3f', 12)
    for (const a of [2.5, 3.8]) seat(t, 89.05 + 0.62 * Math.cos(a), o(d) + 0.62 * Math.sin(a), 0, a, '#2c2f31', 0.74, 0)
  }
  for (const [s, d, a] of [[84.1, 17.85, 0.3], [86.4, 17.8, 0.9], [83.6, 22.6, 0.6], [86.25, 22.7, 0.2]]) set(t, s, o(d), { r: 0.65, top: '#ddd2ba', chair: '#2c2f31', seats: 4, turn: a })
  for (const [s, d, a] of [[83.3, 20.3, 0], [86.45, 20.2, 0.5]]) set(t, s, o(d), { r: 0.4, top: soft('#D07A3C'), chair: '#2c2f31', seats: 2, turn: a })
  // Under the cloth nothing can be seen from the air. Two tables stand there, where the lidar has returns from table height.
  for (const d of [18, 21.8]) set(t, 91.6, o(d), { r: 0.5, top: timber, chair: '#2c2f31', seats: 4, turn: 0.78 })
  // The red and the teal umbrella of the April 2022 view. The aerial of the winter after shows none open.
  parasol(t, 83.6, o(22.6), 0, '#b23a2e', 1.32, 2.6)
  parasol(t, 86.25, o(22.7), 0, '#3f8f8c', 1.32, 2.6)
  // Planters: a low fence of them along the street under the cloth, and two beds with tan rims against the front wall.
  const beds = at('Planters')
  ;(beds.part.finish ??= {})[timber] = 'wood'
  const trough = (a: number, b: number, near: number, far: number, high: number, rim: string, step = 0.4) => {
    beds.slab(rim, [[a, o(far)], [b, o(far)], [b, o(near)], [a, o(near)]], 0, high, '#4d4238')
    planting(beds, a + 0.08, b - 0.08, o(far) + 0.06, o(near) - 0.06, high - 0.08, step, 0.42)
  }
  for (const [a, b] of [[89.9, 90.95], [91.05, 92.1], [92.2, 93.1]]) trough(a, b, 15.75, 16.15, 0.62, timber, 0.32)
  trough(74.6, 77.4, 25.9, 26.88, 0.5, '#c7b48a')
  trough(79.7, 88.3, 25.9, 26.88, 0.5, '#c7b48a')
  for (const s of [80.1, 80.6, 81.1]) beds.box('#b5402f', s, o(26.1), 0.5, 0.22, 0.2, 0.24)
  // The step at the door, and what is left of the parking bays the tables stand on: lines and wheel stops.
  beds.box('#8a4f3f', 78.35, o(26.4), 0, 0.9, 0.95, 0.04)
  beds.box(ink, 79.15, o(26.4), 0, 0.7, 0.95, 0.03)
  const lines = at('Parking bays')
  lines.part.lay = 'paint'
  for (const s of [79.4, 82.1, 84.8, 87.4]) lines.quad('#d8d4c6', [s - 0.05, o(24.6), 0.02], [s + 0.05, o(24.6), 0.02], [s + 0.05, o(19), 0.02], [s - 0.05, o(19), 0.02])
  for (const [a, b] of [[78, 79], [79.9, 81.7], [82.5, 84.3], [85.2, 87]]) beds.box('#cfccc2', (a + b) / 2, o(23.95), 0, b - a, 0.16, 0.13)
}
