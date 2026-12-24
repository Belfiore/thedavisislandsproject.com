// What is fitted to the walls of an ordinary building: windows, doors, garage doors, porches,
// balconies, and the caps along the ridges of its roof.
//
// Where the scene data knows a thing, it decides: the year the building was put up, its storeys,
// the side that faces the street, what its roof is laid in, a garage, a porch, balconies
// (data/scene/looks-2026.json), and for the few houses there is a photograph of, each window of the
// front (`seen`). What no source gives, how the openings are spread along a wall, is a believable
// default worked out from the building's age, size and measured roof. It is the same on every visit
// and is marked as estimated: it is no statement about where any window of any house is.
import type { SceneBuilding } from '../../content/scene'
import { local } from '../geo'
import { heightAt, over, type Plane } from './roof'
import { street, type V } from './route'
import { Tools, glass, type Finish, type Part } from './parts'
import { Openings, alcove, casing, disc, doors, flight, hood, lancet, ledge, ogive, pane, panes, post, railing, reveal, rollup, slab, type Glazing, type Leaf } from './masonry'

type XY = [number, number]
/** A stretch of wall under one roof line: outside is on the right of a to b. */
export type Stretch = { a: XY; b: XY; low: number; high: number }

type Garage = 'panel' | 'carriage' | 'plain' | 'glazed'
/** What stands round a front door: an arch in its wall, a step and a frame, a recess, a tall opening, or a flat canopy. */
type Way = 'arch' | 'stoop' | 'recess' | 'wide' | 'tall' | 'canopy'
export type Style = {
  /** The usual window: width and height, how high its sill is above the floor, and panes across and up. */
  size: [wide: number, high: number]
  sill: number
  panes: [across: number, up: number]
  /** How far apart windows stand, middle to middle. */
  pace: number
  frame: string[]
  /** The width of the frame seen from outside. */
  border: number
  /** The share of front windows with an arched head, and with shutters. */
  arched: number
  shutters: number
  shutter: string[]
  ledge: boolean
  doors: string[]
  arch: boolean
  garage: Garage
  /** How far the ground floor stands above the ground, and how far a house of its age may be raised above that. */
  rise: number
  most: number
  /** The height of a storey it is content with: what its walls have over goes into the raised floor. */
  tall: number
  /** How far the roof reaches past the wall, where it is pitched. */
  eave: number
  /** How far the glass lies back in the wall, how wide its frame and its uprights are, and the height of its head over the floor. */
  deep: number
  bar: number
  head: number
  /** The width of one leaf, the bars across it, and whether it is a window that slides up, with a heavy bar at its middle. */
  leaf_: number
  rows: number
  hung?: boolean
  /** The window of the room at the front: its width, its height and its leaves. */
  main: [wide: number, high: number, leaves: number]
  /** The glass doors to the garden: their width and their height. */
  doors_: number
  slide: number
  entry: Way
  leaf: Leaf
  /** Boards or stone round the openings: how wide, in what tone if not that of the trim, and how far they stand out. */
  cased?: [wide: number, color: string | undefined, proud: number]
  sills?: string
  rail: string
  /** Brick or stone under the large window: its tones, and the share of houses with it. */
  skirt?: [string[], number]
  /** The share of houses with a tall window over the door, a band between their storeys, and blocks at their corners. */
  hall?: number
  band?: number
  quoins?: number
  /** What lets the air out of a gable. */
  vent?: 'pipes' | 'louver'
  /** Its front is laid out about the middle. */
  strict?: boolean
  /** Its porches stand on piers of the wall and not on posts. */
  piers?: boolean
  /** Its garage door has boards round it. */
  trimmed?: boolean
}
const white = '#f4f1e8',
  cream = '#ece3d0',
  black = '#2f3436',
  bronze = '#4b443d',
  alloy = '#c9ccc9',
  stone = '#ddd2bd'
const styles: Record<string, Style> = {
  // Stucco, deep small-paned casements in pairs and in fours, an arched doorway, iron, clay pipes in the gable.
  'mediterranean-1920s': { size: [1, 1.5], sill: 0.85, panes: [2, 3], pace: 3, frame: [white, white, '#e6dcc4', '#4f5d50', bronze], border: 0.09, arched: 0.45, shutters: 0.12, shutter: ['#6b4f3a', '#4f6353', '#7a5a43'], ledge: true, doors: ['#6a4630', '#7b5236', '#59402f', '#4f3a2c', '#3f5548'], arch: true, garage: 'carriage', rise: 0.45, most: 0.6, tall: 3.05, eave: 0.35, deep: 0.17, bar: 0.06, head: 2.2, leaf_: 0.52, rows: 4, main: [2.1, 1.65, 4], doors_: 2.2, slide: 2.15, entry: 'arch', leaf: 'plank', rail: '#2f3331', band: 0, vent: 'pipes', piers: true },
  // Windows that slide up, white boards round them, shutters, and brick steps to a paneled door in the middle.
  prewar: { size: [0.95, 1.5], sill: 0.8, panes: [1, 2], pace: 2.8, frame: [white, white, white, cream], border: 0.12, arched: 0, shutters: 0.5, shutter: ['#3f5248', '#39464f', '#5a3e36', '#2f3436'], ledge: true, doors: ['#74443a', '#39505c', '#5c4433', '#ece7da', '#3f5248', '#4b3a30'], arch: false, garage: 'carriage', rise: 0.55, most: 0.7, tall: 2.95, eave: 0.5, deep: 0.08, bar: 0.05, head: 2.15, leaf_: 0.95, rows: 2, hung: true, main: [2.7, 1.55, 3], doors_: 1.9, slide: 2.1, entry: 'stoop', leaf: 'panel', cased: [0.11, white, 0.03], rail: white, vent: 'louver', strict: true, trimmed: true },
  // Long and low: wide awning windows of four slats close under the eave, a picture window over a brick skirt, a recessed door.
  'ranch-1950s': { size: [1.75, 1.15], sill: 1, panes: [3, 1], pace: 3.7, frame: [alloy, alloy, white], border: 0.06, arched: 0, shutters: 0.12, shutter: ['#44576a', '#5b4b41', '#3f5248', '#7a3f35'], ledge: true, doors: ['#7a5a42', '#ece7da', '#5f7376', '#6a4a36', '#47545a', '#8f5b49', '#e2d8c2', '#6b7a6c', '#a07c54'], arch: false, garage: 'panel', rise: 0.2, most: 0.2, tall: 2.8, eave: 0.7, deep: 0.1, bar: 0.045, head: 2.12, leaf_: 0.9, rows: 4, main: [2.9, 1.5, 3], doors_: 2.6, slide: 2.08, entry: 'recess', leaf: 'panel', sills: '#d8d0c0', rail: white, skirt: [['#a08672', '#b3a18c', '#9b7f6f', '#c0b29c'], 0.4], vent: 'louver' },
  // Flat and glassy: sliding windows in alloy, a wall of tall panes beside a pair of doors, a panel of stone.
  midcentury: { size: [2.05, 1.25], sill: 0.85, panes: [3, 1], pace: 3.9, frame: [alloy, alloy, white, bronze], border: 0.05, arched: 0, shutters: 0, shutter: [bronze], ledge: true, doors: ['#7a5a42', '#ece7da', '#5f7f86', '#47545a', '#9a734a', '#8f5b49', '#6a4a36'], arch: false, garage: 'plain', rise: 0.2, most: 0.2, tall: 2.85, eave: 0.8, deep: 0.09, bar: 0.045, head: 2.12, leaf_: 1, rows: 1, main: [3.4, 2, 4], doors_: 3.2, slide: 2.1, entry: 'wide', leaf: 'slab', sills: '#d8d0c0', rail: alloy, skirt: [['#b7ab98', '#a08e78', '#a08672'], 0.35] },
  // Two storeys of stucco: tall fixed panes, a half round over the large one, wide bands round them, a double door with side lights.
  'contemporary-1980s': { size: [1.35, 1.55], sill: 0.65, panes: [2, 1], pace: 3.4, frame: [white, white, bronze], border: 0.07, arched: 0.5, shutters: 0.08, shutter: ['#5b4b41', '#44576a'], ledge: false, doors: ['#ece7da', '#6a4a36', '#5f6b6c', '#74443a', '#7a5a42'], arch: false, garage: 'panel', rise: 0.25, most: 0.9, tall: 3.2, eave: 0.55, deep: 0.1, bar: 0.05, head: 2.25, leaf_: 0.7, rows: 1, main: [2.4, 1.8, 3], doors_: 3.4, slide: 2.15, entry: 'recess', leaf: 'panel', cased: [0.13, undefined, 0.045], rail: white, hall: 0.6, band: 0.35, piers: true },
  // The Mediterranean come back: an arched stone doorway two storeys of attention high, tall gridded windows in stone, blocks at the corners.
  'contemporary-2000s': { size: [1.15, 1.85], sill: 0.55, panes: [2, 3], pace: 3.2, frame: [white, cream, bronze, white], border: 0.13, arched: 0.55, shutters: 0.16, shutter: ['#5a3e2e', '#4f3c30', '#3f4a42'], ledge: true, doors: ['#4f3526', '#5f4130', '#3b2e27'], arch: true, garage: 'carriage', rise: 0.45, most: 1.1, tall: 3.4, eave: 0.5, deep: 0.13, bar: 0.055, head: 2.4, leaf_: 0.58, rows: 3, main: [2.4, 2, 4], doors_: 3.6, slide: 2.4, entry: 'tall', leaf: 'glass', cased: [0.17, stone, 0.055], sills: stone, rail: '#2f3331', hall: 0.85, band: 0.6, quoins: 0.35, piers: true },
  // Large panes in dark frames to the floor, wood beside a glass door, a flat canopy over it, a garage door of glass.
  'modern-2010s': { size: [1.7, 2.1], sill: 0.3, panes: [2, 1], pace: 3.6, frame: [black, black, '#3a3f41'], border: 0.06, arched: 0, shutters: 0, shutter: [black], ledge: false, doors: ['#8a5a36', '#2f3436', '#9b6a42'], arch: false, garage: 'glazed', rise: 0.5, most: 1.1, tall: 3.35, eave: 0.45, deep: 0.16, bar: 0.06, head: 2.55, leaf_: 0.95, rows: 1, main: [3.6, 2.4, 3], doors_: 4.6, slide: 2.6, entry: 'canopy', leaf: 'slab', rail: black, hall: 0.7 },
  commercial: { size: [2, 1.5], sill: 0.9, panes: [2, 1], pace: 3.4, frame: [bronze, alloy, black], border: 0.06, arched: 0, shutters: 0, shutter: [bronze], ledge: false, doors: [black], arch: false, garage: 'plain', rise: 0.1, most: 0.1, tall: 3.2, eave: 0.3, deep: 0.1, bar: 0.05, head: 2.4, leaf_: 1, rows: 1, main: [2.6, 1.6, 2], doors_: 2.6, slide: 2.15, entry: 'recess', leaf: 'glass', rail: black },
}
styles.institutional = { ...styles.commercial, size: [1.7, 1.7], pace: 3.1, ledge: true }
// The newest houses are of three kinds, and their roof tells which: flat is the modern one above.
styles['tiled-2010s'] = { ...styles['contemporary-2000s'], eave: styles['modern-2010s'].eave, frame: [white, black, bronze, cream], arched: 0.4, quoins: 0.15, band: 0.45, most: 1.2 }
// Under shingle or metal: white boards or stucco, tall windows that slide up in twos and threes, black or white, square porch posts.
styles['coastal-2010s'] = { ...styles['modern-2010s'], size: [1.05, 1.85], sill: 0.55, pace: 3.2, frame: [white, black, white, black], border: 0.09, shutters: 0.1, shutter: ['#39464f', '#2f3436'], ledge: true, doors: ['#6d4a30', '#2f3436', '#39505c', '#8a5a36'], garage: 'carriage', most: 1.2, deep: 0.1, bar: 0.05, head: 2.45, leaf_: 1.05, rows: 2, hung: true, main: [3.2, 1.95, 3], doors_: 4, slide: 2.4, entry: 'recess', leaf: 'glass', cased: [0.11, undefined, 0.035], hall: 0.6, band: 0.25, vent: 'louver', trimmed: true }
styles['traditional-2000s'] = { ...styles['coastal-2010s'], eave: styles['contemporary-2000s'].eave, frame: [white, white, cream], arched: 0.25, shutters: 0.25, shutter: ['#39464f', '#3f4a42', '#4f3c30'], doors: ['#4f3526', '#5f4130', '#7a3b32', '#2f3436'], garage: 'panel', most: 1, main: [2.7, 1.85, 3], leaf: 'panel', band: 0.3 }
/** The openings a building of its age has, and under a roof such as it has. Where the year is not known, those of the island's commonest house. */
export function styleOf(b: SceneBuilding): Style {
  const era = b.look?.era ?? (b.area > 420 ? 'commercial' : 'ranch-1950s')
  const tiled = b.look?.cover === 'barrel-tile' || b.look?.cover === 'flat-tile',
    pitched = !!b.look?.cover && b.roof.type !== 'flat' && b.roof.type !== 'parapet'
  if (era === 'modern-2010s') return pitched ? styles[tiled ? 'tiled-2010s' : 'coastal-2010s'] : styles[era]
  if (era === 'contemporary-2000s') return styles[pitched && !tiled ? 'traditional-2000s' : era]
  return styles[era] ?? styles['ranch-1950s']
}
const kept = new Map<Style, Style[]>()
/**
 * What the owners of an older house have made of it since. Of the low houses of the fifties about half are drawn with the
 * windows they were built with; the rest have had new ones, white and barred, plain, or dark and large. Which is which is not known.
 */
function refitted(style: Style, at: number): Style {
  let kinds = kept.get(style)
  if (!kinds) {
    kinds = [style]
    const later: Partial<Style>[] =
      style === styles['ranch-1950s']
        ? [
            { size: [1.7, 1.2], frame: [white], leaf_: 0.85, rows: 2, hung: true, main: [2.7, 1.5, 3], cased: [0.1, white, 0.03], shutters: 0.45, garage: 'carriage', bar: 0.05, trimmed: true },
            { size: [1.6, 1.2], frame: [white, bronze], leaf_: 0.8, rows: 1, main: [2.4, 1.5, 2], entry: 'recess', leaf: 'glass' },
            { size: [1.8, 1.35], frame: [black], leaf_: 0.9, rows: 1, main: [3.2, 1.9, 3], doors: ['#8a5a36', '#2f3436', '#c98a3e'], leaf: 'slab', garage: 'glazed', skirt: undefined, ledge: false },
          ]
        : style === styles.midcentury
          ? [{ frame: [white], size: [1.6, 1.25], leaf_: 0.8, garage: 'panel', main: [2.8, 1.6, 3], leaf: 'panel' }]
          : style === styles['contemporary-1980s']
            ? [{ arched: 0, frame: [bronze, black], size: [1.6, 1.3], main: [3, 2, 3], cased: undefined, entry: 'wide', leaf: 'slab', garage: 'plain', hall: 0.8 }]
            : []
    for (const change of later) kinds.push({ ...style, ...change })
    kept.set(style, kinds)
  }
  return at < 0.5 || kinds.length === 1 ? kinds[0] : kinds[1 + Math.floor(((at - 0.5) / 0.5) * (kinds.length - 1))]
}
type Entry = {
  wide: number
  high: number
  /** The rise of an arched head, and how far back the door stands. */
  rise: number
  deep: number
  leaves: 1 | 2
  /** Narrow windows beside the door, and one over it. */
  lights: 0 | 1 | 2
  over?: boolean
  leaf: Leaf
  frame?: string
  step: string
  lined?: string
  stone?: [wide: number, color: string]
  lintel?: boolean
  /** A small roof of tiles, where no roof was measured that would show it is not there. */
  hood?: boolean
  canopy?: string
  post?: boolean
  lamps?: boolean
}
/** The least an entrance may be, where the wall has no room for more. */
const low = { high: 2.08, rise: 0, deep: 0.12, over: false, lintel: false, hood: false, canopy: undefined, post: false, stone: undefined }
/** The entrance of a house: one of the few its builder would have chosen from. */
function entrance(style: Style, roll: (salt: number, step?: number) => number, each: number): Entry {
  const a = roll(9),
    c = roll(10)
  const { entry: way, leaf } = style
  if (way === 'arch') {
    const stoned: [number, string] | undefined = c < 0.65 ? [0.18 + c * 0.12, c < 0.3 ? stone : cream] : undefined
    return a < 0.6
      ? { wide: 1.3, high: 2, rise: 0.6, deep: 0.45, leaves: 1, lights: 0, leaf, step: '#a8705a', stone: stoned, lamps: true }
      : a < 0.82
        ? { wide: 1.15, high: 2.1, rise: 0, deep: 0.25, leaves: 1, lights: 0, leaf: 'panel', step: '#a8705a', stone: [0.16, cream], hood: true, lamps: true }
        : { wide: 1.5, high: 2.2, rise: 0, deep: 0.6, leaves: 2, lights: 0, leaf: 'glass', step: '#a8705a', stone: [0.2, cream], lintel: true }
  }
  if (way === 'stoop') return { wide: a < 0.45 ? 1.95 : 1.12, high: c < 0.4 ? 2.5 : 2.15, rise: 0, deep: 0.14, leaves: 1, lights: a < 0.45 ? 2 : 0, over: c < 0.4, leaf, step: '#a8705a', stone: [0.15, white], lintel: true, lamps: c > 0.5 }
  if (way === 'recess') {
    const tall = each > 3
    return { wide: a < 0.4 ? 2.6 : a < 0.75 ? 2 : 1.6, high: tall ? 2.65 : 2.2, rise: 0, deep: tall ? 1.4 : 1.2, leaves: tall && a < 0.5 ? 2 : 1, lights: a < 0.4 ? 2 : a < 0.75 ? 1 : 0, over: tall, leaf, step: concrete, post: a < 0.4 && c < 0.6, lamps: a > 0.75 }
  }
  if (way === 'wide') return { wide: a < 0.6 ? 3.2 : 2.4, high: Math.min(2.5, each - 0.4), rise: 0, deep: 1.4, leaves: a < 0.6 ? 2 : 1, lights: 2, leaf, step: paving, post: c < 0.5, lined: c > 0.7 ? '#b7a58c' : undefined }
  if (way === 'tall') return { wide: a < 0.5 ? 2 : 1.75, high: 2.35, rise: 0.8, deep: a < 0.5 ? 1.1 : 0.5, leaves: 2, lights: 0, over: true, leaf, step: stone, stone: [0.24, stone], lamps: true }
  return { wide: a < 0.5 ? 2.9 : 2.2, high: 2.65, rise: 0, deep: 1.2, leaves: 1, lights: a < 0.5 ? 2 : 1, leaf: c < 0.5 ? 'slab' : 'glass', frame: black, step: concrete, canopy: c < 0.75 ? '#3a3f41' : undefined, lined: c < 0.6 ? '#9a7250' : undefined }
}

/** A number from 0 to 1 fixed by a building and what is asked about it. */
const dice = (id: string) => {
  let seed = 2166136261
  for (let i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619)
  return (salt: number, step = 0) => {
    let h = Math.imul(seed ^ Math.imul(salt + 1, 374761393) ^ Math.imul(step + 1, 668265263), 1274126177)
    h = Math.imul(h ^ (h >>> 15), 2246822519)
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296
  }
}
const dim = '#22343a',
  blind = '#c5c9c4',
  dark = '#3a3b3a'
const mixed = (hex: string, to: string, k: number) => {
  const part = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map((i) => Math.round(part(hex, i) * (1 - k) + part(to, i) * k).toString(16).padStart(2, '0')).join('')
}
export const shaded = (hex: string, k: number) => mixed(hex, k < 0 ? '#000000' : '#ffffff', Math.abs(k))

/** A wall to draw on: along it, up it, and out from it. */
export class Side {
  long: number
  out: XY
  private readonly u: XY
  constructor(
    readonly t: Tools,
    readonly a: XY,
    b: XY,
  ) {
    this.long = Math.hypot(b[0] - a[0], b[1] - a[1])
    this.u = [(b[0] - a[0]) / this.long, (b[1] - a[1]) / this.long]
    this.out = [this.u[1], -this.u[0]]
  }
  at(m: number, z: number, proud = 0): V {
    return [this.a[0] + this.u[0] * m + this.out[0] * proud, this.a[1] + this.u[1] * m + this.out[1] * proud, z]
  }
  pane(color: string, m0: number, m1: number, z0: number, z1: number, proud: number) {
    this.t.quad(color, this.at(m0, z0, proud), this.at(m1, z0, proud), this.at(m1, z1, proud), this.at(m0, z1, proud))
  }
  /** A block standing on the wall: its front, its top and its two ends. */
  block(color: string, m0: number, m1: number, z0: number, z1: number, proud: number, from = 0) {
    this.pane(color, m0, m1, z0, z1, proud)
    this.t.quad(color, this.at(m0, z1, from), this.at(m1, z1, from), this.at(m1, z1, proud), this.at(m0, z1, proud))
    this.t.quad(color, this.at(m0, z0, from), this.at(m0, z0, proud), this.at(m0, z1, proud), this.at(m0, z1, from))
    this.t.quad(color, this.at(m1, z0, from), this.at(m1, z0, proud), this.at(m1, z1, proud), this.at(m1, z1, from))
  }
  /** The half round over an opening. */
  arch(color: string, m0: number, m1: number, z: number, high: number, proud: number, n = 6) {
    const mid = (m0 + m1) / 2,
      r = (m1 - m0) / 2
    const on = (i: number) => this.at(mid - r * Math.cos((Math.PI * i) / n), z + high * Math.sin((Math.PI * i) / n), proud)
    for (let i = 0; i < n; i++) this.t.quad(color, this.at(mid, z, proud), on(i), on(i + 1))
  }
}
type Look = { frame: string; panes: [number, number]; border: number; ledge?: string; shutter?: string; arched?: boolean; blind?: number }
/** One window: glass in a frame, in shade under its head, with its bars, its sill, and a blind drawn part of the way. */
export function window_(s: Side, m: number, z: number, wide: number, high: number, o: Look) {
  const [l, r] = [m - wide / 2, m + wide / 2],
    top = z + high
  const crown = o.arched ? Math.min(wide / 2, 0.55) : 0
  // The frame stands proud of the wall and the glass lies back in it.
  s.pane(o.frame, l - o.border, r + o.border, z - o.border, top + (crown ? 0 : o.border), 0.03)
  if (crown) {
    s.arch(o.frame, l - o.border, r + o.border, top, crown + o.border, 0.03)
    s.arch(glass, l, r, top, crown, 0.045)
  }
  s.pane(glass, l, r, z, top, 0.045)
  if (o.blind) s.pane(blind, l, r, top - high * o.blind, top, 0.05)
  // The head and one side of the opening throw their shade on the glass.
  if (!crown) s.pane(dim, l, r, top - 0.13, top, 0.055)
  s.pane(dim, l, l + 0.07, z, top - 0.13, 0.055)
  const [across, up] = o.panes
  for (let i = 1; i < across; i++) {
    const at = l + (wide * i) / across
    s.pane(o.frame, at - 0.025, at + 0.025, z, top, 0.065)
  }
  for (let i = 1; i < up; i++) {
    const at = z + (high * i) / up
    s.pane(o.frame, l, r, at - 0.025, at + 0.025, 0.065)
  }
  if (o.ledge) s.block(o.ledge, l - 0.14, r + 0.14, z - o.border - 0.08, z - o.border + 0.01, 0.14)
  if (o.shutter) for (const [p, q] of [[l - o.border - wide * 0.42, l - o.border], [r + o.border, r + o.border + wide * 0.42]]) s.pane(o.shutter, p, q, z - 0.04, top + 0.04, 0.06)
}
/** A front door in its frame, with a light over or in it, on its step. `room` is how high the wall is over its sill: under a low roof there is none for a light. */
export function door(s: Side, m: number, floor: number, ground: number, o: { leaf: string; frame: string; arch: boolean; double?: boolean; glazed?: boolean; step?: string; room?: number }) {
  const wide = o.double ? 1.7 : 1,
    high = 2.15
  const over = (o.room ?? 9) - 0.08 > high + (o.arch ? wide / 2 + 0.14 : 0.42)
  const [l, r] = [m - wide / 2, m + wide / 2]
  s.pane(o.frame, l - 0.14, r + 0.14, floor, floor + high + (!over ? 0.1 : o.arch ? 0 : 0.42), 0.035)
  if (over && o.arch) {
    s.arch(o.frame, l - 0.14, r + 0.14, floor + high, wide / 2 + 0.14, 0.035)
    s.arch(glass, l, r, floor + high + 0.03, wide / 2 - 0.02, 0.05)
  } else if (over) s.pane(glass, l, r, floor + high + 0.06, floor + high + 0.34, 0.05)
  s.pane(o.leaf, l, r, floor + 0.03, floor + high, 0.055)
  const leaves = o.double ? 2 : 1,
    each = wide / leaves
  for (let k = 0; k < leaves; k++) {
    const [p, q] = [l + each * k + 0.16, l + each * (k + 1) - 0.16]
    if (o.glazed) s.pane(glass, p, q, floor + 0.3, floor + high - 0.18, 0.065)
    else for (const [z0, z1] of [[0.25, 0.95], [1.12, 1.9]]) s.pane(shaded(o.leaf, -0.22), p, q, floor + z0, floor + z1, 0.065)
  }
  if (leaves === 2) s.pane(dim, m - 0.015, m + 0.015, floor + 0.03, floor + high, 0.07)
  // The step it is reached by, down to the ground in treads.
  if (!o.step) return
  const rises = Math.max(1, Math.round((floor - ground) / 0.17))
  for (let k = 0; k < rises; k++) s.block(o.step, l - 0.45 - 0.1 * k, r + 0.45 + 0.1 * k, ground - 0.2, floor - ((floor - ground) * k) / rises, 1.15 + 0.3 * k)
}
/** A garage door: sections and panels, or boards and strap hinges, or glass in a dark frame. */
export function garageDoor(s: Side, m: number, wide: number, ground: number, kind: Garage, leaf: string, frame: string) {
  const [l, r] = [m - wide / 2, m + wide / 2],
    z = ground + 0.02,
    high = 2.25
  s.pane(frame, l - 0.13, r + 0.13, z, z + high + 0.13, 0.035)
  s.pane(leaf, l, r, z, z + high, 0.05)
  s.pane(dim, l, r, z + high - 0.09, z + high, 0.06)
  const rows = kind === 'plain' ? 0 : 4,
    tall = high / 4
  const line = shaded(leaf, -0.2)
  for (let i = 1; i < 4; i++) s.pane(line, l, r, z + i * tall - 0.015, z + i * tall + 0.015, 0.06)
  const across = Math.max(2, Math.round(wide / (kind === 'glazed' ? 1.2 : 0.62)))
  const each = wide / across
  for (let k = 0; k < across; k++)
    for (let i = 0; i < rows; i++) {
      const [p, q] = [l + each * k + 0.07, l + each * (k + 1) - 0.07]
      const lit = kind === 'glazed' || (kind === 'carriage' && i === 3)
      if (lit) s.pane(glass, p, q, z + i * tall + 0.07, z + (i + 1) * tall - 0.07, 0.06)
      else if (kind === 'panel') s.pane(shaded(leaf, -0.07), p, q, z + i * tall + 0.08, z + (i + 1) * tall - 0.08, 0.06)
      else if (kind === 'carriage' && i === 0) s.pane(line, l + each * k - 0.012, l + each * k + 0.012, z, z + high * 0.75, 0.06)
    }
}
/** A small roof on two posts over a door, or an arch in front of it. */
function portico(s: Side, m: number, floor: number, ground: number, high: number, paint: { wall: string; trim: string; roof: string }, style: Style) {
  const [wide, deep] = [style.arch ? 1.35 : 1.5, 1.7]
  const [l, r] = [m - wide, m + wide]
  const top = Math.min(high - 0.25, floor + 2.75)
  s.block(shaded(paint.trim, -0.12), l, r, ground - 0.2, floor, deep)
  for (const at of [l + 0.16, r - 0.16]) {
    const post = (m0: number, m1: number, p0: number, p1: number, z0: number, z1: number, color: string) => {
      s.t.quad(color, s.at(m0, z0, p1), s.at(m1, z0, p1), s.at(m1, z1, p1), s.at(m0, z1, p1))
      s.t.quad(color, s.at(m0, z0, p0), s.at(m0, z0, p1), s.at(m0, z1, p1), s.at(m0, z1, p0))
      s.t.quad(color, s.at(m1, z0, p0), s.at(m1, z0, p1), s.at(m1, z1, p1), s.at(m1, z1, p0))
    }
    post(at - 0.12, at + 0.12, deep - 0.3, deep - 0.06, floor, top, style.arch ? paint.wall : paint.trim)
  }
  // Its beam, and a low roof falling away from the wall.
  s.block(style.arch ? paint.wall : paint.trim, l, r, top, top + 0.26, deep - 0.04)
  const [z0, z1] = [top + 0.24, Math.min(high + 0.1, top + 0.24 + deep * 0.36)]
  s.t.quad(paint.roof, s.at(l - 0.2, z0, deep + 0.22), s.at(r + 0.2, z0, deep + 0.22), s.at(r + 0.2, z1, 0), s.at(l - 0.2, z1, 0))
  s.t.quad(paint.trim, s.at(l - 0.2, z0 - 0.14, deep + 0.22), s.at(r + 0.2, z0 - 0.14, deep + 0.22), s.at(r + 0.2, z0, deep + 0.22), s.at(l - 0.2, z0, deep + 0.22))
  for (const at of [l - 0.2, r + 0.2]) s.t.quad(paint.wall, s.at(at, z0 - 0.14, deep + 0.22), s.at(at, z0, deep + 0.22), s.at(at, z1, 0), s.at(at, z0 - 0.14, 0))
}
/** A balcony: its slab, and a railing of posts, rails and bars, or of glass. */
export function balcony(s: Side, m: number, floor: number, wide: number, deep: number, paint: { slab: string; rail: string }, glazed = false) {
  const [l, r] = [m - wide / 2, m + wide / 2]
  s.block(paint.slab, l, r, floor - 0.2, floor, deep)
  s.t.quad(paint.slab, s.at(l, floor - 0.2, 0), s.at(r, floor - 0.2, 0), s.at(r, floor - 0.2, deep), s.at(l, floor - 0.2, deep))
  const p = deep - 0.06,
    top = floor + 1.05
  const rail = (a: V, b: V) => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const long = Math.hypot(dx, dy)
    const up = (q: V, z: number): V => [q[0], q[1], z]
    if (glazed) s.t.quad('#a9bcbc', up(a, floor + 0.08), up(b, floor + 0.08), up(b, top - 0.06), up(a, top - 0.06))
    for (const [z0, z1] of glazed ? [[top - 0.07, top]] : [[floor + 0.08, floor + 0.12], [top - 0.07, top]]) s.t.quad(paint.rail, up(a, z0), up(b, z0), up(b, z1), up(a, z1))
    const n = Math.max(1, Math.round(long / (glazed ? 1.2 : 0.16)))
    for (let i = 0; i <= n; i++) {
      const thick = (glazed || i % 8 === 0 ? 0.05 : 0.022) / long
      const at = (k: number): V => [a[0] + dx * k, a[1] + dy * k, 0]
      const [u, v] = [Math.max(0, i / n - thick / 2), Math.min(1, i / n + thick / 2)]
      s.t.quad(paint.rail, up(at(u), floor), up(at(v), floor), up(at(v), top), up(at(u), top))
    }
  }
  rail(s.at(l + 0.04, 0, p), s.at(r - 0.04, 0, p))
  rail(s.at(l + 0.04, 0, 0), s.at(l + 0.04, 0, p))
  rail(s.at(r - 0.04, 0, 0), s.at(r - 0.04, 0, p))
}

export type Fitting = {
  wall: string
  trim: string
  roof: string
  /** Where the driveway meets the house, in street metres: the garage door goes there. */
  drive?: XY
  /** True where another building stands against a wall at a point just outside it. */
  against?: (p: XY) => boolean
  /** Where the front walk meets the house: the front door stands there. */
  path?: XY
  /** The walls between two levels of its roof, which stand over the lower one. */
  upper?: Stretch[]
  /** True where every roof of the building was read off the lidar: a small roof over the door would be among them. */
  roofed?: boolean
  /** The height of the ground, and of the building's floor line, in the street model. */
  ground: number
}
/** The direction a compass bearing points in, in street metres. */
export function toward(b: SceneBuilding, bearing: number): XY {
  const [x, z] = local(b.ring[0])
  const turn = (bearing * Math.PI) / 180
  const [p, q] = [street(x, z), street(x + Math.sin(turn), z - Math.cos(turn))]
  return [q[0] - p[0], q[1] - p[1]]
}
/** One thing a photograph shows on the wall of a house. */
type Shown = {
  is: 'window' | 'door' | 'opening' | 'gate' | 'pipes' | 'panel' | 'round' | 'rail' | 'loggia'
  /** The middle of it on the map, in metres of the scene, and the way its wall looks, in degrees from north. */
  at: [x: number, z: number, way: number]
  /** Its foot over the ground, its width, and its height up to where an arch begins. */
  size: [foot: number, wide: number, high: number]
  arch?: number
  /** The rise of a pointed head. */
  point?: number
  leaves?: number
  rows?: number
  sash?: boolean
  /** As many of them side by side, with this between. */
  row?: [count: number, gap: number]
  frame?: string
  leaf?: string
  /** Stone, plaster or boards round it. */
  stone?: [wide: number, color: string]
  /** How far back it lies. */
  deep?: number
  /** A railing before it on a narrow shelf, `out` metres from the wall; a wide one is a balcony. */
  iron?: [out: number, wide: number, color: string]
  /** What shades it: tiles, or stripes of two tones. */
  hood?: 'tile' | [string, string]
  /** Steps up to it, and their tone. */
  steps?: string
  columns?: boolean
  bars?: boolean
}
type Hand = {
  /** Where the entrance is, and the ways its walls look that have no windows. */
  door?: XY
  blank?: number
  /** Its porch at the front is found by the rule and holds what is shown. */
  porch?: boolean
  show?: Shown[]
}
/**
 * The houses whose front a photograph of 2010 shows (Library and archive photographs ast-9411 to ast-9428 and torreta-01
 * and -02 in docs/pull-requests/atlas-fidelity-2/references.md, described wall by wall in
 * data/scene/looks-by-hand-2026.json), and a few whose entrance or blank wall the aerial of 2023 or the lidar of 2025
 * shows. Places along a wall are read off the photograph against the measured length of that wall, so they are right to
 * about half a metre. A wall that is listed holds only what is listed; the other walls of the house follow the rule.
 */
const wood = '#8a6a4c',
  chalk = '#f2f1ec'
export const hands: Record<string, Hand> = {
  // A low wall under a tile eave, cut by the stepped block of the entrance; a grille of clay pipes to its right.
  'city-772073': {
    show: [
      { is: 'window', at: [-130, -1364.7, 91], size: [1.3, 0.8, 1.4], rows: 3, frame: chalk },
      { is: 'window', at: [-130, -1368.4, 91], size: [1.25, 2.1, 1.5], leaves: 3, rows: 3, frame: chalk, stone: [0.12, '#dcdbd6'] },
      { is: 'window', at: [-129.3, -1372.8, 91], size: [1.4, 0.6, 1.4], rows: 3, frame: chalk },
      { is: 'window', at: [-129.3, -1374.3, 91], size: [1.2, 0.3, 1.3], frame: chalk },
      { is: 'door', at: [-129.3, -1375.6, 91], size: [0.57, 1.25, 2.35], leaf: '#eceae3', deep: 0.4, stone: [0.3, chalk], steps: '#e6e4dd' },
      { is: 'window', at: [-129.3, -1376.9, 91], size: [1.2, 0.3, 1.3], frame: chalk },
      { is: 'pipes', at: [-129.2, -1379.1, 91], size: [1.9, 1.15, 0.7], row: [5, 3] },
    ],
  },
  // Casements of tan wood without any trim, three arched openings of dark wood under a small tile hood, a carved double
  // door between two oval windows in the porch room of the angle.
  'city-742454': {
    show: [
      { is: 'window', at: [-145.9, -239.4, 277], size: [3.7, 1.15, 2.1], leaves: 2, rows: 4, frame: wood, iron: [0.45, 1.9, '#2f3331'] },
      { is: 'window', at: [-145.7, -245.2, 277], size: [3.95, 0.95, 1.2], arch: 0.47, leaves: 2, rows: 3, frame: wood },
      { is: 'window', at: [-144.2, -249, 277], size: [4, 0.95, 1.5], leaves: 2, rows: 4, frame: wood },
      { is: 'window', at: [-143.9, -251.4, 277], size: [3.7, 1.1, 2], leaves: 2, rows: 4, frame: wood, iron: [0.45, 1.8, '#2f3331'] },
      { is: 'window', at: [-146, -238.4, 277], size: [0.75, 0.9, 2], leaves: 2, rows: 5, frame: wood },
      { is: 'window', at: [-145.8, -240.7, 277], size: [0.75, 0.9, 2], leaves: 2, rows: 5, frame: wood },
      { is: 'window', at: [-145, -243.6, 277], size: [0.25, 1.15, 1.8], arch: 0.58, leaves: 2, rows: 3, frame: '#5e3f2d' },
      { is: 'window', at: [-144.7, -245.7, 277], size: [0.25, 1.15, 1.8], arch: 0.58, leaves: 2, rows: 3, frame: '#5e3f2d', hood: 'tile' },
      { is: 'window', at: [-144.4, -247.8, 277], size: [0.25, 1.15, 1.8], arch: 0.58, leaves: 2, rows: 3, frame: '#5e3f2d' },
      { is: 'window', at: [-144, -251, 277], size: [0.75, 0.9, 2], leaves: 2, rows: 5, frame: wood },
      { is: 'round', at: [-146.15, -236.05, 277], size: [1.35, 0.5, 0.75], frame: '#4d4a44' },
      { is: 'door', at: [-146.3, -234.8, 277], size: [0.3, 1.65, 2.25], leaves: 2, leaf: '#5e3f2d', frame: '#4c3325', deep: 0.2, steps: '#a8705a' },
      { is: 'round', at: [-146.45, -233.55, 277], size: [1.35, 0.5, 0.75], frame: '#4d4a44' },
      { is: 'window', at: [-140, -229.8, 277], size: [4.2, 0.95, 1.5], leaves: 2, rows: 4, frame: wood },
      { is: 'window', at: [-140, -227.6, 277], size: [4.2, 0.95, 1.5], leaves: 2, rows: 4, frame: wood },
    ],
  },
  // A gable with a pattern of round tiles over three glazed doors, one wide window, and a square tower with the entrance
  // in its foot, in a broad ring of gray cast stone.
  'city-232470': {
    show: [
      { is: 'window', at: [97.5, -875.4, 103], size: [1, 0.6, 1.4], rows: 2, frame: '#8e908c' },
      { is: 'window', at: [99.1, -878.1, 103], size: [1, 0.6, 1.4], rows: 2, frame: '#8e908c' },
      { is: 'window', at: [99.8, -881, 103], size: [0.26, 1.15, 2.1], leaves: 2, frame: '#8e908c', deep: 0.3 },
      { is: 'window', at: [100.15, -882.5, 103], size: [0.26, 1.15, 2.1], leaves: 2, frame: '#8e908c', deep: 0.3 },
      { is: 'window', at: [100.5, -884, 103], size: [0.26, 0.95, 2.1], leaves: 1, frame: '#b08f6a', deep: 0.3 },
      { is: 'pipes', at: [99.9, -881.4, 103], size: [2.95, 1.4, 0.34], row: [6, 2] },
      { is: 'window', at: [101.4, -886.6, 103], size: [1.05, 1.75, 1.2], leaves: 3, frame: '#8e908c' },
      { is: 'door', at: [103.1, -894.8, 103], size: [0.26, 1.15, 1.7], arch: 0.57, leaf: '#5a3b2a', stone: [0.5, '#b0aea6'], deep: 0.35, steps: '#c9c4b8' },
      { is: 'pipes', at: [103.1, -894.8, 103], size: [4.35, 0.95, 0.5], row: [3, 2] },
    ],
  },
  // A covered balcony of white wood at the north end, an iron one farther south, and a taller part in small panes.
  'city-772038': {
    show: [
      { is: 'window', at: [45.8, -628.3, 289], size: [3.6, 1.1, 2.1], leaves: 2, rows: 4, frame: chalk, iron: [1.05, 2.9, chalk], columns: true },
      { is: 'window', at: [45.8, -628.3, 289], size: [0.95, 1.2, 1.5], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [42.9, -624.4, 289], size: [0.95, 1.2, 1.5], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [41.8, -621.2, 289], size: [0.95, 1.2, 1.5], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [40.6, -617.8, 289], size: [3.7, 1.1, 2.05], leaves: 2, rows: 4, frame: chalk, iron: [0.5, 1.8, '#2f3331'] },
      { is: 'window', at: [40.6, -617.8, 289], size: [0.95, 1.2, 1.5], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [39.1, -613.5, 289], size: [0.95, 1.2, 1.5], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [39.1, -613.5, 289], size: [4, 1.2, 1.4], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [39.1, -613.5, 289], size: [7, 1.2, 1.4], leaves: 2, rows: 4, frame: chalk },
    ],
  },
  // Two pairs of round-arched windows over a pair of tall ones, a small porch by the tower; in the tower three lancets
  // under a tall pointed arch, and an open belvedere of three arches to a face.
  'city-410653': {
    show: [
      { is: 'window', at: [63.2, -1413.5, 50], size: [4.3, 0.62, 1.1], arch: 0.31, rows: 3, leaves: 2, row: [2, 0.2], frame: chalk, stone: [0.09, chalk] },
      { is: 'window', at: [61.8, -1415.2, 50], size: [4.3, 0.62, 1.1], arch: 0.31, rows: 3, leaves: 2, row: [2, 0.2], frame: chalk, stone: [0.09, chalk] },
      { is: 'window', at: [62.6, -1414.2, 50], size: [0.85, 0.95, 1.9], arch: 0.16, rows: 5, leaves: 2, row: [2, 0.24], frame: chalk, stone: [0.11, chalk] },
      { is: 'window', at: [62.1, -1416.7, 50], size: [4.8, 0.5, 0.75], arch: 0.25, rows: 2, frame: chalk, stone: [0.08, chalk] },
      { is: 'window', at: [61.1, -1417.6, 50], size: [4.8, 0.5, 0.75], arch: 0.25, rows: 2, frame: chalk, stone: [0.08, chalk] },
      { is: 'door', at: [61.7, -1417.7, 50], size: [0.6, 1.3, 1.75], arch: 0.6, leaf: '#4a3022', stone: [0.16, chalk], deep: 1.1, steps: '#c9b79c' },
      { is: 'window', at: [59.65, -1421.1, 50], size: [1.45, 0.6, 1.75], point: 0.62, rows: 4, row: [3, 0.16], frame: chalk, stone: [0.1, chalk] },
      { is: 'panel', at: [59.65, -1421.1, 50], size: [3.7, 2.9, 0], point: 1.9, stone: [0.2, chalk], leaf: chalk },
      { is: 'panel', at: [59.65, -1421.1, 50], size: [6.35, 0.6, 0.85], leaf: chalk },
      { is: 'window', at: [59.65, -1421.1, 50], size: [8.85, 0.72, 0.95], arch: 0.36, row: [3, 0.24], frame: chalk, bars: true },
      { is: 'panel', at: [59.65, -1421.1, 50], size: [8.25, 3.7, 0.3], leaf: chalk },
      { is: 'window', at: [56.8, -1421.25, 320], size: [1.45, 0.6, 1.75], point: 0.62, rows: 4, row: [2, 0.16], frame: chalk, stone: [0.1, chalk] },
      { is: 'panel', at: [56.8, -1421.25, 320], size: [4.1, 2.3, 0.35], leaf: chalk },
      { is: 'window', at: [57.6, -1421.9, 320], size: [5.7, 0.5, 0.9], rows: 3, leaves: 3, frame: '#3b3d3c' },
      { is: 'window', at: [56, -1420.6, 320], size: [5.7, 0.5, 0.9], rows: 3, leaves: 3, frame: '#3b3d3c' },
      { is: 'window', at: [56.8, -1421.25, 320], size: [8.85, 0.72, 0.95], arch: 0.36, row: [3, 0.24], frame: chalk, bars: true },
      { is: 'panel', at: [56.8, -1421.25, 320], size: [8.25, 3.9, 0.3], leaf: chalk },
    ],
  },
  // A green door in the tall gable, green shutters on the balcony over it, two wide windows under striped awnings.
  'city-152313': {
    show: [
      { is: 'door', at: [-93.3, -1193.6, 252], size: [0.56, 0.95, 2.1], leaf: '#3a6350', frame: '#2f4a3c', deep: 0.2, steps: '#4d7a63', hood: ['#e6e7e2', '#59635f'] },
      { is: 'window', at: [-93.3, -1193.6, 252], size: [3.6, 0.95, 1.95], leaves: 2, frame: '#2f4a3c', iron: [0.4, 1.35, '#3a6350'] },
      { is: 'window', at: [-92.8, -1191.7, 260], size: [4.4, 0.34, 0.95], frame: '#2f4a3c' },
      { is: 'window', at: [-92.35, -1189.8, 254], size: [1.05, 1.2, 1.3], leaves: 2, frame: '#2f4a3c', hood: ['#e6e7e2', '#59635f'] },
      { is: 'window', at: [-91.7, -1187.3, 257], size: [1.05, 1.7, 1.3], leaves: 2, frame: '#2f4a3c', hood: ['#e6e7e2', '#59635f'] },
      { is: 'pipes', at: [-91.7, -1187.3, 257], size: [3.75, 0.75, 0.2], row: [3, 1] },
    ],
  },
  // A rounded corner under a gable with the arched red door in its foot; a balcony let into the wing beside it, and a
  // garden room with one great arch and a terrace on its roof.
  'city-378187': {
    show: [
      { is: 'round', at: [36.45, -383.1, 180], size: [5.1, 0.75, 0.75], frame: chalk },
      { is: 'window', at: [36.45, -383.1, 180], size: [2, 0.7, 1], arch: 0.35, rows: 3, leaves: 2, frame: chalk },
      { is: 'door', at: [38.2, -384.5, 125], size: [0.44, 1.35, 1.6], arch: 0.67, leaf: '#6e2a2c', stone: [0.38, chalk], deep: 0.3, steps: '#d8d2c4' },
      { is: 'window', at: [38.2, -384.5, 125], size: [4.1, 0.75, 1], arch: 0.37, rows: 3, leaves: 2, frame: chalk },
      { is: 'window', at: [40.1, -386.5, 150], size: [1.25, 1, 1.25], rows: 5, leaves: 3, frame: chalk },
      { is: 'window', at: [41.9, -387.6, 150], size: [0.95, 0.62, 1.6], rows: 5, row: [3, 0.14], frame: chalk },
      { is: 'window', at: [44.4, -389.1, 150], size: [0.95, 0.8, 1.6], rows: 5, leaves: 2, frame: chalk },
      { is: 'loggia', at: [42.3, -387.8, 150], size: [3.45, 3.7, 2.35], leaf: '#3a2c26', deep: 1.3, iron: [0, 3.7, '#2f3331'] },
      { is: 'opening', at: [46.85, -390.5, 150], size: [0.5, 1.55, 1], arch: 0.77, deep: 1.8 },
      { is: 'rail', at: [46.9, -390.5, 150], size: [3.45, 2.2, 0.9], frame: '#2f3331' },
      { is: 'rail', at: [46.5, -394.2, 60], size: [3.45, 3.7, 0.9], frame: '#2f3331' },
    ],
  },
  // A porch the length of the main block; black French doors and a black double door behind it, two black garage doors.
  'city-265144': {
    porch: true,
    show: [
      { is: 'window', at: [-200.2, -1152.1, 170], size: [0.6, 1.2, 2.15], leaves: 2, rows: 5, frame: '#26282a' },
      { is: 'window', at: [-198.6, -1152.4, 170], size: [0.6, 1.2, 2.15], leaves: 2, rows: 5, frame: '#26282a' },
      { is: 'window', at: [-197, -1152.7, 170], size: [0.6, 1.2, 2.15], leaves: 2, rows: 5, frame: '#26282a' },
      { is: 'door', at: [-194.6, -1153.1, 170], size: [0.6, 1.7, 2.2], leaves: 2, leaf: '#2b2b2b', frame: '#26282a' },
      { is: 'window', at: [-201.1, -1151.9, 169], size: [4.05, 1, 1.55], leaves: 2, rows: 4, frame: '#26282a' },
      { is: 'window', at: [-196.6, -1152.8, 169], size: [4.6, 0.5, 0.9], rows: 3, frame: '#26282a' },
      { is: 'window', at: [-195.3, -1153.1, 169], size: [4.05, 1, 1.55], leaves: 2, rows: 4, frame: '#26282a' },
      { is: 'door', at: [-194, -1153.3, 169], size: [3.85, 0.95, 2.05], leaf: '#2b2b2b', frame: '#26282a', iron: [0.45, 1.9, '#26282a'] },
      { is: 'window', at: [-192.7, -1153.6, 169], size: [4.05, 1, 1.55], leaves: 2, rows: 4, frame: '#26282a' },
      { is: 'gate', at: [-191.8, -1159.8, 170], size: [0, 2.3, 2.15], leaf: '#2b2b2b' },
      { is: 'gate', at: [-188.8, -1160.3, 170], size: [0, 2.3, 2.15], leaf: '#2b2b2b' },
      { is: 'window', at: [-191.8, -1159.8, 170], size: [4.3, 0.8, 1.2], rows: 3, leaves: 2, frame: '#26282a' },
      { is: 'window', at: [-189, -1160.3, 170], size: [4.3, 0.8, 1.2], rows: 3, leaves: 2, frame: '#26282a' },
    ],
  },
  // A rounded stair bay with small pointed windows that step up it and a pointed doorway in its foot; to its right a
  // balcony the width of the room on four brown brackets.
  'city-772045': {
    show: [
      { is: 'window', at: [-38.2, -837.2, 91], size: [2.9, 0.42, 0.9], point: 0.42, frame: chalk, stone: [0.1, chalk] },
      { is: 'window', at: [-38.8, -835.9, 117], size: [4.2, 0.42, 0.9], point: 0.42, frame: chalk, stone: [0.1, chalk] },
      { is: 'door', at: [-38.8, -835.9, 117], size: [0.4, 0.72, 1.7], point: 0.5, leaf: '#5a4030', stone: [0.08, chalk], steps: '#c9c4b8' },
      { is: 'window', at: [-39.6, -839.2, 46], size: [3.65, 1.6, 2.05], leaves: 3, rows: 4, frame: chalk, iron: [1.1, 3.8, '#2f3331'] },
      { is: 'window', at: [-39.6, -839.2, 46], size: [0.9, 1.7, 1.4], leaves: 4, rows: 2, frame: chalk },
    ],
  },
  // A tall frontispiece of cast stone round red-brown double doors; a French door on an iron balconet between narrow
  // cast panels over a double window.
  'city-116179': {
    show: [
      { is: 'window', at: [-371.95, -410.1, 96], size: [1, 0.8, 1.4], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [-371.75, -411.9, 96], size: [1, 0.9, 1.4], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [-371.5, -413.8, 96], size: [1, 0.5, 1.4], rows: 4, frame: chalk },
      { is: 'window', at: [-370.8, -417.25, 96], size: [1, 1.3, 1.6], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [-370.8, -417.25, 96], size: [3.75, 1.05, 1.95], leaves: 2, rows: 4, frame: chalk, stone: [0.26, '#ddd5c2'], iron: [0.45, 1.75, '#2f3331'] },
      { is: 'window', at: [-370.5, -420.2, 96], size: [1, 1.3, 1.6], leaves: 2, rows: 4, frame: chalk },
      { is: 'door', at: [-369.9, -425.2, 96], size: [0.45, 1.2, 2.15], leaves: 2, leaf: '#7a4334', deep: 0.3, stone: [0.26, '#ddd5c2'], steps: '#c9c4b8' },
      { is: 'panel', at: [-369.9, -425.2, 96], size: [2.86, 1.72, 1.35], arch: 0.6, leaf: '#ddd5c2' },
      { is: 'window', at: [-372.7, -427.2, 96], size: [1.2, 0.8, 1.35], leaves: 2, rows: 4, frame: chalk },
      { is: 'window', at: [-372.6, -428.8, 96], size: [1.3, 0.55, 1], rows: 3, frame: chalk },
    ],
  },
  // Three bays between two tall pilasters, eight panes over eight, a painted frieze under the eave, the door in a deep
  // white frame up brick steps; wings of glazed doors with a band of windows over them.
  'city-138538': {
    show: [
      { is: 'window', at: [-37.4, -885, 210], size: [4.05, 1, 1.5], rows: 4, leaves: 3, frame: chalk },
      { is: 'window', at: [-34.45, -883.3, 210], size: [4.05, 1, 1.5], rows: 4, leaves: 3, frame: chalk },
      { is: 'window', at: [-31.5, -881.6, 210], size: [4.05, 1, 1.5], rows: 4, leaves: 3, frame: chalk },
      { is: 'window', at: [-37.4, -885, 210], size: [0.95, 1, 1.75], rows: 4, leaves: 3, frame: chalk, stone: [0.3, chalk] },
      { is: 'window', at: [-31.5, -881.6, 210], size: [0.95, 1, 1.75], rows: 4, leaves: 3, frame: chalk, stone: [0.3, chalk] },
      { is: 'door', at: [-34.45, -883.3, 210], size: [0.42, 1.15, 2.25], leaf: '#4a2f22', deep: 0.35, stone: [0.42, chalk], steps: '#a8705a' },
      { is: 'panel', at: [-34.45, -883.3, 210], size: [5.72, 11.2, 0.72], leaf: '#8c7450' },
      { is: 'panel', at: [-39.15, -886, 210], size: [0.25, 0.6, 5.45], leaf: chalk },
      { is: 'panel', at: [-29.75, -880.6, 210], size: [0.25, 0.6, 5.45], leaf: chalk },
      { is: 'window', at: [-39.6, -888.9, 210], size: [0.5, 1.7, 2.1], leaves: 3, rows: 4, frame: chalk },
      { is: 'window', at: [-39.6, -888.9, 210], size: [3.9, 1.7, 1.2], leaves: 3, rows: 3, frame: chalk },
      { is: 'window', at: [-27, -881.65, 210], size: [0.5, 1.7, 2.1], leaves: 3, rows: 4, frame: chalk },
      { is: 'window', at: [-27, -881.65, 210], size: [3.9, 1.7, 1.2], leaves: 3, rows: 3, frame: chalk },
    ],
  },
  // A round tower with a white pointed door in a ring of rough rock under three pointed windows, and a smaller round
  // porch of open arches ringed with the same rock.
  'city-237496': {
    show: [
      { is: 'door', at: [-280.9, -408.55, 95], size: [0.4, 1.05, 1.6], point: 0.7, leaf: '#eceae3', stone: [0.42, '#908877'], deep: 0.2, steps: '#97705f' },
      { is: 'window', at: [-281, -407.5, 95], size: [4.1, 0.6, 1], point: 0.5, leaves: 2, rows: 3, frame: chalk },
      { is: 'window', at: [-280.9, -408.4, 95], size: [4.1, 0.6, 1], point: 0.5, leaves: 2, rows: 3, frame: chalk },
      { is: 'window', at: [-280.85, -409.3, 95], size: [4.1, 0.6, 1], point: 0.5, leaves: 2, rows: 3, frame: chalk },
      { is: 'window', at: [-274.3, -411.2, 95], size: [4.2, 1, 1.6], sash: true, frame: chalk },
      { is: 'window', at: [-274, -414.4, 95], size: [4.2, 1, 1.6], sash: true, frame: chalk },
      { is: 'window', at: [-274.3, -411.2, 95], size: [1.1, 0.8, 1.3], sash: true, frame: chalk },
      { is: 'opening', at: [-274.1, -414, 95], size: [0.3, 1.5, 1.1], arch: 0.75, deep: 1.4, stone: [0.4, '#908877'] },
      { is: 'opening', at: [-282.25, -399.2, 95], size: [0.3, 1.6, 1.1], arch: 0.8, deep: 1.7, stone: [0.4, '#908877'] },
      { is: 'opening', at: [-285, -397, 185], size: [0.3, 1.6, 1.1], arch: 0.8, deep: 1.6, stone: [0.4, '#908877'] },
    ],
  },
  // A recessed entrance under a round arch with a white column at each side; pairs of windows in white surrounds.
  'city-279071': {
    show: [
      { is: 'window', at: [85.85, -419.6, 252], size: [1.15, 1.9, 1.45], leaves: 2, rows: 3, arch: 0.28, frame: chalk, stone: [0.24, chalk] },
      { is: 'door', at: [87.2, -415.35, 252], size: [0.45, 1.9, 1.95], arch: 0.92, leaf: '#33291f', deep: 1, steps: '#97705f', columns: true },
      { is: 'window', at: [88.2, -412.3, 252], size: [1.15, 1.9, 1.55], leaves: 2, rows: 3, frame: chalk, stone: [0.24, chalk] },
      { is: 'window', at: [90.5, -407.5, 252], size: [1.15, 1.8, 1.4], leaves: 2, rows: 3, frame: chalk, stone: [0.1, chalk] },
    ],
  },
  // Entrances the aerial or the lidar shows, and a gable seen to be blank.
  'city-412919': { door: [-331, 344] },
  'city-222682': { door: [-266, 300] },
  'city-127663': { door: [-127, -1434] },
  'city-318549': { blank: 180 },
}
/** A rectangle on a wall that something stands in: along it, then up it. */
type Box = [m0: number, m1: number, z0: number, z1: number]
/** A stretch of a wall under one roof line. */
type Room = { m0: number; m1: number; low: number; high: number }
type Wall = { i: number; s: Side; rooms: Room[]; facing: number; ahead: number; taken: Box[]; deep?: number }
type Counts = { windows: number; doors: number; garages: number; balconies: number }
const fabric = ['#dcd8cc', '#cfcfc8', '#c2bcab', '#e6e3da'],
  concrete = '#cbc5b8',
  paving = '#bdb6a8',
  brickwork = '#97705f',
  iron = '#2f3331'

/** The stretches that make one flat wall, joined: a gable comes as two halves, and a long eave in as many pieces as there are planes over it. */
function joined(list: Stretch[]) {
  const all = list.map((w) => ({ a: w.a, b: w.b, parts: [w] }))
  const meets = (p: (typeof all)[number], q: (typeof all)[number]) => {
    if (Math.hypot(p.b[0] - q.a[0], p.b[1] - q.a[1]) > 0.07) return false
    const long = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) || 1,
      more = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1
    const [ux, uy] = [(p.b[0] - p.a[0]) / long, (p.b[1] - p.a[1]) / long]
    return (ux * (q.b[0] - q.a[0]) + uy * (q.b[1] - q.a[1])) / more > 0.995 && Math.abs(ux * (q.b[1] - p.a[1]) - uy * (q.b[0] - p.a[0])) < 0.08
  }
  for (let i = 0; i < all.length; i++)
    for (let k = 0; k < all.length; k++) {
      if (k === i || !meets(all[i], all[k])) continue
      all[i] = { a: all[i].a, b: all[k].b, parts: [...all[i].parts, ...all[k].parts] }
      all.splice(k, 1)
      if (k < i) i--
      k = -1
    }
  return all
}

/**
 * Fits out a house, or the shed or the garage beside one. Its front is composed as a builder of its year would have
 * done it: the garage where the drive comes in, the entrance as the middle of attention, one large window beside it, and
 * the rest lined up from storey to storey. Its flanks are quiet, and its back opens on the garden.
 */
function dwelling(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting): Counts {
  const look = b.look ?? {},
    base = styleOf(b),
    roll = dice(b.id)
  const pick = <V_,>(list: V_[], salt: number) => list[Math.floor(roll(salt) * list.length)]
  const style = refitted(base, roll(30))
  const use = look.use ?? 'house'
  const shed = b.area < 45 || use === 'outbuilding' || use === 'garage'
  const counts: Counts = { windows: 0, doors: 0, garages: 0, balconies: 0 }
  let drawn: Part | undefined
  for (const p of t.model) if (p.name === 'Building • ' + b.id) drawn = p
  const cuts = new Openings(drawn, f.wall)
  const finish: Record<string, Finish> = { ...(look.made ? { [f.wall]: look.made } : {}) }
  t.part.finish = finish

  const lines = joined(stretches)
  const wallOf = (a: XY, to: XY, parts: Stretch[], i: number): Wall => {
    let s = new Side(t, a, to)
    // Laid out on the line of the record, and drawn on the wall as it stands.
    const off = cuts.off(s) ?? 0
    if (Math.abs(off) > 0.004) s = new Side(t, [a[0] + s.out[0] * off, a[1] + s.out[1] * off], [to[0] + s.out[0] * off, to[1] + s.out[1] * off])
    const u: XY = [(to[0] - a[0]) / s.long, (to[1] - a[1]) / s.long]
    const on = (p: XY) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]
    return { i, s, rooms: parts.map((w) => ({ m0: on(w.a), m1: on(w.b), low: w.low, high: w.high })), facing: 0, ahead: 0, taken: [] }
  }
  const walls = lines.filter((w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.9 && w.parts.some((p) => p.high - p.low > 1.9)).map((w, i) => wallOf(w.a, w.b, w.parts, i))
  if (!walls.length) return counts
  const over_ = joined(f.upper ?? []).map((w, i) => wallOf(w.a, w.b, w.parts, 100 + i))
  // Where nothing says which way its street lies, its longest wall is its front.
  const front: XY = look.front !== undefined ? toward(b, look.front) : walls.reduce((p, q) => (q.s.long > p.s.long ? q : p)).s.out
  const across = (p: XY | V) => p[0] * -front[1] + p[1] * front[0]
  for (const w of [...walls, ...over_]) {
    w.facing = w.s.out[0] * front[0] + w.s.out[1] * front[1]
    const mid = w.s.at(w.s.long / 2, 0, 0.6)
    w.ahead = mid[0] * front[0] + mid[1] * front[1]
  }

  // Its height gives the storeys, and what a house of its age has left over raises its floor above the flood.
  const heights = walls.flatMap((w) => w.rooms.filter((r) => r.m1 - r.m0 > 1.6).map((r) => r.high))
  const height = Math.max(2.3, (heights.length ? Math.max(...heights) : Math.max(...walls.flatMap((w) => w.rooms.map((r) => r.high)))) - f.ground)
  const storeys = shed ? 1 : Math.max(height > 5.7 ? 2 : 1, Math.min(look.storeys ?? b.storeys, Math.max(1, Math.floor((height + 0.5) / 2.65))))
  // Its lowest long wall must still have room for a door above that floor.
  const least_ = Math.min(...walls.flatMap((w) => w.rooms.filter((r) => r.m1 - r.m0 > 2.4 && r.high - f.ground > 2.3).map((r) => r.high - f.ground)))
  const rise = shed ? 0.06 : Math.max(0.12, Math.min(Math.max(style.rise, Math.min(style.most, height - storeys * style.tall)), least_ - 2.45))
  const each = Math.max(2.45, Math.min(4, (height - rise) / storeys))
  const floor = f.ground + rise
  const frame = look.trim && style.border > 0.08 && roll(1) < 0.6 ? look.trim : pick(style.frame, 1)
  const trim = f.trim,
    // A band or a corner stone is of the wall's own plaster, or white: never the black of a fascia board.
    pale = Number.parseInt(trim.slice(1, 3), 16) > 150 ? trim : shaded(f.wall, 0.1),
    leaf = pick(style.doors, 11)

  /** How high the wall stands over a stretch, or nothing where it is not one wall there. */
  const top = (w: Wall, m0: number, m1: number) => {
    let least = Infinity,
      wide = 0
    for (const r of w.rooms) {
      const lap = Math.min(m1, r.m1) - Math.max(m0, r.m0)
      if (lap < 0.02) continue
      wide += lap
      least = Math.min(least, r.high)
    }
    return wide > m1 - m0 - 0.1 ? least : -Infinity
  }
  const foot = (w: Wall, m0: number, m1: number) => w.rooms.reduce((n, r) => (Math.min(m1, r.m1) - Math.max(m0, r.m0) > 0.02 ? Math.max(n, r.low) : n), -Infinity)
  const blocked = (w: Wall, m: number) => {
    if (!f.against) return false
    const p = w.s.at(m, 0, 0.9)
    return f.against([p[0], p[1]])
  }
  const free = (w: Wall, m0: number, m1: number, z0: number, z1: number, edge = 0.24) =>
    m0 > edge && m1 < w.s.long - edge && z1 < top(w, m0, m1) - 0.16 && z0 > foot(w, m0, m1) - 0.02 && !w.taken.some(([p, q, y, z]) => m0 < q + 0.12 && m1 > p - 0.12 && z0 < z + 0.05 && z1 > y - 0.05) && !blocked(w, m0) && !blocked(w, (m0 + m1) / 2) && !blocked(w, m1)
  /** The stretches of a wall that are open between two heights. */
  const lanes = (w: Wall, z0: number, z1: number, gap = 0.3): [number, number][] => {
    let out: [number, number][] = [[0.3, w.s.long - 0.3]]
    const without = (p: number, q: number) => (out = out.flatMap(([a, z]): [number, number][] => (q <= a || p >= z ? [[a, z]] : [[a, p], [q, z]])))
    for (const [p, q, y, z] of w.taken) if (y < z1 && z > z0) without(p - gap, q + gap)
    for (const r of w.rooms) if (r.high - 0.2 < z1 || r.low > z0) without(r.m0 - 0.1, r.m1 + 0.1)
    return out.filter(([a, z]) => z - a > 0.7)
  }

  /** The garage doors, where they stand back in their walls. */
  const gates: [XY, XY][] = []
  /** Whether there is room behind a stretch of wall for a porch or a recess: no other wall and no garage door stands in it. */
  const hollow = (w: Wall, l: number, r: number, deep: number, but: (Wall | undefined)[] = []) => {
    const ring = ([[l, -0.03], [l, -deep], [r, -deep], [r, -0.03]] as XY[]).map(([m, d]) => flat(w.s.at(m, 0, d)))
    const others = [...walls.filter((o) => o !== w && !but.includes(o)).map((o): [XY, XY] => [flat(o.s.at(0, 0)), flat(o.s.at(o.s.long, 0))]), ...gates]
    return !others.some(([a, z]) => ring.some((p, k) => k > 0 && crosses(ring[k - 1], p, a, z)))
  }

  /** What is seen through a window: how dark the room is, the sky in the glass, and what hangs behind it. */
  const seenThrough = (key: number, step: number, plainly = false): Pick<Glazing, 'tone' | 'sky' | 'drapes' | 'blind'> => {
    const [a, c, h] = [roll(key, step), roll(key + 1, step), roll(key + 2, step)]
    const cloth = pick(fabric, 14)
    return {
      tone: a < 0.4 ? panes.dark : a < 0.78 ? panes.room : panes.deep,
      ...(c < (plainly ? 0.2 : 0.5) ? { sky: 0.3 + c * 0.5 } : {}),
      ...(h < 0.2 ? { drapes: cloth } : h < 0.42 ? { blind: [cloth, 0.25 + (h - 0.2) * 1.8] as [string, number] } : h > 0.96 ? { blind: [cloth, 0.97] as [string, number] } : {}),
    }
  }
  type Want = { wide: number; high: number; g: Glazing; /** No sill, as under a door. */ bare?: boolean; shutter?: string; cased?: boolean; deep?: number; edge?: number; /** Set on the wall's face and not back in it. */ flush?: boolean }
  /** Sets a window in a wall, its foot at `z`: back in an opening where the wall can be cut, else on its face. */
  const put = (w: Wall, m: number, z: number, o: Want) => {
    const rise = o.g.arch ?? 0,
      [l, r, head] = [m - o.wide / 2, m + o.wide / 2, z + o.high]
    const beside = o.shutter ? o.wide * 0.3 + 0.06 : o.cased ? 0.1 : 0
    if (o.wide < 0.35 || o.high < 0.4 || !free(w, l - beside, r + beside, z, head + rise, o.edge)) return false
    // A window with boards round it stands nearly flush with the wall, as does a plain one on a flank: only the shade of
    // its head tells that it lies back. The others are let into the wall.
    const boards = o.cased && !rise && style.cased![2] < 0.05
    const cut = !boards && !o.flush && cuts.cut(w.s, l, r, z, head, rise)
    const d = cut ? -(o.deep ?? style.deep) : boards ? 0.045 : 0.025
    if (boards) w.s.pane(style.cased![1] ?? pale, l - style.cased![0], r + style.cased![0], z, head + style.cased![0], 0.03)
    pane(w.s, m, z, o.wide, o.high, d, o.g)
    const sill = o.bare || !style.ledge ? undefined : { color: style.sills ?? (Number.parseInt(frame.slice(1, 3), 16) > 150 ? shaded(frame, -0.06) : shaded(f.wall, 0.1)), out: 0.07, high: 0.1, past: o.cased ? 0.12 : 0.08 }
    if (cut) reveal(w.s, m, z, o.wide, o.high, d, o.cased ? pale : f.wall, sill)
    else {
      // The head and one side of the frame throw their shade on the glass.
      if (!rise && o.high > 0.7) w.s.pane(dim, l + o.g.border, r - o.g.border, head - o.g.border - 0.09, head - o.g.border, d + 0.038)
      if (sill) ledge(w.s, l, r, z, 0, sill.color, 0.12, 0.1, 0.1)
    }
    if (o.cased && !boards) casing(w.s, l, r, z, head, style.cased![0], style.cased![1] ?? pale, style.cased![2], rise)
    if (o.shutter) for (const [p, q] of [[l - 0.03 - o.wide * 0.3, l - 0.03], [r + 0.03, r + 0.03 + o.wide * 0.3]]) w.s.pane(o.shutter, p, q, z - 0.02, head + 0.02, 0.05)
    w.taken.push([l - beside, r + beside, z, head + rise])
    counts.windows++
    return true
  }

  const hand = hands[b.id]
  /** The walls that hold what a photograph shows, and nothing else. */
  const own = new Set<Wall>()
  /** The walls inside porches, for what stands in them. */
  const within: Wall[] = []
  // ------------------------------------------------------------------ what a photograph shows
  const facing = (w: Wall, way: number) => {
    const to = toward(b, way)
    return w.s.out[0] * to[0] + w.s.out[1] * to[1]
  }
  /** The wall a thing in a photograph stands on: the nearest that looks its way and is as high as it is. */
  const holder = (o: Shown) => {
    const p = street(o.at[0], o.at[1]) as XY
    const [z0, z1] = [f.ground + o.size[0], f.ground + o.size[0] + (o.is === 'rail' ? -0.4 : o.size[2] + (o.arch ?? o.point ?? 0))]
    const wide = o.row && o.is !== 'pipes' ? o.row[0] * o.size[1] + (o.row[0] - 1) * o.row[1] : o.size[1]
    return [...within, ...walls, ...over_]
      .filter((w) => facing(w, o.at[2]) > 0.8 && w.s.long > wide * 0.9)
      .map((w) => {
        const on = along(w.s, p).on
        const m = Math.max(wide / 2 + 0.06, Math.min(w.s.long - wide / 2 - 0.06, on))
        const at = w.s.at(m, 0)
        return { w, m, far: Math.hypot(at[0] - p[0], at[1] - p[1]) }
      })
      .filter(({ w, m, far }) => far < 2.6 && top(w, Math.max(0, m - wide / 2), Math.min(w.s.long, m + wide / 2)) > z1 + 0.04 && foot(w, m - 0.1, m + 0.1) < z0 + 0.3)
      .sort((x, y) => x.far - y.far)[0]
  }
  const show = (o: Shown) => {
    const found = holder(o)
    if (!found) return
    const { w, m } = found,
      s = w.s
    const [foot_, wide, high] = o.size,
      z = f.ground + foot_,
      head = z + high
    const tone = o.frame ?? frame,
      rise = o.arch ?? 0
    const n = o.row && o.is !== 'pipes' ? o.row[0] : 1
    if (o.is === 'pipes') {
      const [across, up] = o.row!
      const each_ = o.size[1] / across,
        tall = high / up
      for (let i = 0; i < across; i++) for (let k = 0; k < up; k++) disc(s, panes.deep, m + each_ * (i + 0.5 - across / 2), z + tall * (k + 0.5), each_ * 0.34, tall * 0.36, 0.014)
    } else if (o.is === 'round') {
      disc(s, tone, m, z + high / 2, wide / 2 + 0.07, high / 2 + 0.07, 0.03)
      disc(s, panes.dark, m, z + high / 2, wide / 2, high / 2, 0.045)
      s.pane(tone, m - 0.025, m + 0.025, z, head, 0.06)
      counts.windows++
    } else if (o.is === 'rail') {
      railing(s, [m - wide / 2, -0.1], [m + wide / 2, -0.1], z, o.frame ?? iron, 'bars', high)
    } else if (o.is === 'panel') {
      if (o.point) ogive(s, o.leaf!, m, wide / 2, z, o.point, o.stone![0], 0.05)
      else {
        s.pane(o.leaf!, m - wide / 2, m + wide / 2, z, head, 0.05)
        if (rise) s.arch(o.leaf!, m - wide / 2, m + wide / 2, head, rise, 0.05)
      }
    } else if (o.is === 'gate') {
      const cut = cuts.cut(s, m - wide / 2, m + wide / 2, z - 0.02, head)
      rollup(s, m, z - 0.02, wide, high, cut ? -0.24 : 0.03, 'panel', o.leaf!)
      if (cut) {
        reveal(s, m, z, wide, high, -0.24, f.wall)
        gates.push([flat(s.at(m - wide / 2, 0, -0.3)), flat(s.at(m + wide / 2, 0, -0.3))])
      }
      counts.garages++
    } else if (o.is === 'opening' || o.is === 'loggia') {
      if (!cuts.cut(s, m - wide / 2, m + wide / 2, z, head, rise)) return
      alcove(s, m - wide / 2 - 0.2, m + wide / 2 + 0.2, z, head + rise + 0.1, o.deep!, { wall: f.wall, floor: '#a8705a' })
      for (const at of [m - wide / 2, m + wide / 2]) t.quad(f.wall, s.at(at, z), s.at(at, z, -0.3), s.at(at, head, -0.3), s.at(at, head))
      if (o.stone) casing(s, m - wide / 2, m + wide / 2, z, head, o.stone[0], o.stone[1], 0.12, rise)
      if (o.leaf) doors(s, m - wide * 0.24, z, 0.95, 2.05, -o.deep! + 0.02, { kind: 'glass', leaf: o.leaf, frame: o.leaf })
      if (o.iron) railing(s, [m - wide / 2, 0.02], [m + wide / 2, 0.02], z, o.iron[2])
    } else {
      const gap = o.row?.[1] ?? 0
      for (let i = 0; i < n; i++) {
        const at = m + (i - (n - 1) / 2) * (wide + gap)
        const [l, r] = [at - wide / 2, at + wide / 2]
        if (o.is === 'door') {
          const cut = (o.deep ?? 0) > 0 && cuts.cut(s, l, r, z, head, rise)
          const d = cut ? -o.deep! : 0.03
          const own = o.columns ? 1 : wide - (cut && o.deep! > 0.6 ? 0.16 : 0)
          if (cut) alcove(s, l, r, z, head + rise, o.deep!, { wall: f.wall, floor: o.steps ?? concrete })
          doors(s, o.columns ? at + 0.22 : at, z, own, o.columns ? 2.1 : high, d + 0.012, { kind: o.leaves === 2 ? 'panel' : rise ? 'plank' : 'panel', leaf: o.leaf!, frame: o.frame ?? shaded(o.leaf!, -0.2), leaves: o.leaves })
          if (rise && !o.columns) s.arch(o.leaf!, l + 0.05, r - 0.05, head - 0.08, rise, d + 0.02, 6)
          if (o.point) lancet(s, o.leaf!, l, r, head - 0.02, o.point, d + 0.02)
          if (o.columns) {
            // White columns to each side, a white side light by the door, and a fan of iron in the arch.
            for (const x of [l + 0.16, r - 0.16]) post(s, x, 0.02, 0.24, 0.24, z, head, chalk)
            pane(s, at - 0.62, z, 0.42, 2.05, d + 0.012, { frame: chalk, border: 0.06, leaves: 1, rows: 4 })
            for (let k = 1; k < 6; k++) {
              const [c, v] = [Math.cos((Math.PI * k) / 6), Math.sin((Math.PI * k) / 6)]
              t.quad(iron, s.at(at - 0.015, head + 0.05, -0.02), s.at(at + 0.015, head + 0.05, -0.02), s.at(at + c * wide * 0.48 + 0.015, head + v * rise * 0.97, -0.02), s.at(at + c * wide * 0.48 - 0.015, head + v * rise * 0.97, -0.02))
            }
          }
          if (o.steps && !w.deep) flight(s, l - 0.25, r + 0.25, f.ground, z, o.steps, 0.7)
          counts.doors++
        } else {
          const cut = !o.point && cuts.cut(s, l, r, z, head, rise)
          const deep = o.deep ?? style.deep
          const glazing: Glazing = { frame: tone, border: 0.05, leaves: o.leaves ?? 1, rows: o.rows, sash: o.sash, ...seenThrough(300, w.i * 16 + Math.round(at * 2) + Math.round(foot_), false), ...(rise ? { arch: rise } : {}) }
          if (o.bars) Object.assign(glazing, { tone: panes.deep, sky: undefined, drapes: undefined, blind: undefined })
          pane(s, at, z, wide, high, cut ? -deep : 0.03, glazing)
          if (o.point) {
            lancet(s, tone, l, r, head - 0.01, o.point, 0.03)
            lancet(s, panes.dark, l + 0.05, r - 0.05, head - 0.06, o.point - 0.03, 0.045)
          }
          const floor_ = foot_ < 0.7 || o.iron
          if (cut) reveal(s, at, z, wide, high, -deep, f.wall, floor_ ? undefined : { color: shaded(f.wall, 0.12), out: 0.08 })
          else if (!floor_) ledge(s, l, r, z, 0, shaded(f.wall, 0.12), 0.1, 0.1, 0.08)
          counts.windows++
        }
        if (o.stone && !o.point) casing(s, l, r, z, head, o.stone[0], o.stone[1], 0.05, rise)
        else if (o.stone) {
          s.pane(o.stone[1], l - o.stone[0], l, z, head, 0.05)
          s.pane(o.stone[1], r, r + o.stone[0], z, head, 0.05)
          ogive(s, o.stone[1], at, wide / 2, head, o.point!, o.stone[0], 0.05)
        }
      }
      const half = (n * wide + (n - 1) * (o.row?.[1] ?? 0)) / 2
      if (o.hood === 'tile') hood(s, m - half - 0.3, m + half + 0.3, head + rise + 0.12, 0.7, 0.4, { roof: f.roof, edge: '#5a4334' })
      else if (o.hood) {
        // An awning of striped canvas on a light frame.
        const [l, r, up] = [m - half - 0.15, m + half + 0.15, head + 0.45]
        const stripes = Math.max(4, Math.round((r - l) / 0.2))
        for (let i = 0; i < stripes; i++) {
          const [p, q] = [l + ((r - l) * i) / stripes, l + ((r - l) * (i + 1)) / stripes]
          t.quad(o.hood[i % 2], s.at(p, up - 0.7, 0.85), s.at(q, up - 0.7, 0.85), s.at(q, up, 0.03), s.at(p, up, 0.03))
        }
      }
      if (o.iron) {
        const [out, long, color] = o.iron,
          [l, r] = [m - long / 2, m + long / 2]
        slab(s, l, r, z - 0.14, z, out, out > 0.8 ? chalk : shaded(f.wall, 0.1))
        const kind = o.columns ? 'balusters' : 'bars'
        railing(s, [l + 0.04, out - 0.05], [r - 0.04, out - 0.05], z, color, kind)
        for (const x of [l + 0.04, r - 0.04]) railing(s, [x, 0], [x, out - 0.05], z, color, kind)
        if (out > 0.8) for (const x of [l + 0.2, l + (long - 0.4) / 3 + 0.2, r - (long - 0.4) / 3 - 0.2, r - 0.2]) t.quad(o.columns ? chalk : '#6b4a35', s.at(x, z - 0.14, out - 0.1), s.at(x, z - 0.3, out - 0.1), s.at(x, z - 0.95, 0), s.at(x, z - 0.14, 0))
        if (o.columns) {
          // It has a tile roof of its own on turned posts.
          for (const x of [l + 0.08, r - 0.08]) post(s, x, out - 0.09, 0.12, 0.12, z, z + 2.35, color)
          hood(s, l - 0.12, r + 0.12, z + 2.4, out + 0.12, 0.35, { roof: f.roof, edge: chalk })
        }
        counts.balconies++
      }
    }
    own.add(w)
  }
  const kept_ = new Set((hand?.show ?? []).flatMap((o) => holder(o)?.w ?? []))
  const entryAt = hand?.door ? (street(...hand.door) as XY) : f.path

  // ------------------------------------------------------------------ the garage
  const cars = look.garage?.attached ? look.garage.cars : use === 'garage' ? Math.min(2, look.garage?.cars ?? 1) : 0
  const most = Math.max(...walls.map((w) => w.ahead))
  let bay: Wall | undefined,
    gate: number | undefined
  const shutter = style.garage === 'glazed' ? (roll(6) < 0.55 ? black : pick(['#7a5236', '#3a3f41', '#e9e6de'], 7)) : style.garage === 'carriage' && roll(6) < 0.6 ? leaf : pick([white, white, cream, '#dcd3c2'], 7)
  if (cars) {
    const want = cars >= 2 ? 4.9 : 2.6
    const room = walls.filter((w) => w.s.long >= 3 && !kept_.has(w) && w.rooms.some((r) => r.high - f.ground > 2.45) && !blocked(w, w.s.long / 2) && (f.drive || w.facing > -0.3))
    const far = (w: Wall) => {
      const p = w.s.at(w.s.long / 2, 0)
      const near = f.drive && along(w.s, f.drive)
      return near ? near.far + (Math.hypot(p[0] - f.drive![0], p[1] - f.drive![1]) - Math.min(w.s.long, 6) * 0.3) * 0.4 : (most - w.ahead) * 0.7 - w.facing * 3 + Math.abs(w.s.long - want - 1.4) * 0.4
    }
    for (const w of room.sort((p, q) => far(p) - far(q)).slice(0, 2)) {
      if (bay) break
      const tries = [want, 4.3, 2.6].filter((v) => v <= want)
      for (const wide of tries) {
        const [m0, m1] = [wide / 2 + 0.45, w.s.long - wide / 2 - 0.45]
        if (m1 < m0) continue
        const near = f.drive ? along(w.s, f.drive).m : roll(5) < 0.5 ? m0 : m1
        const high = Math.min(2.35, top(w, Math.max(0, near - wide / 2), Math.min(w.s.long, near + wide / 2)) - f.ground - 0.3)
        // Where the drive meets it, or as near to that as the wall has room.
        const at = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6].map((v) => Math.max(m0, Math.min(m1, near + v))).find((m) => high > 1.9 && free(w, m - wide / 2, m + wide / 2, f.ground, f.ground + high, 0.3))
        if (at === undefined) continue
        const hang = (m: number, wide: number) => {
          const cut = cuts.cut(w.s, m - wide / 2, m + wide / 2, f.ground - 0.02, f.ground + high)
          const d = cut ? -0.24 : 0.03
          rollup(w.s, m, f.ground - 0.02, wide, high, d, style.garage, shutter)
          if (cut) reveal(w.s, m, f.ground, wide, high, d, f.wall)
          if (style.trimmed) casing(w.s, m - wide / 2, m + wide / 2, f.ground, f.ground + high, 0.14, trim, 0.03)
          else if (style.ledge) w.s.pane(trim, m - wide / 2 - 0.14, m + wide / 2 + 0.14, f.ground + high, f.ground + high + 0.16, 0.03)
          if (cut) gates.push([flat(w.s.at(m - wide / 2, 0, d - 0.06)), flat(w.s.at(m + wide / 2, 0, d - 0.06))])
          w.taken.push([m - wide / 2 - 0.2, m + wide / 2 + 0.2, f.ground - 0.3, f.ground + high + 0.2])
          counts.garages++
        }
        hang(at, wide)
        ;[bay, gate] = [w, at]
        // A third car has a door of its own, where the same wall has room for it.
        if (cars >= 3 && wide === want) {
          const side = [at + want / 2 + 1.9, at - want / 2 - 1.9].find((m) => free(w, m - 1.3, m + 1.3, f.ground, f.ground + high, 0.3))
          if (side !== undefined) hang(side, 2.6)
        }
        break
      }
    }
  }
  if (shed) {
    // A door, and a window or two.
    const side = walls.filter((w) => w.s.long > 1.7).sort((p, q) => q.facing + (q === bay ? -2 : 0) - p.facing - (p === bay ? -2 : 0))[0]
    if (side && top(side, 0.3, side.s.long - 0.3) - floor > 2.15 && free(side, side.s.long / 2 - 0.5, side.s.long / 2 + 0.5, floor, floor + 2.02)) {
      const [m, s] = [side.s.long / 2, side.s]
      const cut = cuts.cut(s, m - 0.45, m + 0.45, floor, floor + 2.02)
      doors(s, m, floor, 0.9, 2.02, cut ? -0.1 : 0.03, { kind: 'panel', leaf: shutter, frame: trim })
      if (cut) reveal(s, m, floor, 0.9, 2.02, -0.1, f.wall)
      side.taken.push([m - 0.6, m + 0.6, floor, floor + 2.1])
      counts.doors++
    }
    for (const w of walls) if (w.s.long > 2.6 && b.area > 14 && counts.windows < 3) for (const [p, q] of lanes(w, floor + 1, floor + 1.9).slice(0, 1)) if (roll(40, w.i) < 0.6) put(w, (p + q) / 2, floor + 1.05, { wide: Math.min(0.9, q - p - 0.3), high: 0.85, g: { frame, border: 0.05, leaves: 1, sash: true, ...seenThrough(41, w.i, true) } })
    cuts.done()
    return counts
  }

  // ------------------------------------------------------------------ porches under a roof of their own
  type Porch = { w: Wall; m0: number; m1: number; back: Wall; bays: [number, number][]; head: number; way: number }
  const porches: Porch[] = []
  /** Opens a wall between two places along it, with a floor and a back wall behind, between posts. */
  const porch = (w: Wall, m0: number, m1: number, deep: number, head: number, way: number, ends: [Wall | undefined, Wall | undefined] = [undefined, undefined], level = floor, pace = 3.1): Porch | undefined => {
    const arched = way !== 0 && style.entry === 'arch' && head - level > 2.35
    // At the end of its wall it is open to the side too, or stops short of the corner.
    const clear = ends.map((end) => !!end && end.s.long > 1.1 && free(end, 0.2, end.s.long - 0.2, level, head, 0.18))
    if (!clear[0]) m0 = Math.max(m0, 0.4)
    if (!clear[1]) m1 = Math.min(m1, w.s.long - 0.4)
    if (m1 - m0 < 1.7 || !hollow(w, m0, m1, deep, ends)) return
    const pier = arched ? 0.38 : way > 0 || style.piers ? 0.3 : 0.16
    const n = Math.max(1, Math.round((m1 - m0) / (arched && way ? 2.3 : pace)))
    const step = (m1 - m0 - pier) / n
    const bays = Array.from({ length: n }, (_, k): [number, number] => [m0 + pier + step * k, m0 + step * (k + 1)])
    const curve = arched ? Math.min(0.6, (step - pier) / 2) : 0
    if (!bays.every(([p, q]) => q - p > 0.8 && free(w, p, q, level, head, pier - 0.03))) return
    if (!bays.every(([p, q]) => cuts.cut(w.s, p, q, level, head - curve, curve))) return
    const s = new Side(t, flat(w.s.at(m0, 0, -deep)), flat(w.s.at(m1, 0, -deep)))
    const open: [boolean, boolean] = [false, false]
    ends.forEach((end, k) => {
      if (!end) return
      const cut = clear[k] && cuts.cut(end.s, 0.2, end.s.long - 0.2, level, head)
      if (!cut) return
      open[k] = true
      end.taken.push([0, end.s.long, f.ground - 0.3, head + 0.3])
      if (level - f.ground > 0.5) railing(end.s, [0.2, -0.05], [end.s.long - 0.2, -0.05], level, style.rail, 'bars', 0.95)
    })
    alcove(w.s, m0, m1, level, head + 0.12, deep, { wall: f.wall, floor: paving }, open)
    // The thickness of the piers.
    for (const [p, q] of bays) for (const at of [p, q]) t.quad(f.wall, w.s.at(at, level), w.s.at(at, level, -pier), w.s.at(at, head - curve, -pier), w.s.at(at, head - curve))
    w.taken.push([m0, m1, f.ground - 0.3, head + 0.25])
    const back: Wall = { i: 200 + within.length, s, rooms: [{ m0: 0, m1: m1 - m0, low: level, high: head + 0.28 }], facing: w.facing, ahead: w.ahead - deep, taken: [], deep }
    within.push(back)
    const made: Porch = { w, m0, m1, back, bays, head, way }
    porches.push(made)
    return made
  }
  if (look.porch)
    for (const w of walls) {
      if (Math.abs(w.facing) < 0.7 || w === bay || (kept_.size && w.facing > 0 && !hand?.porch)) continue
      const way = Math.sign(w.facing)
      if (porches.some((p) => p.way === way)) continue
      // A low roof at the depth of a porch before a taller wall: the lidar saw it, and the record has a porch.
      let best: { m0: number; m1: number; deep: number; high: number } | undefined
      for (const u of over_) {
        if (u.s.out[0] * w.s.out[0] + u.s.out[1] * w.s.out[1] < 0.97) continue
        const deep = (w.s.a[0] - u.s.a[0]) * w.s.out[0] + (w.s.a[1] - u.s.a[1]) * w.s.out[1]
        if (deep < 1.25 || deep > 4.4) continue
        const [p, q] = [along(w.s, u.s.a).on, along(w.s, flat(u.s.at(u.s.long, 0))).on].sort((x, y) => x - y)
        for (const r of w.rooms) {
          const [m0, m1] = [Math.max(p, r.m0, 0), Math.min(q, r.m1, w.s.long)]
          const high = r.high - f.ground
          if (high > 4.8 || m1 - m0 < 1.9 || (best && m1 - m0 <= best.m1 - best.m0)) continue
          best = { m0, m1, deep, high: r.high }
        }
      }
      if (!best || best.high - floor < 2.1) continue
      const end = (at: XY, k: 0 | 1) => walls.find((o) => o !== w && Math.abs(o.s.out[0] * w.s.out[0] + o.s.out[1] * w.s.out[1]) < 0.2 && Math.abs(o.s.long - best!.deep) < 0.9 && Math.hypot(...((k ? minus(o.s.a, at) : minus(flat(o.s.at(o.s.long, 0)), at)) as XY)) < 0.15)
      const long = w.s.long
      porch(w, best.m0, best.m1, best.deep, Math.min(best.high - 0.38, floor + 2.75), way, [best.m0 < 0.1 ? end(w.s.a, 0) : undefined, best.m1 > long - 0.1 ? end(flat(w.s.at(long, 0)), 1) : undefined])
    }

  // A carport stands under the main roof at the end of the drive: the wall is open there, and a car's length behind it is a
  // plain wall with the kitchen door.
  if (look.carport && !bay && !shed && f.drive) {
    const to = f.drive
    const w = walls.filter((w) => w.s.long > 3.2 && w.facing > -0.4 && !kept_.has(w) && !w.taken.length && along(w.s, to).far < 2.6).sort((p, q) => along(p.s, to).far - along(q.s, to).far)[0]
    if (w) {
      const wide = Math.min(5.6, w.s.long - 0.1),
        m = Math.max(wide / 2, Math.min(w.s.long - wide / 2, along(w.s, to).m))
      const made = [5.2, 4.2, 3.2].reduce<Porch | undefined>((p, deep) => p ?? porch(w, m - wide / 2, m + wide / 2, deep, Math.min(top(w, m - wide / 2, m + wide / 2) - 0.32, f.ground + 2.45), 0, undefined, f.ground + 0.14, 9), undefined)
      if (made) {
        bay = w
        doors(made.back.s, made.back.s.long * 0.28, f.ground + 0.2, 0.85, 2, 0.02, { kind: 'panel', leaf: shutter, frame: trim })
      }
    }
  }
  for (const o of hand?.show ?? []) show(o)
  if (hand?.porch)
    for (const p of porches) {
      // Dark posts before the piers, and broad steps up to the bay its door stands behind.
      const door = p.back.taken.length ? undefined : hand.show?.find((o) => o.is === 'door' && holder(o)?.w === p.back)
      const ends = [p.m0, ...p.bays.flat(), p.m1]
      for (let k = 0; k < ends.length; k += 2) p.w.s.pane(trim, ends[k], Math.max(ends[k] + 0.16, ends[k + 1]), floor, p.head + 0.1, 0.02)
      const at = door && holder(door)!.m + p.m0
      const bay_ = at === undefined ? undefined : p.bays.find(([a, z]) => at > a - 0.3 && at < z + 0.3)
      if (bay_) stair(p.w, bay_[0], bay_[1], 0.02)
    }
  for (const w of own) w.taken.push([-1, w.s.long + 1, -99, 99])
  if (hand?.blank !== undefined) for (const w of [...walls, ...over_]) if (facing(w, hand.blank) > 0.8) w.taken.push([-1, w.s.long + 1, -99, 99])

  // ------------------------------------------------------------------ the entrance
  const fronts = walls.filter((w) => w.facing > 0.7)
  const reach = (fronts.length ? fronts : walls).flatMap((w) => [across(w.s.at(0, 0)), across(w.s.at(w.s.long, 0))])
  const middle = (Math.min(...reach) + Math.max(...reach)) / 2,
    half = Math.max(1, (Math.max(...reach) - Math.min(...reach)) / 2)
  /** Where the entrance is, across the front: what stands over it lines up with it. */
  let axis: number | undefined, hall: Wall | undefined
  const entry = entrance(style, roll, each)
  const enter = (w: Wall, m: number, e: Entry, room = w.deep !== undefined) => {
    const s = w.s,
      [l, r] = [m - e.wide / 2, m + e.wide / 2],
      head = floor + e.high
    const cut = !room && cuts.cut(s, l, r, floor, head, e.rise)
    const deep = !cut ? 0 : hollow(w, l, r, e.deep + 0.1) ? e.deep : Math.min(e.deep, 0.2)
    const d = -deep + 0.015
    if (cut) alcove(s, l, r, floor, head + e.rise, deep, { wall: e.lined ?? f.wall, floor: e.step })
    // The door, with what light it has beside and over it.
    const lights = e.lights,
      wide = Math.min(e.leaves === 2 ? 1.75 : 1.02, e.wide - (cut && deep > 0.5 ? 0.3 : 0))
    const side = lights ? Math.min(0.42, (e.wide - wide) / (lights === 1 ? 1 : 2) - 0.06) : 0
    const tall = Math.min(2.2, e.high - (e.over ? 0.42 : 0) - (deep > 0.5 ? 0.1 : 0))
    const shift = lights === 1 && side > 0.2 ? -side / 2 : 0
    doors(s, m + shift, floor, wide, tall, d + (room ? 0.02 : 0), { kind: e.leaf, leaf, frame: e.frame ?? trim, leaves: e.leaves })
    if (side > 0.2) for (const k of lights === 1 ? [1] : [-1, 1]) pane(s, m + shift + k * (wide / 2 + side / 2 + 0.02), floor, side, tall, d, { frame: e.frame ?? trim, border: 0.05, leaves: 1, tone: panes.room })
    if (e.over && e.high - tall > 0.3) pane(s, m, floor + tall + 0.02, Math.min(e.wide, wide + side * 2), e.high - tall - 0.04, d, { frame: e.frame ?? trim, border: 0.05, leaves: e.leaves, tone: panes.sky, ...(e.rise ? { arch: e.rise * 0.96 } : {}) })
    else if (e.rise && cut) s.arch(e.leaves === 2 ? panes.room : leaf, l, r, head, e.rise, d, 6)
    if (!room) {
      if (e.stone) casing(s, l, r, floor, head, e.stone[0], e.stone[1], 0.06, e.rise)
      if (e.lintel) slab(s, l - 0.24, r + 0.24, head + (e.stone?.[0] ?? 0), head + (e.stone?.[0] ?? 0) + 0.2, 0.16, trim)
      // A roof over the door is drawn where no roof of the house was measured and the record has a porch. Where they were,
      // the lidar would have seen one: only a shelf too narrow for it stands over the door of a modern house.
      const sheltered = !f.roofed && (look.porch || e.hood)
      if (sheltered) {
        const out = look.porch ? 1.4 : 0.75
        hood(s, l - 0.4, r + 0.4, head + e.rise + 0.24, out, 0.36, { roof: f.roof, edge: trim })
        if (look.porch) for (const x of [l - 0.28, r + 0.28]) post(s, x, out - 0.12, 0.16, 0.16, f.ground, head + e.rise + 0.18, trim)
      } else if (e.canopy && look.porch && top(w, l - 0.3, r + 0.3) > head + 0.4) slab(s, l - 0.35, r + 0.55, head + 0.1, head + 0.24, 0.55, e.canopy)
      if (cut && deep > 0.9 && e.post && e.wide > 2.3) post(s, r - 0.45, -0.1, 0.11, 0.11, floor, head, trim)
      if (e.lamps) for (const k of [-1, 1]) if (!cut || deep < 0.9) s.pane(iron, m + k * (e.wide / 2 + (e.stone?.[0] ?? 0.05) + 0.24) - 0.08, m + k * (e.wide / 2 + (e.stone?.[0] ?? 0.05) + 0.24) + 0.08, floor + 1.65, floor + 2, 0.12)
    }
    const beyond = e.stone ? e.stone[0] + 0.1 : 0.15
    w.taken.push([l - beyond, r + beyond, f.ground - 0.3, head + e.rise + (!f.roofed ? 0.8 : e.lintel ? 0.4 : e.canopy ? 0.3 : 0.15)])
    counts.doors++
  }
  const least = (e: Entry) => e.wide + (e.stone ? e.stone[0] * 2 : 0.2)
  {
    const veranda = porches.find((p) => p.way > 0)
    let best: { w: Wall; m: number; e: Entry; worth: number } | undefined
    const sizes: Entry[] = [entry, { ...entry, wide: Math.min(entry.wide, 1.3), leaves: 1, lights: 0, deep: Math.min(entry.deep, 0.5) }, { ...entry, ...low, wide: 1.05, leaves: 1, lights: 0 }]
    const near = entryAt && walls.filter((w) => w !== bay && w.facing > -0.3 && w.s.long > 1.7 && along(w.s, entryAt).far < 2.6)
    for (const e of sizes) {
      if (best || veranda || counts.doors) break
      for (const w of near?.length ? near : fronts.length ? fronts : walls) {
        const need = least(e)
        for (let m = need / 2 + 0.3; m <= w.s.long - need / 2 - 0.28; m += Math.max(0.2, Math.min(0.45, (w.s.long - need - 0.58) / 2 || 0.45))) {
          if (!free(w, m - need / 2, m + need / 2, floor, floor + e.high + e.rise + (e.lintel ? 0.35 : 0.05))) continue
          const at = w.s.at(m, 0)
          const aside = Math.abs(across(at) - middle) / half
          const worth = near?.length ? Math.hypot(at[0] - entryAt![0], at[1] - entryAt![1]) : aside * (style.strict ? 4 : 2.2) + (most - w.ahead) * 0.16 + (w === bay ? 1.6 : 0) + (Math.abs(m - w.s.long / 2) / w.s.long) * (w.s.long < 6 ? 1.6 : 0.3) + roll(8, w.i) * 0.5 + roll(9, Math.round(m)) * 0.2
          if (!best || worth < best.worth) best = { w, m, e, worth }
        }
      }
    }
    if (counts.doors) {
      // The photograph shows it.
    } else if (veranda) {
      // The door stands behind the bay the walk leads to, or the one nearest the middle of the house.
      const at = ([p, q]: [number, number]) => veranda.w.s.at((p + q) / 2, 0)
      const to = entryAt ? (v: V) => Math.hypot(v[0] - entryAt[0], v[1] - entryAt[1]) : (v: V) => Math.abs(across(v) - middle)
      const own = veranda.bays.reduce((p, q) => (to(at(q)) < to(at(p)) ? q : p))
      const m = (own[0] + own[1]) / 2
      const e = { ...entry, wide: Math.min(entry.wide, own[1] - own[0] - 0.1), high: Math.min(entry.high, veranda.head - floor - 0.02), rise: 0, over: false }
      enter(veranda.back, m - veranda.m0, e)
      stair(veranda.w, own[0], own[1], 0.02)
      for (const [p, q] of veranda.bays) if (rise > 0.5 && p !== own[0]) railing(veranda.w.s, [p, -0.06], [q, -0.06], floor, style.rail, style.entry === 'stoop' ? 'balusters' : 'bars', 0.9)
      ;[axis, hall] = [across(at(own)), veranda.w]
    } else if (best) {
      enter(best.w, best.m, best.e)
      const deep = best.e.deep > 0.8
      stair(best.w, best.m - best.e.wide / 2 - (deep ? 0 : 0.2), best.m + best.e.wide / 2 + (deep ? 0 : 0.2), deep ? 0.35 : 0.95)
      ;[axis, hall] = [across(best.w.s.at(best.m, 0)), best.w]
    }
  }
  function stair(w: Wall, l: number, r: number, landing: number) {
    const tone = style.entry === 'stoop' && roll(16) < 0.6 ? brickwork : style.entry === 'arch' && roll(16) < 0.3 ? '#b2795c' : concrete
    flight(w.s, l, r, f.ground, floor, tone, landing, rise > 0.7 ? f.wall : undefined)
  }

  // ------------------------------------------------------------------ windows
  const span = style.size[0]
  /** The window a room of the house has, as large as the wall leaves room for. */
  /** Houses since about 2010 turn walls of glass to their gardens. */
  const broad = style.garage === 'glazed' ? 1.6 : 1.15
  const usual = (w: Wall, level: number, m: number, wide: number, key: number, o: { front?: boolean; small?: boolean; shutter?: string; arch?: boolean; tall?: boolean; flush?: boolean } = {}) => {
    const storey = floor + level * each
    const roof = top(w, m - wide / 2, m + wide / 2)
    const arch = o.arch && wide < 2.2 ? Math.min(wide / 2, 0.75) : 0
    const head = Math.min(storey + Math.min(style.head + (each > 3.3 && !o.small ? 0.12 : 0), each - 0.38), roof - 0.24) - (arch && roof - 0.24 < storey + style.head + arch ? arch : 0)
    const low_ = Math.max(foot(w, m - wide / 2, m + wide / 2) + 0.3, storey + 0.1)
    const high = Math.min(o.small ? 0.75 : o.tall ? head - storey - 0.15 : style.size[1], head - low_)
    if (high < 0.42) return false
    const leaves = o.small ? 1 : Math.max(1, Math.round(wide / style.leaf_))
    return put(w, m, head - high, {
      wide,
      high,
      g: { frame, border: o.small ? Math.min(0.055, style.bar) : style.bar, leaves, ...(o.small ? {} : style.hung ? { sash: true } : o.front || style.rows > 3 ? { rows: Math.max(1, Math.round((style.rows * high) / style.size[1])) } : {}), ...seenThrough(key, w.i * 16 + Math.round(m * 2) + level, !o.front), ...(arch ? { arch } : {}) },
      shutter: arch ? undefined : o.shutter,
      cased: !!style.cased && (o.front || style.cased[2] < 0.04),
      flush: o.flush && style.deep < 0.15,
    })
  }
  const evenly = ([p, q]: [number, number], pace: number, wide: number) => {
    const n = Math.max(1, Math.floor((q - p - 0.1) / pace))
    return q - p < wide + 0.1 ? (q - p > 0.95 ? [(p + q) / 2] : []) : Array.from({ length: n }, (_, k) => p + ((q - p) * (k + 0.5)) / n)
  }
  const shutters = roll(12) < style.shutters ? pick(style.shutter, 13) : undefined
  /** Across the front and across the back: where openings stand, for those of the next storey to stand over them. */
  const axes: Record<string, number[]> = { front: axis === undefined ? [] : [axis], back: [] }
  if (bay && gate !== undefined && bay.facing > 0.7) axes.front.push(across(bay.s.at(gate, 0)))
  const note = (w: Wall, m: number) => {
    const of = w.facing > 0.7 ? axes.front : w.facing < -0.7 ? axes.back : undefined
    const at = across(w.s.at(m, 0))
    if (of && !of.some((o) => Math.abs(o - at) < 0.9)) of.push(at)
  }
  // The living room's window, on the widest clear stretch by the door.
  const [mainWide, mainHigh, mainLeaves] = style.main
  const daylight = [...porches.filter((p) => p.way > 0).map((p) => p.back), ...fronts].flatMap((w) => lanes(w, floor + 0.6, floor + 1.9).map((lane) => ({ w, lane, worth: Math.min(lane[1] - lane[0], mainWide + 2.6) - (hall && w !== hall ? 0.8 : 0) - (w === bay ? 1 : 0) - (most - w.ahead) * 0.08 }))).sort((p, q) => q.worth - p.worth)
  for (const { w, lane } of daylight.slice(0, 2)) {
    const room = lane[1] - lane[0]
    if (room < 1.7) continue
    const wide = Math.min(mainWide, room - 0.5),
      m = room > mainWide + 5.4 ? (hall === w && axis !== undefined && Math.abs(across(w.s.at(lane[0], 0)) - axis) < Math.abs(across(w.s.at(lane[1], 0)) - axis) ? lane[0] + wide / 2 + 0.9 : lane[1] - wide / 2 - 0.9) : (lane[0] + lane[1]) / 2
    const roof = top(w, m - wide / 2, m + wide / 2)
    const arch = style.arched > roll(17) && roof - floor > 3 ? Math.min(0.85, wide / 2, roof - floor - style.head - 0.02) : 0
    const across_ = arch ? Math.min(wide, 2) : wide
    const head = Math.min(floor + style.head, roof - 0.24 - arch),
      high = Math.min(mainHigh, head - floor - 0.12)
    const made = high > 0.6 && put(w, m, head - high, {
      wide: across_,
      high,
      g: { frame, border: style.bar, leaves: Math.max(1, Math.round((mainLeaves * across_) / mainWide)), ...(style.hung ? { sash: true } : style.rows > 1 ? { rows: style.rows } : {}), ...seenThrough(18, 0), sky: 0.42, ...(arch ? { arch } : {}) },
      cased: !!style.cased,
      bare: high > 1.9,
    })
    if (!made) continue
    note(w, m)
    // Brick or stone under the window of a low house, the height of its sill.
    if (style.skirt && roll(19) < style.skirt[1] && head - high - f.ground > 0.5 && look.made !== 'brick') {
      const [l, r] = [Math.max(0.05, m - across_ / 2 - 0.5), Math.min(w.s.long - 0.05, m + across_ / 2 + 0.5)]
      if (!w.taken.some(([p, q, z]) => z < f.ground + 0.2 && p < r && q > l)) slab(w.s, l, r, f.ground - 0.2, head - high - 0.1, 0.13, pick(style.skirt[0], 20))
    }
    break
  }
  // The rest of the ground floor's front.
  for (const w of [...fronts, ...porches.filter((p) => p.way > 0).map((p) => p.back)])
    for (const lane of lanes(w, floor + 1, floor + 1.75, 0.45))
      for (const m of evenly(lane, style.pace, span)) if (usual(w, 0, m, Math.min(span, lane[1] - lane[0] - 0.3), 21, { front: true, shutter: shutters })) note(w, m)

  // ------------------------------------------------------------------ the back: glass doors onto the garden
  const backs = walls.filter((w) => w.facing < -0.7)
  const lanai = porches.find((p) => p.way < 0)
  const slide = (w: Wall, m: number, wide: number, storey: number) => {
    const high = Math.min(storey > floor + 1 ? 2.15 : style.slide, top(w, m - wide / 2, m + wide / 2) - storey - 0.26)
    return high > 1.75 && put(w, m, storey + 0.04, { wide, high, bare: true, g: { frame, border: style.bar, leaves: Math.max(2, Math.round(wide / 1.05)), ...(style.entry === 'arch' || style.entry === 'stoop' ? { rows: 4 } : {}), ...seenThrough(23, w.i), tone: panes.room } })
  }
  if (!lanai && look.porch && storeys === 1 && roll(24) < 0.45) {
    // No roof of its own was seen for its porch: it lies in under the main one, on the garden side.
    const w = backs.filter((w) => w.s.long > 5.2).sort((p, q) => q.s.long - p.s.long)[0]
    if (w) {
      const wide = Math.min(w.s.long - 1.4, 4 + roll(25) * 2.4),
        m = 0.7 + wide / 2 + roll(26) * (w.s.long - wide - 1.4)
      porch(w, m - wide / 2, m + wide / 2, 2.2, Math.min(top(w, m - wide / 2, m + wide / 2) - 0.32, floor + 2.4), -1)
    }
  }
  const rear = [...porches.filter((p) => p.way < 0).map((p) => p.back), ...backs.sort((p, q) => q.s.long - p.s.long)]
  let patio = false
  for (const w of rear) {
    if (patio) break
    for (const [p, q] of lanes(w, floor + 0.3, floor + 2).sort((x, y) => y[1] - y[0] - x[1] + x[0]).slice(0, 1)) {
      const wide = Math.min(style.doors_, q - p - 0.4)
      if (wide < 1.5) continue
      patio = slide(w, (p + q) / 2, wide, floor)
      if (patio) {
        note(w, (p + q) / 2)
        if (w.deep === undefined) flight(w.s, (p + q) / 2 - wide / 2 - 0.3, (p + q) / 2 + wide / 2 + 0.3, f.ground, floor, concrete, 1.2)
      }
    }
  }
  for (const w of rear) for (const lane of lanes(w, floor + 1, floor + 1.75, 0.5)) for (const m of evenly(lane, style.pace * 1.15, span)) if (usual(w, 0, m, Math.min(span * broad, lane[1] - lane[0] - 0.3), 27, { small: roll(28, Math.round(m)) < 0.2 })) note(w, m)
  if (!patio) {
    // A house that turns no plain wall to its garden has its glass doors on the longest flank.
    const w = walls.filter((w) => w.facing <= 0.3).sort((p, q) => q.s.long - p.s.long)[0]
    if (w) for (const [p, q] of lanes(w, floor + 0.3, floor + 2).slice(0, 1)) slide(w, (p + q) / 2, Math.min(style.doors_, q - p - 0.4), floor)
  }

  // ------------------------------------------------------------------ the storeys above, each opening over one below
  let terrace = !!look.balconies
  const upstairs = (w: Wall, level: number) => {
    const storey = floor + level * each
    const way = w.facing > 0.7 ? 'front' : w.facing < -0.7 ? 'back' : undefined
    if (!way) return
    const [p0, p1] = [across(w.s.at(0, 0)), across(w.s.at(w.s.long, 0))]
    const on = (at: number) => ((at - p0) / (p1 - p0)) * w.s.long
    const over = axes[way].map((at) => ({ at, m: on(at) })).filter(({ m }) => m > 0.6 && m < w.s.long - 0.6)
    for (const { at, m } of over.sort((p, q) => p.m - q.m)) {
      const [porch_, door] = [way === 'back' ? 0 : -1, way === 'front' && at === axis]
      const wide = Math.min(span * (way === 'back' ? broad : door ? (style.strict ? 1 : 0.9) : 1), 2 * Math.min(m, w.s.long - m) - 0.6)
      // A balcony on the record stands at the back over the garden doors, or over the entrance of an old house.
      if (terrace && level === 1 && (style.entry === 'arch' ? door : axes[way].indexOf(at) === porch_)) {
        const deep = style.entry === 'arch' ? 0.95 : 1.5,
          out = Math.min(style.entry === 'arch' ? 2.3 : 4.2, w.s.long - 0.4, 2 * Math.min(m, w.s.long - m) - 0.2)
        if (out > 1.5 && w.s.long > 2 && slide(w, m, Math.min(1.8, out - 0.4), storey)) {
          terrace = false
          const [l, r, edge] = [m - out / 2, m + out / 2, deep - 0.06]
          slab(w.s, l, r, storey - 0.2, storey + 0.02, deep, shaded(f.wall, 0.12), paving)
          for (const [p, q] of [[[l + 0.06, 0], [l + 0.06, edge]], [[l + 0.06, edge], [r - 0.06, edge]], [[r - 0.06, edge], [r - 0.06, 0]]] as [XY, XY][]) railing(w.s, p, q, storey + 0.02, style.rail, style.garage === 'glazed' ? 'glass' : 'bars')
          if (deep > 1.2 && foot(w, m - 0.2, m + 0.2) < f.ground + 0.3) for (const k of [-1, 1]) post(w.s, m + k * (out / 2 - 0.12), deep - 0.12, 0.2, 0.2, f.ground - 0.1, storey - 0.18, trim)
          counts.balconies++
          continue
        }
      }
      // Over the door: the tall window of a stair hall, an arched one, or a French window on its iron rail.
      if (door && style.hall && each > 2.9 && roll(31) < style.hall && usual(w, level, m, Math.min(1.5, w.s.long - 0.8), 32, { front: true, tall: true, arch: style.arched > 0.2 })) continue
      if (door && style.entry === 'arch' && roll(31) < 0.55 && w.s.long > 1.9 && put(w, m, storey + 0.06, { wide: 1.1, high: Math.min(2.05, top(w, m - 0.55, m + 0.55) - storey - 0.35), bare: true, g: { frame, border: 0.06, leaves: 2, rows: 4, ...seenThrough(33, w.i) } })) {
        slab(w.s, m - 0.75, m + 0.75, storey - 0.06, storey + 0.04, 0.36, shaded(f.wall, 0.1))
        railing(w.s, [m - 0.73, 0.33], [m + 0.73, 0.33], storey + 0.04, iron)
        for (const k of [-0.73, 0.73]) railing(w.s, [m + k, 0.02], [m + k, 0.33], storey + 0.04, iron)
        continue
      }
      usual(w, level, m, wide, 34 + level, { front: way === 'front', shutter: way === 'front' ? shutters : undefined, arch: way === 'front' && style.arched > 0.2 && roll(35) < style.arched, small: way === 'back' && roll(36, Math.round(at)) < 0.15, flush: way === 'back' })
    }
    for (const lane of lanes(w, storey + 1, storey + 1.9, 0.9)) for (const m of evenly(lane, style.pace * 1.2, span)) if (lane[1] - lane[0] > 2 || !over.length) usual(w, level, m, Math.min(span, lane[1] - lane[0] - 0.4), 37 + level, { front: way === 'front', shutter: way === 'front' ? shutters : undefined, small: roll(38, w.i * 9 + Math.round(m)) < 0.22, flush: way === 'back' })
  }
  for (const w of [...walls].sort((p, q) => q.ahead - p.ahead)) for (let level = 1; level < storeys; level++) if (w.rooms.some((r) => r.high > floor + level * each + 1.9)) upstairs(w, level)

  // ------------------------------------------------------------------ the flanks
  for (const w of walls) {
    if (Math.abs(w.facing) > 0.7) continue
    let blank = false
    for (let level = 0; level < storeys; level++) {
      const storey = floor + level * each
      for (const lane of lanes(w, storey + 1.3, storey + 1.9, 0.4))
        evenly(lane, style.pace * 1.35, span * 0.85).forEach((m, k, all) => {
          // Each storey keeps to the same pattern: a bath or a stair here, a bedroom there, and here and there nothing.
          const sort = roll(60 + w.i, k)
          if (level === 0) blank = sort > 0.72 && !blank && all.length > 1
          if (sort > 0.72 && all.length > 1 && (level ? k % 2 : blank)) return
          usual(w, level, m, Math.min(span * 0.85, lane[1] - lane[0] - 0.3), 61 + level, { small: sort < 0.3, flush: true })
        })
    }
  }
  // ------------------------------------------------------------------ walls that stand over a lower roof
  for (const w of over_) {
    const [low, high] = [Math.max(...w.rooms.map((r) => r.low)), Math.min(...w.rooms.map((r) => r.high))]
    const room = high - low
    const rows = room > 6 ? Math.floor((room - 0.6) / 3) : 1
    if (rows === 1) {
      const level = Math.max(0, Math.min(storeys - 1, Math.round((high - each * 0.92 - floor) / each)))
      const before = counts.windows
      if (Math.abs(w.facing) > 0.7) upstairs(w, level)
      if (counts.windows > before) continue
    }
    const n = Math.floor((w.s.long - 0.5) / (style.pace * 1.15)) || (w.s.long > 1.9 ? 1 : 0)
    for (let row = 0; row < rows; row++)
      for (let k = 0; k < n; k++) {
        if (n > 1 && roll(140 + w.i, k) > 0.86) continue
        const wide = Math.min(span * 0.9, w.s.long / n - 0.6),
          tall = Math.min(style.size[1], room - 0.95)
        const m = (w.s.long * (k + 0.5)) / n
        put(w, m, high - tall - Math.min(0.42, 0.18 + (room - tall) * 0.3) - row * 3, { wide, high: tall, flush: true, g: { frame, border: style.bar, leaves: Math.max(1, Math.round(wide / style.leaf_)), ...(style.hung && tall > 0.9 ? { sash: true } : {}), ...seenThrough(150, w.i * 8 + k + row * 40, true) } })
      }
  }

  // ------------------------------------------------------------------ what finishes the walls
  for (const w of walls) {
    const gable = cuts.peak(w.s)
    if (gable && style.vent && gable[1] - f.ground < 12 && w.s.long > 3.4) {
      const [m, z] = [gable[0], gable[1] - 1.05]
      if (z < top(w, m - 0.3, m + 0.3) + 0.35) continue
      if (style.vent === 'pipes') for (const [x, y] of [[-0.24, 0], [0, 0.2], [0.24, 0]]) w.s.pane('#6b4a3c', m + x - 0.08, m + x + 0.08, z + y - 0.08, z + y + 0.08, 0.012)
      else {
        w.s.pane(trim, m - 0.36, m + 0.36, z - 0.42, z + 0.42, 0.03)
        w.s.pane('#8d918c', m - 0.27, m + 0.27, z - 0.33, z + 0.33, 0.042)
      }
    }
    // A band at the floor above, and a plinth up to a raised one.
    if (style.band && storeys > 1 && roll(44) < style.band && w.facing > -0.5) {
      const z = floor + each - 0.32
      for (const [p, q] of lanes(w, z, z + 0.2, 0)) if (q - p > 1) slab(w.s, p < 0.4 ? 0 : p, q > w.s.long - 0.4 ? w.s.long : q, z, z + 0.18, 0.07, pale)
    }
    if (rise > 0.6 && w.facing > -0.5) for (const [p, q] of lanes(w, f.ground - 0.2, floor - 0.02, 0)) if (q - p > 1) slab(w.s, p < 0.4 ? 0 : p, q > w.s.long - 0.4 ? w.s.long : q, f.ground - 0.25, floor - 0.12, 0.05, shaded(f.wall, -0.07))
  }
  if (style.quoins && roll(45) < style.quoins)
    for (const w of fronts) {
      if (w.s.long < 3.2) continue
      const high = Math.min(top(w, 0, 0.4), top(w, w.s.long - 0.4, w.s.long)) - 0.2
      for (const right of [false, true])
        for (let k = 0, z = floor; z + 0.42 < high; k++, z += 0.52) {
          const wide = k % 2 ? 0.3 : 0.48
          w.s.pane(pale, right ? w.s.long - wide : 0, right ? w.s.long : wide, z, z + 0.4, 0.035)
        }
    }
  // The air conditioner on its pad, on the side away from the drive and out of sight of the street.
  const machine = walls
    .filter((w) => w.facing < 0.3 && w.s.long > 2.4)
    .flatMap((w) => lanes(w, f.ground, f.ground + 1.1, 0.2).filter(([p, q]) => q - p > 1.5).flatMap(([p, q]) => [p + 0.75, q - 0.75].map((m) => ({ w, m, at: w.s.at(m, 0, 0.8) }))))
    .filter(({ at, w, m }) => !f.against?.([at[0], at[1]]) && !blocked(w, m))
    .map((o) => ({ ...o, worth: Math.abs(o.w.facing) * 2 - (f.drive ? Math.min(12, Math.hypot(o.at[0] - f.drive[0], o.at[1] - f.drive[1])) * 0.25 : 0) + (o.at[0] * front[0] + o.at[1] * front[1] - most) * 0.12 + roll(46, o.w.i) }))
    .sort((p, q) => p.worth - q.worth)[0]
  if (machine) {
    const { s } = machine.w,
      m = machine.m
    const up = f.ground + (rise > 0.6 ? Math.min(rise, 0.9) : 0.08)
    if (up > f.ground + 0.3) post(s, m, 0.72, 1.15, 1.1, f.ground - 0.1, up, concrete)
    else slab(s, m - 0.6, m + 0.6, f.ground - 0.2, up, 1.25, concrete)
    post(s, m, 0.72, 0.8, 0.8, up, up + 0.82, '#a3a6a1', '#6a6e6c')
  }
  cuts.done()
  return counts
}
const flat = (p: V): XY => [p[0], p[1]]
const minus = (p: XY, q: XY): XY => [p[0] - q[0], p[1] - q[1]]
/** Whether two lines cross. */
function crosses(a: XY, b: XY, c: XY, d: XY) {
  const side = (p: XY, q: XY, r: XY) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}
/** Where a point falls on a wall: along its line, kept clear of its ends in `m`, and how far off the wall it is. */
function along(s: Side, p: XY) {
  const end = s.at(s.long, 0)
  const on = ((p[0] - s.a[0]) * (end[0] - s.a[0]) + (p[1] - s.a[1]) * (end[1] - s.a[1])) / s.long
  const m = Math.max(0.6, Math.min(s.long - 0.6, on)),
    at = s.at(m, 0)
  return { on, m, far: Math.hypot(at[0] - p[0], at[1] - p[1]) }
}

const homes = new Set(['house', 'duplex', 'townhouse'])
/**
 * Fits a building's walls with doors and windows. `stretches` are its outer walls, each under one
 * roof line. Returns what it placed.
 */
export function furnish(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting) {
  const style = styleOf(b),
    roll = dice(b.id),
    look = b.look ?? {}
  const pick = <V_,>(list: V_[], salt: number) => list[Math.floor(roll(salt) * list.length)]
  const frame = look.trim && style.border > 0.08 ? look.trim : pick(style.frame, 1)
  const use = look.use ?? (b.area > 420 ? 'other' : 'house')
  const home = homes.has(use)
  const shop = use === 'shop' || (use === 'office' && b.storeys <= 2)
  const shed = b.area < 45 || use === 'outbuilding' || use === 'garage'
  if (home || shed) return dwelling(t, b, stretches, f)
  const front = look.front !== undefined ? toward(b, look.front) : undefined
  const walls = stretches
    .filter((w) => w.high - w.low > 1.9 && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.9)
    .map((w, i) => {
      const s = new Side(t, w.a, w.b)
      const facing = front ? s.out[0] * front[0] + s.out[1] * front[1] : 0
      const mid = s.at(s.long / 2, 0, 0.6)
      const shut = !!f.against && [0.15, 0.5, 0.85].filter((k) => f.against!([s.at(s.long * k, 0, 0.9)[0], s.at(s.long * k, 0, 0.9)[1]])).length >= 2
      // How far toward the street the wall stands, for telling a wing from the body behind it.
      return { ...w, i, s, facing, shut, ahead: front ? mid[0] * front[0] + mid[1] * front[1] : 0, taken: [] as [number, number][] }
    })
  const counts = { windows: 0, doors: 0, garages: 0, balconies: 0 }
  const clear = (w: (typeof walls)[number], from: number, to: number) => from > 0.25 && to < w.s.long - 0.25 && !w.taken.some(([p, q]) => from < q + 0.15 && to > p - 0.15)
  const faced = walls.filter((w) => !w.shut && w.facing > 0.7)
  const most = Math.max(...walls.map((w) => w.ahead))
  const floor = f.ground + (shed || shop ? 0.05 : style.rise)

  // The garage: on the wall the driveway runs up to, else on the wing nearest the street.
  const cars = look.garage?.attached ? look.garage.cars : use === 'garage' ? 1 : 0
  let bay: (typeof walls)[number] | undefined
  if (cars) {
    const want = cars >= 2 ? 4.9 : 2.6
    const room = walls.filter((w) => !w.shut && w.s.long >= 3 && w.high - w.low > 2.5 && (f.drive || !front || w.facing > -0.3))
    const far = (w: (typeof walls)[number]) => {
      const p = w.s.at(w.s.long / 2, 0)
      return f.drive ? Math.hypot(p[0] - f.drive[0], p[1] - f.drive[1]) - Math.min(w.s.long, 6) * 0.3 : (most - w.ahead) * 0.7 - w.facing * 3 + Math.abs(w.s.long - want - 1.4) * 0.4
    }
    bay = room.sort((p, q) => far(p) - far(q))[0]
    if (bay) {
      const wide = Math.min(want, bay.s.long - 0.8)
      let at = bay.s.long / 2
      if (bay.s.long > wide + 5) {
        // On a long wall the door stands toward one end, nearest the drive where that is known.
        const ends = [wide / 2 + 0.7, bay.s.long - wide / 2 - 0.7]
        const off = (m: number) => {
          const p = bay!.s.at(m, 0)
          return f.drive ? Math.hypot(p[0] - f.drive[0], p[1] - f.drive[1]) : roll(5, Math.round(m))
        }
        at = f.drive ? Math.max(ends[0], Math.min(ends[1], [...Array(9)].map((_, k) => ends[0] + ((ends[1] - ends[0]) * k) / 8).sort((p, q) => off(p) - off(q))[0])) : off(ends[0]) < off(ends[1]) ? ends[0] : ends[1]
      }
      const leaf = style.garage === 'glazed' ? black : style.garage === 'carriage' && roll(6) < 0.55 ? pick(style.doors, 7) : pick([white, white, cream, '#dcd3c2'], 7)
      garageDoor(bay.s, at, wide, f.ground, style.garage, leaf, frame)
      bay.taken.push([at - wide / 2 - 0.2, at + wide / 2 + 0.2])
      counts.garages++
    }
  }
  // The front door: on the street side, on a wall set back from the garage if there is one.
  // Where a walk is seen to run up to the house, the door stands at the end of it.
  const near = (w: (typeof walls)[number], p: XY) => {
    const [dx, dy] = [w.b[0] - w.a[0], w.b[1] - w.a[1]]
    const m = Math.max(0.9, Math.min(w.s.long - 0.9, ((p[0] - w.a[0]) * dx + (p[1] - w.a[1]) * dy) / w.s.long))
    const at = w.s.at(m, 0)
    return { m, far: Math.hypot(at[0] - p[0], at[1] - p[1]) }
  }
  const ended = f.path && walls.filter((w) => !w.shut && w !== bay && w.facing > -0.3 && w.s.long > 1.9 && w.high - floor > 2.45 && near(w, f.path!).far < 2.4).sort((p, q) => near(p, f.path!).far - near(q, f.path!).far)[0]
  const fronts = (ended ? [ended] : faced.length ? faced : walls.filter((w) => !w.shut)).filter((w) => w.s.long > 1.5 && w.high - floor > 2.45)
  if (fronts.length && !(shed && counts.garages)) {
    const worth = (w: (typeof walls)[number]) => Math.min(w.s.long, 9) * 0.45 - (w === bay ? 6 : 0) - Math.max(0, most - w.ahead - 6) * 0.25 + roll(8, w.i)
    const w = fronts.sort((p, q) => worth(q) - worth(p))[0]
    const double = !shed && (shop || use === 'apartments' || use === 'condo' || (b.area > 330 && roll(9) < 0.5))
    const half = double ? 1.05 : 0.7
    const spots = (ended ? [near(w, f.path!).m, w.s.long * 0.5] : [0.5, 0.42, 0.6, 0.3, 0.72, 0.2, 0.82].map((k) => w.s.long * k)).filter((m) => clear(w, m - half, m + half))
    if (spots.length) {
      const m = ended ? spots[0] : spots[Math.floor(roll(10) * Math.min(3, spots.length))]
      const covered = look.porch && !f.roofed && !shop && w.high - floor > 2.6 && clear(w, m - 1.7, m + 1.7)
      if (covered) portico(w.s, m, floor, f.ground, w.high, { wall: f.wall, trim: frame, roof: f.roof }, style)
      door(w.s, m, floor, f.ground, { leaf: pick(style.doors, 11), frame, arch: style.arch && !shed, double, glazed: shop || (!home && !shed) || style === styles['modern-2010s'], step: shed ? undefined : '#cfc8ba', room: w.high - floor })
      w.taken.push([m - half - (covered ? 0.7 : 0.35), m + half + (covered ? 0.7 : 0.35)])
      counts.doors++
    }
  }
  if (shed) return counts
  // Shop windows fill the street side between their piers.
  if (shop)
    for (const w of faced) {
      const n = Math.max(1, Math.round((w.s.long - 0.6) / 2.7)),
        each = (w.s.long - 0.6) / n
      for (let k = 0; k < n; k++) {
        const m = 0.3 + each * (k + 0.5)
        if (!clear(w, m - each * 0.42, m + each * 0.42)) continue
        window_(w.s, m, floor + 0.35, each * 0.84, 2.15, { frame, panes: [2, 1], border: 0.06 })
        w.taken.push([m - each * 0.42, m + each * 0.42])
        counts.windows++
      }
    }
  const flats = use === 'apartments' || use === 'condo'
  let blank = false,
    last: (typeof walls)[number] | undefined
  for (const w of walls) {
    // One wall under two roof lines, as a gable is, comes as two: whether its last bay was blank is remembered across the join.
    const goesOn = last && Math.hypot(last.b[0] - w.a[0], last.b[1] - w.a[1]) < 0.05 && last.s.out[0] * w.s.out[0] + last.s.out[1] * w.s.out[1] > 0.98
    if (!goesOn) blank = false
    last = w
    if (w.shut) continue
    const storeys = Math.max(1, Math.min(Math.max(1, look.storeys ?? b.storeys), Math.round((w.high - floor + 0.35) / 3.05)))
    const each = Math.min(3.6, (w.high - floor + 0.1) / storeys)
    const back = front ? w.facing < -0.7 : false,
      ahead = w.facing > 0.7,
      flank = !back && !ahead
    const bays = Math.max(1, Math.floor((w.s.long - 0.7) / style.pace))
    const bay_ = (w.s.long - 0.5) / bays
    for (let k = 0; k < bays; k++) {
      // Middles wander a little from an even beat, and stay over one another from floor to floor.
      const m = 0.25 + bay_ * (k + 0.5) + (roll(20 + w.i, k) - 0.5) * Math.min(0.7, bay_ - style.size[0] - 0.5)
      // Which bays are open is decided for the whole height: a side wall has gaps, though never two together, and a front has few.
      const open = roll(60 + w.i, k)
      // Half a gable is one bay, and too wide to stand empty.
      const slight = flank && home && bay_ < 3.9
      blank = slight && open > 0.68 && !blank
      if (blank) continue
      const small = slight && open > 0.46
      for (let level = 0; level < storeys; level++) {
        const z = floor + level * each
        const tall = each - 0.45
        const stairs = flats && look.balconies && (ahead || back) && level > 0
        const wide_ = (back || (style === styles['modern-2010s'] && ahead)) && open < 0.5
        if (stairs || (wide_ && level === 0)) {
          // Sliding doors: onto the garden at the back, or onto a balcony.
          const wide = Math.min(flats ? 2.1 : 2.6, bay_ - 0.5)
          if (wide > 1.3 && clear(w, m - wide / 2, m + wide / 2)) {
            window_(w.s, m, z + 0.08, wide, Math.min(2.15, tall), { frame, panes: [wide > 2 ? 3 : 2, 1], border: 0.06, blind: roll(90 + level, k + w.i * 16) < 0.25 ? 0.35 : 0 })
            counts.windows++
            if (stairs) {
              balcony(w.s, m, z + 0.04, Math.min(wide + 0.9, bay_ - 0.15), 1.35, { slab: shaded(f.wall, 0.12), rail: frame === black || frame === bronze ? black : white }, style === styles['modern-2010s'])
              counts.balconies++
            }
            continue
          }
        }
        let [wide, high] = small ? [0.7, 0.75] : style.size
        if (!small && flank) wide *= 0.86
        // A pair of narrow windows, or one wide one, on some bays of the front.
        if (ahead && open > 0.62 && bay_ > style.size[0] * 1.9) wide *= 1.45
        wide = Math.min(wide, bay_ - 0.45)
        high = Math.min(high, tall - (small ? 0.4 : style.sill) - 0.05)
        const sill = small ? 1.45 : style.sill
        if (wide < 0.45 || high < 0.5 || !clear(w, m - wide / 2, m + wide / 2)) continue
        const arched = ahead && roll(70 + w.i, k) < style.arched && high > 1.1 && z + sill + high + wide / 2 < w.high - 0.15
        const covered = roll(90 + level, k + w.i * 16)
        window_(w.s, m, z + sill, wide, high, {
          frame,
          panes: small ? [1, 1] : [wide > style.size[0] * 1.3 ? style.panes[0] * 2 : style.panes[0], style.panes[1]],
          border: small ? Math.min(0.07, style.border) : style.border,
          ledge: style.ledge && !small ? shaded(frame, -0.06) : undefined,
          shutter: ahead && !arched && wide < 1.4 && roll(12) < style.shutters ? pick(style.shutter, 13) : undefined,
          arched,
          blind: covered < 0.22 ? 0.3 + covered * 1.6 : covered > 0.93 ? 1 : 0,
        })
        counts.windows++
      }
    }
  }
  // Over a lower roof: one row of the same windows, as large as the wall leaves room for.
  for (const [i, w] of (f.upper ?? []).entries()) {
    const s = new Side(t, w.a, w.b)
    const room = w.high - w.low
    const n = Math.floor((s.long - 0.5) / (style.pace * 1.15)) || (s.long > 2 ? 1 : 0)
    // A tower over a low wing has a row of them to each of its storeys.
    const rows = room > 6 ? Math.floor((room - 0.6) / 3) : 1
    for (let row = 0; row < rows; row++)
      for (let k = 0; k < n; k++) {
        if (n > 1 && roll(140 + i, k) > 0.8) continue
        const wide = Math.min(style.size[0] * 0.9, s.long / n - 0.6),
          high = Math.min(style.size[1], room - 0.85)
        if (wide < 0.5 || high < 0.55) continue
        const m = (s.long * (k + 0.5)) / n
        window_(s, m, w.high - high - Math.min(0.42, (room - high) * 0.45) - row * 3, wide, high, { frame, panes: high < 0.8 ? [style.panes[0], 1] : style.panes, border: style.border, blind: roll(150 + i, k + row * 40) < 0.2 ? 0.4 : 0 })
        counts.windows++
      }
  }
  return counts
}

/**
 * The lines where two slopes of a roof meet over it, its ridges and hips, each once: where a
 * tiled roof has its caps, and a shingled one a doubled strip.
 */
export function ridges(faces: Plane[]): { a: V; b: V }[] {
  const out: { a: V; b: V }[] = []
  faces.forEach((f, n) => {
    const ring = f.rings[0]
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 0.6) continue
      const [ox, oy] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
      const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const beside = faces.findIndex((g, k) => k !== n && over(g, mid[0] + ox * 0.08, mid[1] + oy * 0.08) && Math.abs(heightAt(g, ...mid) - heightAt(f, ...mid)) < 0.12)
      if (beside <= n) continue
      // Over a ridge each slope, carried on past it, rises above the other. In a valley it falls below.
      const g = faces[beside]
      const inside_: XY = [mid[0] - ox * 0.5, mid[1] - oy * 0.5]
      if (heightAt(g, ...inside_) - heightAt(f, ...inside_) > 0.06) out.push({ a, b })
    }
  })
  return out
}
/** The caps along a roof's ridges: a low rounded roll of the roof's own tone. */
export function caps(t: Tools, faces: Plane[], base: number, color: string, wide = 0.17, rise = 0.07) {
  for (const { a, b } of ridges(faces)) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const [ox, oy] = [((b[1] - a[1]) / long) * wide, ((a[0] - b[0]) / long) * wide]
    const drop = wide * 0.42
    const [za, zb] = [base + a[2], base + b[2]]
    for (const k of [-1, 1]) t.quad(color, [a[0], a[1], za + rise], [b[0], b[1], zb + rise], [b[0] + ox * k, b[1] + oy * k, zb - drop + 0.03], [a[0] + ox * k, a[1] + oy * k, za - drop + 0.03])
  }
}
export { dark as shade }
