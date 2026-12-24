// What is fitted to the walls of an ordinary building: windows, doors, garage doors, porches,
// balconies, and the caps along the ridges of its roof.
//
// Where the scene data knows a thing, it decides: the year the building was put up, its storeys,
// the side that faces the street, a garage, a porch, balconies (data/scene/looks-2026.json). What
// no source gives, how the openings are spread along a wall, is a believable default worked out
// from the building's age and size. It is the same on every visit and is marked as estimated: it
// is no statement about where any window of any house is.
import type { SceneBuilding } from '../../content/scene'
import { local } from '../geo'
import { heightAt, over, type Plane } from './roof'
import { street, type V } from './route'
import { Tools, glass } from './parts'

type XY = [number, number]
/** A stretch of wall under one roof line: outside is on the right of a to b. */
export type Stretch = { a: XY; b: XY; low: number; high: number }

type Garage = 'panel' | 'carriage' | 'plain' | 'glazed'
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
  /** How far the ground floor stands above the ground. */
  rise: number
  /** How far the roof reaches past the wall, where it is pitched. */
  eave: number
}
const white = '#f4f1e8',
  cream = '#ece3d0',
  black = '#2f3436',
  bronze = '#4b443d',
  alloy = '#c9ccc9'
const styles: Record<string, Style> = {
  'mediterranean-1920s': { size: [0.95, 1.5], sill: 0.85, panes: [2, 3], pace: 2.9, frame: [white, '#e6dcc4', '#5b6b5c', bronze], border: 0.09, arched: 0.35, shutters: 0.12, shutter: ['#6b4f3a', '#4f6353', '#7a5a43'], ledge: true, doors: ['#6a4630', '#7b5236', '#59402f'], arch: true, garage: 'carriage', rise: 0.45, eave: 0.35 },
  prewar: { size: [0.9, 1.5], sill: 0.8, panes: [1, 2], pace: 2.7, frame: [white, white, cream], border: 0.12, arched: 0, shutters: 0.4, shutter: ['#3f5248', '#39464f', '#5a3e36', '#2f3436'], ledge: true, doors: ['#7a3b32', '#39505c', '#5c4433', '#f0ece2'], arch: false, garage: 'carriage', rise: 0.55, eave: 0.5 },
  'ranch-1950s': { size: [1.75, 1.15], sill: 1, panes: [3, 1], pace: 3.7, frame: [white, alloy, alloy, cream], border: 0.06, arched: 0, shutters: 0.22, shutter: ['#44576a', '#5b4b41', '#3f5248', '#7a3f35'], ledge: true, doors: ['#c96f4a', '#4b7a86', '#f0ece2', '#6a4630', '#8a3a34'], arch: false, garage: 'panel', rise: 0.2, eave: 0.7 },
  midcentury: { size: [2.05, 1.35], sill: 0.85, panes: [3, 1], pace: 3.9, frame: [alloy, white, bronze], border: 0.05, arched: 0, shutters: 0, shutter: [bronze], ledge: true, doors: ['#4b7a86', '#c98a3e', '#6a4630', '#f0ece2'], arch: false, garage: 'plain', rise: 0.2, eave: 0.8 },
  'contemporary-1980s': { size: [1.3, 1.5], sill: 0.65, panes: [2, 1], pace: 3.2, frame: [white, bronze, white], border: 0.07, arched: 0.12, shutters: 0.08, shutter: ['#5b4b41', '#44576a'], ledge: false, doors: ['#f0ece2', '#6a4630', '#5f6b6c'], arch: false, garage: 'panel', rise: 0.25, eave: 0.55 },
  'contemporary-2000s': { size: [1.15, 1.8], sill: 0.55, panes: [2, 3], pace: 3, frame: [white, cream, bronze, white], border: 0.13, arched: 0.3, shutters: 0.14, shutter: ['#5a3e2e', '#4f3c30', '#3f4a42'], ledge: true, doors: ['#4f3526', '#5f4130', '#3b2e27'], arch: true, garage: 'carriage', rise: 0.45, eave: 0.5 },
  'modern-2010s': { size: [1.7, 2.1], sill: 0.3, panes: [2, 1], pace: 3.4, frame: [black, black, '#3a3f41', white], border: 0.06, arched: 0, shutters: 0, shutter: [black], ledge: false, doors: ['#8a5a36', '#2f3436', '#9b6a42'], arch: false, garage: 'glazed', rise: 0.5, eave: 0.45 },
  commercial: { size: [2, 1.5], sill: 0.9, panes: [2, 1], pace: 3.4, frame: [bronze, alloy, black], border: 0.06, arched: 0, shutters: 0, shutter: [bronze], ledge: false, doors: [black], arch: false, garage: 'plain', rise: 0.1, eave: 0.3 },
}
styles.institutional = { ...styles.commercial, size: [1.7, 1.7], pace: 3.1, ledge: true }
/** The openings a building of its age has. Where the year is not known, those of the island's commonest house. */
export const styleOf = (b: SceneBuilding): Style => styles[b.look?.era ?? (b.area > 420 ? 'commercial' : 'ranch-1950s')] ?? styles['ranch-1950s']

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
  // The frame sits on the wall; the glass lies back in the opening so the reveal takes the light.
  s.pane(o.frame, l - o.border, r + o.border, z - o.border, top + (crown ? 0 : o.border), 0.025)
  s.pane(dim, l - 0.02, r + 0.02, z - 0.02, top + (crown ? 0.02 : 0.02), -0.02)
  if (crown) {
    s.arch(o.frame, l - o.border, r + o.border, top, crown + o.border, 0.025)
    s.arch(glass, l, r, top, crown, -0.06)
  }
  s.pane(glass, l, r, z, top, -0.07)
  if (o.blind) s.pane(blind, l, r, top - high * o.blind, top, -0.04)
  // The head and one side of the opening throw their shade on the glass.
  if (!crown) s.pane(dim, l, r, top - 0.13, top, -0.05)
  s.pane(dim, l, l + 0.07, z, top - 0.13, -0.05)
  const [across, up] = o.panes
  for (let i = 1; i < across; i++) {
    const at = l + (wide * i) / across
    s.pane(o.frame, at - 0.025, at + 0.025, z, top, -0.04)
  }
  for (let i = 1; i < up; i++) {
    const at = z + (high * i) / up
    s.pane(o.frame, l, r, at - 0.025, at + 0.025, -0.04)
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
const homes = new Set(['house', 'duplex', 'townhouse'])
/** The eight townhomes of 1997: one attached stucco row, drawn from the Street View notes of December 2026. */
const townhomes = 'townhomes-1997'
function townhome(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting) {
  const look = b.look ?? {},
    frame = look.trim ?? '#f0eee9',
    leaf = '#f0eee9',
    front = look.front !== undefined ? toward(b, look.front) : undefined
  const walls = stretches
    .filter((w) => w.high - w.low > 1.9 && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 0.9)
    .map((w) => {
      const s = new Side(t, w.a, w.b)
      const facing = front ? s.out[0] * front[0] + s.out[1] * front[1] : 0
      const shut = !!f.against && [0.15, 0.5, 0.85].filter((k) => f.against!([s.at(s.long * k, 0, 0.9)[0], s.at(s.long * k, 0, 0.9)[1]])).length >= 2
      return { ...w, s, facing, shut }
    })
  const counts = { windows: 0, doors: 0, garages: 0, balconies: 0 }
  const floor = f.ground + 0.55
  for (const w of walls) {
    if (w.shut) continue
    const ahead = w.facing > 0.55,
      back = w.facing < -0.55
    if (back && w.s.long >= 4.2 && w.high - w.low > 2.4) {
      garageDoor(w.s, w.s.long / 2, Math.min(4.9, w.s.long - 0.7), f.ground, 'panel', leaf, frame)
      counts.garages++
      continue
    }
    if (!ahead || w.s.long < 3.2) continue
    // Paired entry doors under a semicircular transom, on a raised stoop with white rails.
    const m = w.s.long * 0.5
    door(w.s, m, floor, f.ground, { leaf: '#f4f1ea', frame, arch: true, double: true, step: '#d8d2c6', room: w.high - floor })
    const rail = (m0: number, m1: number) => {
      w.s.block(frame, m0, m1, floor + 0.85, floor + 0.92, 1.15, 0.08)
      w.s.block(frame, m0, m0 + 0.06, floor, floor + 0.92, 1.15, 0.08)
      w.s.block(frame, m1 - 0.06, m1, floor, floor + 0.92, 1.15, 0.08)
    }
    rail(m - 1.35, m - 0.95)
    rail(m + 0.95, m + 1.35)
    counts.doors++
    // Ground floor: a wide arched window each side of the stoop. Upper floor: a wide paired rectangle.
    const sides = [w.s.long * 0.22, w.s.long * 0.78].filter((at) => Math.abs(at - m) > 1.5)
    for (const at of sides) {
      window_(w.s, at, floor + 0.45, Math.min(1.7, w.s.long * 0.28), 1.55, { frame, panes: [3, 2], border: 0.1, arched: true, ledge: shaded(frame, -0.06) })
      counts.windows++
    }
    const upper = floor + Math.max(2.7, (w.high - floor) * 0.48)
    if (w.high - upper > 1.6) {
      window_(w.s, m, upper, Math.min(2.3, w.s.long * 0.42), 1.45, { frame, panes: [4, 2], border: 0.1, ledge: shaded(frame, -0.06) })
      counts.windows++
    }
  }
  return counts
}

/**
 * Fits a building's walls with doors and windows. `stretches` are its outer walls, each under one
 * roof line. Returns what it placed.
 */
export function furnish(t: Tools, b: SceneBuilding, stretches: Stretch[], f: Fitting) {
  if (b.look?.group === townhomes) return townhome(t, b, stretches, f)
  const style = styleOf(b),
    roll = dice(b.id),
    look = b.look ?? {}
  const pick = <V_,>(list: V_[], salt: number) => list[Math.floor(roll(salt) * list.length)]
  const frame = look.trim && style.border > 0.08 ? look.trim : pick(style.frame, 1)
  const use = look.use ?? (b.area > 420 ? 'other' : 'house')
  const home = homes.has(use)
  const shop = use === 'shop' || (use === 'office' && b.storeys <= 2)
  const shed = b.area < 45 || use === 'outbuilding' || use === 'garage'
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
