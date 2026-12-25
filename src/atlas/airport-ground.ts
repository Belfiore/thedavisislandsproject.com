// Peter O. Knight Airport as it is today: its pavement, every line painted on it, its lights and signs, and the aircraft that
// stand on it. All of it was traced off the County's aerial of December 2022 and measured there, row by row
// (data/scene/airport-2026.json). What stands takes its height off the lidar where that shows it, and else has the ordinary
// size of such a thing, which its row says.
//
// The ground is one mesh, and so is all the paint on it: the machine's reading of the same ground (airfield-2026.json)
// is left out where the grounds are compiled, and so are the rule's own runway marks (waterfront.ts). Each is drawn whole from
// afar and in patches from near, and what is finer than a pixel is left out of either (patches.ts). What stands is drawn the same
// way. After dark the lamps along the pavement are lit, white by the runways, blue by the taxiways, and the signs from within.
//
// The grass inside the fence is a sheet of its own over the island's lawns: it is mown by a tractor in long passes, and
// the passes, the rows of clippings they leave and the tone of the grass are what tells this field from a lawn.
import * as T from 'three'
import { again } from './again'
import { local, type Point } from './geo'
import { lampGlow, type Lamp } from './lamps'
import { patched, thinned } from './patches'
import { area, aside, Corners, distinct, number, Sheet, type P, type XY } from './sheet'
import { circle } from './street/parts'
import { behind, grainTexture, graining, laidUnder, shadowed, surfaced } from './surface'
import { Film, filmed, marks } from './wear'
import { laidAs } from './yards'

/** What a list of the file says of all its rows. */
type Rows<R> = { source: string; date: string; confidence: string; note?: string; rows: R[] }
type Paint = 'white' | 'yellow' | 'black' | 'gray-green' | 'pad-white' | 'blue'
/** How a line is made up: which strips it has and how they are broken. See `strokes`. */
export type MarkKind = 'taxi' | 'centerline' | 'centerline-gap' | 'hold' | 'island' | 'dashed' | 'double' | 'band' | 'zipper' | 'lane' | 'pad' | 'stand' | 'white' | 'thin-white' | 'road-yellow'
export type LampKind = 'runway' | 'threshold' | 'end' | 'taxiway'
export type Plane = { id: string; kind: 'high-wing' | 'low-wing' | 'twin' | 'turboprop' | 'amphibian' | 'helicopter'; at: Point; nose: number; span: number; length: number; /** How high it stands on what is under it, if that is not the pavement. */ up?: number; body: string; wing: string; /** The stripe along its side, the hood of its engine and the ends of its wings, where they have a color of their own. */ accent?: string; cowl?: string; tips?: string }
export type Thing = { id: string; kind: string; at: Point; line?: Point[]; turn?: number; high?: number; size?: number[]; color?: string; second?: string; source?: string; date?: string; confidence?: string; note?: string }
export type Airport = {
  period: string
  name: string
  paving: Rows<{ id: string; of: string; surface: 'asphalt' | 'concrete'; color: string; /** Laid over the rest, and not beside it. */ over?: boolean; ring: Point[]; holes?: Point[][] }>
  fills: Rows<{ id: string; paint: Paint; ring: Point[]; holes?: Point[][] }>
  lines: Rows<{ id: string; mark: MarkKind; line: Point[] }>
  ties: Rows<{ id: string; bar: [Point, Point]; stem: Point; rings?: 1 }>
  rings: Rows<{ id: string; at: Point; radius: number; width: number }>
  words: Rows<{ id: string; text: string; paint: Paint; at: Point; up: number; height: number; width: number; /** Drawn out in solid strokes for a driver who comes low over them, as on a road. */ bold?: boolean }>
  /** The wheelchair on the ground of a bay for the disabled. `lot` is one that lies in a lot and not on the airport's own pavement. */
  chairs: Rows<{ id: string; at: Point; up: number; size: number; lot?: boolean }>
  drains: Rows<{ id: string; line: Point[]; width: number }>
  lamps: Rows<{ id: string; kind: LampKind; at: Point; /** Let into the pavement, where aircraft roll over it. */ flush?: boolean }>
  signs: Rows<{ id: string; at: Point; turn: number; slab: [number, number]; board: number; face: 'red' | 'yellow' }>
  planes: Rows<Plane>
  things: Rows<Thing>
  /** The grass, cut where the mower turned another way: the bearing of its passes in each piece. */
  mown: Rows<{ id: string; bearing: number; faint?: number; ring: Point[]; holes?: Point[][] }>
  /** Strips mown along an edge, by their outer and their inner side, a place of the one across from each of the other. */
  bands: Rows<{ id: string; outer: Point[]; inner: Point[] }>
  /** The tone of the grass, in squares of so many meters from a corner in scene meters: red, green and blue and how much of it is clippings, a letter each. */
  tones: Rows<string> & { west: number; north: number; size: number }
  /** Where the grass is thin or gone, and how much of the middle of each place shows. */
  bare: Rows<{ id: string; bearing: number; color: string; bare: number; /** Over how many meters it gives way to the grass, if not over the usual share of its size. */ ease?: number; /** How much shows at each corner of its middle, where one track is worn through here and grown over there. */ thin?: number[]; ring: Point[] }>
}

/** A place given in scene meters as a longitude and a latitude: what the second audit measured is written down in meters. */
const here = ([x, z]: XY): Point => [x / 98432.57 - 82.458, 27.922 - z / 110818.18]
/**
 * What the second audit found on the airfield when the drawn map was laid beside the photograph of December 2022 and the lidar of
 * January 2025: what the tracing has wrong and is left out (`without`), what it has in another tone (`toned`), and what it has not.
 */
export const amended = {
  // Bare ground that was traced as pieces laid one over the other, or as one blot where there are many.
  without: ['air-bare-5199-7366', 'air-bare-5473-7629', 'air-bare-5577-7503', 'air-bare-8047-4596', 'air-bare-6751-5545'],
  // Two strips along the taxiway by the hangars are of the pale concrete of the rest of it.
  toned: { 'air-field-8691-7272': '#c0b9a9', 'air-field-8814-7323': '#c0b9a9' } as Record<string, string>,
  // The dark asphalt of the main taxiway runs on past the mouth of the one by the hangars, whose pale concrete begins along its edge.
  paving: [
    { id: 'air-field-8655-6760', of: 'main taxiway', surface: 'asphalt', color: '#a99e8c', ring: [[864.2, 663], [875.3, 665.4], [875.5, 667.8], [860, 688.4], [857.2, 692.2], [854.2, 696.2], [850, 692]] },
    // The pale concrete meets it in one straight joint, down to the grass between the two, and a square of it by the joint was laid anew.
    { id: 'air-field-8620-6930', of: 'taxiway by the hangars', surface: 'asphalt', color: '#c0b9a9', ring: [[866.32, 680], [867, 690], [867, 700], [865.1, 700], [863.9, 698.1], [862.5, 696.7], [860.3, 695.7], [858.6, 695.5], [856.2, 695.7], [854.2, 696.2], [857.2, 692.2], [861.1, 695.1], [864, 691.4], [860, 688.4]] },
    { id: 'air-field-8606-6918', of: 'taxiway by the hangars', surface: 'asphalt', color: '#b0a797', ring: [[860, 688.4], [864, 691.4], [861.1, 695.1], [857.2, 692.2]] },
    // A patch in the crosswind runway, a shade darker than the asphalt round it.
    { id: 'air-field-10438-8480', of: 'crosswind runway', surface: 'asphalt', color: '#a29d90', ring: [[1038.4, 837.9], [1042.7, 837.2], [1043.8, 844.7], [1047.3, 844.6], [1048, 849.8], [1044.2, 850], [1045.1, 858.1], [1040.9, 858.2]] },
    { id: 'air-field-8747-6712', of: 'taxiway by the hangars', surface: 'asphalt', color: '#c0b9a9', ring: [[875.4, 667.9], [874.8, 670.8], [874.6, 675.2], [873.6, 675.2], [873.3, 670.6]] },
  ] as { id: string; of: string; surface: 'asphalt' | 'concrete'; color: string; ring: XY[] }[],
  // Of the dark bars between the strokes of the crosswind runway's centerline one was missed.
  lines: [{ id: 'air-gap-10473-8355', mark: 'centerline-gap', line: [[1045.8, 823.5], [1048.8, 847.5]] }] as { id: string; mark: MarkKind; line: XY[] }[],
  // The strip along the seawall was traced only as far as the fence that comes over the wall, and ended there in a hook that bent its
  // passes into swirls and cut them off square. On the photograph the lawn runs on between the road and the sand until the road meets
  // the beach. Each place is given across from one of the other side: under the sand, which lies over it, and under the road.
  strips: [
    { id: 'air-band-11665-5292', upto: 279, outer: [[1202.5, 963.9], [1198.7, 969.8], [1194.8, 976.6], [1190.6, 980.6], [1186.4, 984.1], [1182.8, 989.2], [1177, 997.2], [1167.2, 1014], [1161.6, 1024], [1156.8, 1035], [1152.1, 1046], [1147.8, 1057], [1144.1, 1067], [1142, 1077], [1140.3, 1086], [1138.6, 1095], [1136.6, 1104], [1134.4, 1113]], inner: [[1184.7, 952.4], [1180.3, 957.9], [1175.8, 963.8], [1171.4, 970], [1167.2, 976.2], [1163, 982], [1157.2, 990.6], [1150, 1003.6], [1145, 1015.5], [1140, 1028.2], [1135, 1040.5], [1130.6, 1052.5], [1127.7, 1063.5], [1125.6, 1075], [1123.9, 1084], [1122.9, 1092.8], [1121.8, 1101.6], [1120.4, 1110.8]] },
  ] as { id: string; upto: number; outer: XY[]; inner: XY[] }[],
  things: [
    // A second windsock, a small one on a low mast by the main runway: the lidar has its top 2.3 m up.
    { id: 'air-slab-9955-5930', kind: 'slab', at: [995.5, 593], size: [0.8, 1.4], turn: 5, color: '#dcd8cc' },
    { id: 'air-sock-9955-5928', kind: 'sock', at: [995.5, 592.8], high: 2.4, size: [0.55], turn: 223, color: '#e5764a' },
    // Two slabs by the perimeter road: a mast and the lid of a pit on one, a gray cabinet on the other.
    { id: 'air-slab-12255-7435', kind: 'slab', at: [1225.55, 743.5], size: [5.1, 2.25], turn: 349, color: '#d3cab9' },
    { id: 'air-disc-12258-7434', kind: 'disc', at: [1225.8, 743.4], size: [1.35], high: 0.12, color: '#c0b8a7' },
    { id: 'air-post-12239-7435', kind: 'post', at: [1223.9, 743.5], size: [0.12], high: 1.7, color: '#d9d6cc' },
    { id: 'air-slab-12267-7512', kind: 'slab', at: [1226.7, 751.2], size: [1.9, 2.1], turn: 352, color: '#d3cab9' },
    { id: 'air-box-12267-7510', kind: 'box', at: [1226.75, 750.95], size: [1.3, 1.25], high: 1.45, turn: 352, color: '#a5aca6' },
  ] as (Omit<Thing, 'at'> & { at: XY })[],
  bare: [
    // The sandy track to the gate and the ground trodden wide where it begins.
    // It comes across the field as a worn streak, opens where the wheels turn, and runs out in two arms, one of them hardly more than a stain.
    { id: 'air-bare-5400-7560', bearing: 39, color: '#c8bfac', bare: 0.95, ease: 1.5, thin: [0.62, 0.62, 0.58, 0.6, 0.68, 0.8, 0.95, 1, 1, 0.95, 0.8, 0.62, 0.8, 0.8, 0.75, 0.62, 0.7, 0.66, 0.75, 0.66, 0.6, 0.58, 0.55, 0.55, 0.6, 0.68, 0.75, 0.75, 0.66, 0.58, 0.58, 0.55, 0.4], ring: [[502.4, 716.4], [508, 723], [516, 729.6], [524, 736.8], [531, 744], [536, 748], [541, 751.4], [546, 755.2], [551, 758.6], [556, 761], [560, 763.6], [566, 766.6], [564.4, 770], [563, 776.4], [558, 777.4], [553.4, 776.4], [552.6, 770.6], [550, 766], [546.6, 763.4], [543.8, 764.4], [543.8, 768], [544.6, 772], [543.6, 775.4], [540.4, 774.6], [539, 768], [536.8, 761], [534.4, 755.6], [530.6, 750], [526.4, 745], [519.6, 738.6], [511, 731.4], [504, 727.6], [497.6, 726.4]] },
    // White shell in a ragged heap, with crumbs of it round about.
    { id: 'air-bare-5563-7497', bearing: 39, color: '#d9d2c0', bare: 1, ease: 2.5, thin: [0.55, 0.6, 0.72, 0.8, 0.85, 0.75, 0.65, 0.52, 0.5, 0.6], ring: [[552.6, 747.4], [555.6, 744.6], [558.6, 744.4], [561.4, 746.6], [561.6, 751.4], [559.4, 754], [555.6, 754.2], [552.6, 755.4], [550.6, 753.4], [551.4, 750]] },
    { id: 'air-bare-5630-7620', bearing: 39, color: '#d3cbb4', bare: 0.44, ease: 1.2, ring: [[561, 760], [563.4, 759.4], [565.6, 761], [566, 764.6], [563.6, 765], [561.4, 763]] },
    { id: 'air-bare-5640-7489', bearing: 39, color: '#d3cbb8', bare: 0.7, ease: 0.5, ring: [[560.4, 748.6], [564, 748.2], [567.6, 747.6], [567.8, 748.9], [564, 749.6], [560.6, 750.2]] },
    // White gravel by the west gate, broken and grown through, and the wheel marks it runs out in.
    { id: 'air-bare-7970-4340', bearing: 39, color: '#cfc8bb', bare: 0.66, ease: 1.3, ring: [[786.8, 418.8], [789.6, 416.8], [793.6, 420.8], [795.6, 424.2], [797.6, 428.4], [799.4, 431.2], [800.2, 434.6], [802, 438.6], [804.4, 442], [805.8, 445.6], [805.9, 449], [805.8, 453.4], [804, 453.8], [802.6, 449.6], [801.6, 445], [799.6, 440.6], [797.4, 436.2], [794.6, 432], [791.8, 428], [789.4, 423.8], [787.8, 421.2]] },
    { id: 'air-bare-7986-4251', bearing: 39, color: '#e4e0d7', bare: 1, ease: 0.5, ring: [[796.2, 424], [797.8, 422.6], [799.2, 422.6], [799.8, 424.4], [801.1, 425.6], [800.2, 427.4], [798.2, 427.2], [796.6, 426.2]] },
    { id: 'air-bare-8044-4600', bearing: 0, color: '#918c60', bare: 0.34, ease: 0.8, ring: [[803.6, 453.4], [806.2, 453.2], [806.6, 459], [806.4, 466], [803.8, 466], [803.4, 459]] },
    // Dry pale grass on the field's northwest side, in six patches.
    { id: 'air-bare-7110-5310', bearing: 39, color: '#999a69', bare: 0.52, ease: 6, ring: [[699, 527], [704, 524.5], [709, 527], [712, 523], [716, 521], [721, 517.5], [724, 521.5], [720, 528], [716, 534], [713, 540.5], [709, 542.5], [705, 539], [702, 533]] },
    { id: 'air-bare-6930-5390', bearing: 39, color: '#999a69', bare: 0.52, ease: 6, ring: [[685, 533], [689, 531], [694, 532.5], [698, 534.5], [702, 540], [699, 546], [694, 548.5], [690, 547], [686, 543], [684, 538]] },
    { id: 'air-bare-6600-5660', bearing: 39, color: '#999a69', bare: 0.54, ease: 9, ring: [[657, 550], [664, 547], [671, 546], [678, 545], [684, 544], [688, 549], [689, 555], [684, 560], [683, 566], [679, 573], [674, 580], [667, 581.5], [661, 577.5], [656, 579.5], [649, 582], [645, 580], [640, 582], [637, 588], [633, 593], [628, 597], [622, 599], [619.5, 594], [623, 587], [628, 580], [632, 573], [638, 567], [645, 563], [650, 557]] },
    { id: 'air-bare-6270-6070', bearing: 39, color: '#999a69', bare: 0.5, ease: 3.6, ring: [[621, 602.5], [627, 603], [632, 606], [631, 611.5], [626, 612.5], [620.5, 609]] },
    { id: 'air-bare-6830-5250', bearing: 39, color: '#999a69', bare: 0.46, ease: 3, ring: [[678.6, 523.4], [683.6, 521], [687.4, 524], [683.6, 528], [679, 527.4]] },
  ] as { id: string; bearing: number; color: string; bare: number; ease: number; thin?: number[]; ring: XY[] }[],
}
/** The tracing of the airfield as the second audit has it. */
export function amend(data: Airport): Airport {
  const closed = (ring: XY[]) => [...ring, ring[0]].map(here)
  const more = <L extends Rows<unknown>>(list: L, rows: L['rows']): L => ({ ...list, rows: [...list.rows, ...rows] })
  return {
    ...data,
    paving: more({ ...data.paving, rows: data.paving.rows.map((row) => (amended.toned[row.id] ? { ...row, color: amended.toned[row.id] } : row)) }, amended.paving.map((row) => ({ ...row, over: true, ring: closed(row.ring) }))),
    lines: more(data.lines, amended.lines.map((row) => ({ ...row, line: row.line.map(here) }))),
    bands: { ...data.bands, rows: data.bands.rows.map((row) => { const on = amended.strips.find(({ id }) => id === row.id); return on ? { ...row, outer: [...row.outer.slice(0, on.upto), ...on.outer.map(here)], inner: [...row.inner.slice(0, on.upto), ...on.inner.map(here)] } : row }) },
    things: more(data.things, amended.things.map((row) => ({ ...row, at: here(row.at) }))),
    bare: more({ ...data.bare, rows: data.bare.rows.filter((row) => !amended.without.includes(row.id)) }, amended.bare.map((row) => ({ ...row, ring: row.ring.map(here) }))),
  }
}

const at = (p: Point) => local(p) as XY
/** The lawn round the field, the pavement, and what is painted over it in the order it was painted, in scene meters. */
export const levels = { lawn: 0.5, mown: 0.512, bare: 0.516, slab: 0.62, field: 0.706, black: 0.712, paint: 0.718, over: 0.724, figure: 0.73 }
/** The paint as it is drawn. White and yellow have gone pale in the sun and the black under them has gone gray, as the photograph shows. */
export const paints: Record<Paint, string> = { white: '#fbfaf6', yellow: '#e8d595', black: '#5d5c59', 'gray-green': '#a3a797', 'pad-white': '#e6dfcf', blue: '#5f86b8' }


/** A line beside another, so far to its right. */
const beside = (line: XY[], by: number) => (by ? distinct(line).map((_, i, all) => aside(all, i, by)) : line)
/** Pieces of a line, `on` meters each with `off` between them, the first after `from`. A piece ends at a corner. */
export function dashes(line: XY[], on: number, off: number, from = 0): [XY, XY][] {
  const out: [XY, XY][] = []
  let run = -from
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.02) continue
    const to = (m: number): XY => [a[0] + ((b[0] - a[0]) * m) / long, a[1] + ((b[1] - a[1]) * m) / long]
    for (let k = Math.floor(run / (on + off)); k * (on + off) < run + long; k++) {
      const [s, e] = [Math.max(0, k * (on + off) - run), Math.min(long, k * (on + off) + on - run)]
      if (k >= 0 && e - s > 0.06) out.push([to(s), to(e)])
    }
    run += long
  }
  return out
}
/** A strip of a line: how far to the right of it, how wide, in which paint, and if it is broken, how long its pieces and the gaps are. */
type Strip = { off: number; wide: number; paint: Paint; on?: number; gap?: number }
/** Yellow in a black border, which on this pale ground is what makes it seen. */
const bordered = (wide: number, border: number): Strip[] => [{ off: 0, wide, paint: 'yellow' }, ...[-1, 1].map((s): Strip => ({ off: (s * (wide + border)) / 2, wide: border, paint: 'black' }))]
/** What each kind of line is made of, as measured on the aerial: the first strip lies on the line. */
export const strokes: Record<MarkKind, Strip[]> = {
  taxi: bordered(0.19, 0.15),
  centerline: [{ off: 0, wide: 0.6, paint: 'white' }, ...[-1, 1].map((s): Strip => ({ off: s * 0.36, wide: 0.12, paint: 'black' }))],
  'centerline-gap': [{ off: 0, wide: 0.84, paint: 'black' }],
  // Two whole lines on the side where an aircraft waits, two broken ones on the runway's side.
  hold: [{ off: 0.05, wide: 2.5, paint: 'black' }, { off: -0.95, wide: 0.38, paint: 'yellow' }, { off: -0.3, wide: 0.38, paint: 'yellow' }, { off: 0.33, wide: 0.38, paint: 'yellow', on: 0.95, gap: 0.92 }, { off: 0.93, wide: 0.38, paint: 'yellow', on: 0.95, gap: 0.92 }],
  island: [{ off: 0, wide: 0.86, paint: 'black' }, { off: -0.21, wide: 0.2, paint: 'yellow' }, { off: 0.21, wide: 0.2, paint: 'yellow' }],
  dashed: [{ off: 0, wide: 0.5, paint: 'black' }, { off: 0, wide: 0.3, paint: 'yellow', on: 0.95, gap: 0.92 }],
  double: [{ off: -0.18, wide: 0.17, paint: 'yellow' }, { off: 0.18, wide: 0.17, paint: 'yellow' }],
  band: [{ off: 0, wide: 0.36, paint: 'black' }, { off: 0, wide: 0.17, paint: 'yellow', on: 0.95, gap: 0.87 }],
  // The edge of the ground that is watched by the tower's rules: broken on the side of the taxiway, whole on the side of the ramp.
  zipper: [{ off: 0.02, wide: 0.98, paint: 'black' }, { off: -0.24, wide: 0.17, paint: 'yellow', on: 0.95, gap: 0.92 }, { off: 0.27, wide: 0.17, paint: 'yellow' }],
  lane: [{ off: 0, wide: 0.84, paint: 'black' }, { off: -0.2, wide: 0.18, paint: 'yellow' }, { off: 0.2, wide: 0.18, paint: 'yellow' }],
  pad: [{ off: 0, wide: 0.36, paint: 'yellow' }],
  stand: [{ off: 0, wide: 0.13, paint: 'white' }],
  white: [{ off: 0, wide: 0.2, paint: 'white' }],
  'thin-white': [{ off: 0, wide: 0.1, paint: 'white' }],
  'road-yellow': [{ off: 0, wide: 0.12, paint: 'yellow' }],
}
/** The figures and letters that are painted here, as strokes on a square a unit wide and a unit high. */
export const letters: Record<string, [number, number][][]> = {
  '0': [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
  '1': [[[0.15, 0.78], [0.55, 1], [0.55, 0]]],
  '2': [[[0, 1], [1, 1], [1, 0.52], [0, 0.48], [0, 0], [1, 0]]],
  '3': [[[0, 1], [1, 1], [1, 0], [0, 0]], [[0.2, 0.5], [1, 0.5]]],
  '4': [[[0, 1], [0, 0.42], [1, 0.42]], [[0.8, 1], [0.8, 0]]],
  '5': [[[1, 1], [0, 1], [0, 0.54], [1, 0.5], [1, 0], [0, 0]]],
  '6': [[[1, 1], [0, 1], [0, 0], [1, 0], [1, 0.52], [0, 0.52]]],
  '7': [[[0, 1], [1, 1], [0.4, 0]]],
  '8': [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[0, 0.5], [1, 0.5]]],
  '9': [[[1, 0.5], [0, 0.5], [0, 1], [1, 1], [1, 0], [0, 0]]],
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.22, 0.36], [0.78, 0.36]]],
  B: [[[0, 0], [0, 1], [0.85, 1], [0.85, 0.55], [0, 0.52]], [[0.85, 0.52], [1, 0.4], [1, 0], [0, 0]]],
  C: [[[1, 1], [0, 1], [0, 0], [1, 0]]],
  J: [[[0.35, 1], [1, 1], [1, 0], [0, 0], [0, 0.3]]],
  O: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
  P: [[[0, 0], [0, 1], [1, 1], [1, 0.45], [0, 0.45]]],
  S: [[[1, 1], [0, 1], [0, 0.54], [1, 0.46], [1, 0], [0, 0]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
}
/** The wheelchair, as strokes on the same square, seen from its right. Its head is a disc and its wheel is open where the seat is. */
const chair: { head: [number, number, number]; strokes: [number, number][][] } = {
  head: [0.36, 0.93, 0.09],
  strokes: [
    [[0.36, 0.76], [0.42, 0.44], [0.72, 0.44], [0.86, 0.1], [0.98, 0.14]],
    [[0.39, 0.62], [0.66, 0.62]],
    Array.from({ length: 10 }, (_, i): [number, number] => { const t = ((110 + i * 25.5) * Math.PI) / 180; return [0.44 + Math.cos(t) * 0.3, 0.3 + Math.sin(t) * 0.3] }),
  ],
}
/** The way a bearing points on the ground, and what lies to its right. */
export const way = (bearing: number): [XY, XY] => {
  const a = (bearing * Math.PI) / 180
  return [[Math.sin(a), -Math.cos(a)], [Math.cos(a), Math.sin(a)]]
}
/** Lays a flat ring of `sides` pieces. */
function hoop(s: Sheet, [x, z]: XY, radius: number, wide: number, y: number, hex: string, sides: number) {
  const on = (k: number, r: number): XY => [x + Math.cos((k * 2 * Math.PI) / sides) * r, z + Math.sin((k * 2 * Math.PI) / sides) * r]
  for (let k = 0; k < sides; k++) {
    const [a, b, c, d] = [on(k, radius - wide / 2), on(k + 1, radius - wide / 2), on(k + 1, radius + wide / 2), on(k, radius + wide / 2)]
    if (radius > wide / 2) s.level([a, b, c], y, [hex, hex, hex])
    s.level(radius > wide / 2 ? [a, c, d] : [[x, z], c, d], y, [hex, hex, hex])
  }
}
/** Whether a place lies within an outline. */
const inside = ([x, z]: XY, ring: XY[]) => {
  let odd = false
  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) odd = !odd
  })
  return odd
}
/** A ring drawn out by so much on every side, or drawn in by less than nothing. */
function wider(ring: XY[], by: number) {
  const turn = area(ring) > 0 ? -by : by
  return ring.map((p, i) => aside([ring[(i + ring.length - 1) % ring.length], p, ring[(i + 1) % ring.length]], 1, turn))
}
/** The pavement and all that is painted on it, as one sheet, and what use has left on it and along its edge, as one film. */
export function groundOf(data: Airport) {
  const s = new Sheet(),
    film = new Film()
  const stuff = { asphalt: number('asphalt'), concrete: number('concrete') }
  for (const { surface, color, over, ring, holes = [] } of data.paving.rows) {
    const [out, gaps] = [ring.slice(0, -1).map(at), holes.map((h) => h.slice(0, -1).map(at))]
    // Each piece reaches a finger under the next: along a joint where the corners of the two do not meet, the grass showed in a row of dots.
    s.flat(wider(out, 0.02), gaps.map((h) => wider(h, -0.02)), levels.field + (over ? 0.003 : 0), laidAs(surface, color, surface === 'concrete' ? 1.05 : 1), stuff[surface])
  }
  for (const { paint, ring, holes = [] } of data.fills.rows) s.flat(ring.slice(0, -1).map(at), holes.map((h) => h.slice(0, -1).map(at)), paint === 'black' || paint === 'pad-white' || paint === 'gray-green' ? levels.black : paint === 'blue' ? levels.over : levels.paint, paints[paint])
  const lay = (line: XY[], { off, wide, paint, on, gap = 0 }: Strip) => {
    const own = beside(line, off)
    const y = paint === 'black' ? levels.black : levels.paint
    if (on) for (const piece of dashes(own, on, gap, 0.35)) s.ribbon(piece, wide, y, paints[paint])
    else s.ribbon(own, wide, y, paints[paint])
  }
  for (const { mark, line } of data.lines.rows) for (const strip of strokes[mark]) lay(line.map(at), strip)
  for (const { bar, stem, rings } of data.ties.rows) {
    const [a, b, c] = [...bar, stem].map(at)
    const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    s.ribbon([a, b], 0.16, levels.paint, paints.yellow)
    s.ribbon([m, c], 0.16, levels.paint, paints.yellow)
    // The anchor a wing or a tail is roped to: an iron eye in the pavement, in the second row with a white ring round it.
    for (const p of [a, b, c]) {
      if (rings) hoop(s, p, 0.2, 0.14, levels.over, paints.white, 8)
      hoop(s, p, 0, 0.18, levels.over, '#55524d', 5)
    }
  }
  for (const r of data.rings.rows) hoop(s, at(r.at), r.radius, r.width, levels.paint, paints.yellow, r.radius > 3 ? 64 : 24)
  for (const w of data.words.rows) {
    const [u, r] = way(w.up)
    const [x, z] = at(w.at)
    const n = w.text.length
    // A bold letter is as thick across as it is seen, and twice as thick along the way, for it is drawn out to be read from far down the lane.
    const thick = w.bold ? (w.width / n) * 0.26 : Math.min(w.height * 0.17, (w.width / n) * 0.2)
    const tall = w.bold ? w.height * 0.17 : thick
    // A letter takes three quarters of its share of the width, and its strokes stay inside its height.
    const [each, wide] = [w.width / n, (w.width / n) * 0.72 - thick]
    ;[...w.text].forEach((letter, i) => {
      const left = -w.width / 2 + each * i + (each - wide) / 2
      const on = ([a, b]: [number, number]): XY => { const [e, f] = [left + a * wide, (b - 0.5) * (w.height - tall)]; return [x + r[0] * e + u[0] * f, z + r[1] * e + u[1] * f] }
      for (const stroke of letters[letter] ?? []) {
        if (!w.bold) { s.ribbon(stroke.map(on), thick, levels.paint, paints[w.paint]); continue }
        for (let k = 0; k + 1 < stroke.length; k++) {
          const [p, q] = [stroke[k], stroke[k + 1]]
          // A bar across the letter reaches to the outer edge of its uprights.
          const level = Math.abs(p[0] - q[0]) * wide > Math.abs(p[1] - q[1]) * w.height
          const past = level ? (Math.sign(q[0] - p[0]) * thick) / 2 / wide : 0
          s.ribbon([on([p[0] - past, p[1]]), on([q[0] + past, q[1]])], level ? tall : thick, levels.paint, paints[w.paint])
        }
      }
    })
  }
  for (const c of data.chairs.rows) {
    const [[u, r], [x, z]] = [way(c.up), at(c.at)]
    const on = ([a, b]: [number, number]): XY => [x + (r[0] * (a - 0.55) + u[0] * (b - 0.5)) * c.size, z + (r[1] * (a - 0.55) + u[1] * (b - 0.5)) * c.size]
    const y = c.lot ? levels.slab + 0.002 : levels.figure
    for (const stroke of chair.strokes) s.ribbon(stroke.map(on), c.size * 0.1, y, paints.white)
    hoop(s, on([chair.head[0], chair.head[1]]), 0, chair.head[2] * 2 * c.size, y, paints.white, 8)
  }
  for (const { line, width } of data.drains.rows) {
    const own = line.map(at)
    s.ribbon(own, width + 0.24, levels.black, laidAs('concrete', '#c4bbaa'), stuff.concrete)
    s.ribbon(own, width, levels.paint, '#4a4845')
    for (const p of own) s.block(p[0], p[1], 0.62, levels.field - 0.02, levels.paint + 0.004, '#bdb4a4', 45, stuff.concrete)
  }
  // Where the grass meets the pavement there is soil and shade under its blades.
  for (const { ring, holes = [] } of data.paving.rows)
    for (const [i, one] of [ring, ...holes].entries()) {
      const r = one.slice(0, -1).map(at)
      film.verge(r, (area(r) > 0 ? -1 : 1) * (i ? -1 : 1) * 0.34, levels.bare + 0.004, marks.edge, 0.6, true)
    }
  return { sheet: s, film }
}

/** Nose, height and right of an aircraft, in meters from the ground under the middle of its wing. */
type Own = [u: number, h: number, v: number]
/** A section of a hull: how far forward, half its width, its foot and its top, and how square it is (1 round, less is squarer). */
type Rib = [u: number, wide: number, low: number, high: number, square?: number]
/** A place along a wing: how far out, its height, its front and back edge, and how thick it is. */
type Chord = [v: number, h: number, front: number, back: number, thick: number]
const tire = '#26282a',
  pane = '#2b3a43',
  steel = '#b9bcbc',
  blade = '#33363a',
  seam = '#c3c4c0'
/**
 * Gathers the rounded things that stand on the field: every corner has the normal of the skin it lies on, so that a hull of a
 * dozen sides is lit as the round thing it is. What is put in is counted from the aircraft: forward, up and to its right.
 */
class Skin extends Corners {
  private x = 0
  private z = 0
  private floor = 0
  private f: XY = [0, -1]
  private r: XY = [1, 0]
  private paints = new Map<string, T.Color>()
  stand(x: number, z: number, floor: number, nose: number) {
    this.x = x
    this.z = z
    this.floor = floor
    ;[this.f, this.r] = way(nose)
  }
  private put([u, h, v]: Own, n: Own, hex: string) {
    let c = this.paints.get(hex)
    if (!c) this.paints.set(hex, (c = new T.Color(hex)))
    const { f, r } = this
    const i = this.next(this.x + f[0] * u + r[0] * v, this.floor + h, this.z + f[1] * u + r[1] * v, c)
    this.normals[i] = Math.round((f[0] * n[0] + r[0] * n[2]) * 127)
    this.normals[i + 1] = Math.round(n[1] * 127)
    this.normals[i + 2] = Math.round((f[1] * n[0] + r[1] * n[2]) * 127)
  }
  /** A triangle with the normal of each corner, wound so that the side they point to is its front. */
  tri(a: Own, b: Own, c: Own, na: Own, nb: Own, nc: Own, hex: string) {
    const g = cross(minus(b, a), minus(c, a))
    const turned = dot(g, na) + dot(g, nb) + dot(g, nc) < 0
    this.put(a, na, hex)
    this.put(turned ? c : b, turned ? nc : nb, hex)
    this.put(turned ? b : c, turned ? nb : nc, hex)
  }
  /** A flat piece with three or more corners, seen from the side that `out` points to. */
  plate(ring: Own[], hex: string, out: Own) {
    let n = unit(cross(minus(ring[1], ring[0]), minus(ring[2], ring[0])))
    if (dot(n, out) < 0) n = [-n[0], -n[1], -n[2]]
    for (let i = 1; i + 1 < ring.length; i++) this.tri(ring[0], ring[i], ring[i + 1], n, n, n, hex)
  }
  /** A skin over a row of rings with as many corners each. `sharp` are the corners at which it has an edge, and `caps` closes its ends. */
  loft(rings: Own[][], hexOf: (i: number, k: number) => string, sharp: number[] = [], caps?: string) {
    const n = rings[0].length
    const mid = rings.map((ring) => ring.reduce((m, p): Own => [m[0] + p[0] / n, m[1] + p[1] / n, m[2] + p[2] / n], [0, 0, 0]))
    const normal = (i: number, k: number, side: number): Own => {
      const j = (k + n) % n
      const edge = sharp.includes(j)
      const [a, b] = [rings[i][edge && side > 0 ? j : (j + n - 1) % n], rings[i][edge && side < 0 ? j : (j + 1) % n]]
      const along = minus(rings[Math.min(rings.length - 1, i + 1)][j], rings[Math.max(0, i - 1)][j])
      let across = minus(b, a)
      // Where a ring has shrunk to a point it takes the way round from its neighbor.
      if (dot(across, across) < 1e-8) { const near = rings[i ? i - 1 : 1]; across = minus(near[(j + 1) % n], near[(j + n - 1) % n]) }
      const g = unit(cross(along, across))
      const away = minus(rings[i][j], mid[i])
      const from = dot(away, away) > 1e-8 ? away : minus(rings[i ? i - 1 : 1][j], mid[i ? i - 1 : 1])
      return dot(g, from) < 0 ? [-g[0], -g[1], -g[2]] : g
    }
    for (let i = 0; i + 1 < rings.length; i++)
      for (let k = 0; k < n; k++) {
        const [a, b, c, d] = [rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]]
        const [na, nb, nc, nd] = [normal(i, k, 1), normal(i, k + 1, -1), normal(i + 1, k + 1, -1), normal(i + 1, k, 1)]
        const hex = hexOf(i, k)
        if (!same(a, b)) this.tri(a, b, c, na, nb, nc, hex)
        if (!same(c, d)) this.tri(a, c, d, na, nc, nd, hex)
      }
    if (caps) for (const [i, to] of [[0, 1], [rings.length - 1, rings.length - 2]]) this.plate(rings[i], caps, minus(mid[i], mid[to]))
  }
  /** A round bar from one place to another. */
  rod(a: Own, b: Own, r0: number, r1: number, hex: string, sides = 6) {
    const d = unit(minus(b, a))
    const u = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)),
      w = cross(d, u)
    const ring = (c: Own, r: number) => Array.from({ length: sides }, (_, k): Own => { const t = circle(k, sides); return [0, 1, 2].map((m) => c[m] + (u[m] * Math.cos(t) + w[m] * Math.sin(t)) * r) as Own })
    this.loft([ring(a, r0), ring(b, r1)], () => hex, [], hex)
  }
  /** A wheel that rolls forward: its tire and its hub. */
  wheel([u, h, v]: Own, radius: number, wide: number) {
    const ring = (r: number, at: number) => Array.from({ length: 10 }, (_, k): Own => [u + Math.cos(circle(k, 10)) * r, h + Math.sin(circle(k, 10)) * r, at])
    this.loft([ring(radius * 0.8, v - wide / 2), ring(radius, v - wide / 4), ring(radius, v + wide / 4), ring(radius * 0.8, v + wide / 2)], () => tire, [], tire)
    for (const s of [-1, 1]) this.plate(ring(radius * 0.48, v + s * (wide / 2 + 0.006)), '#c9cbc9', [0, 0, s])
  }
  /** A hull over its ribs, of so many sides, counted from the middle of its back round by the right. */
  hull(ribs: Rib[], hexOf: (i: number, k: number) => string, sides = 14, v = 0, caps?: string) {
    this.loft(ribs.map((rib) => Array.from({ length: sides }, (_, k): Own => onRib(rib, circle(k + 0.5, sides), v))), hexOf, [], caps)
  }
  /** A wing, a tail plane or, with `up`, a fin: from place to place along it, round in front and sharp behind. */
  wing(chords: Chord[], hexOf: (i: number, k: number) => string, up = false) {
    // Over the top from the back edge to the front and back under it, in parts of the chord and of the thickness.
    const shape = [[1, 0], [0.62, 0.36], [0.28, 0.52], [0.06, 0.3], [0, 0], [0.06, -0.24], [0.3, -0.42], [0.65, -0.28]]
    const rings = chords.map(([v, h, front, back, thick]) => shape.map(([c, t]): Own => { const [u, y] = [front + (back - front) * c, t * thick]; return up ? [u, v, h + y] : [u, h + y, v] }))
    this.loft(rings, hexOf, [0], hexOf(chords.length - 2, 2))
  }
  /** A propeller that has come to rest: its blades, twisted along their length, and its spinner. */
  propeller(u: number, h: number, v: number, radius: number, blades: number, turn: number, hex: string, back = false) {
    const s = back ? -1 : 1
    this.hull([[u - 0.02 * s, 0.17, h - 0.17, h + 0.17], [u + 0.12 * s, 0.14, h - 0.14, h + 0.14], [u + 0.26 * s, 0.07, h - 0.07, h + 0.07], [u + 0.31 * s, 0.004, h - 0.004, h + 0.004]], () => hex, 8, v)
    for (let k = 0; k < blades; k++) {
      const t = turn + circle(k, blades)
      const on = (r: number, wide: number, twist: number, side: number): Own => [u + 0.07 * s + side * wide * Math.sin(twist), h + Math.cos(t) * r - Math.sin(t) * side * wide * Math.cos(twist), v + Math.sin(t) * r + Math.cos(t) * side * wide * Math.cos(twist)]
      const at = [[0.12, 0.05, 1], [0.45, 0.085, 0.7], [0.88, 0.075, 0.35], [1, 0.045, 0.3]].map(([r, wide, twist]) => [on(r * radius, wide, twist, -1), on(r * radius, wide, twist, 1)])
      for (let i = 0; i + 1 < at.length; i++) this.plate([at[i][0], at[i][1], at[i + 1][1], at[i + 1][0]], i === 2 ? '#d9d6cb' : blade, [s, 0, 0])
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3, true))
    g.setAttribute('color', this.held(this.shades, 3))
    return g
  }
}
const minus = (a: Own, b: Own): Own => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Own, b: Own) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Own, b: Own): Own => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Own): Own => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const same = (a: Own, b: Own) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-5
/** The place on a rib at an angle from its top, round by the right. */
const onRib = ([u, wide, low, high, square = 0.8]: Rib, t: number, v = 0): Own => {
  const [c, s] = [Math.cos(t), Math.sin(t)]
  return [u, (low + high) / 2 + ((high - low) / 2) * Math.sign(c) * Math.abs(c) ** square, v + wide * Math.sign(s) * Math.abs(s) ** square]
}
/** Half the width of a hull at a place on its side, for a window or a door that lies on it. */
function flank(ribs: Rib[], u: number, h: number) {
  let i = 0
  while (i + 2 < ribs.length && (ribs[i + 1][0] - u) * (ribs[0][0] - ribs[ribs.length - 1][0]) > 0) i++
  const [a, b] = [ribs[i], ribs[i + 1]]
  const t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])))
  const [wide, low, high, square] = [1, 2, 3].map((k) => (a[k] as number) + ((b[k] as number) - (a[k] as number)) * t).concat((a[4] ?? 0.8) + ((b[4] ?? 0.8) - (a[4] ?? 0.8)) * t)
  const y = Math.min(1, Math.abs((h - (low + high) / 2) / ((high - low) / 2)))
  return wide * Math.sqrt(Math.max(0, 1 - y ** (2 / square))) ** square
}

/** Darker or paler by a share: the line between two panels, or the shaded side of a stripe. */
const toned = (hex: string, by: number) => '#' + new T.Color(hex).multiplyScalar(by).getHexString()
/** The outline of a pane or a stripe on the side of a hull, by how far forward and how high its corners are, and its color. */
type Patch = [ring: XY[], hex: string]
/** Lays panes and stripes on both sides of a hull, on its skin. */
function sides(s: Skin, ribs: Rib[], patches: Patch[]) {
  for (const [ring, hex] of patches)
    for (const side of [-1, 1]) s.plate(ring.map(([u, h]): Own => [u, h, side * (flank(ribs, u, h) + 0.012)]), hex, [0, 0, side])
}
/** The thin dark lines where a flap and an aileron meet the wing, on its upper side. */
function hinges(s: Skin, chords: Chord[], hex: string, at = 0.74) {
  for (const side of [-1, 1])
    for (let i = 0; i + 1 < chords.length; i++) {
      const on = ([v, h, front, back, thick]: Chord, c: number): Own => [front + (back - front) * c, h + thick * 0.27 + 0.012, v * side]
      s.plate([on(chords[i], at), on(chords[i + 1], at), on(chords[i + 1], at + 0.022), on(chords[i], at + 0.022)], hex, [0, 1, 0])
    }
}
/** Both halves of a wing, with its lamps at the tips: red on the left, green on the right. */
function wings(s: Skin, chords: Chord[], hex: string, tip?: string) {
  for (const side of [-1, 1]) s.wing(chords.map(([v, ...rest]): Chord => [v * side, ...rest]), (i) => (tip && i === chords.length - 2 ? tip : hex))
  hinges(s, chords.slice(0, -1), toned(hex, 0.72))
}
const lampsAt = (s: Skin, u: number, h: number, v: number) => { for (const side of [-1, 1]) s.rod([u, h, side * v], [u - 0.12, h, side * v], 0.035, 0.02, side < 0 ? '#c23a34' : '#3f9a62', 5) }

/** Which way a propeller came to rest is by chance, and the same on every visit. */
const chance = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1

/**
 * One aircraft on its wheels. Its place, its nose, its span, its length and its colors were read from the air. All else is the
 * ordinary make of its kind, from its published three views: a Cessna 172 for those with the wing on top, a Piper PA-28 for those
 * with it below, a light twin, a Cessna Caravan and an Icon A5. No letter or number is put on any of them.
 */
export function standPlane(s: Skin, { kind, at: place, nose, span, length, body, wing, accent, cowl = body, tips, up = 0 }: Plane) {
  const [x, z] = at(place)
  s.stand(x, z, levels.field + up, nose)
  const half = span / 2,
    turn = chance(x, z) * Math.PI
  const shade = toned(body, 0.8)
  if (kind === 'high-wing') {
    const k = length / 8.2
    const ribs: Rib[] = [[2.45 * k, 0.36, 0.86, 1.44], [2.36 * k, 0.45, 0.76, 1.56], [1.42 * k, 0.55, 0.62, 1.68, 0.7], [1.3 * k, 0.56, 0.6, 1.72, 0.66], [0.62 * k, 0.56, 0.55, 2.3, 0.6], [-0.95 * k, 0.55, 0.58, 2.28, 0.6], [-1.95 * k, 0.45, 0.68, 1.84, 0.72], [-3.5 * k, 0.27, 0.9, 1.62], [-5.2 * k, 0.07, 1.16, 1.5]]
    s.hull(ribs, (i, c) => (i < 2 ? cowl : (i === 3 && (c < 4 || c > 9)) || (i === 5 && (c < 2 || c > 11)) ? pane : body), 14, 0, shade)
    sides(s, ribs, [[[[1.0 * k, 1.74], [0.68 * k, 2.08], [0.08 * k, 2.08], [0.08 * k, 1.66]], pane], [[[-0.02 * k, 1.66], [-0.02 * k, 2.08], [-0.8 * k, 2.06], [-0.92 * k, 1.68]], pane], [[[-1.04 * k, 1.68], [-0.98 * k, 2.0], [-1.52 * k, 1.8], [-1.62 * k, 1.68]], pane], [[[1.08 * k, 0.78], [1.08 * k, 0.8], [0.06 * k, 0.8], [0.06 * k, 0.78]], seam], [[[0.05 * k, 0.78], [0.05 * k, 1.64], [0.03 * k, 1.64], [0.03 * k, 0.78]], seam], ...(accent ? [[[[2.3 * k, 1.26], [1.3 * k, 1.3], [-4.9 * k, 1.36], [-4.9 * k, 1.27], [1.3 * k, 1.14], [2.3 * k, 1.12]], accent] as Patch] : [])])
    const chords: Chord[] = [[0, 2.38, 0.86, -0.82, 0.26], [half * 0.48, 2.46, 0.84, -0.82, 0.24], [half * 0.965, 2.55, 0.56, -0.58, 0.15], [half, 2.57, 0.42, -0.5, 0.05]]
    wings(s, chords, wing, tips)
    lampsAt(s, 0.36, 2.57, half - 0.04)
    // The single strut under each wing, the spring legs, and the wheel in front on its own.
    for (const side of [-1, 1]) {
      s.rod([0.42 * k, 0.72, 0.5 * side], [0.3, 2.36, half * 0.5 * side], 0.055, 0.045, wing)
      s.rod([-0.36 * k, 0.72, 0.42 * side], [-0.42 * k, 0.24, 1.24 * side], 0.05, 0.035, body)
      s.wheel([-0.42 * k, 0.21, 1.3 * side], 0.21, 0.15)
    }
    s.rod([1.55 * k, 0.8, 0], [1.66 * k, 0.2, 0], 0.045, 0.04, steel)
    s.wheel([1.66 * k, 0.18, 0], 0.18, 0.13)
    const tail: Chord[] = [[0, 1.4, -4.2 * k, -5.42 * k, 0.12], [1.62, 1.4, -4.5 * k, -5.32 * k, 0.08], [1.74, 1.4, -4.7 * k, -5.28 * k, 0.03]]
    wings(s, tail, wing, tips)
    s.wing([[1.45, 0, -2.9 * k, -4.9 * k, 0.05], [1.72, 0, -4.15 * k, -5.42 * k, 0.12], [2.6, 0, -4.98 * k, -5.68 * k, 0.09], [2.72, 0, -5.1 * k, -5.66 * k, 0.03]], (i) => (accent && i === 1 ? accent : body), true)
    s.propeller(2.48 * k, 1.15, 0, 0.95, 2, turn, cowl === body ? steel : cowl)
  } else if (kind === 'low-wing') {
    const k = length / 8.2
    const ribs: Rib[] = [[2.66 * k, 0.36, 0.82, 1.34], [2.56 * k, 0.45, 0.7, 1.46], [1.42 * k, 0.56, 0.56, 1.58, 0.7], [1.22 * k, 0.57, 0.55, 1.62, 0.66], [0.5 * k, 0.55, 0.54, 2.12, 0.66], [-0.85 * k, 0.54, 0.56, 2.1, 0.66], [-2.05 * k, 0.44, 0.62, 1.68, 0.74], [-3.4 * k, 0.26, 0.76, 1.42], [-5.0 * k, 0.07, 0.96, 1.24]]
    s.hull(ribs, (i, c) => (i < 2 ? cowl : i === 3 && (c < 4 || c > 9) ? pane : body), 14, 0, shade)
    sides(s, ribs, [[[[0.92 * k, 1.58], [0.52 * k, 1.94], [-0.04 * k, 1.94], [-0.04 * k, 1.52]], pane], [[[-0.14 * k, 1.52], [-0.14 * k, 1.94], [-0.78 * k, 1.92], [-0.86 * k, 1.52]], pane], [[[-0.98 * k, 1.52], [-0.92 * k, 1.86], [-1.36 * k, 1.72], [-1.5 * k, 1.52]], pane], [[[-0.08 * k, 0.8], [-0.08 * k, 1.5], [-0.1 * k, 1.5], [-0.1 * k, 0.8]], seam], ...(accent ? [[[[2.5 * k, 1.16], [1.2 * k, 1.2], [-4.7 * k, 1.16], [-4.7 * k, 1.08], [1.2 * k, 1.04], [2.5 * k, 1.02]], accent] as Patch] : [])])
    const chords: Chord[] = [[0, 0.72, 0.86, -0.86, 0.24], [half * 0.42, 0.98, 0.76, -0.86, 0.23], [half * 0.97, 1.32, 0.5, -0.66, 0.15], [half, 1.34, 0.32, -0.62, 0.05]]
    wings(s, chords, wing, tips)
    lampsAt(s, 0.26, 1.34, half - 0.04)
    // The dark strip to step on at the foot of the right wing, by the only door, and the round vent in the roof behind the cabin.
    s.plate([[-0.86, 0.9, 0.62], [-0.86, 0.93, 1.02], [0.1, 1.0, 1.02], [0.1, 0.98, 0.62]], '#6f7274', [0, 1, 0])
    s.plate(Array.from({ length: 8 }, (_, i): Own => { const t = circle(i, 8); return [-2.12 * k + Math.cos(t) * 0.17, 1.665, Math.sin(t) * 0.15] }), '#34383b', [0, 1, 0])
    for (const side of [-1, 1]) {
      s.rod([-0.2, 0.86, 1.52 * side], [-0.24, 0.22, 1.54 * side], 0.055, 0.04, steel)
      s.wheel([-0.24, 0.2, 1.62 * side], 0.2, 0.15)
    }
    s.rod([1.75 * k, 0.7, 0], [1.84 * k, 0.2, 0], 0.05, 0.04, steel)
    s.wheel([1.84 * k, 0.18, 0], 0.18, 0.13)
    // Its tail plane is one piece that turns whole.
    const tail: Chord[] = [[0, 1.12, -4.42 * k, -5.2 * k, 0.11], [1.86, 1.12, -4.42 * k, -5.2 * k, 0.09], [1.96, 1.12, -4.6 * k, -5.18 * k, 0.03]]
    for (const side of [-1, 1]) s.wing(tail.map(([v, ...rest]): Chord => [v * side, ...rest]), (i) => (tips && i ? tips : wing))
    s.wing([[1.2, 0, -3.1 * k, -4.7 * k, 0.05], [1.4, 0, -3.95 * k, -5.12 * k, 0.12], [2.16, 0, -4.62 * k, -5.3 * k, 0.09], [2.26, 0, -4.76 * k, -5.28 * k, 0.03]], (i) => (accent && i === 1 ? accent : body), true)
    s.propeller(2.68 * k, 1.08, 0, 0.93, 2, turn, cowl === body ? steel : cowl)
  } else if (kind === 'twin') {
    const k = length / 9.3
    const ribs: Rib[] = [[2.95 * k, 0.05, 1.02, 1.12], [2.8 * k, 0.24, 0.84, 1.3], [2.3 * k, 0.44, 0.72, 1.48], [1.5 * k, 0.58, 0.62, 1.62, 0.7], [1.1 * k, 0.6, 0.6, 1.72, 0.66], [0.45 * k, 0.6, 0.58, 2.2, 0.66], [-1.5 * k, 0.6, 0.6, 2.2, 0.68], [-2.6 * k, 0.5, 0.7, 1.96, 0.76], [-4.4 * k, 0.28, 0.92, 1.62], [-6.1 * k, 0.07, 1.14, 1.44]]
    s.hull(ribs, (i, c) => (i === 4 && (c < 4 || c > 9) ? pane : body), 14, 0, shade)
    sides(s, ribs, [...[0.36, -0.36, -1.08].map((u): Patch => [[[(u + 0.3) * k, 1.64], [(u + 0.26) * k, 2.0], [(u - 0.26) * k, 2.0], [(u - 0.3) * k, 1.64]], pane]), [[[-1.78 * k, 1.66], [-1.74 * k, 1.94], [-2.1 * k, 1.86], [-2.14 * k, 1.66]], pane], ...(accent ? [[[[2.6 * k, 1.2], [1.2 * k, 1.36], [-5.6 * k, 1.36], [-5.6 * k, 1.28], [1.2 * k, 1.22], [2.6 * k, 1.12]], accent] as Patch] : [])])
    const chords: Chord[] = [[0, 0.8, 1.0, -1.0, 0.28], [half * 0.32, 0.96, 0.92, -0.98, 0.26], [half * 0.97, 1.32, 0.36, -0.78, 0.15], [half, 1.36, 0.2, -0.7, 0.05]]
    wings(s, chords, wing, tips)
    lampsAt(s, 0.2, 1.36, half - 0.03)
    for (const side of [-1, 1]) {
      const v = 2.03 * side
      s.hull([[2.5 * k, 0.3, 0.72, 1.3], [2.4 * k, 0.4, 0.62, 1.4], [1.2 * k, 0.44, 0.56, 1.46, 0.74], [-0.2 * k, 0.38, 0.62, 1.4], [-1.3 * k, 0.24, 0.8, 1.32], [-2.0 * k, 0.03, 1.08, 1.16]], () => body, 12, v, shade)
      s.propeller(2.5 * k, 1.0, v, 0.97, 3, turn + side, steel)
      s.rod([0.1, 0.7, v], [0.02, 0.26, v], 0.06, 0.05, steel)
      s.wheel([0.02, 0.24, v + 0.14 * side], 0.24, 0.18)
    }
    s.rod([2.05 * k, 0.8, 0], [2.12 * k, 0.22, 0], 0.05, 0.04, steel)
    s.wheel([2.12 * k, 0.19, 0], 0.19, 0.14)
    wings(s, [[0, 1.32, -4.75 * k, -6.05 * k, 0.13], [2.62, 1.36, -5.05 * k, -5.95 * k, 0.09], [2.74, 1.36, -5.25 * k, -5.9 * k, 0.03]], wing)
    s.wing([[1.45, 0, -3.5 * k, -5.4 * k, 0.05], [1.75, 0, -4.6 * k, -6.1 * k, 0.15], [3.0, 0, -5.65 * k, -6.4 * k, 0.1], [3.12, 0, -5.8 * k, -6.38 * k, 0.03]], (i) => (accent && i === 1 ? accent : body), true)
  } else if (kind === 'turboprop') {
    const k = length / 11.2
    const ribs: Rib[] = [[4.05 * k, 0.32, 1.38, 2.02], [3.9 * k, 0.42, 1.24, 2.12], [2.7 * k, 0.66, 0.92, 2.3, 0.72], [2.25 * k, 0.74, 0.86, 2.36, 0.64], [1.35 * k, 0.8, 0.82, 3.02, 0.56], [-1.6 * k, 0.8, 0.82, 3.02, 0.54], [-2.9 * k, 0.7, 0.98, 2.94, 0.62], [-5.0 * k, 0.36, 1.62, 2.72, 0.74], [-6.45 * k, 0.09, 2.1, 2.52]]
    s.hull(ribs, (i, c) => (i < 2 ? cowl : i === 3 && (c < 4 || c > 11) ? pane : body), 16, 0, shade)
    const ports = [0.75, 0.05, -0.65, -1.35, -2.05]
    sides(s, ribs, [[[[1.92 * k, 2.02], [1.42 * k, 2.6], [1.12 * k, 2.6], [1.12 * k, 2.02]], pane], ...ports.map((u): Patch => [[[(u + 0.24) * k, 2.14], [(u + 0.2) * k, 2.6], [(u - 0.2) * k, 2.6], [(u - 0.24) * k, 2.14]], pane]), ...[2.04, 1.02, -0.98, -2.42].map((u): Patch => [[[u * k, 1.1], [u * k, 2.66], [(u - 0.025) * k, 2.66], [(u - 0.025) * k, 1.1]], seam]), ...(accent ? [[[[3.7 * k, 1.72], [2.2 * k, 1.86], [-6 * k, 2.3], [-6 * k, 2.2], [2.2 * k, 1.66], [3.7 * k, 1.56]], accent] as Patch] : [])])
    // Its spare engine pipe on the right, the radar in a pod before the right wing, and its big wing on two struts.
    s.rod([3.3 * k, 1.12, 0.5], [2.75 * k, 0.92, 0.72], 0.13, 0.14, '#6d6a64', 8)
    s.hull([[1.55, 0.05, 2.98, 3.06], [1.35, 0.17, 2.86, 3.2], [0.8, 0.18, 2.84, 3.22], [0.1, 0.06, 2.98, 3.1]], () => wing, 8, half * 0.53)
    const chords: Chord[] = [[0, 2.96, 0.92, -1.06, 0.34], [half * 0.36, 3.05, 0.9, -1.04, 0.32], [half * 0.98, 3.28, 0.56, -0.72, 0.18], [half, 3.29, 0.42, -0.66, 0.06]]
    wings(s, chords, wing, tips)
    lampsAt(s, 0.36, 3.29, half - 0.03)
    for (const side of [-1, 1]) {
      s.rod([0.55 * k, 1.02, 0.74 * side], [0.3, 2.98, half * 0.43 * side], 0.085, 0.07, wing)
      s.rod([-0.7 * k, 0.94, 0.6 * side], [-0.78 * k, 0.42, 1.62 * side], 0.09, 0.07, body)
      s.wheel([-0.78 * k, 0.36, 1.74 * side], 0.36, 0.24)
    }
    s.rod([2.78 * k, 1.05, 0], [2.86 * k, 0.34, 0], 0.07, 0.06, steel)
    s.wheel([2.86 * k, 0.29, 0], 0.29, 0.2)
    wings(s, [[0, 2.42, -5.25 * k, -6.6 * k, 0.18], [3.05, 2.42, -5.5 * k, -6.45 * k, 0.12], [3.15, 2.42, -5.66 * k, -6.4 * k, 0.04]], wing)
    s.wing([[2.5, 0, -3.6 * k, -5.9 * k, 0.06], [2.86, 0, -5.0 * k, -6.62 * k, 0.17], [4.3, 0, -6.05 * k, -6.95 * k, 0.12], [4.44, 0, -6.2 * k, -6.92 * k, 0.04]], (i) => (accent && i === 1 ? accent : body), true)
    s.propeller(4.08 * k, 1.72, 0, 1.33, 3, turn, steel)
  } else if (kind === 'amphibian') {
    const k = length / 7.1
    const ribs: Rib[] = [[2.5 * k, 0.05, 0.84, 0.94], [2.2 * k, 0.32, 0.56, 1.06], [1.75 * k, 0.5, 0.42, 1.18, 0.74], [0.95 * k, 0.6, 0.34, 1.78, 0.74], [0.1 * k, 0.6, 0.34, 1.96, 0.7], [-0.7 * k, 0.5, 0.44, 1.84, 0.74], [-1.5 * k, 0.24, 0.72, 1.4], [-3.0 * k, 0.13, 0.92, 1.24], [-4.35 * k, 0.09, 1.0, 1.28]]
    s.hull(ribs, (i, c) => (i === 2 && (c < 4 || c > 9) ? pane : i === 3 && (c < 3 || c > 10) ? pane : body), 14, 0, shade)
    sides(s, ribs, [[[[0.86 * k, 1.26], [0.8 * k, 1.62], [0.02 * k, 1.68], [0.02 * k, 1.26]], pane], ...(accent ? [[[[2.0 * k, 0.92], [0.9 * k, 1.12], [-1.2 * k, 1.14], [-1.2 * k, 1.04], [0.9 * k, 0.98], [2.0 * k, 0.84]], accent] as Patch] : [])])
    const chords: Chord[] = [[0, 1.94, 0.62, -0.66, 0.2], [half * 0.62, 2.0, 0.6, -0.62, 0.17], [half * 0.68, 2.0, 0.6, -0.36, 0.16], [half * 0.96, 2.04, 0.36, -0.3, 0.1], [half, 2.05, 0.22, -0.28, 0.04]]
    wings(s, chords, wing, tips ?? accent)
    lampsAt(s, 0.2, 2.05, half - 0.02)
    // The stub wings it floats on, the engine behind the cabin with the propeller that pushes, and the wheels it stands on ashore.
    for (const side of [-1, 1]) {
      s.wing([[0.5 * side, 0.52, 0.85 * k, -0.35 * k, 0.24], [1.12 * side, 0.56, 0.55 * k, -0.3 * k, 0.12]], () => body)
      s.rod([-0.25 * k, 0.5, 0.52 * side], [-0.32 * k, 0.2, 0.86 * side], 0.04, 0.035, steel)
      s.wheel([-0.32 * k, 0.18, 0.92 * side], 0.18, 0.12)
    }
    s.rod([1.9 * k, 0.5, 0], [1.96 * k, 0.2, 0], 0.035, 0.03, steel)
    s.wheel([1.96 * k, 0.16, 0], 0.16, 0.11)
    s.hull([[0.2 * k, 0.2, 1.9, 2.12], [-0.4 * k, 0.32, 1.7, 2.34], [-1.0 * k, 0.26, 1.72, 2.3], [-1.32 * k, 0.16, 1.86, 2.2]], () => body, 10, 0, shade)
    s.propeller(-1.34 * k, 2.03, 0, 0.86, 3, turn, '#3b3e41', true)
    s.wing([[1.2, 0, -3.1 * k, -4.4 * k, 0.12], [1.95, 0, -3.7 * k, -4.62 * k, 0.1], [2.28, 0, -3.9 * k, -4.6 * k, 0.04]], () => body, true)
    // Its tail plane stands on top of the fin, clear of the propeller's wind and of the spray.
    wings(s, [[0, 2.3, -3.55 * k, -4.5 * k, 0.1], [1.5, 2.3, -3.65 * k, -4.4 * k, 0.07], [1.68, 2.3, -3.8 * k, -4.36 * k, 0.03]], wing, tips ?? accent)
  } else helicopter(s, half, body, accent ?? body, turn)
}
/**
 * A helicopter on its skids, `at` its mast, `half` as long as a blade: with two blades and an open tail when it is small, with
 * four and a cabin for six when it is large.
 */
function helicopter(s: Skin, half: number, body: string, second: string, turn: number) {
  const large = half > 4.6
  const k = large ? half / 5.3 : half / 3.85
  const shade = toned(body, 0.8)
  if (large) {
    const ribs: Rib[] = [[3.7 * k, 0.05, 1.06, 1.16], [3.45 * k, 0.42, 0.78, 1.46], [2.7 * k, 0.7, 0.62, 1.96, 0.72], [1.8 * k, 0.78, 0.58, 2.34, 0.62], [-0.9 * k, 0.78, 0.6, 2.36, 0.62], [-2.0 * k, 0.5, 0.95, 2.26, 0.7], [-2.6 * k, 0.24, 1.5, 2.14]]
    s.hull(ribs, (i, c) => ((i === 0 || i === 1 || i === 2) && (c < 4 || c > 9) ? pane : body), 14, 0, shade)
    sides(s, ribs, [[[[2.5 * k, 1.3], [2.2 * k, 1.96], [1.5 * k, 2.06], [1.5 * k, 1.3]], pane], [[[1.32 * k, 1.4], [1.32 * k, 2.06], [0.42 * k, 2.06], [0.42 * k, 1.4]], pane], [[[0.24 * k, 1.4], [0.24 * k, 2.06], [-0.6 * k, 2.04], [-0.6 * k, 1.4]], pane], ...[1.4, 0.32].map((u): Patch => [[[u * k, 0.8], [u * k, 2.14], [(u - 0.025) * k, 2.14], [(u - 0.025) * k, 0.8]], seam])])
    s.hull([[1.4 * k, 0.18, 2.24, 2.42], [0.6 * k, 0.5, 2.2, 2.86], [-1.0 * k, 0.5, 2.2, 2.88], [-2.1 * k, 0.22, 2.1, 2.5]], () => body, 10, 0, shade)
    s.hull([[-2.2 * k, 0.26, 1.62, 2.16], [-5.4 * k, 0.14, 1.86, 2.16]], () => second, 8, 0, second)
    s.wing([[1.5, 0, -5.2 * k, -5.7 * k, 0.06], [2.1, 0, -5.0 * k, -5.8 * k, 0.12], [3.1, 0, -5.7 * k, -6.2 * k, 0.08]], () => second, true)
    for (const side of [-1, 1]) s.wing([[0, 2.0, -4.5 * k, -4.9 * k, 0.06], [1.2 * side, 2.0, -4.5 * k, -4.9 * k, 0.05]], () => second)
  } else {
    const ribs: Rib[] = [[1.42 * k, 0.05, 0.92, 1.02], [1.22 * k, 0.36, 0.62, 1.34], [0.7 * k, 0.55, 0.5, 1.7, 0.78], [-0.25 * k, 0.56, 0.5, 1.8, 0.7], [-0.8 * k, 0.4, 0.62, 1.72, 0.74]]
    s.hull(ribs, (i, c) => ((i < 2 && (c < 5 || c > 8)) ? pane : body), 14, 0, '#3a3c3e')
    sides(s, ribs, [[[[0.62 * k, 1.04], [0.5 * k, 1.56], [-0.18 * k, 1.6], [-0.18 * k, 1.04]], pane], [[[-0.22 * k, 0.62], [-0.22 * k, 1.66], [-0.245 * k, 1.66], [-0.245 * k, 0.62]], seam]])
    // The engine hangs open behind the seats, under the fairing of the mast.
    s.hull([[-0.55 * k, 0.4, 0.56, 1.06], [-1.35 * k, 0.32, 0.6, 1.0]], () => '#4a4c4c', 8, 0, '#4a4c4c')
    s.wing([[1.68, 0, 0.35 * k, -0.85 * k, 0.5], [2.35, 0, 0.12 * k, -0.42 * k, 0.24]], () => body, true)
    s.rod([-0.7 * k, 1.36, 0], [-4.35 * k, 1.5, 0], 0.13, 0.07, second, 8)
    s.wing([[0.95, 0, -4.2 * k, -4.45 * k, 0.04], [1.5, 0, -3.95 * k, -4.35 * k, 0.05], [2.15, 0, -4.35 * k, -4.65 * k, 0.04]], () => second, true)
    s.wing([[0, 1.55, -3.75 * k, -4.05 * k, 0.05], [0.7, 1.55, -3.8 * k, -4.05 * k, 0.04]], () => second)
  }
  const top = large ? 3.2 : 2.62,
    rail = large ? 1.15 : 0.95
  s.rod([0, large ? 2.8 : 2.3, 0], [0, top + 0.12, 0], 0.09, 0.07, steel, 8)
  const n = large ? 4 : 2,
    wide = large ? 0.17 : 0.1
  for (let i = 0; i < n; i++) {
    // At rest its blades droop toward their tips.
    const t = (large ? Math.PI / 4 : 0.06) + circle(i, n) + (large ? 0.02 : 0)
    const on = (r: number, side: number): Own => [Math.cos(t) * r - Math.sin(t) * side * wide, top - (r / half) ** 2 * 0.24 * k, Math.sin(t) * r + Math.cos(t) * side * wide]
    for (const [from, to, hex] of [[0.1, 0.5, '#c9cac6'], [0.5, 0.94, '#c9cac6'], [0.94, 1, '#e3c14e']] as [number, number, string][]) s.plate([on(half * from, -1), on(half * to, -1), on(half * to, 1), on(half * from, 1)], large || hex !== '#c9cac6' ? hex : '#e4e3dc', [0, 1, 0])
    s.rod([0, top, 0], on(half * 0.12, 0), 0.06, 0.05, '#4a4c4c', 5)
  }
  // The small rotor at the tail, on its left.
  const [u, h, r] = large ? [-5.75 * k, 2.5, 0.95] : [-4.35 * k, 1.52, 0.53]
  for (let i = 0; i < 2; i++) { const t = turn + circle(i, 2); const on = (a: number, side: number): Own => [u + Math.cos(t) * a - Math.sin(t) * side * 0.06, h + Math.sin(t) * a + Math.cos(t) * side * 0.06, -0.24]; s.plate([on(0, -1), on(r, -1), on(r, 1), on(0, 1)], '#d9d6cb', [0, 0, -1]) }
  for (const side of [-1, 1]) {
    const v = rail * side
    s.rod([(large ? 1.9 : 1.1) * k, 0.07, v], [(large ? -1.5 : -1.05) * k, 0.07, v], 0.04, 0.04, '#6c7072')
    s.rod([(large ? 1.9 : 1.1) * k, 0.07, v], [(large ? 2.25 : 1.4) * k, 0.24, v], 0.04, 0.03, '#6c7072')
    for (const at0 of large ? [1.2, -0.8] : [0.6, -0.5]) s.rod([at0 * k, large ? 0.66 : 0.56, 0.4 * side], [at0 * k, 0.07, v], 0.04, 0.04, '#6c7072')
  }
}

/** The colors the lamps of an airfield have by rule. By day only their posts and the pale collars they stand in are seen. */
const shining: Record<LampKind, [number, number, number]> = { runway: [1, 0.95, 0.82], threshold: [0.25, 1, 0.5], end: [1, 0.22, 0.14], taxiway: [0.2, 0.42, 1] }
/** The light of the lamps on the masts by the ramp. */
const floodlit: [number, number, number] = [1, 0.9, 0.74]
/** The heads on the masts, which stand out to either side, and the ground each lights. */
const flood = (things: Thing[]) =>
  things.filter(({ kind }) => kind === 'mast').flatMap(({ id, at: place, turn = 0, high = 8, size = [1] }): Lamp[] => {
    const [x, z] = at(place)
    const [, r] = way(turn)
    return Array.from({ length: size[0] }, (_, i) => {
      const side = (size[0] > 1 ? i * 2 - 1 : 1) * 0.82
      const [a, b] = [x + r[0] * side, z + r[1] * side]
      return { id: `${id}-${i}`, form: 'cobra', head: [a, levels.lawn + high - 0.2, b], pool: [a, levels.field + 0.03, b], reach: high * 1.25, size: 1.7 }
    })
  })
const globes: Record<LampKind, string> = { runway: '#eceae0', threshold: '#8fb894', end: '#b8705f', taxiway: '#4f6fb0' }

/** What turns with a thing: a place so far ahead of it and so far to its right, at a height over what it stands on. */
type Place = (ahead: number, right: number, high: number) => P
/** A box that stands turned by a bearing: how far ahead and behind, left and right it reaches, and from what height to what. Narrower at its top by `lean` where that is asked. */
function crate(s: Sheet, on: Place, [back, front]: XY, [left, right]: XY, [low, high]: XY, hex: string, top = hex, lean = 0) {
  const foot: P[] = [on(front, left, low), on(front, right, low), on(back, right, low), on(back, left, low)],
    head: P[] = [on(front - lean, left + lean, high), on(front - lean, right - lean, high), on(back + lean, right - lean, high), on(back + lean, left + lean, high)]
  for (let i = 0; i < 4; i++) s.quad(foot[(i + 1) % 4], foot[i], head[i], head[(i + 1) % 4], hex)
  s.quad(head[3], head[2], head[1], head[0], top)
}
/** The rows of `things`, each kind as it is made. What is round goes to `k`, whose skin is smooth. */
function standThing(s: Sheet, k: Skin, dark: Sheet, { kind, at: place, turn = 0, high = 1, size = [1], color = '#c9c5b8', second = color, line }: Thing) {
  const [x, z] = at(place)
  const [f, r] = way(turn)
  const paved = kind === 'truck' || kind === 'trailer' || kind === 'tug' || kind === 'platform' || kind === 'hose'
  const floor = paved ? levels.field : levels.lawn
  const on: Place = (a, b, h) => [x + f[0] * a + r[0] * b, floor + h, z + f[1] * a + r[1] * b]
  const [wide, deep = wide] = size
  k.stand(x, z, floor, turn)
  // A pole is slighter than what the map's shadow can hold, and the head of a lamp would throw one with nothing under it: two crossed strips as wide as the shadow needs, which are not seen themselves, throw the pole's.
  if (kind === 'mast' || kind === 'sock' || kind === 'beacon' || kind === 'pole') for (const [a, b] of [[0.13, 0], [0, 0.13]]) dark.quad(on(-a, -b, 0), on(a, b, 0), on(a, b, high - 0.1), on(-a, -b, high - 0.1), '#000000')
  if (kind === 'mark') s.ribbon([[x - (f[0] * wide) / 2, z - (f[1] * wide) / 2], [x + (f[0] * wide) / 2, z + (f[1] * wide) / 2]], deep, levels.lawn + 0.03, paints.white)
  else if (kind === 'slab') crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [-0.02, 0.06], color)
  else if (kind === 'box') {
    crate(s, on, [-deep / 2 - 0.08, deep / 2 + 0.08], [-wide / 2 - 0.08, wide / 2 + 0.08], [-0.02, 0.07], '#cfc9bb')
    crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [0.07, high], color, second)
    // The door in one side, and the lip of its lid.
    s.quad(on(deep / 2 + 0.01, -wide * 0.42, 0.14), on(deep / 2 + 0.01, wide * 0.42, 0.14), on(deep / 2 + 0.01, wide * 0.42, high - 0.14), on(deep / 2 + 0.01, -wide * 0.42, high - 0.14), toned(color, 0.9))
    s.bar(on(deep / 2 + 0.02, 0, 0.14), on(deep / 2 + 0.02, 0, high - 0.14), 0.03, toned(color, 0.55))
  } else if (kind === 'post') k.rod([0, 0, 0], [0, high, 0], wide / 2, wide / 2, color, 8)
  else if (kind === 'drum') {
    k.rod([0, 0, 0], [0, high, 0], wide / 2, wide / 2, color, 12)
    k.rod([0, high, 0], [0, high + 0.1, 0], wide / 5, wide / 5, steel, 6)
  } else if (kind === 'tank') {
    for (const a of [-deep * 0.3, deep * 0.3]) crate(s, on, [a - 0.1, a + 0.1], [-wide * 0.4, wide * 0.4], [0.1, high * 0.5], '#a9aaa6')
    const ring = (a: number, m: number) => Array.from({ length: 14 }, (_, i): Own => [a, high * 0.6 + Math.cos(circle(i, 14)) * high * 0.4 * m, Math.sin(circle(i, 14)) * (wide / 2) * m])
    k.loft([ring(-deep / 2, 0.6), ring(-deep / 2 + 0.14, 1), ring(deep / 2 - 0.14, 1), ring(deep / 2, 0.6)], () => color, [], color)
    k.rod([0, high, 0], [0, high + 0.14, 0], 0.12, 0.12, steel)
  } else if (kind === 'curb' && line) s.wall(line.map(at), wide, levels.lawn - 0.02, levels.lawn + high, color)
  else if (kind === 'hose' && line) {
    // It lies in loops, so every corner of its line is cut, and cut again.
    let own = line.map(at)
    for (let round = 0; round < 3; round++) own = [own[0], ...own.slice(1).flatMap(([x, z], i): XY[] => { const [u, w] = own[i]; return [[u * 0.75 + x * 0.25, w * 0.75 + z * 0.25], [u * 0.25 + x * 0.75, w * 0.25 + z * 0.75]] }), own[own.length - 1]]
    s.ribbon(own, wide, levels.over + 0.01, color)
  } else if (kind === 'canopy') {
    // A fuel pump under its own flat roof, the reel of its hose beside it.
    for (const a of [-1, 1]) for (const b of [-1, 1]) s.bar(on(a * deep * 0.44, b * wide * 0.44, 0), on(a * deep * 0.44, b * wide * 0.44, high - 0.1), 0.09, second)
    crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [high - 0.16, high], '#e6e5df', color)
    crate(s, on, [-deep * 0.3, deep * 0.16], [-wide * 0.32, wide * 0.12], [0.02, 1.72], '#eceae4', '#d3d1ca')
    crate(s, on, [deep * 0.16, deep * 0.175], [-wide * 0.26, wide * 0.06], [1.1, 1.52], '#39454c')
    k.rod([0.02, 0.62, wide * 0.24], [0.02, 0.62, wide * 0.4], 0.4, 0.4, '#8f3e38', 12)
    k.rod([0.02, 0.62, wide * 0.27], [0.02, 0.62, wide * 0.37], 0.42, 0.42, '#34373a', 12)
  } else if (kind === 'pump') {
    crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [0, high], color, toned(color, 0.94))
    crate(s, on, [deep / 2, deep / 2 + 0.012], [-wide * 0.34, wide * 0.34], [high * 0.6, high * 0.86], '#4a5459')
  } else if (kind === 'cage') {
    const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as XY[]).map(([a, b]): XY => [(a * deep) / 2, (b * wide) / 2])
    corners.forEach(([a, b], i) => {
      const [c, d] = corners[(i + 1) % 4]
      s.bar(on(a, b, 0), on(a, b, high), 0.07, color)
      for (const h of [0.08, high / 2, high]) s.bar(on(a, b, h), on(c, d, h), 0.05, color)
      for (let n = 1; n < 6; n++) s.bar(on(a + ((c - a) * n) / 6, b + ((d - b) * n) / 6, 0.08), on(a + ((c - a) * n) / 6, b + ((d - b) * n) / 6, high), 0.03, color)
    })
    crate(s, on, [-deep * 0.28, deep * 0.28], [-wide * 0.24, wide * 0.24], [0, 1.2], '#6f7577')
  } else if (kind === 'board') {
    s.bar(on(0, 0, 0), on(0, 0, high), 0.07, steel)
    crate(s, on, [-0.02, 0.02], [-wide / 2, wide / 2], [high - deep, high], color)
  } else if (kind === 'pole') {
    // A mast without a lamp: `size` is how thick it is at its foot, and how long the arm across its top, if it has one.
    k.rod([0, 0, 0], [0, high, 0], wide / 2, wide / 3, color, 8)
    if (size[1]) k.rod([-deep / 2, high - 0.04, 0], [deep / 2, high - 0.04, 0], 0.035, 0.035, second, 6)
    else k.rod([0, high, 0], [0, high + 0.1, 0], wide / 2, wide / 3, second, 8)
  } else if (kind === 'disc') k.rod([0, -0.02, 0], [0, high, 0], wide / 2, wide / 2, color, 36)
  else if (kind === 'block') crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [-0.02, high], color, toned(color, 1.06))
  else if (kind === 'gear') {
    // A ring with teeth like a gear's round a planted bed.
    const parts = 72
    const to = (r: number, t: number, h: number): Own => [Math.cos(t) * r, h, Math.sin(t) * r]
    for (let i = 0; i < parts; i++) {
      const [t0, t1, r] = [circle(i, parts), circle(i + 1, parts), wide / 2 - (i % 2) * 0.2]
      const out = to(1, (t0 + t1) / 2, 0)
      k.plate([to(r, t0, 0), to(r, t1, 0), to(r, t1, high), to(r, t0, high)], color, out)
      k.plate([to(r, t0, high), to(r, t1, high), to(deep / 2, t1, high), to(deep / 2, t0, high)], color, [0, 1, 0])
      k.plate([to(deep / 2, t0, high), to(deep / 2, t1, high), to(deep / 2, t1, high - 0.3), to(deep / 2, t0, high - 0.3)], color, [-out[0], 0, -out[2]])
      k.plate([to(wide / 2, t0, 0), to(wide / 2 - 0.2, t0, 0), to(wide / 2 - 0.2, t0, high), to(wide / 2, t0, high)], color, to(i % 2 ? 1 : -1, t0 + Math.PI / 2, 0))
    }
    k.rod([0, 0, 0], [0, high - 0.27, 0], deep / 2, deep / 2, '#6d6a45', 24)
    for (let i = 0; i < 26; i++) {
      const [t, r, tall] = [i * 2.4, Math.sqrt((i + 0.5) / 26) * (deep / 2 - 0.2), 0.16 + chance(i, 3) * 0.12]
      const ring = (h: number, m: number) => Array.from({ length: 7 }, (_, n): Own => [Math.cos(t) * r + Math.cos(circle(n, 7)) * m, high - 0.29 + h, Math.sin(t) * r + Math.sin(circle(n, 7)) * m])
      k.loft([ring(0, 0.26), ring(tall * 0.7, 0.21), ring(tall, 0.05)], () => toned(second, 0.85 + chance(3, i) * 0.4), [], second)
    }
  } else if (kind === 'papi') {
    // A box on short legs that looks along the approach, its lenses in front.
    for (const a of [-0.36, 0.36]) for (const b of [-0.32, 0.32]) s.bar(on(a * deep, b * wide, 0.05), on(a * deep, b * wide, high * 0.5), 0.06, steel)
    crate(s, on, [-deep / 2, deep / 2], [-wide / 2, wide / 2], [high * 0.45, high], color, second)
    for (const b of [-0.26, 0.26]) s.quad(on(deep / 2 + 0.01, (b - 0.15) * wide, high * 0.55), on(deep / 2 + 0.01, (b + 0.15) * wide, high * 0.55), on(deep / 2 + 0.01, (b + 0.15) * wide, high * 0.88), on(deep / 2 + 0.01, (b - 0.15) * wide, high * 0.88), '#3a4a55')
  } else if (kind === 'mast' || kind === 'beacon') {
    const beam = kind === 'beacon'
    k.rod([0, -0.02, 0], [0, beam ? 0.12 : 0.3, 0], beam ? 0.7 : 0.34, beam ? 0.7 : 0.3, '#d2c6b4', 12)
    k.rod([0, 0, 0], [0, high - (beam ? 1.1 : 0.1), 0], beam ? 0.17 : 0.12, beam ? 0.09 : 0.07, beam ? '#a7abaa' : '#a9a69c', 8)
    if (beam) {
      // The stand it is tended from, and the lamp that turns: one drum with a white lens and a green one.
      k.rod([0, high - 1.12, 0], [0, high - 1.05, 0], 0.5, 0.5, '#8d9190', 10)
      for (let i = 0; i < 8; i++) { const t = circle(i, 8); const [c, e] = [Math.cos(t) * 0.48, Math.sin(t) * 0.48]; s.bar(on(c, e, high - 1.05), on(c, e, high - 0.25), 0.03, '#8d9190'); const u = circle(i + 1, 8); s.bar(on(c, e, high - 0.25), on(Math.cos(u) * 0.48, Math.sin(u) * 0.48, high - 0.25), 0.03, '#8d9190') }
      k.rod([-0.34, high - 0.42, 0], [0.34, high - 0.42, 0], 0.27, 0.27, '#d8d5ca', 10)
      k.rod([0.34, high - 0.42, 0], [0.37, high - 0.42, 0], 0.24, 0.22, '#eef2ee', 10)
      k.rod([-0.37, high - 0.42, 0], [-0.34, high - 0.42, 0], 0.22, 0.24, '#5e9c77', 10)
    } else
      for (let i = 0; i < wide; i++) {
        const side = wide > 1 ? i * 2 - 1 : 1
        k.rod([0, high - 0.22, 0], [0, high - 0.1, side * 0.55], 0.04, 0.035, steel, 5)
        crate(s, on, [-0.17, 0.17], side < 0 ? [-1.15, -0.5] : [0.5, 1.15], [high - 0.16, high - 0.02], '#8e9596')
        s.level([[-0.14, 0.52], [0.14, 0.52], [0.14, 1.1]].map(([a, b]): XY => { const p = on(a, side * b, 0); return [p[0], p[2]] }), floor + high - 0.165, ['#eeeade', '#eeeade', '#eeeade'])
      }
  } else if (kind === 'sock') {
    k.rod([0, 0, 0], [0, high, 0], 0.09, 0.05, '#d9d5c9', 8)
    k.rod([0, high - 0.12, 0], [0.24 * size[0], high - 0.12, 0], 0.03, 0.03, steel, 5)
    // Little wind on the day of the photograph: it hangs in a bow, three parts of its length from the mast.
    const hang: [number, number, number][] = [[0.24, 0, 0.42], [0.7, -0.08, 0.39], [1.25, -0.34, 0.35], [1.7, -0.78, 0.31], [2.05, -1.34, 0.27], [2.3, -1.95, 0.22]]
    k.loft(hang.map((all, i) => { const [a, drop, radius] = all.map((v) => v * size[0]); const lean = Math.min(1.1, i * 0.24); return Array.from({ length: 10 }, (_, n): Own => { const t = circle(n, 10); return [a + Math.cos(t) * radius * Math.sin(lean), high - 0.12 + drop + Math.cos(t) * radius * Math.cos(lean), Math.sin(t) * radius] }) }), (i) => (i % 2 ? toned(color, 0.93) : color))
  } else if (kind === 'platform') {
    // The low deck a helicopter lands on and is pulled into its hangar with: planks on a frame, a tow bar, four small wheels.
    for (let i = 0; i < 9; i++) crate(s, on, [-wide / 2 + (i * wide) / 9, -wide / 2 + ((i + 0.86) * wide) / 9], [-deep / 2, deep / 2], [high - 0.08, high], color)
    for (const b of [-0.32, 0.32]) crate(s, on, [-wide / 2, wide / 2], [b * deep - 0.08, b * deep + 0.08], [high - 0.24, high - 0.08], '#4d5051')
    for (const b of [-1, 1]) {
      crate(s, on, [-0.7, 0.7], [b * (deep / 2 + 0.16) - 0.13, b * (deep / 2 + 0.16) + 0.13], [high - 0.12, high + 0.02], second)
      for (const a of [-0.36, 0.36]) k.wheel([a * wide, 0.14, b * deep * 0.42], 0.14, 0.12)
    }
  } else if (kind === 'trailer') {
    crate(s, on, [-wide / 2, wide / 2], [-deep / 2, deep / 2], [0.42, high], color, toned(color, 0.78))
    crate(s, on, [-wide / 2 + 0.08, wide / 2 - 0.08], [-deep / 2 + 0.08, deep / 2 - 0.08], [high, high + 0.004], '#33383a')
    for (const b of [-1, 1]) k.wheel([-0.1 * wide, 0.3, (b * deep) / 2], 0.3, 0.18)
    s.bar(on(wide / 2, 0, 0.45), on(wide / 2 + 0.7, 0, 0.4), 0.07, '#4d5051')
  } else if (kind === 'tug') {
    crate(s, on, [-wide / 2, wide / 2], [-deep / 2, deep / 2], [0.22, high * 0.58], color)
    crate(s, on, [0, wide / 2 - 0.05], [-deep / 2 + 0.05, deep / 2 - 0.05], [high * 0.58, high * 0.72], toned(color, 0.94))
    crate(s, on, [-wide * 0.36, -wide * 0.08], [-deep * 0.3, deep * 0.3], [high * 0.58, high * 0.74], '#2f3133')
    crate(s, on, [-wide * 0.42, -wide * 0.36], [-deep * 0.3, deep * 0.3], [high * 0.58, high], '#2f3133')
    s.bar(on(wide * 0.02, 0, high * 0.6), on(-wide * 0.06, 0, high * 0.95), 0.04, '#2f3133')
    for (const a of [-0.32, 0.32]) for (const b of [-1, 1]) k.wheel([a * wide, 0.22, b * deep * 0.46], 0.22, 0.16)
  } else if (kind === 'truck') standTruck(s, k, on, wide, deep, high, color)
}
/**
 * A working truck with a cab for two and a bed of lockers along both sides, a tank lying between them and a tall locker behind:
 * the two on the field were seen from above, and their sides are the ordinary make of such a truck.
 */
function standTruck(s: Sheet, k: Skin, on: Place, long: number, wide: number, high: number, hex: string) {
  const [h, w] = [long / 2, wide / 2]
  const nose = h - 1.15,
    back = nose - 1.95
  crate(s, on, [-h + 0.1, h - 0.25], [-w * 0.5, w * 0.5], [0.42, 0.62], '#3b3e40')
  // The hood, the cab over it and its panes.
  const ribs: Rib[] = [[h, w * 0.78, 0.5, 0.92, 0.5], [h - 0.12, w * 0.88, 0.42, 1.06, 0.45], [nose, w * 0.92, 0.4, 1.22, 0.4]]
  k.hull(ribs, () => hex, 12, 0, toned(hex, 0.86))
  crate(s, on, [back, nose + 0.02], [-w * 0.92, w * 0.92], [0.4, 1.24], hex)
  crate(s, on, [back + 0.02, nose - 0.02], [-w * 0.9, w * 0.9], [1.24, high], pane, hex, 0.2)
  for (const b of [-1, 1]) {
    const post = (a: number, lean: number) => s.bar(on(a, b * w * 0.9, 1.24), on(a + lean, b * (w * 0.9 - 0.2), high), 0.07, hex)
    post(nose - 0.04, -0.2)
    post((nose + back) / 2, 0)
    post(back + 0.04, 0.2)
    s.quad(on(h + 0.005, b * w * 0.42, 0.72), on(h + 0.005, b * w * 0.7, 0.72), on(h + 0.005, b * w * 0.7, 0.88), on(h + 0.005, b * w * 0.42, 0.88), '#e8ebe6')
    crate(s, on, [nose - 0.32, nose - 0.2], b < 0 ? [-w - 0.18, -w + 0.02] : [w - 0.02, w + 0.18], [1.2, 1.46], '#2f3234')
    // The lockers, with the lines of their doors.
    crate(s, on, [-h + 0.95, back - 0.1], b < 0 ? [-w, -w * 0.5] : [w * 0.5, w], [0.62, 1.42], hex, toned(hex, 0.95))
    for (let i = 1; i < 4; i++) { const a = -h + 0.95 + ((back - 0.1 + h - 0.95) * i) / 4; s.bar(on(a, b * (w + 0.008), 0.68), on(a, b * (w + 0.008), 1.36), 0.025, '#a3a6a4') }
    for (const a of [nose + 0.12, -h + 1.45]) k.wheel([a, 0.4, b * (w * 0.88)], 0.4, 0.26)
    s.quad(on(-h - 0.005, b * w * 0.62, 0.7), on(-h - 0.005, b * w * 0.86, 0.7), on(-h - 0.005, b * w * 0.86, 0.95), on(-h - 0.005, b * w * 0.62, 0.95), '#a02a22')
  }
  crate(s, on, [-h, -h + 0.92], [-w, w], [0.6, 1.62], '#dcdcd7', '#c9cac6')
  k.rod([-h + 1.0, 1.02, 0], [back - 0.22, 1.02, 0], w * 0.44, w * 0.44, '#b9bbb8', 12)
  k.rod([(-h + back) / 2 + 0.3, 1.45, 0], [(-h + back) / 2 + 0.3, 1.58, 0], 0.16, 0.16, '#7f8483', 8)
}
/** A board beside the taxiway on its slab and its two legs, yellow in black or red, its face to either side. No source shows a word on it, and it is left blank. */
function standSign(s: Sheet, place: Point, turn: number, [long, deep]: [number, number], board: number, face: 'red' | 'yellow') {
  const [x, z] = at(place)
  const [f, r] = way(turn)
  const on: Place = (a, b, h) => [x + f[0] * a + r[0] * b, levels.lawn + h, z + f[1] * a + r[1] * b]
  const w = board / 2
  crate(s, on, [-deep / 2, deep / 2], [-long / 2, long / 2], [-0.02, 0.055], '#d3cdbf')
  for (const b of [-0.6, 0.6]) s.bar(on(0, b * w, 0.05), on(0, b * w, 0.3), 0.07, '#8d9190')
  crate(s, on, [-0.12, 0.12], [-w, w], [0.24, 0.92], '#2d2f31')
  for (const a of [-1, 1]) s.quad(on(a * 0.125, -w + 0.06, 0.3), on(a * 0.125, w - 0.06, 0.3), on(a * 0.125, w - 0.06, 0.86), on(a * 0.125, -w + 0.06, 0.86), face === 'red' ? '#b13a33' : '#e2b93a')
}
/** The faces of the signs as they are after dark, when each is lit from within: laid over the painted ones, and seen only then. */
function signFaces(data: Airport) {
  const s = new Sheet()
  for (const { at: place, turn, board, face } of data.signs.rows) {
    const [x, z] = at(place)
    const [f, r] = way(turn)
    const w = board / 2 - 0.06
    const on = (a: number, b: number, h: number): P => [x + f[0] * a + r[0] * b, levels.lawn + h, z + f[1] * a + r[1] * b]
    for (const a of [-0.13, 0.13]) s.quad(on(a, -w, 0.3), on(a, w, 0.3), on(a, w, 0.86), on(a, -w, 0.86), face === 'red' ? '#e8543f' : '#f4cf52')
    // Its case is open to the light along the top edge, which is all that is seen of it from overhead.
    s.quad(on(-0.13, -w, 0.925), on(-0.13, w, 0.925), on(0.13, w, 0.925), on(0.13, -w, 0.925), face === 'red' ? '#b8483a' : '#c9a944')
  }
  const m = new T.Mesh(s.geometry(), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0, toneMapped: false }))
  m.name = 'Signs of the airfield after dark'
  m.visible = false
  m.raycast = () => {}
  return m
}
/** The field's lamps, its signs and all else that stands on it: what is square in `sheet`, what is round in `skin`. */
export function standingOf(data: Airport) {
  const sheet = new Sheet(),
    skin = new Skin(),
    dark = new Sheet()
  for (const { kind, at: place, flush } of data.lamps.rows) {
    const [x, z] = at(place)
    if (flush) {
      hoop(sheet, [x, z], 0, 0.34, levels.figure, '#8d8f8c', 10)
      hoop(sheet, [x, z], 0, 0.14, levels.figure + 0.004, globes[kind], 6)
      continue
    }
    hoop(sheet, [x, z], 0, 0.52, levels.lawn + 0.03, '#d9d1c0', 6)
    sheet.block(x, z, 0.07, levels.lawn, levels.lawn + 0.24, '#d8b23c', 20)
    sheet.block(x, z, 0.15, levels.lawn + 0.24, levels.lawn + 0.38, globes[kind], 20)
  }
  for (const sign of data.signs.rows) standSign(sheet, sign.at, sign.turn, sign.slab, sign.board, sign.face)
  for (const thing of data.things.rows) standThing(sheet, skin, dark, thing)
  for (const plane of data.planes.rows) {
    standPlane(skin, plane)
    const [x, z] = at(plane.at)
    // A light aircraft left in the open is roped down: from under each wing and from its tail to the irons in the pavement.
    const tie = plane.kind === 'helicopter' ? undefined : data.ties.rows.find((t) => { const [a, b] = t.bar.map(at); return Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z) < 2.6 })
    if (!tie) continue
    const [f, r] = way(plane.nose)
    const wing = plane.kind === 'high-wing' ? [plane.span * 0.25, 2.32] : [plane.span * 0.28, 0.98]
    for (const iron of tie.bar.map(at)) {
      const side = Math.sign((iron[0] - x) * r[0] + (iron[1] - z) * r[1])
      sheet.bar([x + r[0] * wing[0] * side + f[0] * 0.25, levels.field + wing[1], z + r[1] * wing[0] * side + f[1] * 0.25], [iron[0], levels.field, iron[1]], 0.03, '#d8d3c4')
    }
    const back = plane.length * 0.6
    sheet.bar([x - f[0] * back, levels.field + 1, z - f[1] * back], [at(tie.stem)[0], levels.field, at(tie.stem)[1]], 0.03, '#d8d3c4')
  }
  return { sheet, skin, dark }
}

/**
 * The grass: each piece with its place counted along and across the passes of its mower (`mown`), so that the shader knows where a
 * pass runs, and on top the bare places, whose corners say how bare they are (`gone`), which gives out toward their edge. Below nothing it says how much fainter the passes are.
 */
export function grassOf(data: Airport) {
  const places: number[] = [],
    mown: number[] = [],
    gone: number[] = [],
    shades: number[] = []
  const c = new T.Color()
  const put = ([x, z]: XY, y: number, [along, across]: XY, bare = 0) => { places.push(x, y, z); mown.push(along, across); gone.push(bare); shades.push(c.r, c.g, c.b) }
  const lay = (ring: XY[], holes: XY[][], y: number, bearing: number, bare: (n: number) => number) => {
    const all = [ring, ...holes].flat()
    const [f, r] = way(bearing)
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new T.Vector2(x, z))))) {
      const up = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[k][0] - all[i][0]) * (all[j][1] - all[i][1]) < 0
      for (const n of up ? [i, j, k] : [i, k, j]) put(all[n], y, [all[n][0] * f[0] + all[n][1] * f[1], all[n][0] * r[0] + all[n][1] * r[1]], bare(n))
    }
  }
  c.set('#ffffff')
  for (const { ring, holes = [], bearing, faint = 0 } of data.mown.rows) lay(ring.slice(0, -1).map(at), holes.map((h) => h.slice(0, -1).map(at)), levels.mown, bearing, () => -faint)
  for (const row of data.bands.rows) {
    const [outer, inner] = [row.outer.map(at), row.inner.map(at)]
    let along = 0
    for (let i = 0; i + 1 < outer.length; i++) {
      const [a, b, d, e] = [outer[i], outer[i + 1], inner[i + 1], inner[i]]
      const long = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(d[0] - e[0], d[1] - e[1])) / 2
      const deep = Math.hypot(e[0] - a[0], e[1] - a[1])
      const corners: [XY, XY][] = [[a, [along, 0]], [b, [along + long, 0]], [d, [along + long, deep]], [e, [along, deep]]]
      const up = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1]) < 0
      for (const n of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(corners[n][0], levels.mown, corners[n][1])
      along += long
    }
  }
  const sheet = places.length / 3
  const laid: XY[][] = []
  for (const { ring, color, bare, bearing, ease, thin } of data.bare.rows) {
    c.set(color)
    const own = ring.map(at)
    // One that lies on another, sand in the middle of dun grass, is laid a hair over it: at one height the two fought.
    const y = levels.bare + 0.0015 * laid.filter((other) => inside(own[0], other) || inside(other[0], own)).length
    laid.push(own)
    const turn = area(own) > 0 ? 1 : -1
    // A track is worn through in one place and half grown over in another: `thin` says it corner by corner.
    const much = (n: number) => thin?.[n] ?? bare
    // It gives out over a few meters, and over less where it is narrow. One with no middle of its own is half gone all over.
    let within: XY[] = []
    for (let wide = ease ?? Math.min(4, Math.sqrt(Math.abs(area(own))) * 0.2); wide > 0.15 && !within.length; wide *= 0.6) {
      within = own.map((_, i) => aside([own[(i + own.length - 1) % own.length], own[i], own[(i + 1) % own.length]], 1, wide * turn))
      if (Math.sign(area(within)) !== turn || Math.abs(area(within)) < Math.abs(area(own)) * 0.3) within = []
    }
    if (!within.length) { lay(own, [], y, bearing, () => bare * 0.75); continue }
    lay(own, [within], y, bearing, (n) => (n < own.length ? 0 : much(n - own.length)))
    lay(within, [], y, bearing, much)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(places, 3))
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array(places.map((_, i) => (i % 3 === 1 ? 127 : 0))), 3, true))
  g.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  g.setAttribute('mown', new T.Float32BufferAttribute(mown, 2))
  g.setAttribute('gone', new T.BufferAttribute(new Int8Array(gone.map((v) => Math.round(v * 127))), 1, true))
  // The bare places lie a finger over the grass, and each is set back by its own share (`laidUnder`).
  g.addGroup(0, sheet, 0)
  g.addGroup(sheet, places.length / 3 - sheet, 1)
  return g
}
/** The tones of the grass as a picture that is read smoothly. A square where none was read takes the mean of those beside it. */
export function tonesOf({ rows }: Airport['tones']) {
  const [across, down] = [rows[0].length / 4, rows.length]
  const values = Array.from({ length: across * down }, (_, n) => { const four = rows[Math.floor(n / across)].substr((n % across) * 4, 4); return four[0] === '.' ? undefined : [...four].map((s) => s.charCodeAt(0) - 48) })
  for (let round = 0; round < 3; round++) {
    const next = values.map((v, n) => {
      if (v) return v
      const beside = [n % across ? n - 1 : -1, (n + 1) % across ? n + 1 : -1, n - across, n + across].flatMap((m) => (values[m] ? [values[m]!] : []))
      return beside.length ? [0, 1, 2, 3].map((k) => beside.reduce((sum, b) => sum + b[k], 0) / beside.length) : undefined
    })
    next.forEach((v, n) => (values[n] = v))
  }
  const map = new T.DataTexture(new Uint8Array(values.flatMap((v) => { const [r, g, b, dry] = v ?? [33, 33, 19, 7]; return [r * 4, g * 4, b * 4, dry * 4] })), across, down, T.RGBAFormat, T.UnsignedByteType)
  map.magFilter = map.minFilter = T.LinearFilter
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return map
}
/**
 * Mown grass. A tractor went up and down each piece, and what is seen of it from the air is, from the widest to the finest: passes a
 * few meters wide that lie a little lighter and darker, wheel lines a meter apart, rows of dry clippings on the drier ground, and tufts.
 * All are read from the one picture of grain, stretched along the pass, and each fades as it grows finer than a pixel.
 */
const mowing = /* glsl */ `
// What is left of rows that stand so many meters apart (wide) where a pixel holds so many meters across them: all of it while a row is three
// pixels wide, and nothing once it is two, or the rows beat against the pixels and jump with every move of the map.
float rowsOf(float wide, float pixel) { return 1.0 - smoothstep(0.333, 0.5, pixel / wide); }
vec3 mownGrass(vec4 tone, vec2 pass, float clear) {
  vec2 side = pass.yx;
  // How far a pixel reaches across the passes: more where the view leans over them than where it looks along them.
  float over = length(vec2(dFdx(side.x), dFdy(side.x)));
  vec4 broad = texture2D(atlasGrain, side / vec2(107.0, 290.0) + 0.13);
  float wheels = texture2D(atlasGrain, side / vec2(33.0, 117.0) + 0.37).b, passes = (broad.b - 0.5) * rowsOf(4.46, over);
  // Two pictures of the wheel lines, now one and now the other, so that no row of them comes back. Under the tufts of the finest level one is enough.
  if (mownFine > 0.5 && mownFine < 1.5) wheels = mix(0.5 + (texture2D(atlasGrain, side / vec2(19.0, 71.0)).b - 0.5) * rowsOf(0.79, over), wheels, smoothstep(0.35, 0.65, broad.g));
  float lined = rowsOf(1.375, over);
  wheels = (wheels - 0.5) * lined;
  // Where the lines of the wheels are too fine to be drawn, the passes they lie in show the more.
  vec3 grass = tone.rgb * (1.0 + (wheels * 0.42 + passes * (0.36 - 0.18 * lined)) * clear);
  // Where the mower scalps the ground the grass is dun, and in its wheel lines it stands green.
  grass *= mix(vec3(1.04, 0.99, 1.0), vec3(0.965, 1.007, 0.97), smoothstep(-0.3, 0.3, passes * clear + (broad.a - 0.5) * 0.7));
  if (mownFine < 1.5) return grass;
  // Tufts are read askew, so that the edges of the picture of grain do not line up with the passes.
  vec2 askew = vec2(side.x + side.y * 0.23, side.y - side.x * 0.41);
  float grit = max(fwidth(pass.x), fwidth(pass.y)), close = smoothstep(0.28, 0.18, grit);
  // Where a pixel is as wide as a tuft, what is left of them is the grid their picture repeats in.
  vec4 tuft = mix(vec4(0.5), texture2D(atlasGrain, askew / vec2(5.3, 8.9) + 0.29), smoothstep(0.8, 0.4, grit)), blade = vec4(0.5);
  // Single blades are read only where a pixel is no larger than two hands.
  if (close > 0.0) blade = mix(blade, texture2D(atlasGrain, askew.yx / vec2(2.9, 2.3)), close);
  float lines = (texture2D(atlasGrain, side / vec2(11.0, 53.0) + 0.83).b - 0.5) * rowsOf(0.46, over);
  grass *= 1.0 + lines * mix(0.85, 0.5, smoothstep(0.04, 0.09, grit)) * clear * (0.5 + broad.g) + (tuft.r - 0.5) * 0.95 + (tuft.a - 0.5) * 0.35 + (blade.r - 0.5) * 1.3;
  // The clippings lie in rows between the wheels, thick here and thin there, in scraps with a little shade beside them.
  float row = 0.5 + wheels * 0.55 + lines * 0.75 + (broad.g - 0.5) * 0.5 + (broad.a - 0.5) * 0.4 + (tone.a - 0.2) * 0.7 - (1.0 - clear) * 0.3;
  float scrap = blade.a * 0.45 * close + tuft.a * (0.7 - 0.45 * close) + mix(tuft.r, blade.r, close) * 0.3;
  float heap = smoothstep(0.62, 0.8, row) * smoothstep(0.44, 0.6, scrap);
  grass *= 1.0 - 0.16 * smoothstep(0.58, 0.76, row) * smoothstep(0.54, 0.4, scrap);
  return mix(grass, tone.rgb * vec3(1.72, 1.4, 1.9) * (0.62 + mix(tuft.r, blade.r, close) * 0.7), heap * 0.75);
}
`
function mownMaterial(data: Airport) {
  const both = [behind.field, behind.field / 2].map((parts) => {
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    laidUnder(material, parts)
    return material
  })
  const { west, north, size, rows } = data.tones
  const tones = { value: tonesOf(data.tones) },
    frame = { value: new T.Vector4(west, north, 4 / (size * rows[0].length), 1 / (size * rows.length)) },
    fine = { value: 1 }
  const grown = (shader: T.WebGLProgramParametersWithUniforms) => {
    shadowed(shader)
    Object.assign(shader.uniforms, { mownTones: tones, mownFrame: frame, mownFine: fine, atlasGrain: { value: grainTexture() } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 mown;\nattribute float gone;\nvarying vec2 vMown;\nvarying vec3 vMownAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMown = mown;\nvMownAt = vec3(position.xz, gone);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D atlasGrain;\nuniform sampler2D mownTones;\nuniform vec4 mownFrame;\nuniform float mownFine;\nvarying vec2 vMown;\nvarying vec3 vMownAt;\n' + mowing)
      .replace(
        '#include <color_fragment>',
        `vec4 tone = texture2D(mownTones, (vMownAt.xy - mownFrame.xy) * mownFrame.zw);
vec3 field = mownGrass(tone, vMown, 1.0 + min(0.0, vMownAt.z));
if (vMownAt.z > 0.0) {
  // Bare ground gives out in tongues and tufts.
  vec2 skew = vec2(vMownAt.x + vMownAt.y * 0.37, vMownAt.y - vMownAt.x * 0.29);
  vec4 wide = texture2D(atlasGrain, skew / 43.0), near = texture2D(atlasGrain, skew.yx / 11.0 + 0.21), fine = texture2D(atlasGrain, vMownAt.xy / 2.7), crumb = texture2D(atlasGrain, skew / 0.93 + 0.4);
  float ragged = (wide.a - 0.5) * 0.6 + (near.a - 0.5) * 1.5 + (fine.a - 0.5) * 1.5 + (fine.r - 0.5) * 0.9;
  // Its edge is lost in crumbs and blades, not cut like a coast.
  ragged += ((crumb.r - 0.5) * 1.5 + (crumb.a - 0.5) * 0.8) * step(vColor.r * 0.53, vColor.b);
  // From afar the scraps run together, and the place is only as pale as its share of them.
  float far = min(1.0, fwidth(vMownAt.x) * 1.2);
  // What has little blue in it is grass too, green or dried to straw: it keeps the tufts of the mown and passes softly into it. Sand and shell are paler and grayer.
  float grown = step(vColor.b, vColor.r * 0.53);
  float grain = mix(1.0 + (wide.r - 0.5) * 0.3 + (near.g - 0.5) * 0.34 + (fine.g - 0.5) * 0.2 + (fine.r - 0.5) * 0.45, field.g / max(0.02, tone.g), grown);
  field = mix(field, vColor.rgb * mix(vec3(1.03, 0.98, 0.84), vec3(1.0), grown) * grain, smoothstep(0.24 - grown * 0.16 - far * 0.2, 0.74 + grown * 0.2 + far * 0.2, vMownAt.z + ragged * min(1.0, vMownAt.z * 3.0) * (1.3 - vMownAt.z * 0.85)));
}
diffuseColor.rgb *= field * ${lift};`,
      )
  }
  for (const material of both) {
    material.onBeforeCompile = grown
    material.customProgramCacheKey = () => 'atlas-mown'
  }
  return { both, fine, dispose: () => (both.forEach((material) => material.dispose()), tones.value.dispose()) }
}
/** What makes the grass, in the light of the scene, as light as it is on the photograph. */
const lift = 'vec3(0.95, 1.05, 1.2)'

/**
 * All of it, for the town of today: `group` to add there, empty until its data has come, and then `arrived` is called. `detail`
 * leaves out what a view with so many pixels to the meter cannot show, and says whether what throws a shadow has changed. `glow`
 * lights the lamps by how dark it is.
 */
export function airport(arrived: () => void, given?: Airport) {
  const group = new T.Group()
  group.name = 'Airport'
  const flat = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { flat: true }),
    plain = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    // Enamel, which throws back a little of the sun where it is round.
    gloss = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, specular: '#3a3a36', shininess: 42 }),
    worn = filmed(),
    unseen = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide })
  const casting: T.Group[] = []
  const pairs: { whole: T.Mesh; near: T.Group }[] = []
  let films: T.Group | undefined,
    shades: T.Group | undefined,
    field: ReturnType<typeof mownMaterial> | undefined,
    faces: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined,
    lamps: Lamp[][] = [],
    glows: ReturnType<typeof lampGlow>[] | undefined,
    gone = false,
    held = NaN,
    grain = graining(),
    close = false
  /** Both forms of a mesh: whole for a view from afar, and in patches for a close one. */
  function both(geometry: T.BufferGeometry, name: string, material: T.Material, far: T.Material, casts: boolean) {
    const m = new T.Mesh(geometry, material)
    m.name = name
    m.receiveShadow = true
    m.castShadow = casts
    // The ground is drawn after what stands on it and before the land under it, as the yards are.
    m.renderOrder = casts ? 0 : 0.25
    m.raycast = () => {}
    const near = patched(m)
    if (casts) casting.push(near)
    const whole = thinned(m)
    whole.material = far
    whole.castShadow = false
    near.visible = false
    group.add(whole, near)
    pairs.push({ whole, near })
  }
  function make(data: Airport) {
    const { sheet, film } = groundOf(data)
    both(sheet.geometry(), 'Airfield', flat, plain, false)
    const { sheet: square, skin, dark } = standingOf(data)
    both(square.geometry(), 'On the airfield', matt, plain, true)
    both(skin.geometry(), 'Aircraft', gloss, gloss, true)
    field = mownMaterial(data)
    const grass = new T.Mesh(grassOf(data), field.both)
    grass.name = 'Grass of the airfield'
    grass.receiveShadow = true
    // Before the island's own lawns, which lie under it.
    grass.renderOrder = 0.35
    grass.raycast = () => {}
    group.add(grass)
    const poles = new T.Mesh(dark.geometry(), unseen)
    poles.castShadow = true
    shades = patched(poles)
    // Nothing of it is drawn but its shadow.
    shades.userData.thin(0.01)
    shades.visible = false
    casting.push(shades)
    group.add(shades)
    faces = signFaces(data)
    group.add(faces)
    const wear = new T.Mesh(film.geometry(), worn)
    wear.renderOrder = 1.5
    wear.raycast = () => {}
    films = patched(wear)
    films.visible = false
    group.add(films)
    // What a lit sign throws on the grass before it, either way.
    const spill = (of: string) => data.signs.rows.filter(({ face }) => face === of).flatMap(({ id, at: place, turn, board }): Lamp[] => { const [x, z] = at(place); const [f] = way(turn); return [-1, 1].map((a) => ({ id: `${id}${a}`, form: 'lantern', head: [x, levels.lawn + 0.6, z], pool: [x + f[0] * a * 0.9, levels.lawn + 0.07, z + f[1] * a * 0.9], reach: 0.8 + board * 0.5, size: 0 })) })
    lamps = [...(Object.keys(shining) as LampKind[]).map((kind) => data.lamps.rows.filter((l) => l.kind === kind).map((l): Lamp => {
      const [x, z] = at(l.at)
      return { id: l.id, form: 'lantern', head: [x, l.flush ? levels.figure + 0.02 : levels.lawn + 0.36, z], pool: [x, l.flush ? levels.figure + 0.01 : levels.lawn + 0.04, z], reach: kind === 'taxiway' ? 2.2 : 3.4, size: kind === 'taxiway' ? 0.9 : 1.2 }
    })), flood(data.things.rows), spill('red'), spill('yellow')]
    held = NaN
  }
  if (given) make(amend(given))
  else
    void again(() => import('../../data/scene/airport-2026.json'), () => !gone).then((m) => {
      if (gone || !m) return
      make(amend((m.default ?? m) as unknown as Airport))
      arrived()
    })
  return {
    group,
    /** What stands up, whose shadows the scene may limit to its view (patches.ts). */
    casting,
    detail(sharp = Infinity, near = sharp > 1.6) {
      // The grain comes and goes with the quality of the picture, in a view that stands still.
      if (sharp === held && near === close && grain === graining()) return false
      grain = graining()
      const changed = near !== close
      held = sharp
      close = near
      for (const pair of pairs) {
        pair.whole.visible = !near
        pair.near.visible = near
        ;(near ? pair.near : pair.whole).userData.thin(sharp)
      }
      if (films) if ((films.visible = near && graining())) films.userData.thin(sharp)
      if (shades) shades.visible = near
      if (field) field.fine.value = sharp > 1.2 ? (graining() ? 2 : 1) : 0
      return changed
    },
    /** Lights the lamps: `share` is how far the lamps of the streets are on. */
    glow(share: number) {
      const on = share > 0.01
      if (on && !glows && lamps.length) {
        glows = lamps.map((list, i) => lampGlow(list, [...Object.values(shining), floodlit, [1, 0.3, 0.2], [1, 0.8, 0.3]][i] as [number, number, number]))
        for (const { mesh } of glows) {
          mesh.name = 'Lamps of the airfield'
          group.add(mesh)
        }
      }
      for (const one of glows ?? []) {
        one.mesh.visible = on
        if (on) one.glow(share)
      }
      if (faces) {
        faces.visible = on
        faces.material.opacity = share
      }
    },
    dispose() {
      gone = true
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      for (const one of glows ?? []) one.dispose()
      field?.dispose()
      faces?.material.dispose()
      for (const m of [flat, plain, matt, gloss, worn, unseen]) m.dispose()
    },
  }
}
export type { P }
