// The southern half of East Davis Boulevard as it stands today, from the long arcade to the lawn at 340. The numbers of a
// roof are lidar heights; the heights in a front are meters over the walk before it. How it is drawn is in shops.ts.
import type { V } from './route'
import { Tools, dark, chalk } from './parts'
import { Seen, awning, bar, bulb, entry, festoon, glazed, parasol, pierced, plate, shadeOf, vault, type Hole } from './elements'
import { bays } from './looks'
import { soft } from './today'
import { hoop, type XY } from './masonry'
import { backDoor, dumpster, fence, hipped, hood, lit, louvre, meters, planting, post, roofs, set, shopfront, spout, surround, white, type Kit, type Shop } from './shops'

const black = '#222222',
  silver = '#d5d7d3',
  steel = '#b3b6b1',
  slate = soft('#5A6270'),
  // The tiles of the arcade: the aerial of winter 2022/23 has the slope a weathered gray in full sun, #86837c at its north end
  // and #686866 at its south end. The survey's dark navy of December 2025 is an estimate from the street which its own note
  // says light and compression shift, so the slope takes the measured gray, a shade darker for what the survey saw.
  slope = '#72716c',
  timber = '#8a6a4a'

export const south: Record<string, Shop> = {}

// 219 to 245 · fourteen shops under one deep dark roof. The piers stand where the lidar has them, not at an even step.
const arcadePiers = [93.25, 101, 107.6, 114.2, 124.4, 132.2, 139.9, 148.7, 152.8, 160.2]
south['bld-0026'] = {
  ground: 0.2,
  paint: soft('#F2F2EE'),
  walls: [17.3],
  along: -1.2,
  peak: 7.2,
  masses: [
    { s: [93.4, 101.3], o: [20, 41.9], top: [4, 3.75], deck: roofs.shops, up: { s: [4.95, 4.9] }, cap: white, open: 'f' },
    { s: [101.3, 124.4], o: [20, 40.4], top: [3.75, 3.6], deck: roofs.shops, cap: white, open: 'f' },
    { s: [124.4, 160.8], o: [20, 39.5], top: [4.9, 4.4], deck: '#eff2f0', up: { s: 5.3 }, cap: white, open: 'f' },
    { s: [135.2, 140.4], o: [39.5, 43.1], top: [3.65, 3.4], deck: '#e2e1da' },
    { s: [140.4, 143.9], o: [39.5, 43], top: [3.75, 3.2], deck: '#d6d3c9' },
    { s: [144.3, 160.8], o: [39.5, 39.9], top: [4.2, 4.1], deck: '#e2e1da' },
    { s: [101.3, 104], o: [40.4, 43.3], top: [3.15, 3.1], deck: '#d6d3c9' },
    { s: [93.2, 94.05], o: [19.6, 21.9], top: [7.1, 7.1], deck: '#8e8674', wall: '#d8cdb8', up: { f: 7.17, b: 7.17, n: 7.17, s: 7.17 }, cap: '#b98d63' },
  ],
  things: [
    ['pack', 95.1, 30.2, 1.35, 2, 5], ['pack', 98.8, 30.2, 1.35, 2, 5], ['turbine', 95.5, 35.5, 0.85, 0.85, 5.3], ['box', 94.6, 39.2, 0.8, 0.8, 5], ['box', 105, 32.3, 0.7, 0.7, 5.1], ['pad', 105.3, 36.9, 2.4, 1.8, 3.8, { tone: '#c9c6bc' }], ['turbine', 105.3, 36.9, 1, 1, 4.35],
    ['box', 102.4, 38.7, 0.5, 0.5, 4.7], ['cond', 106.1, 39.3, 0.9, 0.9, 4.8], ['box', 101.8, 24.8, 0.4, 0.4, 4.4], ['cond', 127.6, 32.4, 0.9, 0.9, 5.3], ['fan', 128, 36.9, 0.85, 0.85, 6.3], ['stack', 131.2, 34.3, 0.4, 0.4, 5.9],
    ['cond', 133.9, 34.7, 1.25, 1.25, 6.2], ['box', 135.3, 33.5, 0.7, 0.7, 5.6], ['pack', 138.7, 36, 1.7, 1.3, 5.8], ['box', 140.3, 37.5, 0.9, 0.9, 4.95, { tone: '#9a9d98' }], ['pack', 141.6, 33.9, 1.5, 1.7, 6], ['fan', 145.3, 34.7, 0.7, 0.7, 6.1],
    ['cond', 152.4, 32, 0.9, 0.9, 6.1], ['cond', 156.7, 33, 0.8, 0.8, 5.7], ['fan', 158.2, 33.2, 0.85, 0.85, 6.2], ['stack', 112.6, 30, 0.14, 0.14, 4.4], ['stack', 118.4, 35, 0.14, 0.14, 4.4], ['stack', 121.6, 27.4, 0.2, 0.2, 4.5], ['stack', 149, 29, 0.14, 0.14, 5.4],
  ],
  lines: [
    ['pipe', '#a2a5a0', 0.07, 5, [102, 32.5], [104.6, 32.3]], ['duct', '#e6e7e3', 0.5, 5.5, [130.2, 34.3], [132.2, 34.3], [132, 37]], ['pipe', '#a2a5a0', 0.08, 5, [151, 35.6], [160.5, 35.6]], ['pipe', '#a2a5a0', 0.06, 5, [95.1, 31.4], [95.2, 34.8]],
    ['pipe', '#a2a5a0', 0.06, 5, [138.7, 36.9], [138.9, 39.3]], ['pipe', '#a2a5a0', 0.06, 5, [128, 37.5], [127.6, 39.3]], ['pipe', '#a2a5a0', 0.06, 5, [141.6, 34.9], [141.9, 39.3]],
  ],
  marks: [['#b59f86', 94.8, 37.1, 1, 0.8], ['#b8a48c', 94.9, 38.1, 0.9, 0.7], ['#b9a48c', 102.3, 28.3, 0.9, 1.2], ['#b5a08a', 112.8, 33.8, 1.1, 0.9], ['#bba78f', 115.5, 34, 0.9, 1.1], ['#b7a38c', 109, 34.2, 1.2, 0.8], ['#cfcabf', 113, 39.4, 9, 1.4], ['#cfcabf', 153, 38.4, 10, 1.4], ['#c9c2b4', 106.6, 33.6, 1.6, 1.8], ['#c4bcae', 133.6, 36, 1.4, 1.6], ['#cbc5b8', 97, 22, 3, 1.4]],
  front(k) {
    const { paint } = k.shop
    const t = k.wall(17.3)
    const [a, b] = [93.4, 160.8]
    const list = bays(k.f, k.look)
    const [from, to] = [list[0].from, list.at(-1)!.to]
    const at = (x: number) => a + ((x - from) / (to - from)) * (b - a)
    // One glass door and one window to a shop, as the survey counts them, the doors on alternate sides as neighbors share a pier.
    shopfront(t, paint, a, b, 2.95, list.map((u, i) => ({ from: at(u.from) + 0.1, to: at(u.to) - 0.1, door: i % 2 ? ('from' as const) : ('to' as const), trim: black, head: 2.45, transom: 2.1, panes: u.to - u.from > 6 ? 4 : u.to - u.from > 4.4 ? 2 : 1 })), { deep: 0.14 })
    // The roof: a board along the eave, a slope of dark stone-coated tiles, and the upright back of it over the flat roofs.
    const body = k.body
    ;(body.part.finish ??= {})[slope] = 'flat-tile'
    const [eave, foot] = [3.3, 2.58]
    const over = 15.4
    for (const [u, v, ridge] of [[93.3, 124.4, 4.9], [124.4, 160.9, 5.3]] as const) {
      body.quad(slope, [u, over, eave], [v, over, eave], [v, 19.95, ridge], [u, 19.95, ridge])
      body.quad(white, [u, 19.95, 3.4], [v, 19.95, 3.4], [v, 19.95, ridge], [u, 19.95, ridge])
      body.quad(slope, [u, 19.8, ridge], [v, 19.8, ridge], [v, 20.1, ridge + 0.03], [u, 20.1, ridge + 0.03])
      for (const s of [u, v]) body.quad(paint, [s, over, eave - 0.02], [s, 19.95, ridge], [s, 19.95, eave - 0.02])
    }
    const edge = k.wall(over, 'Eave of the arcade')
    bar(edge, paint, 93.3, 160.9, foot, eave, -0.12, 0.12)
    edge.quad('#e4e4de', [93.3, -0.1, eave - 0.02], [160.9, -0.1, eave - 0.02], [160.9, 0.05, eave - 0.02], [93.3, 0.05, eave - 0.02])
    edge.quad('#dfe0da', [93.3, -0.12, foot + 0.12], [160.9, -0.12, foot + 0.12], [160.9, -1.9, foot + 0.32], [93.3, -1.9, foot + 0.32])
    for (const s of [93.3, 160.9]) k.end(s, s < 100 ? 'n' : 's').quad(paint, [over, 0, foot], [17.3, 0, foot], [17.3, 0, eave + 0.6], [over, 0, eave])
    for (const s of arcadePiers) {
      post(edge, paint, s, -0.24, foot + 0.1, 0.48)
      bar(edge, '#e2e1da', s - 0.28, s + 0.28, 0, 0.16, 0.0, 0.04)
    }
    // A ceiling lamp before each shop, and between the piers the light of its window on the walk.
    lit(edge)
    for (const u of list) {
      const s = at((u.from + u.to) / 2)
      edge.quad(bulb, [s - 0.16, -0.85, foot + 0.2], [s + 0.16, -0.85, foot + 0.2], [s + 0.16, -1.15, foot + 0.23], [s - 0.16, -1.15, foot + 0.23])
      k.glow(edge, [[s, -1, foot + 0.1]], 0.85)
    }
    k.spill(edge, list.map((u): XY => [at((u.from + u.to) / 2), 0.6]), 3.6)
    // The string of lights along the edge of the roof, which the survey saw in December 2025. Its bulbs are drawn in furniture.ts.
    k.glow(edge, Array.from({ length: 55 }, (_, i): V => [95.8 + i * 1.2, 0.04, 2.55]), 0.6)
    const tables = k.wall(17.3, 'Outdoor seating')
    for (const s of [100, 101.9, 144.6, 146.2]) set(tables, s, 3.6, { r: 0.38, top: '#8b8f92', chair: '#2f3336' })
  },
  back(k) {
    const list = bays(k.f, k.look)
    const doors = (offset: number, from: number, to: number, high: number) => {
      const t = k.rear(offset)
      for (const u of list) {
        const s = (u.from + u.to) / 2 - 1.2
        if (s < from + 0.6 || s > to - 0.6) continue
        backDoor(t, s)
        louvre(t, s + 1.35, 1.7, 0.7, 0.45)
      }
      for (let s = from + 1.9; s < to; s += 9.3) spout(t, s, high, '#dcdcd6')
      return t
    }
    meters(doors(41.9, 93.4, 101.3, 3.5), 99.2, 2.9, 2)
    meters(doors(40.4, 104, 124.4, 3.3), 113.6, 3, 4)
    const c = doors(39.5, 124.4, 135.2, 4.1)
    meters(c, 129, 3.6, 2)
    const d = doors(39.9, 144.3, 160.8, 3.8)
    meters(d, 149.6, 3.2, 3)
    for (const [t, a, b] of [[c, 126.6, 128.2], [c, 130.5, 132.4], [d, 151.7, 153.3], [d, 154.6, 156.2]] as [Tools, number, number][]) hood(t, a, b, 2.5, 0.9, '#c9ccc8')
    backDoor(k.rear(43.1), 137.6)
    backDoor(k.rear(43), 142)
    const lean = k.body.group('Cover at the back')
    plate(lean, 144.3, 147.7, 39.9, 43, [2.6, 2.4], 0.06, { top: '#d9dbd6', under: '#b9bbb5' })
    for (const s of [144.4, 147.6]) post(lean, steel, s, 42.9, 2.4, 0.09, -0.25)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 94.1, 46, 1.9, 1.3, 1.35, '#2f5140')
    for (const [s, paint] of [[101.4, '#2f4c3a'], [102.2, '#33495e'], [103, '#2f4c3a'], [103.8, '#33495e'], [144.5, '#2f4c3a'], [146.3, '#33495e']] as const) dumpster(yard, s, s < 110 ? 46 : 44.9, 0.6, 0.7, 1.05, paint)
    // The gate in the gap between this building and 215.
    const gate = k.wall(19.8, 'Gate')
    for (let i = 0; i < 9; i++) bar(gate, white, 92.18 + i * 0.13, 92.27 + i * 0.13, 0.05, 2.5, 0, 0.02)
    for (const z of [0.35, 2.1]) bar(gate, white, 92.15, 93.3, z, z + 0.09, 0.02, 0.02)
  },
}

// 230 · two storeys: white below, ribbed tan sheets with blue among them above, a navy barrel of cloth over the door.
south['bld-0027'] = {
  ground: 0.2,
  paint: soft('#F0F0EC'),
  made: 'stucco',
  walls: [17.8],
  masses: [
    { s: [93.2, 101.1], o: [17.8, 43], top: [6.4, 5.95], deck: roofs['230'], up: { f: 6.7, n: [6.55, 6.1] }, cap: '#cfc9bc', open: 'f' },
    { s: [97, 101.1], o: [43, 45.5], top: [5.6, 5.5], deck: roofs['230'] },
    { s: [101.1, 102.8], o: [41, 44], top: [3.2, 3.1], deck: '#c9c6bc' },
  ],
  things: [['pack', 96.4, 22, 1.3, 2.1, 7.2], ['pack', 98.2, 31.5, 1.6, 2.1, 7], ['stack', 95, 36, 0.14, 0.14, 6.6], ['stack', 99.4, 26.4, 0.14, 0.14, 6.8], ['box', 100, 38.6, 0.8, 0.8, 6.3, { tone: '#9a9d98' }]],
  lines: [['pipe', '#a2a5a0', 0.08, 7, [97, 24], [96.4, 34], [96.2, 42.8]], ['pipe', '#a2a5a0', 0.06, 7, [98.2, 32.6], [96.5, 33.4]]],
  marks: [['#cfcbc0', 99, 19.4, 2, 1.2], ['#c9c5ba', 98.4, 33.6, 1.2, 1.4], ['#cbc7bc', 96.6, 24, 1.2, 1.6], ['#d2cfc6', 95.2, 41.4, 2.4, 1.4]],
  front(k) {
    const { paint } = k.shop
    const [tan, blue] = [soft('#A08060'), soft('#2D4F9E')]
    const door = soft('#1F2F6B')
    const t = k.wall(17.8)
    const gate: Hole = { from: 97.1, to: 98.2, base: 0, head: 2.3 }
    pierced(t, paint, 93.2, 101.1, 0, 3.05, [gate], 0, 0.16)
    entry(t, gate, -0.14, { trim: door, paint: door, made: 'half' })
    // The painted panel beside it, with a disc for the sun that is painted there.
    bar(t, soft('#2F5FA8'), 99, 101.05, 0.02, 2.95, 0, 0.03)
    t.rod(soft('#F2C230'), [100.05, 0.02, 1.75], [100.05, 0.045, 1.75], 0.6, 0.6, 24)
    // The upper storey: ribs of a folded sheet, one in eight of them blue.
    ;(t.part.finish ??= {})[tan] = 'metal-seam'
    t.quad(shadeOf(tan, -0.18), [93.2, 0, 3.05], [101.1, 0, 3.05], [101.1, 0, 6.5], [93.2, 0, 6.5])
    for (let i = 0; i < 27; i++) {
      const x = 93.25 + i * 0.291
      bar(t, i % 8 === 4 ? blue : tan, x, x + 0.18, 3.05, 6.46, 0, 0.06)
    }
    bar(t, '#d9d3c4', 93.2, 101.1, 6.42, 6.54, 0, 0.09)
    const cloth = k.wall(17.8, 'Navy awning')
    vault(cloth, 96.9, 98.45, 2.12, 0.62, 2.35, door, { skirt: 0.2, front: shadeOf(door, 0.05) })
    for (const x of [96.96, 98.39]) cloth.rod(steel, [x, 2.32, 0], [x, 2.32, 2.05], 0.028, 0.028, 6)
    k.glow(cloth, [[97.65, 1.3, 2.2]], 0.5)
    k.spill(cloth, [[97.65, 2]], 2.4)
    const side = k.end(93.2, 'n')
    for (const o of [24, 32]) {
      const h: Hole = { from: o - 0.55, to: o + 0.55, base: 4.75, head: 5.55 }
      glazed(side, h, 0.02, { trim: silver, panes: 2 })
    }
  },
  back(k) {
    const t = k.rear(45.5)
    backDoor(t, 98.4)
    glazed(t, { from: 98.2, to: 99.8, base: 3.7, head: 4.8 }, 0.02, { trim: silver, panes: 2 })
    const u = k.rear(43)
    backDoor(u, 94.8)
    meters(u, 95.8, 3.4, 1)
    spout(u, 93.6, 5.7, '#cfc9bc')
  },
}

// 232 · the pharmacy: blue-gray boards and white frames under a slate-gray slope, its name on a raised block of the roof.
south['bld-0028'] = {
  ground: 0.2,
  paint: soft('#AEB9C6'),
  walls: [18.2],
  peak: 5.4,
  masses: [
    { s: [101.1, 108.6], o: [18, 41], top: [3.65, 3.6], deck: roofs['232'], up: { f: 4.2 }, cap: slate, open: 'f' },
    { s: [108.6, 116.2], o: [18, 41], top: [3.3, 3.25], deck: '#a2988a', up: { f: 4.2 }, cap: slate, open: 'f' },
  ],
  things: [['stack', 102.2, 29.7, 0.3, 0.3, 4.2], ['cond', 109.9, 39.3, 1, 1, 4.9], ['stack', 102.6, 22, 0.26, 0.26, 4.3], ['pack', 112.4, 30.4, 1.7, 1.3, 4.5], ['stack', 105.4, 33.6, 0.14, 0.14, 4.2], ['stack', 114.4, 25.6, 0.14, 0.14, 3.9]],
  lines: [['pipe', '#8d8a82', 0.07, 4, [109.9, 38.7], [109.6, 31], [111.5, 30.6]], ['seam', '#efece4', 0.75, 0, [108.6, 18.3], [108.6, 40.8]], ...[21, 24.05, 27.1, 30.15, 33.2, 36.25].map((o): NonNullable<Shop['lines']>[number] => ['seam', '#91897a', 0.07, 0, [101.3, o], [108.1, o]])],
  marks: [['#77695b', 102.8, 19.9, 1.9, 2.1, true], ['#6f6154', 106.5, 25.6, 1.4, 1.4, true], ['#81776a', 104.6, 36, 5, 4], ['#b8ad9d', 112.6, 35, 5, 4.6], ['#8b8073', 113, 22.6, 5, 2.6], ['#867b6c', 105, 29.4, 3.4, 3.4], ['#b3a898', 104.6, 22.6, 3, 1.6]],
  front(k) {
    const { paint } = k.shop
    const trim = soft('#F4F4F2')
    const t = k.wall(18.2)
    ;(t.part.finish ??= {})[paint] = 'siding'
    // Four windows with arched heads and small panes in white frames, and glazed double doors between them.
    const windows = [[101.9, 103.9], [104.8, 106.8], [110.4, 112.4], [113.3, 114.6]].map(([from, to]): Hole => ({ from, to, base: 0.62, head: 2.42, arch: 0.42 }))
    const door: Hole = { from: 107.7, to: 109.5, base: 0, head: 2.2 }
    pierced(t, paint, 101.1, 116.2, 0, 2.75, [...windows, door], 0, 0.14)
    for (const h of windows) {
      surround(t, trim, h, 0.1, 0.04)
      bar(t, trim, h.from - 0.14, h.to + 0.14, 0.52, 0.62, 0, 0.09)
      glazed(t, h, -0.12, { trim, panes: h.to - h.from > 1.6 ? 3 : 2, rows: 3, wide: 0.05 })
    }
    bar(t, trim, 107.58, 107.7, 0, 2.3, 0, 0.05)
    bar(t, trim, 109.5, 109.62, 0, 2.3, 0, 0.05)
    bar(t, trim, 107.58, 109.62, 2.2, 2.32, 0, 0.05)
    entry(t, door, -0.12, { trim, made: 'french', double: true, high: 2.2 })
    for (const x of [101.16, 116.08]) bar(t, trim, x, x + 0.12, 0, 2.6, 0, 0.03)
    // The slope of slates all along, and the block over the south half that carries the name.
    const roof = k.wall(18.2, 'Mansard')
    ;(roof.part.finish ??= {})[slate] = 'slate'
    const face = (a: number, b: number, out: number, foot: number, back: number, top: number) => {
      roof.quad(slate, [a, out, foot], [b, out, foot], [b, back, top], [a, back, top])
      for (const x of [a, b]) roof.quad(slate, [x, out, foot], [x, back, top], [x, 0, top], [x, 0, foot])
      bar(roof, trim, a, b, foot - 0.14, foot, out - 0.03, 0.03)
      roof.quad('#e9e9e4', [a, out, foot - 0.1], [b, out, foot - 0.1], [b, 0, foot - 0.1], [a, 0, foot - 0.1])
    }
    face(101.1, 116.2, 1.85, 2.7, 0.2, 4)
    face(108.6, 116.2, 2.25, 2.95, 1.5, 3.7)
    for (const [a, b] of [[109, 115.3]]) {
      roof.quad(slate, [a, 1.5, 3.6], [b, 1.5, 3.6], [b, 1.5, 5.1], [a, 1.5, 5.1])
      roof.quad(shadeOf(slate, -0.12), [a, 0.1, 3.4], [b, 0.1, 3.4], [b, 0.1, 5.1], [a, 0.1, 5.1])
      roof.quad(slate, [a, 0.1, 5.1], [b, 0.1, 5.1], [b, 1.5, 5.1], [a, 1.5, 5.1])
      for (const x of [a, b]) roof.quad(slate, [x, 0.1, 3.4], [x, 1.5, 3.4], [x, 1.5, 5.1], [x, 0.1, 5.1])
      bar(roof, trim, a - 0.05, b + 0.05, 5, 5.12, 1.5, 0.05)
    }
    k.glow(roof, [102.9, 105.8, 108.6, 111.4, 114].map((x): V => [x, 1, 2.5]), 0.7)
    k.spill(roof, [[103.4, 2], [108.6, 2], [113.4, 2]], 3.2)
    // Seven braces behind it, down to pitch pockets on the roof.
    const braces = k.body.group('Braces behind the front')
    for (const s of [104.8, 106.4, 108, 109.8, 111.4, 113.1, 115]) {
      const deck = s < 108.6 ? 3.45 : 3.1
      braces.rod('#7c8080', [s, 18.2, s < 109 ? 3.95 : 4.9], [s, 19.7, deck + 0.04], 0.03, 0.03, 4)
      braces.slab('#3c3a37', [[s - 0.14, 19.56], [s + 0.14, 19.56], [s + 0.14, 19.84], [s - 0.14, 19.84]], deck - 0.02, deck + 0.09)
    }
  },
  back(k) {
    const t = k.rear(41)
    backDoor(t, 109.4)
    backDoor(t, 104)
    awning(t, 107.4, 111.2, 2.95, 2.5, 1.2, { cloths: ['#a9c3d2'], valance: 0.16 })
    louvre(t, 113.4, 1.6, 1, 0.5)
    meters(t, 105.2, 3, 2)
    spout(t, 101.6, 3.3, '#c9ccca')
  },
}

// 234 · two storeys of white stucco with a slope of slates between them and charcoal cloth over the upper windows.
south['bld-0029'] = {
  ground: 0.25,
  paint: soft('#EEEEEA'),
  made: 'stucco',
  walls: [17.8],
  masses: [{ s: [116.2, 130.3], o: [17.8, 40.7], top: [6.7, 6.2], deck: roofs['234'], cover: 'gravel', up: { f: 6.95, n: [6.9, 6.4], s: [6.9, 6.4] }, cap: white, open: 'f' }],
  things: [
    ['pack', 121.75, 22.1, 2.5, 1.6, 7.4], ['fan', 128.6, 21.4, 1.1, 1.1, 8], ['box', 128.8, 25.9, 0.6, 0.6, 7.7], ['cond', 117.8, 25.2, 0.85, 0.85, 7.6], ['cond', 117.8, 26.9, 0.85, 0.85, 7.6], ['cond', 118.4, 33.8, 1, 1, 7.8], ['fan', 129, 35.5, 0.9, 0.9, 7.5],
    ['box', 127.9, 27.7, 1.3, 1.1, 6.95, { tone: '#a3a6a1' }], ['stack', 123.7, 34.3, 0.2, 0.2, 7], ['stack', 127.2, 35, 0.16, 0.16, 7], ['stack', 126.8, 38.7, 0.16, 0.16, 6.9], ['stack', 121.5, 38, 0.2, 0.2, 6.9],
  ],
  lines: [['pipe', '#a2a5a0', 0.1, 7, [129.4, 22.4], [129.5, 29.5]], ['pipe', '#a2a5a0', 0.07, 7, [117.8, 27.6], [118.2, 33]], ['pipe', '#8d8a82', 0.07, 7, [121.8, 23.2], [122, 38]]],
  marks: [['#6c6e69', 127.6, 22.6, 3.6, 3], ['#737570', 124.4, 25.4, 4, 2.4], ['#6f716c', 129, 31.6, 1.6, 4], ['#787a75', 119, 30, 2.4, 3], ['#7d7f79', 121, 37.4, 6, 3], ['#c3c5bf', 121.6, 31, 5, 4], ['#777973', 118, 21, 2.4, 3]],
  front(k) {
    const { paint } = k.shop
    const trim = soft('#F4F4F2')
    const pent = soft('#4A4E57')
    const t = k.wall(17.8)
    const red = soft('#B23A2E')
    // The shop: a door in a red frame with windows beside it, and the glass door to the stair, numbered 238, at the south end.
    shopfront(t, paint, 116.2, 130.3, 2.85, [
      { from: 116.6, to: 119.6, trim: black, panes: 2 }, { from: 119.6, to: 123.4, door: 'to', trim: red, panes: 2, wide: 1.1 }, { from: 123.7, to: 127.9, trim: black, panes: 3 }, { from: 128.5, to: 130.1, door: 'mid', trim: black, wide: 1.05, sill: 2.3, panes: 1 },
    ])
    const upper: Hole[] = [{ from: 118.9, to: 121.2, base: 4.3, head: 5.75 }, { from: 126.5, to: 128.9, base: 4.3, head: 5.75 }]
    pierced(t, paint, 116.2, 130.3, 2.85, 6.7, upper, 0, 0.14)
    for (const h of upper) {
      glazed(t, h, -0.12, { trim, panes: 2, rows: 2 })
      bar(t, trim, h.from - 0.1, h.to + 0.1, 4.18, 4.3, 0, 0.1)
    }
    const roof = k.wall(17.8, 'Pent roof')
    ;(roof.part.finish ??= {})[pent] = 'slate'
    roof.quad(pent, [116.2, 1.6, 2.72], [130.3, 1.6, 2.72], [130.3, 0, 3.9], [116.2, 0, 3.9])
    for (const x of [116.2, 130.3]) roof.quad(paint, [x, 1.6, 2.72], [x, 0, 3.9], [x, 0, 2.72])
    bar(roof, trim, 116.2, 130.3, 2.58, 2.74, 1.56, 0.05)
    roof.quad('#e4e4de', [116.2, 1.58, 2.62], [130.3, 1.58, 2.62], [130.3, 0, 2.8], [116.2, 0, 2.8])
    k.glow(roof, [118.1, 121.5, 125.8, 129.3].map((x): V => [x, 0.9, 2.55]), 0.8)
    k.spill(roof, [[118.4, 2.2], [122, 2.2], [125.8, 2.2], [129, 2.2]], 3.3)
    const cloth = k.wall(17.8, 'Charcoal awnings')
    for (const h of upper) awning(cloth, h.from - 0.3, h.to + 0.3, 6.05, 5.52, 0.75, { cloths: ['#2e2e2e'], valance: 0.2 })
    // The square board with the round badge on it.
    bar(t, '#2b2b2b', 124.15, 126.05, 4.17, 6.07, 0, 0.06)
    bar(t, trim, 124.22, 125.98, 4.24, 6, 0.06, 0.02)
    t.rod('#2e2e2e', [125.1, 0.06, 5.12], [125.1, 0.1, 5.12], 0.8, 0.8, 28)
    const tables = k.wall(17.8, 'Outdoor seating')
    for (const [x, y] of [[121.6, 3.4], [126.4, 3.4]]) {
      set(tables, x, y, { r: 0.42, top: '#7d8183', chair: '#2f3336', seats: 4, turn: 0.4 })
      parasol(tables, x, y, 0, '#b23a2e', 1.25, 2.5)
    }
    const beds = k.wall(17.8, 'Planters')
    for (let i = 0; i < 4; i++) {
      const a = 123.6 + i * 1.72
      beds.slab('#3a3d40', [[a, 1.75], [a + 1.6, 1.75], [a + 1.6, 2.15], [a, 2.15]], 0, 0.6, '#4d4238')
      planting(beds, a + 0.06, a + 1.54, 1.8, 2.1, 0.54, 0.36, 0.42)
    }
  },
  back(k) {
    const t = k.rear(40.7)
    backDoor(t, 118.4)
    backDoor(t, 126.9, '#7f8583')
    for (const [a, b, paint] of [[117.5, 119.4, white], [119.6, 121.3, '#a9c3d2'], [125, 128.7, '#3f7bb5']] as const) {
      glazed(t, { from: a + 0.25, to: b - 0.25, base: 4.1, head: 5.35 }, 0.02, { trim: silver, panes: 2 })
      awning(t, a, b, 5.75, 5.3, 0.8, { cloths: [paint], valance: 0.12 })
    }
    meters(t, 122.6, 3.6, 3)
    spout(t, 116.7, 5.9, white)
    // The yard to the south: a wall of the building, a pale ribbed roof and a dark one behind it.
    const side = k.end(130.3, 's')
    ;[22, 26, 30, 36].forEach((o, i) => glazed(side, { from: o - 0.6, to: o + 0.6, base: 4.2, head: 5.5 }, 0.02, { trim: silver, panes: i % 2 ? 1 : 2 }))
    const yard = k.body.group('Covers beside the building')
    ;(yard.part.finish ??= {})['#e0e1dc'] = 'metal-seam'
    plate(yard, 130.35, 132.6, 31.2, 38, [3.05, 3], 0.05, { top: '#e0e1dc', under: '#b9bbb5' })
    for (const o of [31.4, 34.6, 37.8]) post(yard, steel, 132.5, o, 3, 0.09, -0.25)
    dumpster(yard, 131.4, 39, 1.6, 1.1, 1.3, '#3d5a47')
  },
}

// 302 · a low white gable with arched windows before a flat roof edged with blue metal. The ground here is a meter higher.
south['bld-0030'] = {
  ground: 1.1,
  paint: soft('#F4F4F2'),
  made: 'stucco',
  walls: [29.4, 28.7, 29.4],
  peak: 9.5,
  masses: [
    { s: [204.2, 221.3], o: [31.9, 43], top: [6.6, 6.5], deck: roofs['302'], cap: '#d5d2c8', open: 'f' },
    { s: [201.6, 204.2], o: [29.6, 43], top: [5.9, 5.9], deck: '#b3b0a6', open: 's' },
    { s: [204.2, 222.3], o: [29.6, 31.9], top: [5.9, 5.9], deck: '#b3b0a6', open: 'fb' },
  ],
  things: [['pack', 212.3, 39.3, 1.7, 2.4, 8.1, { fans: 2 }], ['cond', 217.5, 35.9, 1.2, 1.1, 8.4], ['box', 218.7, 37, 0.5, 0.5, 7.5], ['box', 219.2, 39.7, 0.9, 0.9, 7.05, { tone: '#c6c9c5' }], ['stack', 218, 34.7, 0.2, 0.2, 7.2], ['stack', 207.4, 36.4, 0.16, 0.16, 7.1], ['fan', 209, 40.4, 0.8, 0.8, 7.5]],
  lines: [['pipe', '#a2a5a0', 0.08, 7, [212.3, 37.8], [212.5, 33]], ['pipe', '#a2a5a0', 0.07, 7, [217.5, 36.6], [217.7, 42.4]]],
  marks: [['#a19d92', 208, 38, 5, 5], ['#d3d0c5', 214.6, 34.6, 6, 3], ['#9f9b90', 216, 40.4, 4, 3], ['#aaa69b', 219.4, 34, 2.6, 2.6]],
  front(k) {
    const { paint } = k.shop
    // Ribbed metal, by the record of July 2024. In the aerial it is a pale gray-blue, and the survey's blue is brought toward it.
    const blue = '#8391a2'
    const red = soft('#B03A2E')
    const body = k.body
    ;(body.part.finish ??= {})[blue] = 'metal-seam'
    // The slopes of blue metal that hide the flat roof, on the north side and along the front.
    const [low, high] = [4.8, 6.3]
    body.quad(blue, [201.2, 29.2, low], [201.2, 43.2, low], [204.2, 43.2, high], [204.2, 31.9, high])
    body.quad(blue, [201.2, 29.2, low], [222.7, 29.2, low], [221.3, 31.9, high], [204.2, 31.9, high])
    body.quad(blue, [222.7, 29.2, low], [222.7, 33, low], [221.3, 33, high], [221.3, 31.9, high])
    body.quad(paint, [201.2, 43.2, low], [204.2, 43.2, low], [204.2, 43.2, high])
    // Their backs, toward the roof.
    body.quad('#b9b5aa', [204.25, 31.95, 5.4], [204.25, 43.2, 5.4], [204.25, 43.2, high], [204.25, 31.95, high])
    body.quad('#b9b5aa', [204.25, 31.95, 5.4], [221.3, 31.95, 5.4], [221.3, 31.95, high], [204.25, 31.95, high])
    for (const [a, b] of [[[201.2, 29.2], [222.7, 29.2]], [[201.2, 29.2], [201.2, 43.2]]] as [XY, XY][]) body.quad(white, [...a, low - 0.18], [...b, low - 0.18], [...b, low], [...a, low])
    body.quad('#e4e4de', [201.2, 29.2, low - 0.16], [222.7, 29.2, low - 0.16], [222.7, 29.6, low - 0.16], [201.2, 29.6, low - 0.16])
    body.quad('#e4e4de', [201.2, 29.2, low - 0.16], [201.2, 43.2, low - 0.16], [201.6, 43.2, low - 0.16], [201.6, 29.2, low - 0.16])
    const wing = k.wall(29.6)
    for (const [a, b] of [[201.6, 206.8], [219.7, 222.3]]) {
      const h: Hole = { from: (a + b) / 2 - 0.8, to: (a + b) / 2 + 0.8, base: 1, head: 2.6 }
      pierced(wing, paint, a, b, -0.05, low - 0.1, [h], 0, 0.14)
      glazed(wing, h, -0.12, { trim: chalk, panes: 2 })
      bar(wing, red, a, b, -0.05, 0.85, 0, 0.03)
    }
    // The gable: five windows with arched lights over them, a door in the bay at its right hand, and a red band below.
    const t = k.wall(28.7)
    const step = 2.5
    const holes = [0, 1, 2, 3, 4].map((i): Hole => ({ from: 207.35 + i * step, to: 209.15 + i * step, base: i ? 0.95 : 0, head: 3.5, arch: 0.7 }))
    pierced(t, paint, 206.8, 219.7, -0.05, 4.9, holes, 0, 0.18)
    holes.forEach((h, i) => {
      surround(t, white, h, 0.12, 0.05, i ? h.base : 0)
      if (i) glazed(t, h, -0.16, { trim: chalk, panes: 2 })
      else {
        glazed(t, { ...h, base: 2.3 }, -0.16, { trim: chalk, panes: 2 })
        entry(t, { ...h, base: 0, head: 2.3, arch: undefined }, -0.16, { trim: chalk, double: true, high: 2.3 })
      }
    })
    const spans = [[206.8, 207.23], ...holes.slice(0, -1).map((h, i) => [h.to + 0.12, holes[i + 1].from - 0.12]), [holes[4].to + 0.12, 219.7]]
    bar(t, red, 209.27, 219.7, -0.05, 0.9, 0, 0.04)
    bar(t, red, spans[0][0], spans[0][1], -0.05, 0.9, 0, 0.04)
    const [eave, ridge, mid] = [4.95, 8.3, 213.2]
    t.quad(paint, [206.8, 0, 4.9], [219.7, 0, 4.9], [mid, 0, ridge - 0.12])
    ;(t.part.finish ??= {})[paint] = 'stucco'
    const [out, over] = [28.35, 0.35]
    for (const s of [206.8 - over, 219.7 + over]) {
      body.quad(blue, [s, out, eave - 0.1], [mid, out, ridge], [mid, 33.4, ridge], [s, 33.4, eave - 0.1])
      body.quad(white, [s, out, eave - 0.28], [mid, out, ridge - 0.18], [mid, out, ridge], [s, out, eave - 0.1])
      body.quad('#e4e4de', [s, out, eave - 0.28], [mid, out, ridge - 0.18], [mid, 28.7, ridge - 0.18], [s, 28.7, eave - 0.28])
    }
    body.quad(paint, [206.8, 33.4, 5.4], [219.7, 33.4, 5.4], [mid, 33.4, ridge - 0.05])
    const lamps = k.wall(28.7, 'Lamps on the gable')
    for (const x of [211.3, 215.1]) k.lamp(lamps, x, 6.05)
    k.spill(lamps, [[208.3, 1.6], [213.2, 2], [218, 1.6]], 3.4)
    const side = k.end(201.6, 'n')
    for (const o of [33, 37, 41]) glazed(side, { from: o - 0.6, to: o + 0.6, base: 1, head: 2.6 }, 0.02, { trim: chalk, panes: 2 })
  },
  back(k) {
    const t = k.rear(43)
    backDoor(t, 206.4)
    backDoor(t, 217.6)
    louvre(t, 211, 1.8, 1.1, 0.6)
    meters(t, 214, 3.6, 2)
    spout(t, 220.7, 5.4, white)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 209, 44.6, 1.8, 1.2, 1.35, '#3d5a47')
  },
}

// 304 · pale yellow, with a tall front standing over the roofs behind and slopes of light blue tiles before it.
const pents = [[225.5, 234.6], [237.3, 246.4], [249, 254.5]] as const
south['bld-0031'] = {
  ground: 0.25,
  paint: soft('#EED98A'),
  made: 'stucco',
  walls: [19.4, 24],
  peak: 7.3,
  masses: [
    { s: [224.3, 229], o: [20.2, 42.4], top: [5.5, 5.2], deck: '#bcb9ad', up: { n: [6.6, 5.4] }, cap: '#e4dcb8', open: 'f' },
    { s: [229, 247], o: [20.2, 42.4], top: [5, 4.75], deck: roofs['304'], cap: '#e4dcb8', open: 'f' },
    { s: [247, 256.3], o: [20.2, 42.4], top: [5, 4.75], deck: '#bab7ac', up: { s: [6.6, 5.2] }, cap: '#e4dcb8', open: 'f' },
    { s: [224.3, 256.3], o: [19.4, 20.2], top: [7.2, 7.2], deck: '#e9e4d0', cap: white, open: 'f' },
    { s: [224.6, 256], o: [42.4, 45.3], top: [4.3, 3.35], deck: '#d3d0c5', cover: 'metal-seam' },
  ],
  things: [
    ['pack', 227, 31.5, 1.3, 2, 6.4], ['pack', 239.3, 32.5, 1.9, 1.3, 5.9], ['pack', 243.6, 32.5, 1.9, 1.3, 5.9], ['pack', 234.6, 35.5, 2, 1.4, 5.85], ['pack', 234.7, 41, 1.9, 1.2, 5.8, { turn: true }], ['pack', 251.5, 34.2, 2.4, 1.5, 6.3], ['fan', 252.7, 38, 1, 1, 6.1, { tone: '#dfe0dc' }],
    ['box', 252, 41.4, 1.1, 0.9, 5.7], ['box', 228.2, 40.9, 0.6, 0.6, 5.9, { tone: '#e6e7e3' }], ['stack', 225.8, 41.8, 0.3, 0.3, 5.8], ['box', 233, 35.5, 1, 0.6, 5.5, { tone: '#c6c9c5' }], ['stack', 231.6, 27, 0.16, 0.16, 5.5], ['stack', 241.4, 38.6, 0.16, 0.16, 5.4], ['stack', 249.4, 27.6, 0.16, 0.16, 5.5],
  ],
  lines: [
    ['duct', '#8a5b42', 0.4, 5.4, [253.2, 38], [256, 38]], ['duct', '#dfe0dc', 0.4, 5.6, [228.2, 40.6], [227.4, 38.4]], ['pipe', '#8d8a82', 0.08, 5, [239.3, 33.3], [239.5, 42]], ['pipe', '#8d8a82', 0.08, 5, [243.6, 33.3], [243.8, 42]], ['pipe', '#8d8a82', 0.07, 5, [251.5, 35.1], [250, 42]], ['pipe', '#8d8a82', 0.07, 5, [227, 32.7], [226.4, 41]],
    ...[23.6, 26.7, 29.7, 32.8, 35.8, 38.9].map((o): NonNullable<Shop['lines']>[number] => ['seam', '#84847c', 0.07, 0, [229.3, o], [246.7, o]]),
  ],
  marks: [
    ['#5f5f5a', 244.5, 26, 3.6, 9], ['#636059', 244.4, 38, 3.4, 5.6], ['#e3e1da', 226.7, 36.3, 3.6, 3.3, true], ['#c9c7bf', 243.6, 32.5, 2.7, 2.2, true], ['#a9a9a2', 233, 24.6, 6, 5], ['#7a7a73', 236, 38, 5, 4.4], ['#80807a', 252, 25, 6, 5], ['#7b6a58', 252.7, 38.9, 2, 1.4], ['#b0afa7', 249.6, 39, 3, 4],
  ],
  front(k) {
    const { paint } = k.shop
    const sky = '#8db3cc'
    const green = soft('#3FA34D')
    const frame = '#f4f4f2'
    const t = k.wall(19.4)
    ;(t.part.finish ??= {})[paint] = 'stucco'
    // Ground floor, north to south: the tavern, the door marked 304 with two panels beside it, the shop with two doors and two windows, and the green front of the pub.
    shopfront(t, paint, 224.3, 250.7, 3.1, [
      { from: 224.6, to: 228.4, door: 'to', trim: frame, panes: 2 }, { from: 229, to: 232.3, trim: frame, panes: 2 },
      { from: 232.8, to: 235.2, trim: frame, panes: 2 }, { from: 235.2, to: 237.2, door: 'mid', trim: frame, wide: 1.05, panes: 1 }, { from: 237.2, to: 238.6, trim: frame, panes: 1 },
      { from: 239, to: 241.7, door: 'to', trim: frame, panes: 1 }, { from: 241.7, to: 244.5, door: 'from', trim: frame, panes: 1 },
      { from: 244.9, to: 247.6, trim: frame, panes: 2 }, { from: 247.6, to: 250.5, door: 'from', trim: frame, panes: 1 },
    ])
    shopfront(t, green, 250.7, 256.3, 3.1, [
      { from: 250.9, to: 253.6, door: 'from', made: 'half', paint: green, trim: green, panes: 1 }, { from: 253.6, to: 256.1, door: 'to', made: 'half', paint: green, trim: green, panes: 1 },
    ])
    // The tall front over it, in a white band where the names are, then plain to its cap.
    t.quad(white, [224.3, 0, 3.1], [256.3, 0, 3.1], [256.3, 0, 4.15], [224.3, 0, 4.15])
    t.quad(paint, [224.3, 0, 4.15], [256.3, 0, 4.15], [256.3, 0, 6.95], [224.3, 0, 6.95])
    // The slopes of blue tiles, hipped at their ends, on square posts.
    const roof = k.wall(19.4, 'Blue tile roofs')
    ;(roof.part.finish ??= {})[sky] = 'barrel-tile'
    for (const [a, b] of pents) {
      const [lo, hi, out] = [4.15, 5.95, 1.7]
      roof.quad(sky, [a, out, lo], [b, out, lo], [b - 1, 0, hi], [a + 1, 0, hi])
      roof.quad(sky, [a, out, lo], [a, 0, lo], [a + 1, 0, hi])
      roof.quad(sky, [b, out, lo], [b, 0, lo], [b - 1, 0, hi])
      bar(roof, white, a, b, lo - 0.2, lo, out - 0.02, 0.03)
      for (const x of [a, b]) roof.quad(white, [x, 0, lo - 0.2], [x, out, lo - 0.2], [x, out, lo], [x, 0, lo])
      roof.quad('#e7e4d6', [a, 0, lo - 0.18], [b, 0, lo - 0.18], [b, out, lo - 0.18], [a, out, lo - 0.18])
      const n = Math.round((b - a) / 4.4)
      for (let i = 0; i <= n; i++) post(roof, paint, a + 0.2 + ((b - a - 0.4) * i) / n, out - 0.2, lo - 0.18, 0.34)
      // A lamp in the ceiling between each two posts, and its light on the walk.
      const between = Array.from({ length: n }, (_, i) => a + 0.2 + ((b - a - 0.4) * (i + 0.5)) / n)
      k.glow(roof, between.map((x): V => [x, 0.9, lo - 0.3]), 0.85)
      k.spill(roof, between.map((x): XY => [x, 1.9]), 3.4)
    }
    // 304 A: the blue cloth over its door, and the pale cover over its patio.
    const cover = k.wall(19.4, 'Patio cover')
    awning(cover, 224.6, 228.6, 3, 2.5, 1.1, { cloths: [soft('#1F3F8F')], valance: 0.2 })
    plate(cover, 224.4, 229.2, 1.75, 4.2, [2.96, 2.84], 0.07, { top: '#a9c6d4', edge: white, under: '#dfe3e2' })
    for (const x of [224.5, 226.8, 229.1]) for (const y of [1.85, 4.1]) post(cover, white, x, y, 2.86, 0.1)
    const strings = k.wall(19.4, 'String lights')
    lit(strings)
    k.glow(strings, festoon(strings, [[224.5, 4.2, 2.8], [226.8, 4.2, 2.8], [229.1, 4.2, 2.8]], { sag: 0.12 }))
    k.spill(strings, [[226.8, 3]], 3.6)
    // The green front round the corner, under a cover of pale ribbed sheets on posts.
    const side = k.wall(24, 'Side front')
    k.glow(side, [[258, -2, 2.5], [261, -4.5, 2.5], [258, -7, 2.5]], 0.8)
    k.spill(side, [[259.6, 1.4], [259.6, -4.5]], 4)
    shopfront(side, green, 256.3, 262.4, 2.6, [{ from: 256.6, to: 259.4, trim: green, panes: 2 }, { from: 259.4, to: 262.2, trim: green, panes: 2 }])
    const lean = k.body.group('Cover at the side')
    ;(lean.part.finish ??= {})['#b9cbb8'] = 'metal-seam'
    lean.quad('#b9cbb8', [256.35, 24, 3.5], [262.9, 24, 2.8], [262.9, 33.5, 2.8], [256.35, 33.5, 3.5])
    lean.quad('#8fa38f', [256.35, 24, 3.44], [262.9, 24, 2.74], [262.9, 33.5, 2.74], [256.35, 33.5, 3.44])
    lean.quad(green, [256.35, 24, 2.6], [262.9, 24, 2.6], [262.9, 24, 2.8], [256.35, 24, 3.5])
    for (const o of [24.1, 27.2, 30.3, 33.4]) post(lean, timber, 262.8, o, 2.76, 0.12, -0.2)
    fence(lean, [262.8, 24.1], [262.8, 33.4], 1.3, timber)
    fence(lean, [256.4, 33.4], [262.8, 33.4], 1.8, timber)
  },
  back(k) {
    const t = k.rear(45.3)
    for (const s of [226.6, 232, 236.4, 241.8, 247, 252.6]) backDoor(t, s)
    for (const s of [229.4, 239, 250]) louvre(t, s, 1.6, 0.9, 0.5)
    meters(t, 233.4, 2.9, 4)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 244.6, 46.6, 1.8, 1.2, 1.35, '#3d5a47')
    for (const [s, paint] of [[229.6, '#2f4c3a'], [230.4, '#33495e']] as const) dumpster(yard, s, 46, 0.6, 0.7, 1.05, paint)
  },
}

// 311 · the corner store: stone below, a dark gray band above, its door across the corner.
const store: XY[] = [[228, 44.1], [228, 31.1], [232.3, 26.7], [245.2, 26.7], [245.2, 44.1]]
south['bld-0032'] = {
  ground: 0.95,
  paint: soft('#CDBB98'),
  made: 'stone',
  walls: [26.7],
  peak: 6.2,
  masses: [
    { s: [232.3, 245.2], o: [26.7, 31.1], top: [5.8, 5.7], deck: roofs['311'], open: 'fnbs' },
    { s: [228, 245.2], o: [31.1, 44.1], top: [5.7, 5.45], deck: roofs['311'], open: 'fnbs' },
  ],
  things: [
    ['cond', 239, 30, 0.9, 0.9, 7], ['pad', 240.2, 32.6, 2.1, 2, 5.85, { tone: '#c7c4ba' }], ['fan', 240.2, 32.6, 1.1, 1.1, 7.4], ['cond', 243, 32.6, 1, 1.1, 7.1], ['cond', 241.2, 37, 0.9, 0.9, 6.9], ['cond', 241.2, 40.5, 0.9, 0.9, 6.9], ['cond', 238.4, 42, 0.85, 0.85, 6.8], ['cond', 239.6, 42, 0.85, 0.85, 6.8],
    ['stack', 240.9, 42.2, 0.4, 0.4, 6.7], ['pack', 243.1, 42.1, 1.4, 1.6, 7.3], ['pack', 233.6, 35.4, 2.2, 1.6, 7.2], ['stack', 231, 40, 0.16, 0.16, 6.2],
  ],
  lines: [['pipe', '#a2a5a0', 0.08, 7, [241.2, 38], [241.2, 40]], ['pipe', '#a2a5a0', 0.08, 7, [239, 30.6], [239.1, 41.4]]],
  marks: [['#cfccc3', 236, 43, 7, 1.2], ['#d3d0c7', 243.6, 37.6, 1.6, 6], ['#c9c5ba', 240, 34.4, 2, 1.4]],
  front(k) {
    const { paint, ground } = k.shop
    const gray = soft('#4A4A4A')
    const trim = soft('#3A3A3A')
    const body = k.body
    ;(body.part.finish ??= {})[paint] = 'stone'
    // Stone to the top of the windows, then the dark band, then the cap of the parapet.
    const top = 6.1 - ground
    hoop(body, gray, store, 3.35, store, top)
    const out = store
    hoop(body, white, out, top, out, top + 0.05)
    // The corner of the roof the two rectangles leave open.
    body.quad(roofs['311'], [228, 31.1, 4.75], [232.3, 31.1, 4.75], [232.3, 26.7, 4.85])
    for (const [a, b] of [[store[0], store[1]], [store[4], store[0]], [store[3], store[4]]]) body.quad(paint, [...a, -0.2], [...b, -0.2], [...b, 3.35], [...a, 3.35])
    const t = k.wall(26.7)
    ;(t.part.finish ??= {})[paint] = 'stone'
    shopfront(t, paint, 232.3, 245.2, 3.35, [{ from: 233, to: 236.6, trim, panes: 3, head: 2.75 }, { from: 237.1, to: 240.7, trim, panes: 3, head: 2.75 }, { from: 241.2, to: 244.8, trim, panes: 3, head: 2.75 }])
    // The way in lies across the corner, in a frame along that wall.
    const [p, q] = [store[1], store[2]]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1])
    const [ux, uy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long]
    const corner = new Seen(k.model, 'Corner entry', k.f.ways[0], (x, y, z) => body.point(p[0] + ux * x + uy * y, p[1] + uy * x - ux * y, z))
    corner.way = [0, 1]
    corner.part.ref = k.f.building
    ;(corner.part.finish ??= {})[paint] = 'stone'
    shopfront(corner, paint, 0, long, 3.35, [{ from: 0.5, to: long - 0.5, door: 'mid', double: true, trim, head: 2.75, panes: 1 }])
    const side = k.end(228, 'n')
    glazed(side, { from: 32.4, to: 35.4, base: 0.6, head: 2.75 }, 0.02, { trim, panes: 3, transom: 2.2 })
    const band = k.wall(26.7, 'Lamps under the band')
    lit(band)
    for (const x of [234.6, 238.8, 243]) {
      band.box(dark, x, 0.16, 3.3, 0.4, 0.3, 0.06)
      band.quad(bulb, [x - 0.16, 0.05, 3.29], [x + 0.16, 0.05, 3.29], [x + 0.16, 0.28, 3.29], [x - 0.16, 0.28, 3.29])
      k.glow(band, [[x, 0.16, 3.2]], 0.8)
    }
    k.spill(band, [[230.6, 1.4], [234.8, 1.6], [238.8, 1.6], [242.8, 1.6]], 3.6)
    forecourt(k)
  },
  back(k) {
    const t = k.rear(44.1)
    backDoor(t, 231.4)
    backDoor(t, 242.6)
    louvre(t, 236, 2, 1.1, 0.5)
    meters(t, 238, 3, 2)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 234, 45.6, 1.8, 1.2, 1.35, '#3d5a47')
    k.unit(yard, 'cond', 240, 45, 0.95, 0.95, 0.75)
  },
}

/**
 * The cover over the pumps before 311: an open steel roof, not a building. The lidar gives its rim, 5.9 m over the ground, and
 * the pan of the roof more than a meter below it, so that from above it is a tray; the aerial shows the rust of its joists and
 * the four places where they lie on columns. The survey reads the fascia as white with an orange, a green and a red stripe. The
 * pumps cannot be seen from the air. The columns stand two and two in line with the street, so one is drawn between each pair.
 */
function forecourt(k: Kit) {
  const t = new Seen(k.model, 'Fuel canopy', k.f.ways[1], k.body.point)
  t.part.ref = k.f.building
  const [s0, s1, o0, o1] = [203.9, 211.35, 21.15, 36.8]
  const [rim, pan, foot] = [k.z(6.82), k.z(5.72), k.z(5.62)]
  const pale = '#efefeb',
    cream = '#cfc6b3',
    rust = '#94705c',
    steelwork = '#dadbd6'
  const ring: [XY, XY, XY][] = [[[s0, o0], [s1, o0], [0, -1]], [[s0, o1], [s1, o1], [0, 1]], [[s0, o0], [s0, o1], [-1, 0]], [[s1, o0], [s1, o1], [1, 0]]]
  const stripes = ['#F47B20', '#008163', '#EE2526'].map((brand) => soft(brand))
  for (const [a, b, [x, y]] of ring) {
    const band = (paint: string, lo: number, hi: number, proud: number) => t.quad(paint, [a[0] + x * proud, a[1] + y * proud, lo], [b[0] + x * proud, b[1] + y * proud, lo], [b[0] + x * proud, b[1] + y * proud, hi], [a[0] + x * proud, a[1] + y * proud, hi])
    t.way = [x, y]
    band(pale, foot, rim, 0)
    stripes.forEach((paint, i) => band(paint, foot + 0.62 - i * 0.2, foot + 0.79 - i * 0.2, 0.012))
    t.way = [-x, -y]
    band('#c9c8c0', pan, rim, -0.1)
    t.quad(pale, [a[0], a[1], rim], [b[0], b[1], rim], [b[0] - x * 0.1, b[1] - y * 0.1, rim], [a[0] - x * 0.1, a[1] - y * 0.1, rim])
  }
  t.way = undefined
  t.quad(cream, [s0, o0, pan], [s1, o0, pan], [s1, o1, pan], [s0, o1, pan])
  t.quad('#e4e4df', [s0, o0, foot], [s1, o0, foot], [s1, o1, foot], [s0, o1, foot])
  // Joists the long way and the lighter bars across them; the two heavy ones lie over the columns.
  for (let i = 0; i < 6; i++) t.box(rust, 204.75 + i * 1.12, (o0 + o1) / 2, pan, 0.07, o1 - o0 - 0.25, 0.06)
  for (const o of [22.9, 26.95, 28.95, 31, 34.9]) t.box(rust, (s0 + s1) / 2, o, pan, s1 - s0 - 0.25, 0.05, 0.08)
  for (const o of [24.95, 32.9]) {
    t.box('#6d5248', (s0 + s1) / 2, o, pan, s1 - s0 - 0.25, 0.14, 0.13)
    for (const s of [206.2, 209.25]) {
      t.box('#5b463e', s, o, pan, 0.55, 0.3, 0.17)
      t.box(steelwork, s, o, -0.05, 0.3, 0.3, foot + 0.05)
    }
    // The island the columns stand on, with a pump between them.
    t.box('#c3beb2', 207.72, o, -0.2, 4.3, 1.15, 0.33)
    t.box(pale, 207.72, o, 0.13, 1.05, 0.6, 1.5)
    t.box(soft('#008163'), 207.72, o, 1.63, 1.07, 0.62, 0.24)
    for (const y of [-0.31, 0.31]) t.box(dark, 207.72, o + y, 0.85, 0.8, 0.03, 0.55)
  }
  // Its lamps are let into the underside, four of them.
  const under = new Seen(k.model, 'Lamps under the fuel canopy', k.f.ways[1], k.body.point)
  under.part.ref = k.f.building
  lit(under)
  for (const s of [205.6, 209.6]) for (const o of [25, 32.9]) under.quad(bulb, [s - 0.25, o - 0.25, foot - 0.012], [s + 0.25, o - 0.25, foot - 0.012], [s + 0.25, o + 0.25, foot - 0.012], [s - 0.25, o + 0.25, foot - 0.012])
  for (const o of [25, 32.9]) k.glow(under, [[205.6, o, foot - 0.1], [209.6, o, foot - 0.1]], 0.7, { at: [207.7, o, 0.35], reach: 6 })
}
/** The outline of the cover over the pumps is mapped as a building. The map draws no walls there: the cover above stands in its place. */
export const models: Record<string, () => void> = { 'osm-522962356': () => {} }

// 337 · a bank's old shape: flat roofs behind strips of clay tile, an entry tower and a covered lane for cars at its north side.
// The survey's terracotta, brought toward the paler brown-orange the aerial has for the same tiles in full sun.
const clay = '#aa7c62'
south['bld-0033'] = {
  ground: 0.62,
  paint: soft('#E9DFC6'),
  made: 'stucco',
  walls: [24.4, 21.8, 24.4, 21.6],
  peak: 7.1,
  masses: [
    { s: [277.5, 300], o: [24.4, 38.8], top: [4.65, 4.4], deck: roofs['337'], up: { s: 6.3 }, cap: '#d9cdb2', open: 'f' },
    { s: [264.4, 277.5], o: [21.6, 31], top: [5.4, 5.35], deck: roofs['337'], up: { f: 6.2, b: 6.2, n: 6.2, s: 6.2 }, cap: clay, foot: 4.2 },
  ],
  things: [['pack', 283.2, 32, 1.8, 1.4, 5.9], ['pack', 294.6, 33.4, 1.8, 1.4, 5.9], ['stack', 288.6, 35.4, 0.16, 0.16, 5.1], ['stack', 280.4, 36.4, 0.16, 0.16, 5.1], ['box', 298, 29, 0.6, 0.6, 5.2]],
  lines: [['pipe', '#a2a5a0', 0.07, 6, [283.2, 33], [283.4, 38]], ['pipe', '#a2a5a0', 0.07, 6, [294.6, 34.4], [294.4, 38]]],
  marks: [['#b7a48a', 281.6, 29, 5, 4], ['#b19d83', 290, 29.6, 6, 4], ['#bcab93', 296.4, 36.4, 4, 3], ['#c4b59e', 286.4, 36.4, 5, 2.6], ['#b9a78e', 270.6, 26, 7, 4]],
  front(k) {
    const { paint, ground } = k.shop
    const trim = '#6e5641'
    const body = k.body
    ;(body.part.finish ??= {})[clay] = 'barrel-tile'
    const t = k.wall(24.4)
    ;(t.part.finish ??= {})[paint] = 'stucco'
    const arches = [279.3, 282.2, 285.1, 294.2, 297.6].map((x): Hole => ({ from: x - 0.85, to: x + 0.85, base: 0.7, head: 2.75, arch: 0.75 }))
    pierced(t, paint, 277.5, 300, 0, 3.7, arches, 0, 0.18)
    for (const h of arches) {
      bar(t, white, h.from - 0.12, h.to + 0.12, 0.58, 0.7, 0, 0.1)
      glazed(t, h, -0.16, { trim, panes: 2, rows: 2 })
    }
    // The strip of tiles that leans back over the front, to hide the flat roof.
    const [lo, hi] = [3.6, 6.5 - ground]
    for (const [a, b] of [[277.5, 287], [292.3, 300.2]]) {
      body.quad(clay, [a, 23.75, lo], [b, 23.75, lo], [b, 25.6, hi], [a, 25.6, hi])
      body.quad(paint, [a, 25.6, 3.9], [b, 25.6, 3.9], [b, 25.6, hi], [a, 25.6, hi])
      for (const s of [a, b]) body.quad(paint, [s, 23.75, lo], [s, 25.6, lo], [s, 25.6, hi])
      body.quad(white, [a, 23.75, lo - 0.16], [b, 23.75, lo - 0.16], [b, 23.75, lo], [a, 23.75, lo])
      body.quad('#e4ddca', [a, 23.75, lo - 0.14], [b, 23.75, lo - 0.14], [b, 24.4, lo - 0.14], [a, 24.4, lo - 0.14])
    }
    // The tower over the way in, with a tall arch and a hipped cap of tiles.
    const tower = k.wall(21.8, 'Entry tower')
    ;(tower.part.finish ??= {})[paint] = 'stucco'
    const gate: Hole = { from: 288.1, to: 291.2, base: 0, head: 3.6, arch: 1.2 }
    pierced(tower, paint, 287, 292.3, 0, 5.2, [gate], 0, 1.4)
    for (const s of [287, 292.3]) body.quad(paint, [s, 21.8, -0.2], [s, 25.6, -0.2], [s, 25.6, 5.2], [s, 21.8, 5.2])
    tower.quad(paint, [288.1, -1.4, 0], [291.2, -1.4, 0], [291.2, -1.4, 3.6], [288.1, -1.4, 3.6])
    entry(tower, { from: 288.7, to: 290.6, base: 0, head: 2.8 }, -1.36, { trim, double: true })
    hipped(body, clay, [287, 292.3], [21.8, 25.6], 5.25, [288.9, 23.7, 6.38], [290.4, 23.7, 6.38], 0.35, '#efe8d6')
    // The ramp to the door and its rails.
    tower.quad('#c9c4b8', [288.6, 0.1, 0.02], [290.7, 0.1, 0.02], [290.7, 2.6, 0.02], [288.6, 2.6, 0.02])
    for (const x of [288.65, 290.65]) {
      tower.rod(silver, [x, 0.2, 0.9], [x, 2.5, 0.9], 0.022, 0.022, 5)
      for (const y of [0.2, 1.35, 2.5]) tower.rod(silver, [x, y, 0], [x, y, 0.9], 0.022, 0.022, 5)
    }
    // The covered lane: arches on square piers all round, tiles leaning on its parapet, a white ceiling.
    for (const [frame, a, b] of [[k.wall(21.6, 'Covered lane'), 264.4, 277.5], [k.rear(31, 'Covered lane'), 264.4, 277.5]] as [Tools, number, number][]) {
      ;(frame.part.finish ??= {})[paint] = 'stucco'
      const w = (b - a) / 3
      pierced(frame, paint, a, b, 0, 4.2 - ground + 0.05, [0, 1, 2].map((i) => ({ from: a + i * w + 0.3, to: a + (i + 1) * w - 0.3, base: 0, head: 3.2, arch: 1 })), 0, 0.5)
    }
    const end = k.end(264.4, 'n', 'Covered lane')
    ;(end.part.finish ??= {})[paint] = 'stucco'
    pierced(end, paint, 21.6, 31, 0, 4.2 - ground + 0.05, [{ from: 22.3, to: 25.9, base: 0, head: 3.3, arch: 1 }, { from: 26.6, to: 30.3, base: 0, head: 3.3, arch: 1 }], 0, 0.5)
    body.quad('#ece8dc', [264.4, 21.6, 3.62], [277.5, 21.6, 3.62], [277.5, 31, 3.62], [264.4, 31, 3.62])
    const [c, d] = [4.35, 6.25 - ground]
    const ring = (by: number): XY[] => [[264.4 - by, 21.6 - by], [277.5, 21.6 - by], [277.5, 31 + by], [264.4 - by, 31 + by]]
    const [low, high] = [ring(0.5), ring(0.02)]
    for (const [i, j] of [[0, 1], [2, 3], [3, 0]]) {
      body.quad(clay, [...low[i], c], [...low[j], c], [...high[j], d], [...high[i], d])
      body.quad(white, [...low[i], c - 0.14], [...low[j], c - 0.14], [...low[j], c], [...low[i], c])
      body.quad('#e4ddca', [...low[i], c - 0.12], [...low[j], c - 0.12], [...high[j], c - 0.12], [...high[i], c - 0.12])
    }
    k.glow(tower, [[289.65, -0.6, 3.2]], 0.8)
    k.spill(tower, [[289.65, 1.4]], 3)
    const guard = k.body.group('Yellow hoops')
    for (const [s, o] of [[268.4, 25.4], [268.4, 27], [273, 25.4], [273, 27]]) {
      guard.rod('#d9b02f', [s, o, 0], [s, o, 1], 0.06, 0.06, 7)
    }
  },
  back(k) {
    const t = k.rear(38.8)
    backDoor(t, 293.8)
    hood(t, 292.8, 294.8, 2.4, 0.9, clay)
    for (const x of [280, 284.4, 289, 297.4]) glazed(t, { from: x - 0.7, to: x + 0.7, base: 1, head: 2.4 }, 0.02, { trim: '#6e5641', panes: 2 })
    meters(t, 295.8, 3, 2)
    const side = k.end(300, 's')
    for (const o of [28, 32, 36]) glazed(side, { from: o - 0.8, to: o + 0.8, base: 0.9, head: 2.5 }, 0.02, { trim: '#6e5641', panes: 2 })
  },
}

// 340 · the white building behind the lawn. Its front, with the blue-banded cover, is drawn in fronts.ts from the owner's reference.
south['bld-0034'] = {
  ground: 0.35,
  paint: soft('#F0EFEA'),
  made: 'brick',
  walls: [26.1],
  peak: 5.1,
  masses: [
    { s: [306.8, 326.9], o: [26.2, 35.4], top: [4.8, 4.75], deck: roofs['340'], up: { n: 5, s: 5, b: 5 }, cap: '#4f5050', open: '' },
    { s: [301.2, 306.7], o: [26.6, 35.3], top: [3.1, 2.75], deck: '#c3c6c2', cover: 'metal-seam' },
  ],
  things: [['pack', 311, 32.2, 1.8, 1.3, 6.1], ['stack', 324.2, 31.6, 0.3, 0.3, 5.4], ['cond', 317, 33.4, 0.95, 0.95, 5.8], ['stack', 314.6, 29.4, 0.14, 0.14, 5.3]],
  lines: [['pipe', '#a2a5a0', 0.07, 5, [311, 33], [316.4, 33.4]]],
  marks: [['#8d8c84', 321.4, 30.2, 8, 3.6], ['#95948b', 309.6, 30, 3.6, 4.6], ['#e3e2db', 315, 28.4, 4, 2.4], ['#a5a49b', 317.4, 32.6, 4, 2.6]],
  front(k) {
    // The north wing: a low shed whose front is a wall with one wide door.
    const t = k.wall(26.6, 'North wing')
    bar(t, '#8e938f', 302.2, 305.4, 0, 2.2, 0, 0.03)
    for (let z = 0.3; z < 2.1; z += 0.3) bar(t, '#6f7471', 302.25, 305.35, z, z + 0.025, 0.03, 0.01)
    // The cover over the patio is roofed as the building is, at one height with it: from the air the two are one L.
    k.body.slab(white, [[319.9, 19], [327, 19], [327, 26.35], [319.9, 26.35]], 4.3, k.z(4.98), white)
    k.body.quad(roofs['340'], [320.2, 19.3, k.z(5)], [326.7, 19.3, k.z(5)], [326.7, 26.6, k.z(5)], [320.2, 26.6, k.z(5)])
    // The row of bulbs along the edge of the cover over the patio (fronts.ts), and the light under it.
    const cover = k.wall(26.1, 'Lamps of the patio cover')
    k.glow(cover, Array.from({ length: 13 }, (_, i): V => [320.48 + i * 0.51, 6.85, 3.35]), 0.35)
    k.spill(cover, [[323.5, 5.6]], 3.4)
  },
  back(k) {
    const t = k.rear(35.4)
    backDoor(t, 322.4)
    hood(t, 321.2, 323.8, 2.5, 1, '#8b908c')
    backDoor(t, 309, '#7f8583')
    backDoor(t, 313.8, soft('#2E7D4F'))
    louvre(t, 318, 1.8, 1, 0.5)
    meters(t, 310.6, 3.4, 2)
    spout(t, 326.4, 4.2, white)
    const yard = k.body.group('Yard at the back')
    dumpster(yard, 316, 36.8, 1.8, 1.2, 1.35, '#3d5a47')
  },
}
