// One kit for whatever closes off a piece of ground: chain-link, with a windscreen on it or without, pickets, boards, vinyl,
// a stucco, block or brick wall, iron bars, a balustrade, tall netting, and the gates that go with each. The yards
// (yards.ts) stand the island's measured barriers with it, and a field or a court may stand its own.
//
// A fence is given as a line, a height and a make. What it is built of here, the distance between its posts, its rails and
// caps, the width of its boards, is the ordinary make of such a fence: the survey has its line, its height and its tone.
//
//   const kit = { frame: new Sheet(), panels: new Panels() }
//   fence(kit, { make: 'chain-link', line: [[0, 0], [30, 0]], high: 3, gates: [{ at: 12, wide: 1.2, kind: 'single' }] })
//   group.add(standing(kit, matt, woven()))
//
// The frame holds all that is solid and throws a shadow. The panels are seen through, and their bars, pickets and mesh are drawn
// by a shader: each is thinner than a pixel from most of the views, and there it becomes the share of the panel it covers.
import * as T from 'three'
import { chance } from './flora'
import { patching } from './patches'
import { area, clamp, Corners, distinct, number, wider, type P, type Sheet, type XY } from './sheet'
import { sheer } from './surface'
import { finish, type Steps } from './workshop'

export type Make = 'chain-link' | 'windscreen' | 'picket' | 'rails' | 'wood' | 'vinyl' | 'stucco' | 'block' | 'brick' | 'iron' | 'balustrade' | 'net'
/** How a gate opens: one leaf, a pair, one that slides on a rail, one under a garden arch, a clear gap, or the pipe across the way into a park. */
export type Leaf = 'single' | 'double' | 'sliding' | 'arch' | 'open' | 'pipe'
/** The height of the ground at a place, in scene meters, where it is not level. */
export type Ground = number | ((x: number, z: number) => number)
/** Where a gate stands in a fence: meters along its line to the middle of it, and how wide it is. `open` leaves the gap clear. */
export type Opening = { at: number; wide: number; kind: Leaf; high?: number; leaf?: number; ajar?: boolean }
export type Fence = {
  make: Make
  line: XY[]
  /** Metres over the ground. */
  high: number
  /** How thick a wall is. */
  wide?: number
  color?: string
  /** The coping of a wall, where it is not simply a paler shade of it; the band along the top of a net, or the padding on a field's fence. */
  cap?: string
  /** How far the middle of a net hangs under its ends. */
  sag?: number
  foot?: Ground
  /** How far apart its posts stand at most, or its piers. */
  bay?: number
  /** Heights of rails besides those its make has, as shares of its own. */
  rails?: number[]
  /** For a windscreen: from which height over the ground to which it hangs. */
  screen?: [low: number, high: number]
  /** Barbed wire on slanted arms over the top, as a fence round a secure place has it. */
  barbs?: true
  gates?: Opening[]
  /** Whether a post or a pier stands at its first end and at its last. Both do unless it says otherwise. */
  ends?: [boolean, boolean]
}
export type Gate = { make: Make; kind: Leaf; from: XY; to: XY; high: number; color?: string; foot?: Ground; /** How tall its leaf is where the fence runs on over it. */ leaf?: number; /** Whether it stands open. */ ajar?: boolean; /** How much higher its middle stands than its sides, as the pair of iron leaves of a drive often has it. */ bow?: number }
/** Where a fence is put: the solid parts, and the sheets that are seen through. */
export type Kit = { frame: Sheet; panels: Panels }

/** The level of the lawns, which a fence stands on where it is told no other. */
export const lawn = 0.5
/** The tone each make has where none was read. */
export const usual: Record<string, string> = { 'chain-link': '#8f9592', windscreen: '#24493b', picket: '#f2efe6', rails: '#f1efe9', stucco: '#e8dfcd', brick: '#a47e6b', iron: '#23272a', wood: '#8f7355', vinyl: '#f1efe9', block: '#cdc8bd', balustrade: '#e9e2d2', net: '#4b524f' }

const channel = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
const joined = (rgb: number[]) => '#' + rgb.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
/** A tone made paler by a share of what is left to white, or darker by a share of itself where that is less than nothing. */
export const toned = (hex: string, by: number) => joined([0, 1, 2].map((i) => (by > 0 ? channel(hex, i) * (1 - by) + 255 * by : channel(hex, i) * (1 + by))))
const long2 = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
const between = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const levelAt = (foot: Ground | undefined, [x, z]: XY) => (typeof foot === 'function' ? foot(x, z) : (foot ?? lawn))

// Which openings a panel has. Written in the panel's own meters by its shader.
const weave = { picket: 1, iron: 2, link: 3, net: 5, gauze: 7 } as const
export type Weave = keyof typeof weave
const see = /* glsl */ `
  float along = vWeave.x, up = vWeave.y, tall = vWeave.z;
  int kind = int(vWeave.w + 0.5);
  vec2 soft = max(fwidth(vWeave.xy), vec2(1e-4));
  float cover = 1.0;
  if (kind <= 2) {
    float pitch = kind == 1 ? 0.14 : 0.115, wide = kind == 1 ? 0.088 : 0.02;
    float at = abs(fract(along / pitch) - 0.5) * pitch;
    float s = soft.x * 0.7;
    float bar = clamp((wide * 0.5 - at) / s + 0.5, 0.0, 1.0);
    // A picket is cut to a point.
    if (kind == 1) bar *= clamp((tall - up - at * 1.1) / max(soft.y, 1e-3) + 0.5, 0.0, 1.0);
    cover = mix(bar, wide / pitch, smoothstep(pitch * 0.35, pitch * 0.9, soft.x));
  } else if (kind == 3 || kind == 5) {
    float pitch = kind == 3 ? 0.06 : 0.05, wide = 0.005;
    vec2 d = vec2(along + up, along - up) / pitch;
    vec2 cell = abs(fract(d) - 0.5) * pitch;
    float s = max(soft.x, soft.y);
    float wire = clamp((wide - min(cell.x, cell.y)) / s + 0.5, 0.0, 1.0);
    cover = mix(wire, kind == 3 ? 0.2 : 0.3, smoothstep(0.004, 0.02, s));
  } else {
    // Insect screen: the more of it lies one thread behind the next, the less is seen through it at a slant.
    cover = 1.0 - pow(0.68, 1.0 / clamp(abs(normalize(vNormal).z), 0.34, 1.0));
  }
  diffuseColor.a *= cover;
`
/** The sheets of fences that are seen through, each with its own weave. */
export class Panels extends Corners {
  private weaves = new Float32Array(256 * 4)
  constructor() {
    super(true)
  }
  protected grow() {
    super.grow()
    this.weaves = wider(this.weaves)
  }
  /** One corner: where, which way it faces, how far along the panel and up it, how tall the panel is there, and its weave. */
  private corner(p: P, n: P, color: T.Color, along: number, up: number, tall: number, kind: Weave) {
    const at = this.next(p[0], p[1], p[2], color)
    this.normals.set(n, at)
    this.weaves.set([along, up, tall, weave[kind]], (at / 3) * 4)
  }
  /** An upright panel between two places on the ground, from one height to another; the far end may stand at heights of its own. */
  add(a: XY, b: XY, low: number, high: number, kind: Weave, color: T.Color, from = 0, low2 = low, high2 = high) {
    const long = long2(a, b)
    if (long < 0.02) return
    const n: P = [-(b[1] - a[1]) / long, 0, (b[0] - a[0]) / long]
    const [p, q, r, s]: [P, number, number][] = [
      [[a[0], low, a[1]], from, 0],
      [[b[0], low2, b[1]], from + long, 0],
      [[b[0], high2, b[1]], from + long, high2 - low2],
      [[a[0], high, a[1]], from, high - low],
    ]
    for (const [at, along, up] of [p, q, r, p, r, s]) this.corner(at, n, color, along, up, along > from ? high2 - low2 : high - low, kind)
  }
  /** A sheet of insect screen through three or more places that lie in one plane, in order round it. */
  sheet(round: P[], color: T.Color) {
    const [a, b, c] = round
    const n = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize()
    const way: P = n.y < 0 ? [-n.x, -n.y, -n.z] : [n.x, n.y, n.z]
    for (let i = 1; i + 1 < round.length; i++) for (const p of [a, round[i], round[i + 1]]) this.corner(p, way, color, 0, 0, 1, 'gauze')
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', this.held(this.places, 3))
    g.setAttribute('normal', this.held(this.normals, 3))
    g.setAttribute('color', this.held(this.shades, 3))
    g.setAttribute('weave', this.held(this.weaves, 4))
    return g
  }
}
/** What the panels are drawn with. Each caller has one of its own and lets go of it; they share one program. */
export function woven() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, ...sheer })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 weave;\nvarying vec4 vWeave;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeave = weave;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vWeave;').replace('#include <color_fragment>', '#include <color_fragment>' + see)
  }
  material.customProgramCacheKey = () => 'atlas-fences'
  return material
}
/** The meshes of a kit, in patches that are drawn only where a view reaches (patches.ts). `cast` takes those whose shadows the scene may limit to its view. */
export const standing = (kit: Kit, solid: T.Material, seen: T.Material, cast: T.Group[] = []) => finish(erecting(kit, solid, seen, cast))
/** The same, a step at a time (workshop.ts). */
export function* erecting({ frame, panels }: Kit, solid: T.Material, seen: T.Material, cast: T.Group[] = []): Steps<T.Group> {
  const group = new T.Group()
  if (!frame.empty) {
    const m = new T.Mesh(frame.geometry(), solid)
    m.castShadow = m.receiveShadow = true
    yield
    const pieces = yield* patching(m)
    cast.push(pieces)
    group.add(pieces)
  }
  if (!panels.empty) {
    const m = new T.Mesh(panels.geometry(), seen)
    // After everything solid, and after the cloth and glass of the buildings.
    m.renderOrder = 2
    yield
    group.add(yield* patching(m))
  }
  return group
}

/** Places along a line for its posts: at every corner, and between them no farther apart than about `gap`. */
export function posts(line: XY[], gap: number): [XY, number][] {
  const out: [XY, number][] = []
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]]
    const long = long2(a, b)
    if (long < 0.05) continue
    const n = Math.max(1, Math.round(long / gap))
    for (let k = i && out.length ? 1 : 0; k <= n; k++) out.push([between(a, b, k / n), long / n])
  }
  return out
}
/**
 * The posts of a wall that keep a pier. A wall laid in a curve is stored as short sides that each turn a little, and a
 * mason stands no pier at every one of them: he stands one at an end, one at a true corner, and otherwise one a bay
 * apart. A straight wall keeps every one it had.
 */
export function piers(at: [XY, number][], gap: number): boolean[] {
  const keep = at.map(() => true)
  let since = 0
  for (let i = 1; i + 1 < at.length; i++) {
    const [a, b, c] = [at[i - 1][0], at[i][0], at[i + 1][0]]
    since += long2(a, b)
    const turn = Math.abs(((turnOf(b, c) - turnOf(a, b) + 540) % 360) - 180)
    keep[i] = turn < 1 || turn > 32 || (since > gap * 0.7 && long2(b, at[at.length - 1][0]) > gap * 0.5)
    if (keep[i]) since = 0
  }
  return keep
}
/** The compass bearing of a side, as a block is turned by it. */
const turnOf = (a: XY, b: XY) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
/** A line cut in the pieces that lie between its openings, and the two ends of each opening. */
export function parted(line: XY[], openings: Opening[]) {
  const steps = line.slice(1).map((p, i) => long2(line[i], p))
  const whole = steps.reduce((n, v) => n + v, 0)
  const at = (m: number): [XY, number] => {
    let left = clamp(m, 0, whole)
    for (const [i, long] of steps.entries()) {
      if (left <= long || i === steps.length - 1) return [long ? between(line[i], line[i + 1], Math.min(1, left / long)) : line[i], i]
      left -= long
    }
    return [line[0], 0]
  }
  const runs: XY[][] = [],
    gaps: { opening: Opening; from: XY; to: XY }[] = []
  let from = 0
  /** What is left of the line from one place along it to another, where that is long enough to stand. */
  const keep = (m: number, n: number) => {
    if (n - m < 0.12) return
    const [[a, i], [b, j]] = [at(m), at(n)]
    runs.push(distinct([a, ...line.slice(i + 1, j + 1), b]))
  }
  for (const opening of [...openings].sort((a, b) => a.at - b.at)) {
    const [m, n] = [Math.max(from, opening.at - opening.wide / 2), Math.min(whole, opening.at + opening.wide / 2)]
    if (n - m < 0.4) continue
    keep(from, m)
    gaps.push({ opening, from: at(m)[0], to: at(n)[0] })
    from = n
  }
  keep(from, whole)
  return { runs: runs.filter((r) => r.length > 1), gaps }
}

/** A square post or a pier with a cap that stands out over it and runs up to a low point. */
function pier(s: Sheet, [x, z]: XY, wide: number, low: number, high: number, hex: string, cap: string, turn: number, made = 0, over = 0.05, thick = 0.07) {
  s.block(x, z, wide, low, high, hex, turn, made)
  const [c, n] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const half = wide / 2 + over
  const at = (i: number, j: number, y: number): P => [x + (i * c - j * n) * half, y, z + (i * n + j * c) * half]
  const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  round.forEach(([i, j], k) => {
    const [m, l] = round[(k + 1) % 4]
    if (thick > 0.05) s.quad(at(i, j, high), at(m, l, high), at(m, l, high + thick), at(i, j, high + thick), cap)
    s.tri(at(m, l, high + thick), at(i, j, high + thick), [x, high + thick + half * 0.3, z], cap)
  })
}
/** Boards, or any solid sheet, between two posts: seen from both sides, with the thickness of a board along its top. */
function sheet(s: Sheet, a: XY, b: XY, low: number, high: number, hex: string, made: number, thick = 0.05, cap = hex) {
  s.quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], high, b[1]], [a[0], high, a[1]], hex, made)
  const long = long2(a, b) || 1
  const [nx, nz] = [(-(b[1] - a[1]) / long) * (thick / 2), ((b[0] - a[0]) / long) * (thick / 2)]
  s.quad([a[0] + nx, high, a[1] + nz], [b[0] + nx, high, b[1] + nz], [b[0] - nx, high, b[1] - nz], [a[0] - nx, high, a[1] - nz], cap)
}
/** Which of the ordinary makes of a board fence one is, by where it stands: no record says. */
type Boards = 'plain' | 'capped' | 'slats'
const boardsOf = (n: number, light: number): Boards => (n < 0.12 && light < 125 ? 'slats' : n < 0.45 ? 'capped' : 'plain')

/** How far the stretches of a wall run on past the corner `i` of its line, in halves of its thickness, so that they meet on the outside of the bend: a round wall of short stretches that all ran on by the whole of it had teeth like a gear. */
export function meeting(line: XY[], i: number) {
  const round = line.length > 3 && Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 0.01
  const [a, p, b] = [line[i - 1] ?? (round ? line[line.length - 2] : undefined), line[i], line[i + 1] ?? (round ? line[1] : undefined)]
  if (!a || !b) return 1
  const turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])
  return Math.min(1, Math.tan(Math.min(Math.PI / 4, Math.acos(Math.cos(turn)) / 2)))
}
/** Stands one unbroken piece of a fence. */
function run(kit: Kit, f: Fence, line: XY[], ends: [boolean, boolean]) {
  const { frame: s, panels } = kit
  const hex = f.color ?? usual[f.make]
  const own = chance(Math.round(line[0][0] * 10), Math.round(line[0][1] * 10), 61)
  const foot = (p: XY) => levelAt(f.foot, p)
  const last = (list: unknown[], i: number) => (i ? i === list.length - 1 && !ends[1] : !ends[0])

  if (f.make === 'stucco' || f.make === 'block' || f.make === 'brick') {
    const wide = Math.max(0.15, f.wide ?? 0.2)
    const made = number(f.make)
    const brick = f.make === 'brick'
    // A wall too low to lean on is a curb: brick on edge along its top, or a plain coping, and no piers but at its ends.
    const low = f.high < 0.75
    const cap = f.cap ?? (brick ? toned(hex, low ? -0.06 : 0.42) : toned(hex, 0.34))
    const [thick, over] = f.cap ? [0.09, 0.12] : low ? [0.06, brick ? 0 : 0.05] : [0.08, 0.1]
    for (let i = 0; i + 1 < line.length; i++) {
      const side = [line[i], line[i + 1]]
      const [a, b] = [foot(line[i]), foot(line[i + 1])]
      const top = Math.max(a, b) + f.high
      const on: XY = [meeting(line, i), meeting(line, i + 1)]
      s.wall(side, wide, Math.min(a, b) - 0.1, top - thick, hex, made, hex, on)
      s.wall(side, wide + over, top - thick, top, cap, brick && low ? made : 0, cap, on)
    }
    const at = posts(line, f.bay ?? 4.8)
    const stands = piers(at, f.bay ?? 4.8)
    at.forEach(([p], i) => {
      const end = i === 0 || i === at.length - 1
      if (last(at, i) || (low && !end) || !stands[i]) return
      const next = at[Math.min(at.length - 1, i + 1)][0],
        before = at[Math.max(0, i - 1)][0]
      const top = foot(p) + f.high
      pier(s, p, wide + (low ? 0.08 : 0.16), foot(p) - 0.05, top + (low ? 0 : 0.07), hex, cap, turnOf(i ? before : p, i ? p : next), made)
    })
    return
  }
  if (f.make === 'balustrade') {
    for (let i = 0; i + 1 < line.length; i++) {
      const side = [line[i], line[i + 1]],
        low = Math.max(foot(line[i]), foot(line[i + 1]))
      s.wall(side, 0.3, low, low + 0.2, hex)
      s.wall(side, 0.28, low + f.high - 0.14, low + f.high, hex)
    }
    for (const [p] of posts(line, 0.32)) s.bar([p[0], foot(p) + 0.2, p[1]], [p[0], foot(p) + f.high - 0.14, p[1]], 0.13, hex)
    for (const [p] of posts(line, f.bay ?? 3.6)) s.block(p[0], p[1], 0.4, foot(p), foot(p) + f.high + 0.04, hex, turnOf(line[0], line[1]))
    return
  }

  if (f.sag !== undefined) {
    // A net over a court: two posts, and a white band along its top that hangs lower in the middle.
    const [a, b] = [line[0], line[line.length - 1]]
    for (const p of [a, b]) s.bar([p[0], foot(p) - 0.05, p[1]], [p[0], foot(p) + f.high + 0.04, p[1]], 0.09, '#2c3230')
    const steps = 6
    const up = (t: number) => f.high - f.sag! * (1 - (2 * t - 1) ** 2)
    for (let k = 0; k < steps; k++) {
      const [t, u] = [k / steps, (k + 1) / steps]
      const [p, q] = [between(a, b, t), between(a, b, u)]
      panels.add(p, q, foot(p) + 0.03, foot(p) + up(t) - 0.05, 'net', s.paint(hex), long2(a, p), foot(q) + 0.03, foot(q) + up(u) - 0.05)
      s.quad([p[0], foot(p) + up(t) - 0.06, p[1]], [q[0], foot(q) + up(u) - 0.06, q[1]], [q[0], foot(q) + up(u), q[1]], [p[0], foot(p) + up(t), p[1]], f.cap ?? '#f1efe8')
      s.bar([p[0], foot(p) + up(t), p[1]], [q[0], foot(q) + up(u), q[1]], 0.05, f.cap ?? '#f1efe8')
    }
    // The strap that holds the middle down.
    const m = between(a, b, 0.5)
    s.bar([m[0], foot(m), m[1]], [m[0], foot(m) + up(0.5), m[1]], 0.05, '#f1efe8')
    return
  }

  const solid = f.make === 'wood' || f.make === 'vinyl'
  const wire = f.make === 'chain-link' || f.make === 'windscreen' || f.make === 'net'
  const light = channel(hex, 0) * 0.3 + channel(hex, 1) * 0.59 + channel(hex, 2) * 0.11
  const boards = f.make === 'wood' ? boardsOf(own, light) : undefined
  // The posts of a dark mesh are coated as it is; those of a plain one are zinc.
  const post = f.make === 'windscreen' ? '#3a403d' : f.make === 'chain-link' ? (light < 90 ? hex : '#a7adaa') : f.make === 'net' ? '#5d6461' : solid ? toned(hex, f.make === 'vinyl' ? 0.1 : -0.1) : hex
  const at = posts(line, f.bay ?? (wire ? 3 : f.make === 'iron' ? 2.3 : 2.4))
  at.forEach(([p], i) => {
    if (last(at, i)) return
    const [low, top] = [foot(p) - 0.05, foot(p) + f.high]
    const [before, next] = [at[Math.max(0, i - 1)][0], at[Math.min(at.length - 1, i + 1)][0]]
    // A post at an end or in a corner carries the pull of the fence, and is the stouter.
    const held = i === 0 || i === at.length - 1 || Math.abs((p[0] - before[0]) * (next[1] - p[1]) - (p[1] - before[1]) * (next[0] - p[0])) > 0.35 * long2(before, p) * long2(p, next)
    const turn = turnOf(i ? before : p, i ? p : next)
    if (wire) s.bar([p[0], low, p[1]], [p[0], top + (held ? 0.05 : 0.02), p[1]], held ? 0.085 : 0.06, post)
    else if (f.make === 'iron') {
      s.bar([p[0], low, p[1]], [p[0], top + 0.05, p[1]], held ? 0.09 : 0.06, post)
      if (held) s.block(p[0], p[1], 0.12, top + 0.05, top + 0.1, post, turn)
    } else if (f.make === 'wood' && boards !== 'capped') s.block(p[0], p[1], 0.1, low, top + (boards === 'slats' ? 0 : 0.03), post, turn)
    else pier(s, p, 0.12, low, top + 0.05, post, toned(post, 0.12), turn, 0, 0.02, 0.03)
    if (f.barbs) {
      const long = long2(before, next) || 1
      const out: XY = [(-(next[1] - before[1]) / long) * 0.24, ((next[0] - before[0]) / long) * 0.24]
      s.bar([p[0], top, p[1]], [p[0] + out[0], top + 0.32, p[1] + out[1]], 0.04, post)
    }
  })
  let from = 0
  const paint = s.paint(hex)
  for (let i = 0; i + 1 < at.length; i++) {
    const [p, q] = [at[i][0], at[i + 1][0]]
    const [a, b] = [foot(p), foot(q)]
    const long = long2(p, q)
    if (long < 0.04) continue
    // Mesh and bars follow a slope; boards step down it, a bay at a time.
    const [low, high] = [Math.min(a, b), Math.max(a, b) + f.high]
    if (solid) {
      // No two bays have weathered alike.
      const by = (chance(Math.round(p[0] * 10), Math.round(p[1] * 10), 62) - 0.5) * (f.make === 'vinyl' ? 0.02 : 0.11)
      const tone = toned(hex, by)
      const edge = f.make === 'vinyl' ? toned(hex, 0.2) : toned(hex, boards === 'capped' ? 0.16 : 0.08)
      sheet(s, p, q, low + 0.04, high - (boards === 'capped' ? 0.03 : 0), tone, boards === 'slats' ? number('siding') : f.make === 'vinyl' ? 0 : number('wood'), boards === 'capped' ? 0.13 : 0.06, edge)
      if (boards === 'slats') continue
      // The rails run along one side of the boards.
      const [nx, nz] = [(-(q[1] - p[1]) / long) * 0.05, ((q[0] - p[0]) / long) * 0.05]
      for (const k of f.make === 'vinyl' ? [0.08, 0.93] : [0.2, 0.8]) {
        const y = low + (high - low) * k
        for (const side of f.make === 'vinyl' ? [-1, 1] : [1]) s.quad([p[0] + nx * side, y - 0.045, p[1] + nz * side], [q[0] + nx * side, y - 0.045, q[1] + nz * side], [q[0] + nx * side, y + 0.045, q[1] + nz * side], [p[0] + nx * side, y + 0.045, p[1] + nz * side], f.make === 'vinyl' ? edge : toned(tone, -0.08))
      }
      continue
    }
    if (f.make === 'rails') {
      // Three boards from post to post and nothing between them, as beside a paddock.
      for (const k of [0.3, 0.62, 0.92]) s.bar([p[0], a + f.high * k, p[1]], [q[0], b + f.high * k, q[1]], 0.1, hex)
      continue
    }
    const kind: Weave = f.make === 'picket' ? 'picket' : f.make === 'iron' ? 'iron' : f.make === 'net' ? 'net' : 'link'
    panels.add(p, q, a + 0.05, a + f.high, kind, f.make === 'windscreen' ? s.paint(post) : paint, from, b + 0.05, b + f.high)
    from += long
    if (f.make === 'windscreen') {
      const [bottom, top] = f.screen ?? [0.12, f.high - 0.06]
      // The cloth hangs on the mesh and bellies a little between its ties.
      const tone = toned(hex, (chance(Math.round(p[0] * 10), Math.round(p[1] * 10), 63) - 0.5) * 0.08)
      s.quad([p[0], a + bottom, p[1]], [q[0], b + bottom, q[1]], [q[0], b + top, q[1]], [p[0], a + top, p[1]], tone)
    }
    const rails = [...(f.make === 'picket' ? [0.25, 0.76] : f.make === 'iron' ? (f.high > 1.45 ? [0.09, 0.84, 0.94] : [0.1, 0.94]) : f.make === 'net' ? [1] : [0.99]), ...(f.rails ?? [])]
    for (const k of rails) s.bar([p[0], a + f.high * k, p[1]], [q[0], b + f.high * k, q[1]], f.make === 'picket' ? 0.07 : 0.045, post)
    // The padding clipped over the top rail of a ball field's fence.
    if (f.cap) s.bar([p[0], a + f.high, p[1]], [q[0], b + f.high, q[1]], 0.13, f.cap)
    if (f.barbs)
      for (const k of [0.35, 0.68, 1]) {
        const [nx, nz] = [(-(q[1] - p[1]) / long) * 0.24 * k, ((q[0] - p[0]) / long) * 0.24 * k]
        s.bar([p[0] + nx, a + f.high + 0.32 * k, p[1] + nz], [q[0] + nx, b + f.high + 0.32 * k, q[1] + nz], 0.015, post)
      }
  }
}

/** One leaf of a gate: a frame with the boards, bars or mesh of its fence in it. */
function leaf(kit: Kit, make: Make, a: XY, b: XY, low: number, high: number, high2: number, hex: string, brace: 0 | 1 | -1) {
  const { frame: s, panels } = kit
  const wood = make === 'wood' || make === 'vinyl'
  const thick = wood || make === 'picket' ? 0.08 : 0.05
  const at = (p: XY, y: number): P => [p[0], y, p[1]]
  if (wood) {
    // Its top may be bowed, so its boards are drawn between their own heights.
    s.quad(at(a, low), at(b, low), at(b, high2), at(a, high), hex, make === 'wood' ? number('wood') : 0)
  } else panels.add(a, b, low, high, make === 'picket' ? 'picket' : make === 'iron' ? 'iron' : 'link', s.paint(hex), 0, low, high2)
  if (make === 'windscreen') s.quad(at(a, low + 0.05), at(b, low + 0.05), at(b, high2 - 0.05), at(a, high - 0.05), hex)
  const rail = wood ? toned(hex, make === 'vinyl' ? 0.2 : -0.12) : make === 'chain-link' || make === 'windscreen' ? '#a7adaa' : hex
  for (const [p, y] of [[a, high], [b, high2]] as [XY, number][]) s.bar(at(p, low), at(p, y), thick, rail)
  s.bar(at(a, low + 0.04), at(b, low + 0.04), thick, rail)
  s.bar(at(a, high), at(b, high2), thick, rail)
  const tall = high - low
  if (make === 'iron' && tall > 1.2) s.bar(at(a, low + tall * 0.34), at(b, low + tall * 0.34), 0.045, rail)
  if (brace && wood) s.bar(at(brace > 0 ? a : b, low + 0.06), at(brace > 0 ? b : a, (brace > 0 ? high2 : high) - 0.06), thick * 0.9, rail)
}
/** Stands a gate between two places: its leaves, closed, and the posts they hang on. A garden arch has its own four posts and a hood of battens. */
export function gate(kit: Kit, g: Gate) {
  const { frame: s } = kit
  const long = long2(g.from, g.to)
  if (long < 0.3 || g.kind === 'open') return
  const make: Make = g.make === 'stucco' || g.make === 'block' || g.make === 'brick' || g.make === 'balustrade' ? 'iron' : g.make
  const hex = g.color ?? usual[make]
  const foot = Math.max(levelAt(g.foot, g.from), levelAt(g.foot, g.to))
  const turn = turnOf(g.from, g.to)
  const on = (t: number, off = 0): XY => {
    const [x, z] = between(g.from, g.to, t)
    return [x - ((g.to[1] - g.from[1]) / long) * off, z + ((g.to[0] - g.from[0]) / long) * off]
  }
  const [low, high] = [foot + 0.06, foot + g.high]
  if (g.kind === 'arch') {
    // An arbor over the walk: two posts on either side of the line, lattice between them, and battens over a round hood.
    const deep = 0.36,
      top = foot + Math.max(2.05, g.high + 0.6)
    const rise = Math.min(0.5, long * 0.32)
    for (const t of [0, 1]) {
      for (const d of [-deep, deep]) s.block(...on(t, d), 0.09, foot - 0.05, top, hex, turn)
      kit.panels.add(on(t, -deep), on(t, deep), foot + 0.1, top - 0.05, 'link', s.paint(hex))
    }
    const rib = (t: number, d: number): P => {
      const [x, z] = on(t, d)
      return [x, top + Math.sin(Math.PI * t) * rise, z]
    }
    const steps = 6
    for (const d of [-deep, deep]) for (let k = 0; k < steps; k++) s.bar(rib(k / steps, d), rib((k + 1) / steps, d), 0.08, hex)
    for (let k = 0; k <= steps * 2; k++) s.bar(rib(k / steps / 2, -deep - 0.1), rib(k / steps / 2, deep + 0.1), 0.05, hex)
    leaf(kit, make === 'iron' ? 'iron' : 'picket', on(0.05), on(0.95), low, Math.min(high, foot + 1.05), Math.min(high, foot + 1.05), hex, 0)
    return
  }
  if (g.kind === 'pipe') {
    // Two steel pipes, one over the other, with a strut between: one length of them, or two that meet in the middle of a road.
    const many = long > 7 ? 2 : 1
    for (const p of [g.from, g.to]) s.block(p[0], p[1], 0.16, foot - 0.05, high + 0.05, hex, turn)
    for (let k = 0; k < many; k++) {
      const [a, b] = [on(k ? 1 : 0), on(many > 1 ? (k ? 0.505 : 0.495) : 0.99)]
      const at = ([x, z]: XY, y: number): P => [x, y, z]
      s.bar(at(a, high - 0.05), at(b, high - 0.05), 0.09, hex)
      s.bar(at(a, foot + g.high * 0.45), at(b, high - 0.12), 0.08, hex)
      for (const t of [0.34, 0.67, 1]) s.bar(at(between(a, b, t), high - 0.05), at(between(a, b, t), foot + g.high * 0.45 + t * (g.high * 0.55 - 0.12)), 0.08, hex)
    }
    return
  }
  const wall = make !== g.make
  // Between the piers of a wall it hangs on them; in a fence it has two posts of its own, stouter and taller than the rest.
  if (!wall)
    for (const p of [g.from, g.to]) {
      if (make === 'wood' || make === 'vinyl' || make === 'picket') pier(s, p, 0.16, foot - 0.05, high + 0.1, toned(hex, make === 'wood' ? -0.12 : 0), toned(hex, 0.1), turn, 0, 0.025, 0.04)
      else {
        s.block(p[0], p[1], 0.12, foot - 0.05, high + 0.1, make === 'iron' ? hex : '#a7adaa', turn)
      }
    }
  const bow = g.bow ?? 0
  const gap = 0.07 / long
  if (g.kind === 'sliding') {
    // It hangs a hand behind the line and is longer than its opening, on a rail in the ground, with the box of its motor beside it.
    leaf(kit, make, on(-0.04, 0.13), on(1.04, 0.13), low + 0.03, high, high, hex, 0)
    s.quad(...([[0, 0.09], [1.6, 0.09], [1.6, 0.17], [0, 0.17]].map(([t, d]) => ((q) => [q[0], foot + 0.125, q[1]] as P)(on(t - 0.02, d))) as [P, P, P, P]), '#8d8a83')
    s.block(...on(1.05, 0.5), 0.34, foot, foot + 0.62, '#cfccc3', turn)
    return
  }
  // The fence runs on over a leaf that is lower than it.
  const top = g.leaf && g.leaf < g.high - 0.2 ? foot + g.leaf : high
  if (top < high) {
    kit.panels.add(g.from, g.to, top + 0.05, high, make === 'net' ? 'net' : make === 'iron' ? 'iron' : 'link', s.paint(make === 'windscreen' ? usual['chain-link'] : hex))
    for (const y of [top + 0.05, high]) s.bar([g.from[0], y, g.from[1]], [g.to[0], y, g.to[1]], 0.05, make === 'iron' ? hex : '#a7adaa')
  }
  const many = g.kind === 'double' ? 2 : 1
  for (let k = 0; k < many; k++) {
    const [t0, t1] = [k / many + gap, (k + 1) / many - gap]
    if (g.ajar) {
      // Swung back past square on its own post.
      const hung = k ? t1 : t0,
        reach = (t1 - t0) * long
      const [x, z] = on(hung, reach * 0.97)
      const swing = ((k ? 1 : -1) * reach * 0.2) / long
      leaf(kit, make, on(hung), [x + (g.to[0] - g.from[0]) * swing, z + (g.to[1] - g.from[1]) * swing], low, top, top, hex, k ? 1 : -1)
      continue
    }
    if (!bow || top < high) leaf(kit, make, on(t0), on(t1), low, top, top, hex, k ? 1 : -1)
    else {
      // A bowed top in short straight lengths.
      const steps = 4
      for (let i = 0; i < steps; i++) {
        const [m, n] = [t0 + ((t1 - t0) * i) / steps, t0 + ((t1 - t0) * (i + 1)) / steps]
        const up = (t: number) => high + Math.sin(Math.PI * t) * bow
        leaf(kit, make, on(m), on(n), low, up(m), up(n), hex, 0)
      }
    }
  }
}

/** Stands a fence or a wall along its line, with a post at every corner and its gates in it. */
export function fence(kit: Kit, f: Fence) {
  const line = distinct(f.line)
  if (line.length < 2) return
  const closed = line.length > 3 && long2(line[0], line[line.length - 1]) < 0.05
  if (!f.gates?.length) return run(kit, f, line, closed ? [true, false] : (f.ends ?? [true, true]))
  const { runs, gaps } = parted(line, f.gates)
  for (const one of runs) run(kit, f, one, [true, true])
  for (const { opening, from, to } of gaps) gate(kit, { make: f.make, kind: opening.kind, from, to, high: opening.high ?? f.high, leaf: opening.leaf, ajar: opening.ajar, color: f.make === 'stucco' || f.make === 'block' || f.make === 'brick' ? undefined : f.color, foot: f.foot, ...(f.make === 'stucco' && opening.kind === 'double' ? { bow: 0.25 } : {}) })
}
/** A pergola over four corners: a post under each, a beam along both longer sides, and battens across them that stand out a hand. */
export function pergola({ frame: s }: Kit, corners: XY[], high: number, hex: string, foot = lawn) {
  // From the first corner along the longer side.
  const [a, b, c, d] = long2(corners[0], corners[1]) >= long2(corners[1], corners[2]) ? corners : [corners[1], corners[2], corners[3], corners[0]]
  const top = foot + high
  const turn = turnOf(a, b)
  for (const [x, z] of [a, b, c, d]) s.block(x, z, 0.11, foot - 0.05, top - 0.14, hex, turn)
  for (const [p, q] of [[a, b], [d, c]]) s.bar([p[0], top - 0.09, p[1]], [q[0], top - 0.09, q[1]], 0.09, hex)
  const n = Math.max(2, Math.round(long2(a, b) / 0.33))
  for (let k = 0; k <= n; k++) {
    const [p, q] = [between(a, b, k / n), between(d, c, k / n)]
    const [m, l] = [between(p, q, -0.14), between(p, q, 1.14)]
    s.bar([m[0], top, m[1]], [l[0], top, l[1]], 0.07, hex)
  }
}
/** Whether a ring of a line runs clockwise on the map, for a caller that must know its outer side. */
export const clockwise = (ring: XY[]) => area(ring) > 0
