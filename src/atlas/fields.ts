// The ball fields, the courts, the playground and the fitness yards of today: what lies on the ground there, the lines on it, and
// what stands on it. Edges, lines and bases were read off the County's aerial, heights and masts off the lidar, and each row of
// data/scene/fields-2026.json says which. The fences round them are the survey's (barriers-2026.json), and the yards stand them.
//
// The ground is one sheet a cluster, in the order it is painted: clay over grass, then what is worn into both, then the lines.
// The sheet keeps no depth of its own, so its layers never fight, and where clay meets grass the edge is ragged as grass grows and
// not a cut line. Mowing is worked out in its shader from the place, so the sheet needs no picture. A line is never thinner than a
// pixel and never brighter than its share of one, which is what keeps a court's lines whole from far off.
//
// What stands there is one mesh a field, its parts ranked by how wide they are, and those under a pixel are left out (patches.ts).
// A pole is too slender for its faces to be put in the shadow map one by one, so poles, arms and cables have a second, plain form
// that is drawn in the shadow map alone.
//
// After dark the lamps of the courts and the fields are lit until ten. The ground under them is lit in its own colors, by how much
// light each lamp sends to a place, worked out once and kept in a picture of 128 by 64.
import * as T from 'three'
import { again } from './again'
import { wallOf } from './clock'
import { Panels, standing, toned, woven } from './fences'
import { local, type Point } from './geo'
import { lampGlow, type Lamp } from './lamps'
import { area, clamp, number, Sheet, type P, type XY } from './sheet'
import { widthOf } from './patches'
import { shadowed, shared, surfaced } from './surface'
import { courtLines } from './waterfront'

/** What a source says of a row: which source, of when, and how sure the reading is. */
type Read = { id: string; place: string; source: string; date: string; confidence: string; note?: string }
/** How a lawn is cut or a carpet laid: in rings round a place or straight along a bearing, how wide a band is, and how far its two tones lie apart. */
export type Mown = { way: 'round' | 'straight'; at?: Point; bearing?: number; wide: number; deep: number }
/** Where the ground swells to a mound: its top, how far that is over the ground round it, and how far out it has run into it. */
export type Rise = { at: Point; high: number; wide: number }
export type GroundKind = 'grass' | 'clay' | 'court' | 'carpet' | 'slab' | 'mat' | 'mulch' | 'rubber' | 'stain' | 'lines'
/** A piece of ground. `soft` is how wide the edge is over which it gives way to what lies under it, `comb` the place a rake goes round, `deep` how strong a stain is. */
export type Laid = Read & { kind: GroundKind; color: string; ring: Point[]; soft?: number; mow?: Mown; comb?: Point; deep?: number; rise?: Rise }
/** A line of paint or chalk: how wide, and how much of it is worn away. */
export type Drawn = Read & { color: string; wide: number; line: Point[]; wear?: number }
export type Thing = Read & {
  kind: 'mast' | 'lamp' | 'lattice' | 'post' | 'roof' | 'shade' | 'cap' | 'bench' | 'bleacher' | 'rail' | 'plate' | 'base' | 'rubber' | 'board' | 'hoop' | 'screen' | 'curtain' | 'cable' | 'deck' | 'slide' | 'umbrella' | 'table' | 'picnic' | 'rider' | 'bars' | 'wave' | 'sign' | 'cup' | 'trampoline' | 'cloth' | 'roll' | 'block' | 'booth'
  at?: Point
  ring?: Point[]
  /** The bearing its front looks along, in degrees from north. */
  faces?: number
  high?: number | number[]
  low?: number
  top?: number
  long?: number
  wide?: number
  heads?: number
  rows?: number
  back?: boolean
  /** Whether the net fills all of a screen's frame, as on one that is wheeled behind a batter, and not the shape of an L. */
  whole?: boolean
  color?: string
}
export type Fields = { grounds: Laid[]; lines: Drawn[]; things: Thing[] }

/** The lawn all of this lies on, and how far over it: above the paving of a garden, under the walks and the streets that pass it. */
const lawn = 0.5
export const level = 0.605
/** From how many pixels to a meter on the pieces beside the two large clusters are drawn at all, and what stands in any of them. */
const [seenFrom, standsFrom] = [0.35, 0.9]

/** Which clusters the places make: each is one sheet of ground, and drawn or left out whole. */
export const clusters: Record<string, string[]> = {
  ball: ['softball', 'middle', 'small', 'main', 'cages', 'basketball'],
  tennis: ['tennis-north', 'tennis-south'],
  playground: ['playground'],
  fitness: ['fitness'],
  putting: ['putting'],
  trampoline: ['trampoline'],
}

const at = (p: Point) => local(p) as XY
const long2 = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
/** The unit step along a bearing, and the one to its right. */
const along = (bearing: number): [XY, XY] => {
  const f = (bearing * Math.PI) / 180
  const u: XY = [Math.sin(f), -Math.cos(f)]
  return [u, [-u[1], u[0]]]
}
/** An outline drawn in by `by` meters, or out where it is less than nothing. Its corners keep their number. */
export function drawnIn(ring: XY[], by: number): XY[] {
  const way = area(ring) > 0 ? 1 : -1
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length],
      b = ring[(i + 1) % ring.length]
    const [l1, l2] = [long2(a, p) || 1, long2(p, b) || 1]
    const n1 = [-(p[1] - a[1]) / l1, (p[0] - a[0]) / l1],
      n2 = [-(b[1] - p[1]) / l2, (b[0] - p[0]) / l2]
    const m = [n1[0] + n2[0], n1[1] + n2[1]]
    const k = (by * way) / Math.max(0.6, (m[0] * m[0] + m[1] * m[1]) / 2)
    return [p[0] + m[0] * k, p[1] + m[1] * k]
  })
}

// How the shader reads a corner's four figures: what it is, and three of its own.
const kinds = { slab: 0, grass: 1, clay: 2, court: 3, carpet: 4, mulch: 5, stain: 6, line: 7 } as const
type Lay = [kind: number, x: number, z: number, wide: number]
/** The corners of the ground: a place, a color with how much of it covers what lies under it, and what the shader makes of it. */
export class Turf {
  places: number[] = []
  shades: number[] = []
  lays: number[] = []
  ways: number[] = []
  /** The mounds the ground is laid over. They are set before anything is laid. */
  rises: { at: XY; high: number; wide: number }[] = []
  private put([x, z]: XY, c: T.Color, a: number, lay: Lay) {
    let [y, sx, sz] = [level, 0, 0]
    for (const m of this.rises) {
      const [dx, dz] = [x - m.at[0], z - m.at[1]]
      const r = Math.hypot(dx, dz)
      if (r >= m.wide) continue
      y += (m.high / 2) * (1 + Math.cos((Math.PI * r) / m.wide))
      const slope = ((m.high / 2) * Math.PI * Math.sin((Math.PI * r) / m.wide)) / m.wide / (r || 1)
      ;[sx, sz] = [sx + dx * slope, sz + dz * slope]
    }
    this.places.push(x, y, z)
    const l = Math.hypot(sx, 1, sz)
    this.ways.push(sx / l, 1 / l, sz / l)
    this.shades.push(c.r, c.g, c.b, a)
    this.lays.push(...lay)
  }
  /** A triangle turned to face up, with how much each corner covers. */
  private three(t: [XY, number, Lay][], c: T.Color) {
    const flat = area(t.map((v) => v[0]))
    if (Math.abs(flat) < 1e-5) return
    // Over a mound no side stays longer than a step. A side is cut by its own length and place alone, so its two neighbors agree.
    const steep = (i: number) => {
      const [a, b] = [t[i][0], t[(i + 1) % 3][0]]
      const l = long2(a, b)
      if (l < 0.8) return 0
      return this.rises.some(({ at: [x, z], wide }) => {
        const k = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (l * l), 0, 1)
        return Math.hypot(a[0] + (b[0] - a[0]) * k - x, a[1] + (b[1] - a[1]) * k - z) < wide
      }) ? l : 0
    }
    if (this.rises.length) {
      const sides = [0, 1, 2].map(steep)
      const i = sides.indexOf(Math.max(...sides))
      if (sides[i]) {
        const [p, q, r] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]]
        const m: [XY, number, Lay] = [[(p[0][0] + q[0][0]) / 2, (p[0][1] + q[0][1]) / 2], (p[1] + q[1]) / 2, p[2].map((v, k) => (v + q[2][k]) / 2) as unknown as Lay]
        this.three([p, m, r], c)
        this.three([m, q, r], c)
        return
      }
    }
    for (const [p, a, lay] of flat > 0 ? [t[2], t[1], t[0]] : t) this.put(p, c, a, lay)
  }
  /** A piece of ground, whole as far as `soft` meters inside its outline and gone as far outside it. */
  piece(ring: XY[], hex: string, lay: Lay, soft = 0, most = 1) {
    const c = new T.Color(hex)
    const inner = soft ? drawnIn(ring, soft) : ring,
      outer = soft ? drawnIn(ring, -soft) : ring
    for (const t of T.ShapeUtils.triangulateShape(inner.map(([x, z]) => new T.Vector2(x, z)), [])) this.three(t.map((i) => [inner[i], most, lay]), c)
    if (!soft) return
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length
      this.three([[inner[i], most, lay], [inner[j], most, lay], [outer[j], 0, lay]], c)
      this.three([[inner[i], most, lay], [outer[j], 0, lay], [outer[i], 0, lay]], c)
    }
  }
  /** Ground worn or wet in the middle of a piece, and less toward its edge. */
  stain(ring: XY[], hex: string, deep: number) {
    const c = new T.Color(hex),
      lay: Lay = [kinds.stain, 0, 0, 0]
    const m = ring.reduce<XY>((n, p) => [n[0] + p[0] / ring.length, n[1] + p[1] / ring.length], [0, 0])
    const part = (k: number) => ring.map((p): XY => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k])
    const steps: [XY[], number][] = [[part(0.45), deep], [part(0.85), deep * 0.45], [part(1.2), 0]]
    for (const t of T.ShapeUtils.triangulateShape(steps[0][0].map(([x, z]) => new T.Vector2(x, z)), [])) this.three(t.map((i) => [steps[0][0][i], deep, lay]), c)
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length
        const [[near, a], [far, b]] = [steps[s], steps[s + 1]]
        this.three([[near[i], a, lay], [near[j], a, lay], [far[j], b, lay]], c)
        this.three([[near[i], a, lay], [far[j], b, lay], [far[i], b, lay]], c)
      }
  }
  /** A line of paint, on a strip wide enough for the shader to spread it over a pixel. */
  line(line: XY[], wide: number, hex: string, wear = 0) {
    const c = new T.Color(hex),
      room = wide / 2 + 0.22
    const closed = line.length > 3 && long2(line[0], line[line.length - 1]) < 0.02
    const pts = closed ? line.slice(0, -1) : line
    const n = pts.length
    // Each stretch ends square, half its width past its corner, and a round line's stretches are mitred.
    for (let i = 0; i + (closed ? 0 : 1) < n; i++) {
      const [a, b] = [pts[i], pts[(i + 1) % n]]
      const l = long2(a, b)
      if (l < 0.01) continue
      const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      /** The turn into the next stretch, as the slant of the end they share: none at a square corner, where they overlap. */
      const slant = (p: XY | undefined, q: XY | undefined, r: XY | undefined) => {
        if (!p || !q || !r) return
        const [d1, d2] = [Math.atan2(q[1] - p[1], q[0] - p[0]), Math.atan2(r[1] - q[1], r[0] - q[0])]
        const turn = Math.atan2(Math.sin(d2 - d1), Math.cos(d2 - d1))
        return Math.abs(turn) < 0.7 ? Math.tan(turn / 2) : undefined
      }
      const before = slant(closed || i ? pts[(i + n - 1) % n] : undefined, a, b),
        after = slant(a, b, closed || i + 2 < n ? pts[(i + 2) % n] : undefined)
      const corner = (end: 0 | 1, side: number): [XY, number, Lay] => {
        const p = end ? b : a,
          s = end ? after : before
        const out = s === undefined ? (end ? wide / 2 : -wide / 2) : (end ? -s : s) * side * room
        return [[p[0] + u[0] * out - u[1] * side * room, p[1] + u[1] * out + u[0] * side * room], 1, [kinds.line, side * room, wide / 2, wear]]
      }
      const [p, q, r, s] = [corner(0, -1), corner(1, -1), corner(1, 1), corner(0, 1)]
      this.three([p, q, r], c)
      this.three([p, r, s], c)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    const n = this.places.length / 3
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.places), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(this.ways.map((v) => Math.round(v * 127))), 3, true))
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.shades), 4))
    g.setAttribute('lay', new T.BufferAttribute(new Float32Array(this.lays), 4))
    return g
  }
}

/** The numbers that say to the shader how a piece is mown or raked. A width under nothing means straight bands, and its place is then a direction. */
function mownAs({ kind, mow, comb }: Laid): Lay {
  const of = kind === 'mat' || kind === 'rubber' ? kinds.slab : kinds[kind as keyof typeof kinds]
  if (mow) {
    // The two tones and the width in one figure: whole decimeters, and the depth as what is left.
    const both = Math.round(mow.wide * 20) + clamp(mow.deep * 4, 0, 0.9)
    if (mow.way === 'round') return [of, ...at(mow.at!), both]
    const [, across] = along(mow.bearing ?? 0)
    return [of, ...across, -both]
  }
  return comb ? [of, ...at(comb), 1] : [of, 0, 0, 0]
}

const rough = { value: 0 }
/** The two pieces of ground that have lamps over them, the ball fields and the tennis courts, as west, north, wide and deep. Each has one half of the picture of their light. */
export const lampedBoxes: [number, number, number, number][] = [[366, -886, 212, 212], [190, -1398, 136, 224]]
const light = { fieldLit: { value: 0 }, fieldLight: { value: null as T.Texture | null }, fieldBoxes: { value: lampedBoxes.map((b) => new T.Vector4(...b)) } }
const read = /* glsl */ `
  float px = max(max(fwidth(vPlace.x), fwidth(vPlace.y)), 1e-4);
  int kind = int(vLay.x + 0.5);
  if (kind == 7) {
    // Paint: as much of the pixel as the line covers, and less where it is worn.
    // It is held at half a pixel's width as a photograph holds it, until a pixel is as wide as a step.
    float s = max(fwidth(vLay.y), 1e-4);
    float wide = max(vLay.z, 0.27 * s * (1.0 - smoothstep(0.22, 0.5, s)));
    float cover = clamp((min(vLay.y + s * 0.5, wide) - max(vLay.y - s * 0.5, -wide)) / s, 0.0, 1.0);
    float grit = mix(0.5, texture2D(fieldGrain, vPlace * 0.19).r * 0.5 + texture2D(fieldGrain, vPlace.yx * 0.047).a * 0.5, fieldRough);
    diffuseColor.a = cover * (1.0 - vLay.w * (0.45 + 0.55 * smoothstep(0.62 - vLay.w * 0.3, 0.38 - vLay.w * 0.1, grit)));
  } else {
    // The grain at three sizes, each a picture that is let go of as it grows finer than a pixel.
    vec4 broad = mix(vec4(0.5), texture2D(fieldGrain, vPlace / 67.0), fieldRough) - 0.5;
    vec4 mid = mix(vec4(0.5), texture2D(fieldGrain, vPlace.yx / 19.0 + 0.37), fieldRough) - 0.5;
    vec4 fine = mix(vec4(0.5), texture2D(fieldGrain, vPlace / 5.7), fieldRough) - 0.5;
    if (kind == 6) {
      diffuseColor.a *= clamp(1.0 + mid.a * 1.6 + fine.g * 0.8, 0.0, 1.6);
      diffuseColor.rgb *= vec3(0.94, 1.02, 1.16) * (1.0 + fine.r * 0.16);
    } else {
      // Where it ends it gives way in tufts and not along a line.
      float left = diffuseColor.a;
      if (left < 0.999) left = smoothstep(0.32, 0.68, left * 1.6 - 0.3 + fine.r * 0.4 + fine.a * 0.35 + mid.a * 0.3);
      diffuseColor.a = left;
      // How far across the bands a place lies, and how far along them.
      vec2 off = vPlace - vLay.yz;
      bool ringed = vLay.w > 0.0;
      float across = ringed ? length(off) : dot(vPlace, vLay.yz);
      float band = 0.0;
      if (kind != 2 && abs(vLay.w) > 0.5) {
        float width = floor(abs(vLay.w)) * 0.05, deep = fract(abs(vLay.w)) * 0.25;
        float turn = sin((across / width + mid.a * (kind == 1 ? 0.8 : 0.06)) * 3.14159265);
        // Two tones with a soft seam between, plain in one place and lost in the next, which no longer show once a pixel is as wide as a band.
        band = clamp(turn * (kind == 1 ? 1.5 : 5.0), -1.0, 1.0) * deep * (1.0 - smoothstep(0.35, 0.9, px / width));
        if (kind == 1) band *= clamp(1.0 + broad.g * 2.6 + mid.g * 1.4, 0.1, 1.8);
      }
      float tone = 1.0;
      vec3 tint = vec3(0.94, 1.0, 1.12);
      if (kind == 1) {
        // The mower leaves streaks along its way, some of them gone to straw, and the lawn has lush and dry patches of its own.
        float along = ringed ? atan(off.x + off.y, off.x - off.y) * 34.0 : dot(vPlace, vec2(-vLay.z, vLay.y));
        float streak = abs(vLay.w) > 0.5 ? mix(0.0, texture2D(fieldGrain, vec2(across / 11.0, along / 61.0)).b - 0.5, fieldRough) * (1.0 - smoothstep(0.3, 1.1, px)) : 0.0;
        float field = broad.g * 0.7 + mid.g * 0.55 + mid.a * 0.45 + streak * 0.4;
        float straw = smoothstep(-0.02, 0.24, field);
        tint *= mix(vec3(0.95, 1.0, 0.94), vec3(1.13, 1.055, 1.13), straw);
        tint *= vec3(1.0 - band * 0.5, 1.0, 1.0 - band);
        tone += band + streak * 0.1 + mid.a * 0.12 + fine.g * 0.14 + fine.r * 0.4;
      } else if (kind == 2) {
        tone += broad.g * 0.14 + mid.a * 0.14 + mid.g * 0.07 + fine.r * 0.17 + fine.a * 0.05;
        if (vLay.w > 0.5) {
          // The teeth of the rake that is drawn round the bases, and the wider swings it is drawn in.
          float r = across + mid.a * 1.2;
          tone += sin(r * 6.2831853 / 0.11) * 0.028 * (1.0 - smoothstep(0.02, 0.055, px));
          tone += sin(r * 6.2831853 / 1.9) * 0.012;
        }
        tint = vec3(0.94, 1.03, 1.2) * vec3(1.0 + mid.g * 0.06, 1.0, 1.0 - mid.g * 0.12);
      } else if (kind == 3) {
        tone += band + broad.g * 0.09 + mid.a * 0.09 + mid.g * 0.05 + fine.r * 0.1;
        tone += sin(across * 6.2831853 / 0.09) * 0.014 * (1.0 - smoothstep(0.016, 0.045, px));
      } else if (kind == 4) tone += band + fine.r * 0.24 + mid.a * 0.06;
      else if (kind == 5) tone += fine.r * 0.7 + fine.a * 0.25 + mid.a * 0.25;
      else tone += broad.g * 0.08 + mid.a * 0.12 + fine.a * 0.06 + fine.r * 0.14;
      // The light of the scene is warmer than that of the morning the ground was photographed in: the tints give the clay its
      // own color back, and keep the gray green of the courts from going brown.
      diffuseColor.rgb *= tone * tint;
    }
  }
  if (fieldLit > 0.0) {
    // The light of the floodlights and the court lamps: white, and as strong at a place as the lamps round it make it.
    int half_ = vPlace.y < -1000.0 ? 1 : 0;
    vec4 b = half_ == 1 ? fieldBoxes[1] : fieldBoxes[0];
    vec2 q = clamp((vPlace - b.xy) / b.zw, 0.008, 0.992);
    bool inside = all(greaterThan(vPlace, b.xy)) && all(lessThan(vPlace, b.xy + b.zw));
    float got = inside ? texture2D(fieldLight, vec2((q.x + float(half_)) * 0.5, q.y)).r : 0.0;
    // The lamps of the courts hang low and are turned in on them: the lawn beside gets what is left over.
    if (half_ == 1 && kind == 1) got *= 0.45;
    // A night exposure bleaches what is bright, so the colors are taken a little deeper than by day.
    totalEmissiveRadiance += pow(diffuseColor.rgb, vec3(1.22)) * vec3(0.95, 0.99, 1.0) * got * fieldLit;
  }
`
/** What the ground is drawn with. It is lit and shadowed as all else is. */
function ground() {
  const material = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fieldGrain = shared.atlasGrain
    shader.uniforms.fieldRough = rough
    Object.assign(shader.uniforms, light)
    shadowed(shader, true)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lay;\nvarying vec4 vLay;\nvarying vec2 vPlace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = lay;\nvPlace = position.xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLay;\nvarying vec2 vPlace;\nuniform sampler2D fieldGrain, fieldLight;\nuniform float fieldRough, fieldLit;\nuniform vec4 fieldBoxes[2];').replace('#include <color_fragment>', '#include <color_fragment>' + read)
  }
  material.customProgramCacheKey = () => 'atlas-fields'
  return material
}

const pipe = '#a7aba8',
  board = '#c9ccc9',
  steel = '#9da2a1'
/** Where the parts of a field are put: what is solid, what is seen through, and what is too slender to throw a shadow by itself and is put in the shadow map in this form. */
type Kit = { frame: Sheet; panels: Panels; slim?: Sheet }
/** A box turned any way, by the three directions of its sides. */
function box(s: Sheet, c: P, x: P, y: P, z: P, hex: string, tops = hex) {
  const p = (i: number, j: number, k: number): P => [c[0] + x[0] * i + y[0] * j + z[0] * k, c[1] + x[1] * i + y[1] * j + z[1] * k, c[2] + x[2] * i + y[2] * j + z[2] * k]
  s.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), tops)
  s.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), hex)
  for (const k of [-1, 1]) {
    s.quad(p(-k, -1, k), p(k, -1, k), p(k, 1, k), p(-k, 1, k), hex)
    s.quad(p(k, -1, k), p(k, -1, -k), p(k, 1, -k), p(k, 1, k), hex)
  }
}
/** A level plank with its front looking along `u`. */
const plank = (s: Sheet, [x, z]: XY, u: XY, v: XY, y: number, long: number, deep: number, thick: number, hex: string) => box(s, [x, y - thick / 2, z], [v[0] * (long / 2), 0, v[1] * (long / 2)], [0, thick / 2, 0], [u[0] * (deep / 2), 0, u[1] * (deep / 2)], hex)
/** A round pole that grows thinner toward its top. */
function pole(s: Sheet, [x, z]: XY, wide: number, low: number, high: number, hex: string, top = wide, sides = 6) {
  const [r0, r1] = [wide / 2, top / 2]
  const p = (i: number, r: number, y: number): P => [x + Math.cos((i / sides) * Math.PI * 2) * r, y, z + Math.sin((i / sides) * Math.PI * 2) * r]
  for (let i = 0; i < sides; i++) s.quad(p(i, r0, low), p(i, r1, high), p(i + 1, r1, high), p(i + 1, r0, low), hex)
}
/** A pole, an arm or a cable as the shadow map has it: two strips across each other along it, so that it has its width from every side. */
function strip(s: Sheet | undefined, a: P, b: P, wide: number) {
  if (!s) return
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
  const e = new T.Vector3(...(Math.abs(d.y) > 0.8 ? ([1, 0, 0] as const) : ([0, 1, 0] as const))).cross(d).normalize()
  for (const side of [e, d.clone().cross(e)]) {
    const [x, y, z] = side.multiplyScalar(wide / 2).toArray()
    s.quad([a[0] - x, a[1] - y, a[2] - z], [b[0] - x, b[1] - y, b[2] - z], [b[0] + x, b[1] + y, b[2] + z], [a[0] + x, a[1] + y, a[2] + z], '#808080')
  }
}
const disc = (s: Sheet, [x, z]: XY, r: number, y: number, hex: string, n = 16) => s.flat(Array.from({ length: n }, (_, i): XY => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]), [], y, hex)

/** Which ways the arms of a court lamp go from the way it faces, in degrees, and how long they are. */
const armsOf = (t: Thing) => (t.heads === 4 ? [-30, 30, 150, 210] : t.heads === 2 ? [-30, 30] : [0])
const armOf = (t: Thing) => (t.heads === 1 ? 0.9 : 1.15)

/** Stands one thing. What the sources do not show of it, how thick a pipe or how deep a seat is, is the ordinary make of its kind. */
export function stand({ frame: s, panels, slim }: Kit, t: Thing) {
  const p = t.at ? at(t.at) : ([0, 0] as XY)
  const ring = t.ring?.map(at) ?? []
  const [u, v] = along(t.faces ?? 0)
  const go = (m: number, n: number, from: XY = p): XY => [from[0] + u[0] * m + v[0] * n, from[1] + u[1] * m + v[1] * n]
  const up = ([x, z]: XY, y: number): P => [x, y, z]
  const high = typeof t.high === 'number' ? t.high : 0
  const hex = t.color ?? pipe
  switch (t.kind) {
    case 'mast': {
      // A steel pole with one or two crossarms, and the floodlights hung under them and tipped toward the field.
      pole(s, p, high > 14 ? 0.44 : 0.3, lawn, lawn + high, '#b3b6b2', high > 14 ? 0.2 : 0.16, 8)
      disc(s, p, high > 14 ? 0.55 : 0.4, lawn + 0.13, '#c5c0b4', 8)
      strip(slim, up(p, lawn), up(p, lawn + high), high > 14 ? 0.3 : 0.22)
      const heads = t.heads ?? 4,
        rows = heads > 4 ? 2 : 1,
        each = Math.ceil(heads / rows)
      for (let r = 0, left = heads; r < rows; r++) {
        const y = lawn + high - 0.3 - r * 0.95,
          n = Math.min(each, left)
        left -= n
        const gap = 0.78
        s.bar(up(go(0.12, (-gap * (each - 1)) / 2 - 0.25), y), up(go(0.12, (gap * (each - 1)) / 2 + 0.25), y), 0.09, steel)
        strip(slim, up(go(0.12, (-gap * (each - 1)) / 2 - 0.25), y), up(go(0.12, (gap * (each - 1)) / 2 + 0.25), y), 0.16)
        for (let i = 0; i < n; i++) {
          const [x, z] = go(0.42, gap * (i - (n - 1) / 2))
          const [c, d] = [Math.cos(0.62), Math.sin(0.62)]
          box(s, [x, y + 0.06, z], [v[0] * 0.29, 0, v[1] * 0.29], [u[0] * d * 0.27, c * 0.27, u[1] * d * 0.27], [u[0] * c * 0.2, -d * 0.2, u[1] * c * 0.2], '#dfe1dd', '#eceeea')
          // Its glass, on the side that looks down at the field.
          const f = 0.21
          const face = (i2: number, j: number): P => [x + v[0] * 0.23 * i2 + u[0] * (c * f + d * 0.21 * j), y + 0.06 - d * f + c * 0.21 * j, z + v[1] * 0.23 * i2 + u[1] * (c * f + d * 0.21 * j)]
          s.quad(face(-1, -1), face(1, -1), face(1, 1), face(-1, 1), '#8fa0a6')
        }
      }
      return
    }
    case 'lamp': {
      pole(s, p, 0.15, lawn, lawn + high, '#8e9390', 0.1, 6)
      disc(s, p, 0.24, lawn + 0.13, '#c5c0b4', 8)
      strip(slim, up(p, lawn), up(p, lawn + high), 0.18)
      for (const turn of armsOf(t)) {
        const [a, b] = along((t.faces ?? 0) + turn)
        const reach = armOf(t)
        const [x, z]: XY = [p[0] + a[0] * reach, p[1] + a[1] * reach]
        s.bar(up(p, lawn + high - 0.1), [x, lawn + high, z], 0.06, '#8e9390')
        strip(slim, up(p, lawn + high - 0.05), [x, lawn + high, z], 0.14)
        box(s, [x + a[0] * 0.2, lawn + high, z + a[1] * 0.2], [b[0] * 0.24, 0, b[1] * 0.24], [0, 0.1, 0], [a[0] * 0.3, 0, a[1] * 0.3], t.heads === 1 ? '#5b5f5c' : '#dcddd6')
      }
      return
    }
    case 'lattice': {
      const legs = [0, 1, 2].map((i): XY => [p[0] + Math.cos((i / 3) * Math.PI * 2) * (t.wide! / 2), p[1] + Math.sin((i / 3) * Math.PI * 2) * (t.wide! / 2)])
      for (const leg of legs) s.bar(up(leg, lawn), up(leg, lawn + high), 0.075, '#b9bcb8')
      const step = 1.6
      for (let y = 0; y + step <= high; y += step) for (const i of [0, 1, 2]) s.bar(up(legs[i], lawn + y), up(legs[(i + 1) % 3], lawn + y + step), 0.035, '#b9bcb8')
      strip(slim, up(p, lawn), up(p, lawn + high), 0.24)
      return
    }
    case 'post':
      pole(s, p, t.wide ?? 0.12, lawn, lawn + high, hex, t.wide ?? 0.12, 8)
      strip(slim, up(p, lawn), up(p, lawn + high), Math.max(0.16, t.wide ?? 0.12))
      return
    case 'roof': {
      // A sheet of ribbed metal on four posts, each corner at its own height.
      const tops = t.high as number[]
      const m = number('metal-seam')
      const top = ring.map((q, i) => up(q, lawn + tops[i])),
        under = ring.map((q, i) => up(q, lawn + tops[i] - 0.13))
      s.quad(top[3], top[2], top[1], top[0], hex, m)
      s.quad(under[0], under[1], under[2], under[3], '#8c8f8c')
      const inner = drawnIn(ring, 0.28)
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        s.quad(under[i], under[j], top[j], top[i], hex)
        s.block(...inner[i], 0.1, lawn, lawn + tops[i] - 0.12, pipe, (Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]) * 180) / Math.PI)
      }
      return
    }
    case 'cap': {
      // A small roof that rises to a point.
      const c = ring.reduce<XY>((n, q) => [n[0] + q[0] / ring.length, n[1] + q[1] / ring.length], [0, 0])
      for (let i = 0; i < ring.length; i++) s.tri(up(ring[i], lawn + t.low!), up(c, lawn + high), up(ring[(i + 1) % ring.length], lawn + t.low!), hex)
      for (const q of drawnIn(ring, 0.14)) s.block(...q, 0.08, lawn, lawn + t.low! + 0.05, '#c9ccc8')
      return
    }
    case 'shade': {
      // Battens laid across two rafters, on four posts: the sun comes through between them.
      const [eave, top] = (t.high as number[]).map((y) => lawn + y)
      const [a, b, c, d] = ring
      const mid = (q: XY, r: XY, k = 0.5): XY => [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k]
      const ridge: [XY, XY] = [mid(a, b), mid(d, c)]
      const n = Math.round(long2(a, d) / 0.27)
      for (const [q, r] of [[a, d], [b, c]] as [XY, XY][]) {
        s.bar(up(q, eave), up(r, eave), 0.09, hex)
        for (let i = 0; i < n; i++) {
          const [k0, k1] = [(i + 0.12) / n, (i + 0.72) / n]
          for (const sheet of [s, slim]) sheet?.quad(up(mid(q, r, k0), eave + 0.05), up(mid(ridge[0], ridge[1], k0), top), up(mid(ridge[0], ridge[1], k1), top), up(mid(q, r, k1), eave + 0.05), hex)
        }
      }
      s.bar(up(ridge[0], top), up(ridge[1], top), 0.09, hex)
      for (const [x, z] of drawnIn(ring, 0.12)) {
        s.block(x, z, 0.1, lawn, eave, hex, 64.6)
        strip(slim, [x, lawn, z], [x, eave, z], 0.14)
      }
      return
    }
    case 'bench': {
      const long = t.long ?? 2
      plank(s, p, u, v, lawn + 0.46, long, 0.28, 0.05, t.color ?? board)
      const n = Math.max(2, Math.round(long / 1.9) + 1)
      for (let i = 0; i < n; i++) {
        const q = go(0, (long - 0.4) * (i / (n - 1) - 0.5))
        s.bar(up(q, lawn), up(q, lawn + 0.43), 0.06, steel)
        if (t.back) s.bar(up(go(-0.14, 0, q), lawn + 0.43), up(go(-0.24, 0, q), lawn + 0.86), 0.05, steel)
      }
      if (t.back) for (const y of [0.62, 0.8]) box(s, up(go(-0.2 - (y - 0.62) * 0.25, 0), lawn + y), [v[0] * (long / 2), 0, v[1] * (long / 2)], [0, 0.06, 0], [u[0] * 0.02, 0, u[1] * 0.02], t.color ?? board)
      return
    }
    case 'bleacher': {
      const [long, rows] = [t.long ?? 4, t.rows ?? 3]
      for (let r = 0; r < rows; r++) {
        // The front row is the lowest, and looks at the field.
        const back = -r * 0.62
        plank(s, go(back, 0), u, v, lawn + 0.42 + r * 0.38, long, 0.26, 0.05, board)
        if (r) plank(s, go(back + 0.34, 0), u, v, lawn + 0.2 + r * 0.38, long, 0.26, 0.04, steel)
      }
      const n = Math.max(2, Math.round(long / 1.8) + 1)
      for (let i = 0; i < n; i++) {
        const q = (long - 0.3) * (i / (n - 1) - 0.5)
        s.bar(up(go(0.1, q), lawn + 0.05), up(go(-rows * 0.62 + 0.4, q), lawn + 0.05), 0.06, steel)
        s.bar(up(go(0.05, q), lawn + 0.3), up(go(-rows * 0.62 + 0.55, q), lawn + 0.36 + (rows - 1) * 0.38), 0.06, steel)
        for (let r = 0; r < rows; r++) s.bar(up(go(-r * 0.62, q), lawn), up(go(-r * 0.62, q), lawn + 0.4 + r * 0.38), 0.05, steel)
      }
      return
    }
    case 'rail':
      for (const y of [high, high / 2]) s.bar(up(ring[0], lawn + y), up(ring[1], lawn + y), 0.05, pipe)
      for (let i = 0; i <= 3; i++) s.bar(up([ring[0][0] + ((ring[1][0] - ring[0][0]) * i) / 3, ring[0][1] + ((ring[1][1] - ring[0][1]) * i) / 3], lawn), up([ring[0][0] + ((ring[1][0] - ring[0][0]) * i) / 3, ring[0][1] + ((ring[1][1] - ring[0][1]) * i) / 3], lawn + high), 0.05, pipe)
      return
    case 'plate': {
      // Seventeen inches across, its point toward the backstop.
      const h = 0.216
      s.flat([go(h, -h), go(h, h), go(0, h), go(-h, 0), go(0, -h)], [], level + 0.03, '#f7f5ee')
      return
    }
    case 'base':
      box(s, up(p, level + 0.035), [u[0] * 0.19, 0, u[1] * 0.19], [0, 0.04, 0], [v[0] * 0.19, 0, v[1] * 0.19], '#f7f5ee')
      return
    case 'rubber':
      // On a mound it lies as high as the mound is.
      box(s, up(p, level + 0.03 + high), [v[0] * 0.305, 0, v[1] * 0.305], [0, 0.035, 0], [u[0] * 0.076, 0, u[1] * 0.076], '#f7f5ee')
      return
    case 'board': {
      // A scoreboard. No source shows its face: it has the frame and the windows for numbers that such a board has as a rule, unlit,
      // and not a word, for none is known.
      const [a, b] = ring
      const l = long2(a, b)
      const d: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
        n: XY = [-d[1], d[0]]
      const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const [lo, hi] = [lawn + t.low!, lawn + high]
      box(s, up(m, (lo + hi) / 2), [d[0] * (l / 2), 0, d[1] * (l / 2)], [0, (hi - lo) / 2, 0], [n[0] * 0.1, 0, n[1] * 0.1], '#33463c', '#c9ccc5')
      const front = n[0] * u[0] + n[1] * u[1] >= 0 ? 1 : -1
      /** A plate on its face, between two shares of its width and of its height, `off` meters out from it. */
      const plate = (k0: number, y0: number, k1: number, y1: number, off: number, tone: string, side = front) => {
        const q = (k: number, y: number) => up([a[0] + d[0] * l * k + n[0] * (0.1 + off) * side, a[1] + d[1] * l * k + n[1] * (0.1 + off) * side], lo + (hi - lo) * y)
        s.quad(q(k0, y0), q(k1, y0), q(k1, y1), q(k0, y1), tone)
      }
      const rim = 0.07
      for (const side of [-1, 1]) for (const y of [0, 1 - rim / (hi - lo)]) plate(0, y, 1, y + rim / (hi - lo), 0.006, '#d9dbd4', side)
      for (const k of [0, 1 - rim / l]) plate(k, 0, k + rim / l, 1, 0.006, '#d9dbd4')
      // The two scores, the inning between them, and below them the four small numbers of a count.
      for (const [k, wide, y0, y1] of [[0.11, 0.21, 0.5, 0.84], [0.45, 0.1, 0.54, 0.84], [0.68, 0.21, 0.5, 0.84], [0.13, 0.09, 0.16, 0.38], [0.35, 0.09, 0.16, 0.38], [0.56, 0.09, 0.16, 0.38], [0.78, 0.09, 0.16, 0.38]]) {
        plate(k - 0.012, y0 - 0.035, k + wide + 0.012, y1 + 0.035, 0.012, '#aeb5ab')
        plate(k, y0, k + wide, y1, 0.02, '#12181a')
        if (wide > 0.15) plate(k + wide / 2 - 0.004, y0, k + wide / 2 + 0.004, y1, 0.026, '#3a4543')
      }
      for (const k of [0.16, 0.84]) s.block(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0.14, lawn, lo, steel, (Math.atan2(d[1], d[0]) * 180) / Math.PI)
      return
    }
    case 'hoop': {
      // A post behind the line, an arm over it, the board, the ring and its net.
      const y = lawn + high
      pole(s, go(-0.7, 0), 0.15, lawn, y - 0.35, '#8b908e', 0.13, 6)
      s.bar(up(go(-0.7, 0), y - 0.4), up(go(0.32, 0), y + 0.25), 0.1, '#8b908e')
      strip(slim, up(go(-0.7, 0), lawn), up(go(-0.7, 0), y - 0.35), 0.17)
      strip(slim, up(go(-0.7, 0), y - 0.4), up(go(0.32, 0), y + 0.25), 0.14)
      box(s, up(go(0.4, 0), y + 0.3), [v[0] * 0.76, 0, v[1] * 0.76], [0, 0.46, 0], [u[0] * 0.03, 0, u[1] * 0.03], '#e9ebe6')
      const f = 0.435
      for (const [n0, y0, n1, y1] of [[-0.3, 0.02, 0.3, 0.02], [0.3, 0.02, 0.3, 0.46], [0.3, 0.46, -0.3, 0.46], [-0.3, 0.46, -0.3, 0.02]]) s.bar(up(go(f, n0), y + y0), up(go(f, n1), y + y1), 0.045, '#c0563c')
      const c = go(0.7, 0)
      const rim = (i: number, r: number): XY => [c[0] + Math.cos((i / 10) * Math.PI * 2) * r, c[1] + Math.sin((i / 10) * Math.PI * 2) * r]
      s.bar(up(go(0.42, 0), y), up(go(0.5, 0), y), 0.1, '#c75a34')
      for (let i = 0; i < 10; i++) {
        s.bar(up(rim(i, 0.23), y), up(rim(i + 1, 0.23), y), 0.03, '#c75a34')
        s.bar(up(rim(i, 0.23), y), up(rim(i + 0.8, 0.14), y - 0.42), 0.018, '#ece9e0')
        s.bar(up(rim(i, 0.23), y), up(rim(i - 0.8, 0.14), y - 0.42), 0.018, '#ece9e0')
      }
      return
    }
    case 'screen': {
      // A frame of pipe in the shape of an L with netting in it, for who throws to stand behind.
      const w = (t.long ?? 2.1) / 2
      const [y0, y1, y2] = [lawn + 0.04, lawn + 1.15, lawn + high]
      const q = (n: number, y: number) => up(go(0, n), y)
      if (t.whole) {
        // One that is wheeled about: a frame with a net all over it, a brace behind each side, and its two feet.
        for (const [a, b] of [[q(-w, y0 + 0.1), q(w, y0 + 0.1)], [q(w, y0), q(w, y2)], [q(w, y2), q(-w, y2)], [q(-w, y2), q(-w, y0)]]) s.bar(a, b, 0.055, t.color ?? '#2f3331')
        for (const n of [-w, w]) {
          s.bar(up(go(-0.75, n), y0), up(go(0.35, n), y0), 0.055, '#2f3331')
          s.bar(up(go(-0.7, n), y0), q(n, y0 + (y2 - y0) * 0.6), 0.045, '#2f3331')
        }
        for (const i of [0, 1]) panels.add(go(i * -0.05, -w), go(i * -0.05, w), y0 + 0.1, y2, 'net', new T.Color(t.color ?? '#33383a'), i * 0.02)
        for (const [a, b] of [[q(-w, y0), q(-w, y2)], [q(w, y0), q(w, y2)], [q(-w, y2), q(w, y2)]]) strip(slim, a, b, 0.14)
        return
      }
      for (const [a, b] of [[q(-w, y0), q(w, y0)], [q(w, y0), q(w, y1)], [q(w, y1), q(0.05, y1)], [q(0.05, y1), q(0.05, y2)], [q(0.05, y2), q(-w, y2)], [q(-w, y2), q(-w, y0)]]) s.bar(a, b, 0.05, '#2f3331')
      for (const n of [-w, w]) s.bar(up(go(-0.55, n), y0), up(go(0.55, n), y0), 0.05, '#2f3331')
      const net = new T.Color('#33383a')
      panels.add(go(0, -w), go(0, w), y0, y1, 'net', net)
      panels.add(go(0, -w), go(0, 0.05), y1, y2, 'net', net)
      return
    }
    case 'curtain': {
      // Netting drawn up to its cable and tied there: two sheets of it in folds, wider apart toward the bottom, whose lower edge hangs in swags.
      const [a, b] = ring
      const l = long2(a, b),
        n = Math.round(l / 0.32)
      const d: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      const tone = new T.Color(hex)
      const place = (i: number, off: number): XY => [a[0] + d[0] * ((l * i) / n) - d[1] * off, a[1] + d[1] * ((l * i) / n) + d[0] * off]
      // It is tied to the cable every meter and a half or so, and bulges and sags between the ties.
      const ties = Math.max(1, Math.round(l / 1.6))
      const sag = (i: number) => Math.abs(Math.sin((i / n) * Math.PI * ties))
      const half = (t.wide ?? 0.4) / 2
      for (const side of [-1, 1]) {
        const top = (i: number) => up(place(i, side * 0.03), lawn + high - 0.06 * sag(i))
        const foot = (i: number) => up(place(i, side * half * (0.55 + 0.45 * sag(i)) * (i % 2 ? 1 : 0.35)), lawn + t.low! + 0.35 * (1 - sag(i)) + (i % 2 ? 0.05 : 0))
        for (let i = 0; i < n; i++) {
          panels.sheet([foot(i), foot(i + 1), top(i + 1)], tone)
          panels.sheet([foot(i), top(i + 1), top(i)], tone)
          // One fold in two is thick enough for its shadow to be seen: what falls on the carpet is half light.
          if (side > 0 && i % 2) strip(slim, foot(i), top(i), 0.16)
        }
      }
      strip(slim, up(a, lawn + high), up(b, lawn + high), 0.12)
      return
    }
    case 'cable':
      s.bar(up(ring[0], lawn + high), up(ring[1], lawn + high), 0.03, '#2b2f2e')
      return
    case 'deck': {
      // A deck on four posts with a panel on two of its sides.
      const y = lawn + high,
        top = lawn + (t.top ?? high + 1)
      s.flat(ring, [], y, hex)
      s.band(ring, y - 0.1, y, '#8f8a7e')
      for (const q of ring) s.block(...q, 0.1, lawn, top, '#c9ccc8')
      for (const i of [0, 2]) s.quad(up(ring[i], y + 0.08), up(ring[i + 1], y + 0.08), up(ring[i + 1], top - 0.12), up(ring[i], top - 0.12), hex)
      for (const i of [1, 3]) s.bar(up(ring[i], top - 0.1), up(ring[(i + 1) % 4], top - 0.1), 0.05, hex)
      // The climbing side: rungs from the ground up.
      for (let k = 1; k * 0.3 < high; k++) s.bar(up(ring[1], lawn + k * 0.3), up(ring[2], lawn + k * 0.3), 0.04, '#c9ccc8')
      return
    }
    case 'slide': {
      const w = (t.wide ?? 0.5) / 2
      let run = 0
      const whole = ring.slice(1).reduce((n, q, i) => n + long2(ring[i], q), 0)
      const pts: [XY, number][] = ring.map((q, i) => {
        if (i) run += long2(ring[i - 1], q)
        return [q, run / whole]
      })
      // It leaves the deck level, falls, and runs out just over the ground.
      const steps = Array.from({ length: 9 }, (_, i) => i / 8).map((k) => {
        const j = Math.max(1, pts.findIndex(([, m]) => m >= k - 1e-6))
        const [[a, m], [b, n]] = [pts[j - 1], pts[j]]
        const f = (k - m) / (n - m || 1)
        const d = long2(a, b)
        return { q: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as XY, side: [-(b[1] - a[1]) / d, (b[0] - a[0]) / d] as XY, y: lawn + 0.22 + (high - 0.22) * (1 - k * k * (3 - 2 * k)) }
      })
      for (let i = 0; i + 1 < steps.length; i++) {
        const [a, b] = [steps[i], steps[i + 1]]
        const e = (o: typeof a, k: number, rise: number): P => [o.q[0] + o.side[0] * w * k, o.y + rise, o.q[1] + o.side[1] * w * k]
        s.quad(e(a, -1, 0), e(a, 1, 0), e(b, 1, 0), e(b, -1, 0), hex)
        for (const k of [-1, 1]) s.quad(e(a, k, -0.03), e(b, k, -0.03), e(b, k, 0.17), e(a, k, 0.17), hex)
      }
      return
    }
    case 'umbrella': {
      const r = (t.wide ?? 3) / 2,
        n = 8
      pole(s, p, 0.1, lawn, lawn + high, '#d8d5cc', 0.1, 6)
      const edge = (i: number, y: number): P => [p[0] + Math.cos((i / n) * Math.PI * 2) * r, y, p[1] + Math.sin((i / n) * Math.PI * 2) * r]
      for (let i = 0; i < n; i++) {
        s.tri(edge(i + 1, lawn + t.low!), edge(i, lawn + t.low!), up(p, lawn + high), i % 2 ? hex : '#e6d9d0')
        s.quad(edge(i, lawn + t.low! - 0.16), edge(i + 1, lawn + t.low! - 0.16), edge(i + 1, lawn + t.low!), edge(i, lawn + t.low!), i % 2 ? hex : '#e6d9d0')
      }
      return
    }
    case 'table': {
      const long = t.long ?? 1.8
      plank(s, p, u, v, lawn + high, long, 0.75, 0.05, '#5d625c')
      for (const n of [-1, 1]) for (const m of [-1, 1]) s.bar(up(go(m * 0.28, n * (long / 2 - 0.25)), lawn), up(go(m * 0.28, n * (long / 2 - 0.25)), lawn + high), 0.06, '#4b504c')
      return
    }
    case 'picnic': {
      // A table with its two benches in one frame, as a park has them.
      const long = t.long ?? 2.2
      for (const m of [-0.25, 0, 0.25]) plank(s, go(m, 0), u, v, lawn + high, long, 0.22, 0.045, hex)
      for (const m of [-0.62, 0.62]) plank(s, go(m, 0), u, v, lawn + 0.45, long, 0.26, 0.045, hex)
      for (const n of [-1, 1]) {
        const q = n * (long / 2 - 0.35)
        s.bar(up(go(-0.7, q), lawn + 0.38), up(go(0.7, q), lawn + 0.38), 0.05, steel)
        for (const m of [-1, 1]) s.bar(up(go(m * 0.55, q), lawn), up(go(m * 0.18, q), lawn + high - 0.04), 0.055, steel)
      }
      return
    }
    case 'rider': {
      // A child's rider on a spring.
      pole(s, p, 0.2, lawn + 0.02, lawn + 0.4, '#8b908e', 0.16, 6)
      box(s, up(p, lawn + 0.56), [u[0] * 0.42, 0, u[1] * 0.42], [0, 0.16, 0], [v[0] * 0.12, 0, v[1] * 0.12], hex)
      box(s, up(go(0.36, 0), lawn + 0.84), [u[0] * 0.13, 0.04, u[1] * 0.13], [0, 0.17, 0], [v[0] * 0.1, 0, v[1] * 0.1], hex)
      s.bar(up(go(0.2, -0.25), lawn + 0.84), up(go(0.2, 0.25), lawn + 0.84), 0.045, '#d8d5cc')
      return
    }
    case 'bars': {
      for (const q of ring) {
        pole(s, q, 0.1, lawn, lawn + high, hex, 0.1, 6)
        strip(slim, up(q, lawn), up(q, lawn + high), 0.13)
      }
      for (let i = 0; i + 1 < ring.length; i++) {
        s.bar(up(ring[i], lawn + high - 0.05), up(ring[i + 1], lawn + high - 0.05), 0.055, hex)
        strip(slim, up(ring[i], lawn + high - 0.05), up(ring[i + 1], lawn + high - 0.05), 0.1)
        // Every other side has a lower bar as well, for dips and for a foot.
        if (i % 2) s.bar(up(ring[i], lawn + 1.1), up(ring[i + 1], lawn + 1.1), 0.05, hex)
      }
      return
    }
    case 'wave': {
      const [a, b] = ring
      const n = 18
      const q = (i: number): P => [a[0] + ((b[0] - a[0]) * i) / n, lawn + high - 0.22 + Math.sin((i / n) * Math.PI * 5) * 0.2, a[1] + ((b[1] - a[1]) * i) / n]
      for (let i = 0; i < n; i++) {
        s.bar(q(i), q(i + 1), 0.06, hex)
        strip(slim, q(i), q(i + 1), 0.1)
      }
      for (const i of [0, n / 2, n]) {
        pole(s, [q(i)[0], q(i)[2]], 0.1, lawn, q(i)[1], hex, 0.1, 6)
        strip(slim, [q(i)[0], lawn, q(i)[2]], q(i), 0.13)
      }
      return
    }
    case 'sign':
      s.bar(up(p, lawn), up(p, lawn + high), 0.08, '#5a5f5c')
      box(s, up(p, lawn + high - 0.42), [v[0] * 0.24, 0, v[1] * 0.24], [0, 0.4, 0], [u[0] * 0.03, 0, u[1] * 0.03], '#4a5450')
      return
    case 'cup':
      disc(s, p, 0.1, level + 0.025, '#f4f3ec', 10)
      return
    case 'trampoline': {
      // A ring on legs, the pad over its springs and the mat inside it.
      const r = t.wide ?? 2,
        n = 20,
        y = lawn + high
      const e = (i: number, k: number, h = y): P => [p[0] + Math.cos((i / n) * Math.PI * 2) * k, h, p[1] + Math.sin((i / n) * Math.PI * 2) * k]
      disc(s, p, r * 0.8, y - 0.03, '#23282a', n)
      for (let i = 0; i < n; i++) {
        s.quad(e(i, r * 0.79), e(i, r), e(i + 1, r), e(i + 1, r * 0.79), hex)
        s.quad(e(i, r, y - 0.07), e(i + 1, r, y - 0.07), e(i + 1, r), e(i, r), hex)
        if (i % 4 === 0) s.bar(e(i, r * 0.94, lawn), e(i, r * 0.94, y - 0.05), 0.05, pipe)
      }
      if (!t.top) return
      // Round some there is a net on eight padded posts, which lean out a little from the ring.
      const post = (i: number, h: number, k: number): P => [p[0] + Math.cos(((i + 0.5) / 8) * Math.PI * 2) * k, h, p[1] + Math.sin(((i + 0.5) / 8) * Math.PI * 2) * k]
      const high2 = lawn + t.top
      for (let i = 0; i < 8; i++) {
        const [a, b, c, d] = [post(i, lawn + 0.1, r * 1.01), post(i, high2, r * 1.05), post(i + 1, high2, r * 1.05), post(i, y, r * 0.98)]
        s.bar(a, b, 0.055, '#5c605d')
        s.bar(b, c, 0.02, '#3b403e')
        strip(slim, a, b, 0.14)
        panels.add([d[0], d[2]], [post(i + 1, y, r * 0.98)[0], post(i + 1, y, r * 0.98)[2]], y, high2, 'net', new T.Color('#2e3433'))
      }
      return
    }
    case 'cloth': {
      // Cloth stretched between two edges, the first half of the ring one of them and the second the other, on its way back. It is
      // sewn of lengths, and no two of them have faded alike.
      const tops = t.high as number[],
        n = ring.length
      for (let i = 0; i + 1 < n / 2; i++) {
        const [a, b, c, d] = [i, i + 1, n - 2 - i, n - 1 - i].map((k): P => up(ring[k], lawn + tops[k]))
        const parts = Math.max(1, Math.round(long2(ring[i], ring[i + 1]) / 1.9))
        const mix = (p0: P, p1: P, k: number) => p0.map((v2, j) => v2 + (p1[j] - v2) * k) as P
        for (let k = 0; k < parts; k++) s.quad(mix(a, b, k / parts), mix(a, b, (k + 1) / parts), mix(d, c, (k + 1) / parts), mix(d, c, k / parts), toned(hex, [0, 0.07, -0.06, 0.03][(k + i) % 4]))
      }
      return
    }
    case 'roll': {
      // A mat folded once and laid along a line: two lengths of it with the fold between them.
      const [a, b] = ring
      const l = long2(a, b),
        half = (t.wide ?? 0.4) / 2
      const d: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      const [lo, hi] = [lawn + t.low!, lawn + high]
      const round: [number, number][] = [[-half, lo], [-half, hi - 0.1], [-half * 0.55, hi], [half * 0.55, hi], [half, hi - 0.1], [half, lo]]
      const parts = l > 1.6 ? 2 : 1
      for (let k = 0; k < parts; k++) {
        const [m0, m1] = [(l * k) / parts + 0.02, (l * (k + 1)) / parts - 0.02]
        const q = (m: number, [off, y]: [number, number]): P => [a[0] + d[0] * m - d[1] * off, y, a[1] + d[1] * m + d[0] * off]
        for (let i = 0; i + 1 < round.length; i++) s.quad(q(m0, round[i]), q(m1, round[i]), q(m1, round[i + 1]), q(m0, round[i + 1]), hex)
        for (const m of [m0, m1]) for (let i = 1; i + 1 < round.length; i++) s.tri(q(m, round[0]), q(m, round[i]), q(m, round[i + 1]), toned(hex, -0.12))
      }
      return
    }
    case 'block': {
      // A low block with a dark end.
      const [long, wide] = [(t.long ?? 1.5) / 2, (t.wide ?? 0.4) / 2]
      box(s, up(go(0.12, 0), lawn + high / 2 + 0.05), [v[0] * wide, 0, v[1] * wide], [0, high / 2 + 0.05, 0], [u[0] * (long - 0.14), 0, u[1] * (long - 0.14)], hex)
      box(s, up(go(-long + 0.14, 0), lawn + high / 2 + 0.05), [v[0] * wide * 0.96, 0, v[1] * wide * 0.96], [0, high / 2 + 0.04, 0], [u[0] * 0.13, 0, u[1] * 0.13], '#3a3835')
      return
    }
    case 'booth': {
      // The front of a scorers' house, which looks at the plate from under the edge of its roof: a long opening upstairs with a
      // counter in it, a door and a hatch below, and the posts that hold the roof. `p` is the middle of the wall's foot.
      const [long, out] = [t.long ?? 10, t.wide ?? 1.3]
      const q = (m: number, n: number, y: number) => up(go(m, n), lawn + y)
      const face = (n0: number, y0: number, n1: number, y1: number, m: number, tone: string) => s.quad(q(m, n0, y0), q(m, n1, y0), q(m, n1, y1), q(m, n0, y1), tone)
      const [w, sill, head] = [long / 2 - 0.75, 3.15, 4.5]
      face(-w - 0.1, sill - 0.1, w + 0.1, head + 0.1, 0.03, '#d5d2c7')
      face(-w, sill, w, head, 0.045, '#1b2022')
      // What light gets in shows the counter and the back wall a little way down.
      face(-w, head - 0.28, w, head, 0.05, '#101415')
      const posts = Math.round((w * 2) / 1.75)
      for (let i = 1; i < posts; i++) face(-w + (w * 2 * i) / posts - 0.04, sill, -w + (w * 2 * i) / posts + 0.04, head, 0.07, '#cfccc1')
      box(s, q(0.16, 0, sill - 0.05), [v[0] * (w + 0.12), 0, v[1] * (w + 0.12)], [0, 0.035, 0], [u[0] * 0.17, 0, u[1] * 0.17], '#b9b3a3')
      // Below: a steel door toward one end, and a hatch with its shutter down.
      face(-w - 0.02, 0.02, -w + 1.04, 2.16, 0.03, '#c9c6bb')
      face(-w + 0.06, 0.02, -w + 0.96, 2.08, 0.045, '#5a625e')
      face(0.4, 1.02, 3.1, 2.2, 0.03, '#c9c6bb')
      for (let i = 0; i < 8; i++) face(0.48, 1.1 + i * 0.1275, 3.02, 1.1 + (i + 1) * 0.1275, 0.045 + (i % 2) * 0.012, i % 2 ? '#8f948f' : '#a2a7a1')
      // The band under the floor of the upper storey.
      face(-long / 2, 2.72, long / 2, 2.86, 0.025, '#b8b4a7')
      for (const n of [-long / 2 + 0.1, 0, long / 2 - 0.1]) {
        s.block(...go(out - 0.14, n), 0.13, lawn, lawn + high, '#c9ccc8', t.faces)
        strip(slim, q(out - 0.14, n, 0), q(out - 0.14, n, high), 0.16)
      }
      return
    }
  }
}

/** The clay, grass and lines of the places named, as one sheet. */
export function groundsOf(data: Fields, places: string[]) {
  const turf = new Turf()
  const mine = data.grounds.filter((g) => places.includes(g.place))
  for (const { rise } of mine) if (rise) turf.rises.push({ ...rise, at: at(rise.at) })
  for (const g of mine) {
    if (g.kind === 'lines') continue
    const ring = g.ring.map(at)
    if (g.kind === 'stain') turf.stain(ring, g.color, g.deep ?? 0.4)
    else turf.piece(ring, g.color, mownAs(g), g.soft ?? 0)
  }
  // A tennis court's lines are two inches wide, and are laid on the court as it was measured. Its net stands with the fences.
  for (const g of mine) if (g.kind === 'lines') {
    const ring = g.ring.map(at)
    for (const l of courtLines([...ring, ring[0]])) {
      if (l.net) continue
      const [a, b, c, d] = l.quad
      const long = long2(a, b) > long2(a, d)
      const mid = (p: XY, q: XY): XY => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      turf.line(long ? [mid(a, d), mid(b, c)] : [mid(a, b), mid(d, c)], 0.06, g.color, 0.12)
    }
  }
  for (const l of data.lines) if (places.includes(l.place)) turf.line(l.line.map(at), l.wide, l.color, l.wear ?? 0)
  return turf
}

/**
 * The clipped hedge and the mown grass behind it, between the tennis courts and the wild growth of the shore. The lidar's low
 * clumps there are lengths of that hedge, and were read as mangroves: none of those is planted here.
 */
const mownStrip: XY[] = [[276, -1283], [285.6, -1262], [299.5, -1233.2], [305.2, -1221], [310.6, -1223.6], [300.5, -1245], [297.6, -1248.6], [294.6, -1253.5], [290.5, -1262.5], [289.5, -1267.5], [282.6, -1282]]
export const mown = (x: number, z: number) => {
  let hit = false
  for (let i = 0, j = mownStrip.length - 1; i < mownStrip.length; j = i++) {
    const [[ax, az], [bx, bz]] = [mownStrip[i], mownStrip[j]]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit
  }
  return hit
}

/** The hour of the evening the lamps go out. No source gives it, and ten is what a city's courts and fields keep as a rule. */
export const lampsOut = 22
/** How bright the ground lies under them, beside what the sky gives it at night. */
const lampStrength = 0.6
/** The lamps over the fields and the courts: where each of their heads hangs, and the place on the ground it lights, `reach` meters round it. */
export function lampsOver(things: Thing[]) {
  const lamps: Lamp[] = []
  for (const t of things) {
    if (t.kind !== 'mast' && t.kind !== 'lamp') continue
    const p = at(t.at!),
      high = t.high as number,
      y = lawn + high
    const add = (n: number, [x, z]: XY, h: number, [px, pz]: XY, reach: number, size: number) => lamps.push({ id: `${t.id}-${n}`, form: 'cobra', head: [x, h, z], pool: [px, level + 0.05, pz], reach, size })
    if (t.kind === 'mast') {
      // As `stand` hangs them: rows of heads along a crossarm, tipped to a place about as far out as the mast is high.
      const [u, v] = along(t.faces ?? 0)
      const heads = t.heads ?? 4,
        rows = heads > 4 ? 2 : 1,
        each = Math.ceil(heads / rows)
      for (let i = 0; i < heads; i++) {
        const row = Math.floor(i / each),
          n = row ? heads - each : each
        const off = 0.78 * ((i % each) - (n - 1) / 2)
        const [out, side] = [high * (1.1 + row * 0.35), off * 4]
        add(i, [p[0] + u[0] * 0.66 + v[0] * off, p[1] + u[1] * 0.66 + v[1] * off], y - 0.4 - row * 0.95, [p[0] + u[0] * out + v[0] * side, p[1] + u[1] * out + v[1] * side], high * 1.15, 1.2)
      }
    } else
      armsOf(t).forEach((turn, i) => {
        const [u] = along((t.faces ?? 0) + turn)
        const far = armOf(t) + 0.2
        add(i, [p[0] + u[0] * far, p[1] + u[1] * far], y - 0.14, [p[0] + u[0] * (far + 3.4), p[1] + u[1] * (far + 3.4)], t.heads === 1 ? 6.5 : 9.5, 0.8)
      })
  }
  return lamps
}
/** How much light a place gets, from none to 1: each lamp gives most where it is aimed and less all round, and many together no more than a field needs. */
export function litAt(lamps: Lamp[], x: number, z: number) {
  let sum = 0
  for (const { pool, reach } of lamps) {
    const r = ((x - pool[0]) ** 2 + (z - pool[2]) ** 2) / (reach * reach)
    if (r < 5) sum += Math.exp(-r * 1.4) * (reach > 12 ? 0.4 : 0.55)
  }
  return 1 - Math.exp(-sum)
}
/** The light over both pieces of ground as one small picture, each in its half. */
export function lightMap(lamps: Lamp[], side = 64) {
  const bytes = new Uint8Array(side * 2 * side)
  lampedBoxes.forEach(([x0, z0, wide, deep], half) => {
    const mine = lamps.filter(({ pool, reach }) => pool[0] > x0 - reach * 2 && pool[0] < x0 + wide + reach * 2 && pool[2] > z0 - reach * 2 && pool[2] < z0 + deep + reach * 2)
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) bytes[j * side * 2 + half * side + i] = Math.round(255 * litAt(mine, x0 + ((i + 0.5) / side) * wide, z0 + ((j + 0.5) / side) * deep))
  })
  return bytes
}
/**
 * What stands on the lit ground, as the lamps show it: the same faces once more, each corner in its own color by the light it
 * gets, to be added to what the night leaves of them. Slender parts and what no lamp reaches are left out, and so are the lamps'
 * own masts from a little over the height of a roof. The lamps are aimed over the roofs beside a field and not at them, so those get little.
 */
export function litThings(solids: T.BufferGeometry[], lamps: Lamp[]) {
  const places: number[] = [],
    shades: number[] = []
  for (const g of solids) {
    const [at, way, color] = ['position', 'normal', 'color'].map((name) => g.getAttribute(name) as T.BufferAttribute)
    for (let i = 0; i < at.count / 3; i++) {
      if (widthOf(at.array, i) < 0.045) continue
      const got = [0, 1, 2].map((k) => {
        const n = i * 3 + k
        return litAt(lamps, at.getX(n), at.getZ(n)) * (1 - clamp((at.getY(n) - lawn - 4) / 5, 0, 1)) * (0.5 + 0.5 * Math.abs(way.getY(n))) * (way.getY(n) > 0.5 && at.getY(n) > lawn + 2.1 ? 0.25 : 1)
      })
      if (Math.max(...got) < 0.05) continue
      for (const k of [0, 1, 2]) {
        const n = i * 3 + k
        places.push(at.getX(n), at.getY(n), at.getZ(n))
        shades.push(...[color.getX(n), color.getY(n), color.getZ(n)].map((c) => c * got[k]))
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(places, 3))
  g.setAttribute('color', new T.BufferAttribute(new Uint8Array(shades.map((c) => Math.round(clamp(c, 0, 1) * 255))), 3, true))
  return g
}

/**
 * All of it, for the town of today: `group` to add there, empty until its data has come, and then `arrived` is called. `detail`
 * leaves out what a view with so many pixels to the meter cannot show, and says whether what throws a shadow has changed. `glow`
 * lights the lamps, by how dark it is and the time.
 */
export function fields(arrived: () => void, given?: Fields) {
  const group = new T.Group()
  group.name = 'Fields and courts'
  const flat = ground(),
    matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    seen = woven()
  const casting: T.Group[] = []
  const sheets: { mesh: T.Mesh; large: boolean }[] = [],
    stood: T.Group[] = [],
    solids: T.BufferGeometry[] = []
  let gone = false,
    held = NaN,
    known: Thing[] = [],
    shine: ReturnType<typeof lampGlow>[] | undefined,
    lit: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined,
    [minute, hour] = [NaN, 12]
  function make(data: Fields) {
    for (const [name, places] of Object.entries(clusters)) {
      // Each place is a sheet of its own, so that a view of one draws no other. Where two touch the later lies on top, as in one sheet.
      for (const [i, place] of places.entries()) {
        const turf = groundsOf(data, [place])
        if (!turf.places.length) continue
        const mesh = new T.Mesh(turf.geometry(), flat)
        mesh.name = name
        mesh.receiveShadow = true
        // After the ground and all that is solid, and before the water, the glass and the nets.
        mesh.renderOrder = 0.3 + i * 0.001
        mesh.raycast = () => {}
        group.add(mesh)
        sheets.push({ mesh, large: name === 'ball' || name === 'tennis' })
      }
      const slim = new Sheet()
      for (const place of places) {
        const things = data.things.filter((t) => t.place === place)
        if (!things.length) continue
        const kit = { frame: new Sheet(), panels: new Panels(), slim }
        for (const t of things) stand(kit, t)
        const g = standing(kit, matt, seen, casting)
        // The patches share the corners of the whole, so any one of them has them all.
        if (!kit.frame.empty) solids.push(((g.children[0] as T.Group).children[0] as T.Mesh).geometry)
        g.name = place
        g.visible = false
        group.add(g)
        stood.push(g)
      }
      if (!slim.empty) {
        // Drawn in the shadow map and nowhere else: of its triangles none is in the picture itself.
        const geometry = slim.geometry(),
          all = geometry.getAttribute('position').count
        geometry.computeBoundingSphere()
        geometry.setDrawRange(0, 0)
        const mesh = new T.Mesh(geometry, matt)
        mesh.name = name + ', shadows of poles'
        mesh.castShadow = mesh.userData.casts = true
        mesh.raycast = () => {}
        mesh.onBeforeShadow = () => geometry.setDrawRange(0, all)
        mesh.onAfterShadow = () => geometry.setDrawRange(0, 0)
        const g = new T.Group()
        g.visible = false
        g.add(mesh)
        group.add(g)
        casting.push(g)
        stood.push(g)
      }
    }
    known = data.things
    held = NaN
  }
  if (given) make(given)
  else
    void again(() => import('../../data/scene/fields-2026.json'), () => !gone).then((m) => {
      if (gone || !m) return
      make((m.default ?? m) as unknown as Fields)
      arrived()
    })
  return {
    group,
    /** What stands up, whose shadows the scene may limit to its view (patches.ts). */
    casting,
    detail(sharp = Infinity) {
      // The grain is on the card once any surface has been drawn with it, and never on a machine too slow for it.
      rough.value = shared.atlasGrain.value ? 1 : 0
      if (sharp === held) return false
      held = sharp
      for (const s of sheets) s.mesh.visible = s.large || sharp >= seenFrom
      let changed = false
      for (const g of stood) {
        const on = sharp >= standsFrom
        if (g.visible !== on) changed = true
        g.visible = on
        if (on) for (const part of g.children) (part.userData.thin as ((sharp: number) => boolean) | undefined)?.(sharp)
      }
      return changed
    },
    /** Lights the lamps: `share` is how far the lamps of the streets are on, `when` the time of the picture. Without a time it is day. */
    glow(share: number, when?: number) {
      if (when !== undefined && share > 0 && Math.floor(when / 60000) !== minute) [minute, hour] = [Math.floor(when / 60000), wallOf(when).hour]
      const on = when !== undefined && share > 0.01 && known.length && hour >= 12 && hour < lampsOut ? share : 0
      light.fieldLit.value = on * lampStrength
      if (on && !shine) {
        const lamps = lampsOver(known)
        const picture = new T.DataTexture(lightMap(lamps), 128, 64, T.RedFormat)
        picture.magFilter = picture.minFilter = T.LinearFilter
        picture.needsUpdate = true
        light.fieldLight.value = picture
        // The heads themselves, and what of their light falls on the ground beside the fields.
        const white: [number, number, number] = [0.93, 0.97, 1]
        shine = [lampGlow(lamps.map((l) => ({ ...l, reach: 0 })), white), lampGlow(lamps.filter((l) => l.reach < 12 || l.id.endsWith('-1')).map((l) => ({ ...l, size: 0, reach: l.reach * 1.5 })), white)]
        shine.forEach(({ mesh }, i) => {
          mesh.name = i ? 'Light beside the fields' : 'Lamps of the fields and the courts'
          // The fields lie over the second of them, for they have light of their own.
          if (i) mesh.renderOrder = 0.25
          group.add(mesh)
        })
        lit = new T.Mesh(litThings(solids, lamps), new T.MeshBasicMaterial({ vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
        lit.name = 'What stands in the light of the fields'
        lit.renderOrder = 0.35
        lit.raycast = () => {}
        group.add(lit)
      }
      shine?.forEach(({ mesh, glow }, i) => {
        mesh.visible = on > 0
        glow(on * (i ? 0.4 : 1))
      })
      if (lit) {
        lit.visible = on > 0 && held >= standsFrom
        lit.material.color.setScalar(on * lampStrength * 0.85)
      }
    },
    dispose() {
      gone = true
      light.fieldLight.value?.dispose()
      light.fieldLight.value = null
      light.fieldLit.value = 0
      shine?.forEach((one) => one.dispose())
      lit?.material.dispose()
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      flat.dispose()
      matt.dispose()
      seen.dispose()
    },
  }
}
