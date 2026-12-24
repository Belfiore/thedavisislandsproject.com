// The ground of the shops' street today, from the brick crossing at the north end of the shops to the one at Biscayne Avenue:
// the street and its bays, the three crossings, the curbed ends that stand out into it, the walks, the strips with trees and the
// lots that open on it. Everything here was traced by hand on the County's aerial of winter 2022/23 and, under the crowns, on the
// brightness of the lidar's ground returns of 2025, both laid out along the street at 15 pixels to the meter. It is estimated: a line is where it shows
// to a hand or two. What neither shows, under the thickest crowns, is left as plain walk or street.
//
// A place is given as the street model gives it (street/route.ts): meters south along the boulevard and meters across it, east
// positive. The heights are that model's too, so that its trees, lamps, tables and shops stand on this ground as on its own.
import * as T from 'three'
import { survey } from '../content/streetscape'
import { local } from './geo'
import { world, street } from './street/route'
import { area, number, type P, type Sheet, type XY } from './sheet'
import { marks, type Film } from './wear'

/** A place along the street and across it, in meters. */
export type Spot = [along: number, across: number]
const at = ([s, d]: Spot): XY => {
  const [x, , z] = world(s, d)
  return [x, z]
}
/** The heights: of the street and the walk as the street model has them, and of what lies on each. */
export const heights = { street: 0.76, lane: 0.766, brick: 0.773, paint: 0.788, walk: 0.91, cover: 0.919, coverPaint: 0.931, curb: 0.93 }
/** How far concrete runs in from the bays before it is as high as the walk: no curb parts the two along the shops. */
const apron = 3

/** A quarter round from a curb of the cross street (`ks` along) to one of this street (`kd` across). */
function round([ks, kd]: Spot, reach: number, south: 1 | -1, east: 1 | -1, many = 9): Spot[] {
  return Array.from({ length: many + 1 }, (_, i): Spot => {
    const a = ((i / many) * Math.PI) / 2
    return [ks + south * reach * (1 - Math.cos(a)), kd + east * reach * (1 - Math.sin(a))]
  })
}
type Corner = { curb: Spot; reach: number }
/**
 * A crossing: how far its brick runs each way, the lines of the walks over it, and at each corner the two curbs and how wide the
 * round between them is. `frame` is the white line round the middle, its corners cut, and `bars` the bars where cars stop.
 */
export type Crossing = { north: number[]; south: number[]; west: [outer: number, inner: number]; east: [inner: number, outer: number]; corners: { nw: Corner; ne: Corner; sw: Corner; se: Corner }; frame: [number, number, number, number]; bars: number[][] }
export const crossingsToday: Crossing[] = [
  {
    north: [-9.4], south: [9.5], west: [-15.9, -10.5], east: [9.8, 14.2],
    corners: { nw: { curb: [-4.5, -5.2], reach: 5 }, ne: { curb: [-5, 3.8], reach: 4.6 }, sw: { curb: [4.8, -4.5], reach: 5 }, se: { curb: [5.4, 3.7], reach: 4.6 } },
    frame: [-5.3, 5.5, -6.8, 6], bars: [[11.3, -0.4, 11.3, 3.5], [0.3, -12.6, 4.4, -12.6], [-4.4, 11.7, 0, 11.7]],
  },
  {
    north: [162.3], south: [185.3, 186.3], west: [-15.2, -10.7], east: [8.8, 14.9],
    corners: { nw: { curb: [168, -4.1], reach: 5.8 }, ne: { curb: [168, 3.8], reach: 5.6 }, sw: { curb: [180.1, -4.2], reach: 5.8 }, se: { curb: [180.1, 3.9], reach: 5.4 } },
    frame: [166.5, 182.5, -6.8, 4.8], bars: [[160.7, -3.7, 160.7, 0], [188.2, -0.3, 188.2, 3.4], [174.4, -12.5, 179.8, -12.5], [168.3, 10.7, 172.3, 10.7]],
  },
  {
    north: [338.2], south: [357.2], west: [-15.5, -10.3], east: [10.3, 15],
    corners: { nw: { curb: [342.4, -3.9], reach: 5 }, ne: { curb: [342.3, 3.8], reach: 5 }, sw: { curb: [353.4, -3.8], reach: 4.6 }, se: { curb: [353.7, 4.2], reach: 4.6 } },
    frame: [342.1, 353.3, -6.3, 6.3], bars: [[336.2, -3.5, 336.2, 0.2], [347.8, -12.2, 353, -12.2], [342.7, 12, 348, 12]],
  },
]
const corner = (n: number, name: keyof Crossing['corners']): Spot[] => {
  const { curb, reach } = crossingsToday[n].corners[name]
  return round(curb, reach, name[0] === 's' ? 1 : -1, name[1] === 'e' ? 1 : -1)
}
/** How far along the cross streets this ground runs. */
const arm = 16.5
/**
 * The edge of the street on one side of one block, from north to south: a raised curb round the end at the first crossing, the long
 * flush edge where the bays meet the concrete, and the curb round the other end.
 */
export const sides = ([
  [0, -1, [[13, -4.05], [20.3, -4.05], [21.4, -4.5], [22, -5.4], [22.3, -7], [22.3, -9.5]], [[158.6, -9.5], [158.7, -6.4], [159, -5.1], [159.7, -4.3], [160.8, -4.1]]],
  [0, 1, [[13, 3.5], [21.3, 3.5], [22.2, 3.9], [22.7, 5], [22.8, 8.8]], [[146.8, 8.8], [149.4, 6.7], [156.6, 6.7], [157, 5.2], [157.7, 4.2], [159, 3.8]]],
  [1, -1, [[188.4, -4], [189.2, -4.4], [189.7, -5.4], [189.8, -9.1]], [[331.3, -9.1], [331.4, -6], [331.8, -4.8], [332.6, -4.1], [334, -3.9]]],
  [1, 1, [[188.2, 3.8], [189.1, 4.2], [189.6, 5.2], [189.7, 9]], [[331.3, 9], [331.4, 5.8], [331.9, 4.5], [332.8, 3.9], [334.2, 3.8]]],
] as [number, 1 | -1, Spot[], Spot[]][]).map(([n, side, head, tail]) => {
  const [first, last] = side < 0 ? [corner(n, 'sw'), corner(n + 1, 'nw')] : [corner(n, 'se'), corner(n + 1, 'ne')]
  return { side, head: [[first[0][0], side * arm] as Spot, ...first, ...head], tail: [...tail, ...last.reverse(), [last[last.length - 1][0], side * arm] as Spot] }
})

/** How high the ground is at a place on the street, on the concrete that rises from the bays, or on the walk behind. */
export function heightAt([s, d]: Spot) {
  const its = sides.find((a) => a.side === (d < 0 ? -1 : 1) && s >= a.head[a.head.length - 1][0] - 0.01 && s <= a.tail[0][0] + 0.01)
  if (!its) return Math.abs(d) < 4 ? heights.street : heights.walk
  const edge = Math.abs(its.head[its.head.length - 1][1])
  return heights.street + Math.min(1, Math.max(0, (Math.abs(d) - edge) / apron)) * (heights.walk - heights.street)
}
/** How high the street or a lot beside it lies at a place of the scene, for a car to stand on. Nothing where neither is. */
export function standsAt(x: number, z: number) {
  const [s, d] = street(x, z)
  if (s < 0 || s > 342 || Math.abs(d) > 60) return
  if (covers.some(([kind, , ring]) => (kind === 'asphalt' || kind === 'concrete') && within(ring, [s, d]))) return heights.cover
  return Math.abs(d) < 14 ? heightAt([s, d]) : undefined
}

type Kind = 'concrete' | 'asphalt' | 'turf' | 'mulch' | 'red'
/**
 * What lies on the walk's own concrete: the lots, the grass and the beds, each with the tone it has in the sun. The lots of the
 * filling station, the bank's lanes and the pale lot behind the last block are concrete, or tar worn as pale.
 */
export const covers: [Kind, string, Spot[]][] = [
  // The first block, west: a lawn at the corner, the bed round the date palm, the new black lot and the old gray one with the tables.
  ['turf', '', [[5.3, -16.4], [5.3, -11], [6, -10.7], [7.9, -11.2], [7.9, -16.4]]],
  ['mulch', '#867a69', [[10.9, -12.3], [10.9, -6.4], [12.4, -4.9], [20.4, -4.9], [21.3, -6], [21.5, -12.3]]],
  ['asphalt', '#696861', [[9.6, -28.7], [39.8, -28.7], [39.8, -15.7], [9.6, -15.7]]],
  ['asphalt', '#a8a194', [[62.6, -27.3], [93, -27.3], [93, -15.9], [62.6, -15.9]]],
  ['turf', '', [[164.9, -28.7], [164.9, -10.9], [166.4, -10.2], [167.5, -10.6], [167.5, -28.7]]],
  ['mulch', '#7d7263', [[134.6, -12.3], [134.6, -9.8], [157.4, -9.8], [157.4, -12.3]]],
  // East: grass at the corner, leaves under the oak, the lot with slanting bays, and the lawn beside Bosporous Avenue.
  ['turf', '', [[5.9, 10], [5.9, 16.4], [7.8, 16.4], [7.8, 10]]],
  ['mulch', '#796d5d', [[11, 5.4], [12, 4.4], [20.8, 4.4], [21.8, 5.4], [21.8, 11.8], [9.4, 11.8], [9.4, 7]]],
  ['asphalt', '#a59f8f', [[23.3, 19.2], [28, 15.2], [34.6, 15.2], [39.6, 19.2], [39.6, 28.7], [23.3, 28.7]]],
  ['mulch', '#796d5d', [[150.2, 8.2], [156.6, 8.2], [160.4, 5], [160.4, 12], [150.2, 12]]],
  ['turf', '', [[163.4, 10], [163.4, 28.7], [167.5, 28.7], [167.5, 11], [165.6, 9.9]]],
  // The second block, west: grass along the cross street, the filling station, and the strip of oaks before it.
  ['turf', '', [[180.7, -28.7], [180.7, -11], [181.6, -10.2], [184.2, -10.2], [184.2, -28.7]]],
  ['turf', '', [[186.2, -28.7], [186.2, -17.6], [189.8, -17.6], [189, -21], [187.4, -25], [187.2, -28.7]]],
  ['concrete', '#cdc6b6', [[188, -28.7], [188, -26], [190.4, -20.6], [193, -17], [196.6, -15.6], [222.2, -15.6], [222.2, -28.7]]],
  ['mulch', '#796d5d', [[187, -16.2], [187, -5.2], [189.5, -5.2], [190.6, -9.6], [199, -9.6], [196.8, -15.2], [193.4, -16.2]]],
  ['turf', '', [[199.4, -15.2], [211.2, -15.2], [211.2, -13], [207, -12.2]]],
  ['mulch', '#7d7263', [[273.6, -12.7], [273.6, -9.7], [298.4, -9.7], [298.4, -12.7]]],
  ['mulch', '#7d7263', [[299.8, -12.7], [299.8, -9.7], [309.2, -9.7], [309.2, -12.7]]],
  ['asphalt', '#cfc7b6', [[256.8, -28.7], [298.6, -28.7], [298.6, -16], [256.8, -16]]],
  ['asphalt', '#b3aa98', [[328, -28.7], [338.8, -28.7], [338.8, -18.5], [328, -18.5]]],
  ['mulch', '#6f6a45', [[332.2, -10.8], [332.2, -6.4], [333, -4.9], [336.6, -4.9], [338.2, -6.6], [338.2, -10.8]]],
  ['turf', '', [[340.4, -15.6], [340.4, -10.6], [341, -10], [341.9, -10.4], [341.9, -15.6]]],
  // East: grass and oaks at the corner, the forecourt, palms and shrubs between the walk and the bays, the bank's lanes, its lawn, and the last lot.
  ['turf', '', [[180.7, 28.7], [180.7, 9.6], [183, 8.4], [184.7, 8.4], [184.7, 28.7]]],
  ['mulch', '#796d5d', [[187, 5], [188.6, 5], [189.2, 9.6], [209.6, 9.6], [209.6, 16.6], [187, 16.6]]],
  ['concrete', '#c9c1af', [[210.6, 17], [210.6, 28.7], [230, 28.7], [230, 20], [224, 17]]],
  ['red', '#a0705c', [[221.6, 21.8], [225.4, 23.2], [225.4, 26], [224, 27.8], [221.2, 27.4]]],
  ['mulch', '#7b7061', [[221.6, 12.2], [221.6, 15.6], [238, 15.6], [238, 12.2]]],
  ['mulch', '#7b7061', [[243.8, 12.2], [243.8, 21], [256, 21], [260, 16], [262.6, 14.6], [262.6, 12.2]]],
  ['asphalt', '#a39c8d', [[256.8, 21.6], [260.4, 16.2], [264, 15.2], [274.2, 15.2], [274.2, 21.4], [264.4, 21.4], [264.4, 28.7], [246.6, 28.7], [246.6, 27], [254, 24.6]]],
  ['mulch', '#7b7061', [[270.2, 12.2], [270.2, 14.6], [286.4, 14.6], [286.4, 12.2]]],
  ['turf', '', [[276, 16], [276, 21.4], [287.6, 21.4], [287.6, 16]]],
  ['turf', '', [[290.4, 9.3], [290.4, 12.1], [308.6, 12.1], [308.6, 9.3]]],
  ['turf', '', [[291, 15.3], [291, 21.2], [300, 21.2], [300, 15.3]]],
  ['mulch', '#8a7a62', [[303.6, 15.5], [303.6, 19.3], [309.4, 19.3], [309.4, 15.5]]],
  ['asphalt', '#bcb3a1', [[303.8, 20.2], [303.8, 28.7], [331.6, 28.7], [331.6, 16.6], [310.4, 16.6], [310.4, 20.2]]],
  ['concrete', '#cdc3ae', [[323.4, 24.5], [323.4, 28.7], [324.9, 28.7], [324.9, 24.5]]],
  ['mulch', '#7a7058', [[317.4, 23.6], [318, 23], [330, 23], [330.6, 23.6], [330, 24.3], [318, 24.3]]],
  ['mulch', '#796d5d', [[332.6, 5.2], [337.4, 5.2], [339, 8], [339, 14.6], [332.6, 14.6]]],
  ['turf', '', [[340.4, 10], [340.4, 28.7], [341.8, 28.7], [341.8, 11]]],
]

const white = '#ebe6da',
  yellow = '#d8bd74',
  blue = '#8fa5b5'
/** A painted stroke: from, to and how wide. */
type Stroke = [s0: number, d0: number, s1: number, d1: number, wide?: number]
/** The slanted bars inside the painted ends, as wide as they are on the photograph. */
const bars: Stroke[] = [
  // The first block, west.
  [21.9, -7.6, 24.6, -5.2], [22.4, -9.2, 25.6, -6.6],
  [33.3, -9.2, 35.9, -5.6], [35.6, -9.3, 37.3, -7], [38.2, -9.3, 38.9, -8.4],
  [73.2, -7.2, 75.6, -4.3], [73.3, -9.2, 75, -6.6], [79.9, -6.7, 82, -4.3], [79.9, -9.1, 82.7, -5.8], [79.9, -10.7, 82.6, -8.2],
  [87.8, -7, 89.4, -4.8], [87.9, -9.5, 90.7, -6.6], [87.8, -12.2, 90.9, -9.8], [90.9, -10.1, 92.1, -8.2], [91, -12.2, 93.4, -9.9],
  [124.9, -5.4, 126.6, -4.1], [126.4, -7.1, 129.4, -4.1], [127.8, -8.7, 132.3, -4.1], [129.6, -10, 135, -4.1],
  ...Array.from({ length: 7 }, (_, i): Stroke => [135.7 + i * 3.28, -6, 138.1 + i * 3.28, -4.1]),
  // East.
  [22.9, 3.8, 27.4, 8.3], [23, 6.2, 25.2, 8.5], [25.9, 3.7, 28.6, 6.6], [35.6, 5, 38.8, 8.4], [37.6, 3.6, 41.6, 7.6],
  [147.8, 7.5, 149.4, 8.7], [149.6, 5.4, 150.6, 6.5], [151, 3.6, 153, 5.8], [153.8, 3.6, 156, 5.8], [156.4, 3.6, 157.2, 4.4],
  // The second block, west.
  [189.9, -5.9, 192.9, -3.8], [193.2, -6.1, 196.1, -3.8], [196.3, -6.1, 199.1, -3.8], [199.2, -6.1, 202.2, -3.8], [202.2, -6.1, 205.4, -3.8], [204.6, -6.8, 208.4, -3.8], [207.4, -8.4, 210.5, -5.2],
  [220.6, -7.4, 223.4, -5], [260.9, -8.5, 264.8, -5], [264, -9, 267.6, -6],
  [277.2, -8.2, 280, -5.4], ...Array.from({ length: 8 }, (_, i): Stroke => [282 + i * 3.27, -6.6, 284.2 + i * 3.27, -5]), [308.6, -8.6, 310.2, -6.6],
  [320.8, -6.6, 323.6, -4.1], [322.6, -7.9, 326.9, -4], [327.2, -6.6, 330.1, -4], [330.2, -6.8, 331.2, -5.8],
  // East.
  [190.3, 4.4, 194.2, 8], [193, 3.4, 197.6, 7.9], [196, 3.4, 200.6, 7.9], [198.6, 3.4, 203.3, 8], [201.8, 3.4, 206.7, 8.2], [205, 3.4, 210.2, 8.7], [208.6, 4.6, 211, 6.8],
  [221, 5.2, 223.8, 8.1], [222.6, 3.6, 225.2, 6], [224.6, 2.8, 226.4, 4.4], [234.9, 5, 238.7, 8.6], [236.6, 3.4, 238.9, 5.8],
  [243.5, 5.8, 246.4, 8.3], [244.9, 3.8, 248, 6.8], [246.8, 2.8, 248.7, 4.9], [262.4, 5.2, 264.3, 7], [262.2, 3, 264.2, 5],
  [269.3, 6.1, 272.1, 8.8], [270.3, 4.1, 274.6, 8.1], [272.2, 2.8, 275.6, 5.8],
  [303.8, 5.4, 307, 8.6], [306.2, 3.6, 308.8, 6], [315.7, 6.2, 318.3, 8.6], [316.4, 4.4, 319.6, 7.4], [318.4, 3.6, 321.6, 6.6],
]
/** The bays: their first line at the lane, how far apart the next are, how many, from where to where they run, and which way they lean. */
const rows: { side: 1 | -1; from: number; apart: number; many: number; inner: number; outer: number }[] = [
  { side: -1, from: 41.3, apart: 3.9, many: 6, inner: 6.4, outer: 12.3 },
  { side: -1, from: 94.8, apart: 3.65, many: 9, inner: 6.4, outer: 12.3 },
  { side: 1, from: 47.2, apart: 4.05, many: 9, inner: 5.1, outer: 11.6 },
  { side: 1, from: 96.7, apart: 4.05, many: 13, inner: 5.1, outer: 11.6 },
  { side: -1, from: 226.3, apart: 3.63, many: 10, inner: 6.5, outer: 12.2 },
  { side: 1, from: 228.2, apart: 3.75, many: 3, inner: 3.4, outer: 8.7 },
  { side: 1, from: 279.4, apart: 3.9, many: 7, inner: 3.4, outer: 8.7 },
]
/** Single lines: the bars across the walks over the brick are with the crossings. */
const lines: Stroke[] = [
  // The boxed ends of the first rows and the parallel bays.
  [61.3, -6.4, 64.3, -9.3], [64.6, -9.3, 64.6, -6.4], [61.3, -6.4, 64.6, -6.4], [66.2, -9.3, 66.2, -6.4], [68, -9.3, 68, -6.4],
  [75.1, -9.3, 75.1, -5.8], [76.8, -9.3, 76.8, -5.8], [78.3, -9.3, 78.3, -5.8], [73, -12.4, 73, -8], [82.9, -12.4, 82.9, -8], [68.4, -12.4, 68.4, -8], [87.6, -12.4, 87.6, -8],
  [133.4, -9.3, 133.4, -6.2], [133.4, -6.2, 158.2, -6.2], [140.2, -9.4, 140.2, -6.2], [147, -9.4, 147, -6.2], [153.8, -9.4, 153.8, -6.2],
  [280.2, -9, 280.2, -6.7], [280.2, -6.7, 308.4, -6.7], [286.7, -9, 286.7, -6.7], [293.4, -9, 293.4, -6.7], [301.6, -9, 301.6, -6.7], [308.4, -9, 308.4, -6.7],
  // The two bays for the disabled before the long shop, the lane between them, and the one of the second block.
  [83.8, 5.1, 77.3, 11.6], [87.6, 5.1, 81.1, 11.6], [91.6, 5.1, 85.1, 11.6], [86.4, 6.3, 88.4, 8.3], [84.7, 8, 86.9, 10.2], [251.9, 3, 246.3, 8.6], [256, 2.9, 250.3, 8.6], [261.3, 2.6, 255.3, 8.6],
  // The lots: the black one, the old one, the one with slanting bays, the bank's and the last.
]
const lotLines: Stroke[] = [
  ...[-27.5, -24.9, -22, -19.3].map((d): Stroke => [9.7, d, 14.8, d]), [14.8, -28.6, 14.8, -19.3], [9.7, -19.3, 25.9, -19.3], ...[17.7, 21.4, 25.9].map((s): Stroke => [s, -19.3, s, -15.8]),
  ...[29.4, 31, 34.6, 37.3].map((s): Stroke => [s, -27.8, s, -23.9]), [29.4, -27.8, 31, -26.6], [29.4, -26.4, 31, -25.2], [29.4, -25, 31, -23.9],
  ...Array.from({ length: 9 }, (_, i): Stroke => [65.9 + i * 2.68, -24.7, 65.9 + i * 2.68, -19.3]), ...Array.from({ length: 7 }, (_, i): Stroke => [69 + i * 2.68, -24, 70.8 + i * 2.68, -24, 0.17]),
  ...Array.from({ length: 3 }, (_, i): Stroke => [34.6, 18.7 + i * 3.3, 38.9, 22 + i * 3.3]), ...Array.from({ length: 3 }, (_, i): Stroke => [25, 19.6 + i * 2.8, 26.2, 21.6 + i * 2.8]),
  [304, 23.2, 309, 23.2], [304, 25.8, 309, 25.8], [304, 28.5, 309, 28.5], [305, 23.3, 306.6, 25.7], [306.4, 23.3, 308, 25.7], [307.8, 23.3, 309, 25.2], [318, 27.4, 323.3, 27.4], [325, 27.4, 330.6, 27.4],
  // The public lot, whose other half is in data/scene/places/ground.json.
  [274.6, -28.7, 274.8, -17], [292.7, -28.7, 292.9, -19.8], ...[-26.4, -23.6, -20.9, -18.2].flatMap((d): Stroke[] => [[274.7, d, 279.8, d - 0.2], [274.7, d, 269.7, d + 0.1]]), ...[-28.3, -25.5, -22.8, -20.1].map((d): Stroke => [292.8, d, 287.7, d + 0.35]),
]
/** The lines beside the lanes: solid where bays or a painted end lie outside them, in dashes past a drive. */
const edges: { solid: Spot[][]; dashed: Spot[][] } = {
  solid: [
    [[21.8, -4.1], [25, -4.3], [26, -5.4], [26.2, -7.6], [26.2, -9.3]],
    [[33.1, -9.3], [33.4, -7.6], [34.4, -5.8], [36.2, -4.5], [38, -4], [66, -4], [67.4, -4.5], [68.2, -5.6], [68.4, -8]],
    [[73, -8], [73.2, -6.4], [74, -4.9], [75.6, -4.1], [80.4, -4], [81.8, -4.5], [82.7, -5.7], [82.9, -8]],
    [[87.6, -8], [87.8, -6.6], [88.6, -5], [90, -4.2], [92, -4], [159.6, -4]],
    [[22.4, 3.4], [25.6, 3.4], [27.2, 4.2], [28.2, 5.8], [28.7, 8.6]],
    [[34.6, 8.6], [35, 6.2], [36, 4.4], [38, 3.4], [146.6, 3.4]],
    [[146.4, 8.8], [150.4, 4.2], [151.6, 3.4], [158, 3.5]],
    [[189.4, -3.7], [207.4, -3.7], [209.2, -4.4], [210.4, -6], [211.2, -9]],
    [[220.2, -8.8], [220.5, -7], [221.6, -5.6], [223.6, -4.8], [264.2, -4.8], [266.2, -5.3], [267.6, -6.8], [268.1, -9]],
    [[277, -8.9], [277.6, -7.2], [279, -5.7], [281, -4.9], [307.6, -4.9], [309.6, -5.8], [310.8, -7.4], [311.2, -8.9]],
    [[320.6, -7.8], [321.2, -6.1], [322.4, -4.7], [324.4, -3.9], [332.4, -3.8]],
    [[189.4, 3.3], [206.6, 3.3], [208.6, 4], [210.2, 5.8], [211.3, 8.8]],
    [[220.4, 8.7], [220.7, 6.4], [221.8, 4.3], [223.4, 3.1], [225.2, 2.6], [236.6, 2.6], [238, 3.4], [238.7, 5], [239, 8.7]],
    [[243.3, 8.4], [243.6, 6], [244.6, 4], [246, 2.9], [247.6, 2.6], [260.8, 2.6], [262.6, 3.2], [263.8, 4.8], [264.4, 7]],
    [[269, 8.8], [269.2, 6.2], [270.2, 4.1], [271.6, 2.9], [273.2, 2.6], [306, 2.6], [307.8, 3.4], [308.8, 5.2], [309.1, 8.7]],
    [[315.5, 8.6], [315.8, 6.2], [316.8, 4.4], [318.2, 3.5], [320, 3.3], [332.2, 3.7]],
  ],
  dashed: [
    [[26.6, -4], [35, -4]], [[68.8, -4], [73.6, -4]], [[82.8, -4], [88.6, -4]], [[28.6, 3.4], [35, 3.4]],
    [[211, -3.9], [221.4, -4.7]], [[210.8, 3.2], [222, 2.7]], [[268, -4.8], [278, -4.9]], [[311, -4.8], [321, -4.1]],
    [[238.6, 2.6], [245, 2.6]], [[263.8, 2.6], [271, 2.6]], [[308.6, 2.7], [317, 3.3]],
  ],
}
/** The middle of the street as its two yellow lines run. */
export const middle: Spot[][] = [[[11.6, -0.35], [160.4, -0.3]], [[188.4, -0.35], [200, -0.5], [222, -1], [262, -1.15], [296, -1.05], [312, -0.7], [326, -0.35], [336, -0.2]]]
/** The arrows at the lots' drives, from tail to tip. */
const arrows: Stroke[] = [[70.7, -5.5, 70.7, -8.6], [85.5, -8.6, 85.5, -5.5], [241, 4, 241, 7], [266.7, 7, 266.7, 4]]
const lotArrows: Stroke[] = [[263, 20.8, 263, 18.8], [266.4, 20.8, 266.4, 18.8], [269.6, 21, 269.6, 19], [213.4, 20.4, 213.4, 18.4], [217.4, 18.4, 217.4, 20.4]]
/** The words on the lanes, as the driver of each lane reads them: 15 and then MPH. */
const words: { text: string; foot: Spot; way: 1 | -1 }[] = [
  { text: '15', foot: [26, -2.3], way: 1 }, { text: 'MPH', foot: [38, -2.3], way: 1 },
  { text: '15', foot: [321.9, 1.4], way: -1 }, { text: 'MPH', foot: [309.6, 1.1], way: -1 },
]
/** The letters those take, in strokes on a sheet one wide and one high from its lower left corner. */
const letters: Record<string, number[][]> = {
  '1': [[0.55, 0, 0.55, 1], [0.55, 1, 0.3, 0.8]],
  '5': [[0.95, 1, 0.1, 1], [0.1, 1, 0.1, 0.56], [0.1, 0.56, 0.9, 0.56], [0.9, 0.56, 0.9, 0], [0.9, 0, 0.05, 0]],
  M: [[0.05, 0, 0.05, 1], [0.05, 1, 0.5, 0.45], [0.5, 0.45, 0.95, 1], [0.95, 1, 0.95, 0]],
  P: [[0.1, 0, 0.1, 1], [0.1, 1, 0.9, 1], [0.9, 1, 0.9, 0.5], [0.9, 0.5, 0.1, 0.5]],
  H: [[0.08, 0, 0.08, 1], [0.92, 0, 0.92, 1], [0.08, 0.5, 0.92, 0.5]],
}
/** The trees that stand in the walk, each in a square of bark. */
const pits = () => survey.trees.flatMap((tree): Spot[] => {
  if (!tree.at) return []
  const [s, d] = street(...(local([tree.at[0], tree.at[1]]) as [number, number]))
  const out = Math.abs(d)
  return s > 24 && s < 330 && !(s > 158 && s < 190) && out > 9.8 && out < 15.6 && !covers.some(([, , ring]) => within(ring, [s, d])) ? [[s, d]] : []
})
export const within = (ring: Spot[], [s, d]: Spot) => {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[a, b], [c, e]] = [ring[i], ring[j]]
    if (b > d !== e > d && s < ((c - a) * (d - b)) / (e - b) + a) odd = !odd
  }
  return odd
}

/** The tones as they lie in the sun on the photograph. */
export const tones = { lane: ['#8b847a', '#958c7f'], bay: ['#979086', '#a39a89'], walk: '#cbc4b3', apron: '#cfc8b8', curb: '#d9d4c6', brick: '#a69181', band: '#8a5b52', turf: '#7d8649' }
/**
 * What of this ground lies in one stretch of the street, as a list of things to put on a sheet. `laid` turns a reading
 * into the color it is drawn in, as the rest of the island's paving has it.
 */
export function mainStreet(laid: (kind: 'asphalt' | 'concrete' | 'brick', hex: string) => string) {
  const [tar, slab, paver, grass, soil] = (['asphalt', 'concrete', 'paver', 'grass', 'gravel'] as const).map(number)
  const things: { from: Spot[]; lay: (flat: Sheet, film: Film) => void; broad: boolean }[] = []
  const put = (from: Spot[], lay: (flat: Sheet, film: Film) => void, broad = false) => void things.push({ from, lay, broad })
  const [e1, e2] = [at([0, 0]), at([1, 0])]
  const way: XY = [e2[0] - e1[0], e2[1] - e1[1]]
  /** The joints scored in the walk, every meter and a half as they are on the photographs from the street. */
  const scored = (size: number) => ({ x: e1[0], z: e1[1], way, long: size, wide: size })
  const paint = { walk: laid('concrete', tones.walk), apron: laid('concrete', tones.apron), curb: laid('concrete', tones.curb), brick: laid('brick', tones.brick), band: tones.band }
  /** A stretch of paint on the street and up the concrete beside it. */
  const stroke = (flat: Sheet, a: Spot, b: Spot, wide: number, hex: string, lift = heights.paint - heights.street) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (long < 0.02) return
    const [px, py] = [(-(b[1] - a[1]) / long) * (wide / 2), ((b[0] - a[0]) / long) * (wide / 2)]
    // It bends where the concrete begins to rise and where that is as high as the walk.
    const stops = [0, 1]
    for (const its of sides) {
      const edge = its.head[its.head.length - 1][1]
      for (const d of [edge, edge + its.side * apron]) {
        const t = (d - a[1]) / (b[1] - a[1])
        if (t > 0.01 && t < 0.99) stops.push(t)
      }
    }
    stops.sort((m, n) => m - n)
    const p = (t: number, k: number): P => {
      const on: Spot = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      const [x, z] = at([on[0] + px * k, on[1] + py * k])
      return [x, heightAt(on) + lift, z]
    }
    for (let i = 1; i < stops.length; i++) if (stops[i] - stops[i - 1] > 1e-3) flat.quad(p(stops[i - 1], -1), p(stops[i], -1), p(stops[i], 1), p(stops[i - 1], 1), hex)
  }
  const line = (points: Spot[], wide: number, hex: string) => {
    for (let i = 1; i < points.length; i++) put([points[i - 1], points[i]], (flat) => stroke(flat, points[i - 1], points[i], wide, hex))
  }
  const sheet = (ring: Spot[], y: number, hex: string, made: number, size = 0) =>
    put(ring, (flat) => {
      if (size) flat.slabs = scored(size)
      flat.flat(ring.map(at), [], y, hex, made)
      flat.slabs = undefined
    }, Math.abs(area(ring)) > 20)

  // The street between the crossings, in stretches of 30 m so that a close view draws no more than it shows.
  crossingsToday.slice(0, 2).forEach((from, n) => {
    const to = crossingsToday[n + 1]
    const [west, east] = sides.filter((_, i) => i >> 1 === n)
    const [start, end] = [from.south[0], to.north[0]]
    const inside = ({ head, tail }: (typeof sides)[number]): Spot[] => [...head, ...tail].filter(([s]) => s > start && s < end)
    const [left, right] = [inside(west), inside(east)]
    const [w, e] = [left[0][1], right[0][1]]
    sheet([[start, w], ...left, [end, left[left.length - 1][1]], [end, right[right.length - 1][1]], ...right.reverse(), [start, e]], heights.street, laid('asphalt', tones.bay[n]), tar)
    const many = Math.round((end - start) / 30)
    for (let i = 0; i < many; i++) {
      const [a, b] = [start + ((end - start) * i) / many, start + ((end - start) * (i + 1)) / many]
      // The two lanes were laid later than what lies beside them, and are darker.
      const off = n ? [-4.2, 3] : [-4, 3.4]
      sheet([[a, off[0]], [b, off[0]], [b, off[1]], [a, off[1]]], heights.lane, laid('asphalt', tones.lane[n]), tar)
      // Tires have polished two paths down each lane.
      const mid = n ? -0.7 : -0.3
      put([[a, 0], [b, 0]], (_, film) => {
        for (const d of [-2.9, -1.2, 1.1, 2.8]) film.band([at([a, mid + d]), at([b, mid + d])], 0.8, heights.lane + 0.03, marks.tire, 0.5, i && i < many - 1 ? 0.1 : 3)
      })
    }
  })
  // The walks: a raised curb round the ends, and between them concrete that rises from the bays.
  for (const { side, head, tail } of sides) {
    const [a, b] = [head[head.length - 1], tail[0]]
    const back = 28.7 * side
    const [inner, outer]: Spot[] = [[a[0], a[1] + apron * side], [b[0], b[1] + apron * side]]
    // In three pieces, so that no triangle runs the length of the block.
    const cuts = Array.from({ length: 8 }, (_, i) => inner[0] + ((outer[0] - inner[0]) * i) / 7)
    const [first, last] = [head[0][0] + 4.7, tail[tail.length - 1][0] - 3.4]
    sheet([...head, inner, [inner[0], back], [first, back], [first, side * arm]], heights.walk, paint.walk, slab, 1.5)
    sheet([outer, ...tail, [last, side * arm], [last, back], [outer[0], back]], heights.walk, paint.walk, slab, 1.5)
    for (let i = 1; i < cuts.length; i++) {
      const [s, t] = [cuts[i - 1], cuts[i]]
      sheet([[s, inner[1]], [t, inner[1]], [t, back], [s, back]], heights.walk, paint.walk, slab, 1.5)
      put([[s, a[1]], [t, inner[1]]], (flat) => {
        const p = (along: number, across: number): P => {
          const [x, z] = at([along, across])
          return [x, heightAt([along, across]), z]
        }
        const four = [p(s, a[1]), p(t, a[1]), p(t, inner[1]), p(s, inner[1])]
        if (side < 0) four.reverse()
        flat.slabs = scored(3)
        flat.quad(four[0], four[1], four[2], four[3], paint.apron, slab)
        flat.slabs = undefined
      })
    }
    for (const run of [[...head, inner], [outer, ...tail]]) curbed(run)
  }
  /** A curb of pale concrete a foot wide, with its face to the street. */
  function curbed(run: Spot[], low = heights.street, high = heights.curb) {
    put(run, (flat) => {
      const on = run.map(at)
      flat.ribbon(on, 0.32, high, paint.curb, slab)
      for (const off of [-0.16, 0.16]) {
        const edge = on.map((p, i): XY => {
          const [q, r] = [on[Math.max(0, i - 1)], on[Math.min(on.length - 1, i + 1)]]
          const long = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1
          return [p[0] - ((r[1] - q[1]) / long) * off, p[1] + ((r[0] - q[0]) / long) * off]
        })
        flat.band(edge, low - 0.1, high, paint.curb, slab, false)
      }
    })
  }
  // The crossings.
  crossingsToday.forEach((c, n) => {
    const [nw, ne, sw, se] = (['nw', 'ne', 'sw', 'se'] as const).map((name) => corner(n, name))
    const [top, foot] = [c.north[0], c.south[0]]
    const [w, e] = [c.west[1], c.east[0]]
    const reach = (points: Spot[], from: number, to: number) => points.filter(([s, d]) => s >= Math.min(from, to) && d >= w - 0.01 && d <= e + 0.01 && s <= Math.max(from, to))
    const ring: Spot[] = [[nw[0][0], w], ...reach(nw, top, foot), [top, nw[nw.length - 1][1]], [top, ne[ne.length - 1][1]], ...reach(ne, top, foot).reverse(), [ne[0][0], e], [se[0][0], e], ...reach(se, top, foot), [foot, se[se.length - 1][1]], [foot, sw[sw.length - 1][1]], ...reach(sw, top, foot).reverse(), [sw[0][0], w]]
    sheet(ring.filter((p, i) => Math.hypot(p[0] - ring[(i + 1) % ring.length][0], p[1] - ring[(i + 1) % ring.length][1]) > 0.02), heights.brick, paint.brick, paver)
    // Out along the cross street the brick comes down to that street's own height.
    const end = 0.65
    for (const [near, far, north, south] of [[w, c.west[0], nw[0][0], sw[0][0]], [e, c.east[1], ne[0][0], se[0][0]]]) {
      put([[north, near], [south, far]], (flat) => {
        const p = (s: number, d: number, y: number): P => [at([s, d])[0], y, at([s, d])[1]]
        const four = [p(north, near, heights.brick), p(south, near, heights.brick), p(south, far, end), p(north, far, end)]
        if (far < near) four.reverse()
        flat.quad(four[0], four[1], four[2], four[3], paint.brick, paver)
        flat.ribbon([at([north, near]), at([south, near])], 0.24, heights.paint, white)
        flat.ribbon([at([north, far]), at([south, far])], 0.24, end + 0.016, white)
      })
    }
    const flush = (points: Spot[], wide = 0.24) => put(points, (flat) => flat.ribbon(points.map(at), wide, heights.paint, white))
    for (const s of c.north) flush([[s, nw[nw.length - 1][1]], [s, ne[ne.length - 1][1]]])
    for (const s of c.south) flush([[s, sw[sw.length - 1][1]], [s, se[se.length - 1][1]]])
    const [s0, s1, d0, d1] = c.frame
    const [k, m] = [1, (s0 + s1) / 2]
    flush([[m, d0], [s0 + k, d0], [s0, d0 + k], [s0, d1 - k], [s0 + k, d1], [m, d1]])
    flush([[m, d1], [s1 - k, d1], [s1, d1 - k], [s1, d0 + k], [s1 - k, d0], [m, d0]])
    for (const [a, b, d, f] of c.bars) put([[a, b], [d, f]], (flat) => {
      const y = Math.abs(b) > 8.8 && Math.abs(b - f) < 0.1 ? heights.brick + ((end - heights.brick) * (Math.abs(b) - Math.abs(b < 0 ? w : e))) / Math.abs(b < 0 ? c.west[0] - w : c.east[1] - e) + 0.02 : heights.paint
      flat.ribbon([at([a, b]), at([d, f])], 0.5, y, white)
    })
    // Behind the curb of each round a band of dark red tiles with knobs on them, for the feet of the blind, and the ramp of new pale concrete.
    for (const [points, name] of [[nw, 'nw'], [ne, 'ne'], [sw, 'sw'], [se, 'se']] as const) {
      const [south, east] = [name[0] === 's' ? 1 : -1, name[1] === 'e' ? 1 : -1]
      // At the two outer ends no walk of this street begins: the corner stands alone, a hand over the brick.
      const alone = (n === 0 && south < 0) || (n === 2 && south > 0)
      const y = alone ? 0.8 : heights.cover
      const { curb, reach: r } = c.corners[name]
      const moved = (by: number): Spot[] => points.map(([s, d]) => {
        const [cs, cd] = [curb[0] + south * r, curb[1] + east * r]
        const long = Math.hypot(s - cs, d - cd)
        return [cs + ((s - cs) * (long - by)) / long, cd + ((d - cd) * (long - by)) / long]
      })
      const deep: Spot[] = [[curb[0] + south * (r + 0.4), curb[1] + east * 0.2], [curb[0] + south * (r + 0.4), curb[1] + east * (r + 2.6)], [curb[0] + south * 2.8, curb[1] + east * (r + 3.4)], [curb[0] + south * 2.6, curb[1] + east * (r + 0.6)], [curb[0] + south * 0.2, curb[1] + east * (r + 0.6)]]
      sheet([...points, ...deep], y, laid('concrete', '#ddd8cb'), slab)
      const [near, far] = [moved(0.42).slice(1, -1), moved(1.05).slice(1, -1)]
      put([...near, ...far], (flat) => {
        for (let i = 1; i < near.length; i++) flat.flat([near[i - 1], near[i], far[i], far[i - 1]].map(at), [], y + 0.008, paint.band, paver)
      })
      if (alone) curbed([[curb[0], east * arm], ...points, [curb[0] + south * (r + 1), curb[1]]], 0.62, 0.84)
    }
  })
  // What lies on the walk, and the pits of the trees.
  for (const [kind, hex, ring] of covers) {
    const color = kind === 'turf' ? tones.turf : kind === 'mulch' || kind === 'red' ? hex : laid(kind, hex)
    sheet(ring, kind === 'asphalt' || kind === 'concrete' ? heights.cover - 0.002 : heights.cover, color, kind === 'turf' ? grass : kind === 'mulch' ? soil : kind === 'asphalt' ? tar : kind === 'red' ? paver : slab, kind === 'concrete' ? 4 : 0)
    if (kind === 'turf' || kind === 'mulch') put(ring, (_, film) => film.verge(ring.map(at), area(ring.map(at)) > 0 ? 0.3 : -0.3, heights.cover + 0.014, marks.edge, 0.6, true))
  }
  for (const [s, d] of pits()) sheet([[s - 0.8, d - 0.8], [s + 0.8, d - 0.8], [s + 0.8, d + 0.8], [s - 0.8, d + 0.8]], heights.cover, '#73685a', soil)
  // The paint.
  for (const run of middle) for (const off of [-0.13, 0.13]) line(run.map(([s, d]): Spot => [s, d + off]), 0.12, yellow)
  for (const run of edges.solid) line(run, 0.15, white)
  for (const [a, b] of edges.dashed) {
    const long = b[0] - a[0]
    for (let s = 0.4; s + 0.6 < long; s += 1.35) line([0, 0.62].map((k): Spot => [a[0] + s + k, a[1] + ((b[1] - a[1]) * (s + k)) / long]), 0.15, white)
  }
  for (const [a, b, c, d] of bars) line([[a, b], [c, d]], 0.34, white)
  for (const [a, b, c, d, w = 0.12] of lines) line([[a, b], [c, d]], w, white)
  for (const [a, b, c, d] of [[84.2, 5.1, 77.7, 11.6], [91.1, 5.1, 84.6, 11.6], [256.4, 2.9, 250.8, 8.6], [286.9, -6.6, 293.2, -6.6]]) line([[a, b], [c, d]], 0.12, blue)
  for (const { side, from, apart, many, inner, outer } of rows)
    for (let i = 0; i < many; i++) {
      const s = from + apart * i
      // On both sides a car comes in with the traffic: the far end of a line lies on in the way that lane runs.
      const far = s - side * (outer - inner)
      line([[s, side * inner], [far, side * outer]], 0.12, white)
      // The head of each bay is square to its sides, and from line to line the heads make a saw.
      const head = 1.75
      line(side > 0 ? [[far + head, outer - head], [far + head * 2, outer]] : [[far, -outer], [far + head, head - outer]], 0.12, white)
    }
  for (const [a, b, c, d, w = 0.11] of lotLines) put([[a, b], [c, d]], (flat) => flat.ribbon([at([a, b]), at([c, d])], w, heights.coverPaint, white))
  const dart = ([a, b, c, d]: Stroke, lift: number | undefined) => put([[a, b], [c, d]], (flat) => {
    const long = Math.hypot(c - a, d - b)
    const [us, ud] = [(c - a) / long, (d - b) / long]
    const p = (along: number, side: number): Spot => [a + us * along - ud * side, b + ud * along + us * side]
    const neck = long - 1.1
    flat.flat([p(0, -0.1), p(neck, -0.1), p(neck, -0.42), p(long, 0), p(neck, 0.42), p(neck, 0.1), p(0, 0.1)].map(at), [], lift ?? heights.paint, white)
  })
  for (const one of arrows) dart(one, undefined)
  for (const one of lotArrows) dart(one, heights.coverPaint)
  for (const { text, foot, way: on } of words) {
    const [wide, gap, tall] = [0.5, 0.17, 2.3]
    const all = text.length * wide + (text.length - 1) * gap
    ;[...text].forEach((letter, i) => {
      for (const [x0, y0, x1, y1] of letters[letter]) {
        // The driver's right is west on the way south and east on the way north.
        const spot = (x: number, y: number): Spot => [foot[0] + on * y * tall, foot[1] - on * (i * (wide + gap) + x * wide - all / 2)]
        line([spot(x0, y0), spot(x1, y1)], 0.13, white)
      }
    })
  }
  // The signs for the disabled: a white wheelchair is too fine for the map, and a pale square with a blue ground stands for it.
  for (const [s, d] of [[85.6, 6.4], [93.2, 6.4], [256.6, 4.6], [289.8, -7.8]] as Spot[]) {
    line([[s - 0.55, d], [s + 0.55, d]], 1.1, white)
    line([[s - 0.45, d], [s + 0.45, d]], 0.9, '#5f7f9e')
  }
  return things.map(({ from, lay, broad }) => ({ at: from.map(at), lay, broad }))
}

/** The colors that the street model gives its own ground, and nothing else so low: `unpaved` knows the ground by them. */
export const groundColors = ['#716f6d', '#edb633', '#faf7e9', '#b3aea3', '#c8c2b6', '#d0cabe', '#b3ad9f', '#3f6fb0', '#5b5a59', '#8a867e', '#98948a', '#938f86', '#a39d91', '#ab9080', '#cbc4b6', '#d6d0c2', '#e0dacc', '#cfc9bb', '#5e4c3a', '#ad5134', '#9b472e']
/** And those of the round shrubs in the raised beds that it has at every corner, which the aerial does not show. */
export const shrubColors = ['#4a6534', '#587540', '#3f5a31', '#6a8446']
/**
 * Takes the street model's own ground, which was read by eye before the aerial was laid out along the street, out of the mesh that is
 * drawn of it, today's and no other year's. Its triangles are drawn together to a point, so that the rest keep their numbers.
 */
export function unpaved(group: T.Object3D) {
  for (const road of group.children) {
    if (!(road instanceof T.Mesh) || !road.visible || !road.userData.ids || road.userData.unpaved) continue
    road.userData.unpaved = true
    const [places, shades] = ['position', 'color'].map((name) => road.geometry.getAttribute(name) as T.BufferAttribute)
    if (!places || !shades) continue
    const known = new Map([...groundColors.map((hex) => [hex, low] as const), ...shrubColors.map((hex) => [hex, low + 1] as const)].map(([hex, top]) => [key(new T.Color(hex).toArray()), top]))
    const list = places.array as Float32Array
    for (let i = 0; i < places.count; i += 3) {
      const top = known.get(key([shades.getX(i), shades.getY(i), shades.getZ(i)]))
      if (top === undefined || Math.max(list[i * 3 + 1], list[i * 3 + 4], list[i * 3 + 7]) > top) continue
      list.copyWithin(i * 3 + 3, i * 3, i * 3 + 3)
      list.copyWithin(i * 3 + 6, i * 3, i * 3 + 3)
    }
    places.needsUpdate = true
  }
}
/** Nothing of that ground is higher than the walls of its beds, in meters. */
export const low = 1.1
const key = (rgb: number[]) => rgb.map((v) => Math.round(v * 2000)).join()
