// The cars that stand in the drives, the lots and along the curbs. Where each stands, which way it faces and what sort of
// car it is were read off the lidar and the photograph (scripts/scene/lots.py), and a few are dressing (scripts/parked.mjs).
// No make of car is drawn. There are some two thousand, of three bodies and the trailer for a boat, so a body is modeled once, near and far, and the
// card draws its copies: only those in view, and the near form only where a door is wider than a pixel or two.
import * as T from 'three'
import { paintOf } from './cars'
import { chance, type Frame } from './flora'
import { inView, packed } from './patches'
import { shadowed, shared } from './surface'

type V = [number, number, number]
/** What a face of a car is: rubber and trim, paint in the car's own color, or glass. */
const [matte, coat, glass] = [0, 1, 2]
const tones = { tire: '#26282a', arch: '#17191a', rim: '#a9adae', trim: '#3b3e40', lamp: '#eceee8', red: '#8f1d1a', pane: '#27323a', bed: '#3a3c3e', under: '#1b1c1c', grille: '#202325', white: '#ffffff' }

/** Gathers the faces of one body and rounds it off: where two faces of a kind meet at a slight angle they are lit as one curve. */
class Body {
  private faces: { p: [V, V, V]; n: V; tone: string; made: number }[] = []
  /** Every face is turned to look out from the middle line of the car, so that its corners may be given in either order round it. */
  private tri(a: V, b: V, c: V, tone: string, made: number) {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n: V = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    if (Math.hypot(...n) < 1e-7) return
    const [x, y, z] = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3)
    const out = n[0] * (x - Math.min(1.5, Math.max(-1.5, x))) + n[1] * (y - 0.55) + n[2] * z
    // What lies under the car faces up all the same.
    if (y < 0.1 ? n[1] > 0 : out >= 0) this.faces.push({ p: [a, b, c], n, tone, made })
    else this.faces.push({ p: [a, c, b], n: [-n[0], -n[1], -n[2]], tone, made })
  }
  quad(a: V, b: V, c: V, d: V, tone: string, made = matte) {
    this.tri(a, b, c, tone, made)
    this.tri(a, c, d, tone, made)
  }
  /** The same face on either side of the car. */
  pair(a: V, b: V, c: V, d: V, tone: string, made = matte) {
    const over = ([x, y, z]: V): V => [x, y, -z]
    this.quad(a, b, c, d, tone, made)
    this.quad(over(d), over(c), over(b), over(a), tone, made)
  }
  /** A skin drawn over sections from tail to nose, each a line from its foot on the right side to the middle of its top. */
  skin(ribs: V[][], tone = tones.white, made = coat) {
    for (let i = 0; i + 1 < ribs.length; i++) for (let k = 0; k + 1 < ribs[i].length; k++) this.pair(ribs[i][k], ribs[i][k + 1], ribs[i + 1][k + 1], ribs[i + 1][k], tone, made)
  }
  /** Closes the end of a skin. */
  end(rib: V[], tone = tones.white, made = coat) {
    for (let k = 0; k + 1 < rib.length; k++) {
      const middle = (p: V): V => [p[0], p[1], 0]
      const [a, b, c, d] = [rib[k], rib[k + 1], middle(rib[k + 1]), middle(rib[k])]
      this.pair(a, b, c, d, tone, made)
    }
  }
  disc(x: number, y: number, z: number, r: number, sides: number, tone: string, from = 0, to = Math.PI * 2) {
    for (let k = 0; k < sides; k++) {
      const [p, q] = [from + ((to - from) * k) / sides, from + ((to - from) * (k + 1)) / sides]
      const at = (t: number): V => [x + Math.cos(t) * r, Math.max(0, y + Math.sin(t) * r), z]
      const over = ([a, b]: V): V => [a, b, -z]
      this.tri([x, y, z], at(p), at(q), tone, matte)
      this.tri([x, y, -z], over(at(p)), over(at(q)), tone, matte)
    }
  }
  /** A bar of a frame from `a` to `b`, given by the middle of its top, `wide` and `deep`: its top and, near by, its two long sides, each facing its own way. */
  bar(a: V, b: V, wide: number, deep: number, tone: string, near: boolean) {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2])
    const [x, z] = [(-(b[2] - a[2]) / long) * wide * 0.5, ((b[0] - a[0]) / long) * wide * 0.5]
    const by = ([p, q, r]: V, k: number, down = 0): V => [p + x * k, q - down, r + z * k]
    const lay = (p: V, q: V, r: V, t: V, n: V) => this.faces.push({ p: [p, q, r], n, tone, made: matte }, { p: [p, r, t], n, tone, made: matte })
    lay(by(a, 1), by(b, 1), by(b, -1), by(a, -1), [0, 1, 0])
    if (near) for (const k of [1, -1]) lay(...((k > 0 ? [by(a, k, deep), by(b, k, deep), by(b, k), by(a, k)] : [by(b, k, deep), by(a, k, deep), by(a, k), by(b, k)]) as [V, V, V, V]), [x * k, 0, z * k])
  }
  geometry() {
    const { faces } = this
    const key = (p: V) => p.map((v) => Math.round(v * 500)).join()
    const round = new Map<string, typeof faces>()
    for (const f of faces) for (const p of f.p) round.set(key(p), [...(round.get(key(p)) ?? []), f])
    const places: number[] = [],
      normals: number[] = [],
      colors: number[] = [],
      kinds: number[] = []
    for (const f of faces) {
      const own = Math.hypot(...f.n)
      const { r, g, b } = new T.Color(f.tone)
      for (const p of f.p) {
        const n: V = [0, 0, 0]
        for (const o of round.get(key(p))!) {
          if (o.made !== f.made || (o.n[0] * f.n[0] + o.n[1] * f.n[1] + o.n[2] * f.n[2]) / own / Math.hypot(...o.n) < 0.72) continue
          for (const i of [0, 1, 2]) n[i] += o.n[i]
        }
        const long = Math.hypot(...n) || 1
        places.push(...p)
        normals.push(...n.map((v) => v / long))
        colors.push(r, g, b)
        kinds.push(f.made)
      }
    }
    const out = new T.BufferGeometry()
    out.setAttribute('position', new T.Float32BufferAttribute(places, 3))
    out.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    out.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    out.setAttribute('coat', new T.Float32BufferAttribute(kinds, 1))
    return out
  }
}
/**
 * The shape of a body, in meters, its nose toward +x. A section of the hull: how far along it is, its half width, how high its
 * sill and its waist are, how high the lid is and half of how wide. The cabin: where its glass begins and ends at the waist and at
 * the roof, the heights of the two, and the half widths.
 */
type Shape = {
  long: number
  wide: number
  hull: [x: number, wide: number, sill: number, waist: number, lid: number, lidWide: number][]
  cabin: { back: number; roofBack: number; roofFront: number; front: number; base: number; roof: number; wide: number; narrow: number; posts: number[] }
  wheel: number
  axles: [number, number]
  bed?: [number, number, number]
}
const shapes: Shape[] = [
  {
    long: 4.75, wide: 1.84, wheel: 0.33, axles: [-1.42, 1.4],
    hull: [[-2.37, 0.62, 0.42, 0.72, 0.84, 0.5], [-2.28, 0.82, 0.33, 0.8, 0.98, 0.66], [-1.9, 0.9, 0.26, 0.84, 1.02, 0.7], [-1.1, 0.92, 0.22, 0.86, 1.0, 0.72], [0.9, 0.92, 0.22, 0.84, 0.97, 0.74], [1.6, 0.9, 0.24, 0.76, 0.88, 0.7], [2.15, 0.84, 0.27, 0.62, 0.74, 0.6], [2.37, 0.62, 0.34, 0.52, 0.6, 0.44]],
    cabin: { back: -1.92, roofBack: -1.05, roofFront: 0.12, front: 1.02, base: 0.94, roof: 1.45, wide: 0.79, narrow: 0.58, posts: [-0.42] },
  },
  {
    long: 4.7, wide: 1.92, wheel: 0.37, axles: [-1.36, 1.38],
    hull: [[-2.35, 0.76, 0.45, 0.85, 1.02, 0.66], [-2.26, 0.9, 0.36, 0.92, 1.08, 0.78], [-1.2, 0.96, 0.3, 0.96, 1.08, 0.82], [0.9, 0.96, 0.3, 0.94, 1.07, 0.82], [1.6, 0.94, 0.32, 0.88, 1.02, 0.78], [2.12, 0.88, 0.35, 0.76, 0.93, 0.68], [2.35, 0.7, 0.42, 0.62, 0.76, 0.52]],
    cabin: { back: -2.24, roofBack: -1.86, roofFront: 0.22, front: 1.02, base: 1.04, roof: 1.7, wide: 0.84, narrow: 0.65, posts: [-1.22, -0.28] },
  },
  {
    long: 5.75, wide: 1.98, wheel: 0.4, axles: [-1.78, 1.86],
    hull: [[-2.87, 0.9, 0.55, 0.95, 1.18, 0.88], [-2.8, 0.97, 0.46, 1.0, 1.2, 0.93], [-0.7, 0.99, 0.4, 1.02, 1.2, 0.93], [1.5, 0.99, 0.4, 1.02, 1.17, 0.86], [2.4, 0.97, 0.42, 0.98, 1.12, 0.82], [2.76, 0.92, 0.45, 0.88, 1.03, 0.76], [2.87, 0.8, 0.5, 0.78, 0.9, 0.66]],
    cabin: { back: -0.78, roofBack: -0.6, roofFront: 0.85, front: 1.6, base: 1.14, roof: 1.86, wide: 0.88, narrow: 0.7, posts: [0.3] },
    bed: [-2.72, -0.86, 0.82],
  },
]
/** One body, drawn in full or, for a view of a whole block, as the few planes that make it a car. */
export function modeled({ long, wide, hull, cabin, wheel, axles, bed }: Shape, near: boolean) {
  const s = new Body()
  const { back, roofBack, roofFront, front, base, roof, wide: low, narrow, posts } = cabin
  // The ground under it sees no sky.
  s.quad([-long / 2 + 0.15, 0.03, wide / 2 - 0.02], [long / 2 - 0.2, 0.03, wide / 2 - 0.02], [long / 2 - 0.2, 0.03, -wide / 2 + 0.02], [-long / 2 + 0.15, 0.03, -wide / 2 + 0.02], tones.under)
  if (!near) {
    const [tail, nose] = [-long / 2, long / 2]
    const h = wide / 2
    const [sill, lid, bonnet] = [hull[2][2], hull[2][4], hull[hull.length - 2][4]]
    const rib = (x: number, w: number, y0: number, y: number): V[] => [[x, y0, w], [x, y * 0.86, w], [x, y, w * 0.8], [x, y + 0.02, 0]]
    const ribs = [rib(tail, h * 0.9, sill + 0.1, lid), rib(front - 0.1, h, sill, lid), rib(nose, h * 0.88, sill + 0.08, bonnet)]
    s.skin(ribs)
    s.end(ribs[0])
    s.end(ribs[2])
    const at = (x: number, y: number, w: number): V => [x, y, w]
    s.pair(at(back, base, low), at(roofBack, roof, narrow), at(roofFront, roof, narrow), at(front, base, low), tones.pane, glass)
    s.quad(at(front, base, low), at(roofFront, roof, narrow), at(roofFront, roof, -narrow), at(front, base, -low), tones.pane, glass)
    s.quad(at(back, base, -low), at(roofBack, roof, -narrow), at(roofBack, roof, narrow), at(back, base, low), tones.pane, glass)
    s.quad(at(roofBack, roof, narrow), at(roofBack, roof, -narrow), at(roofFront, roof, -narrow), at(roofFront, roof, narrow), tones.white, coat)
    if (bed) s.quad([bed[0], lid + 0.03, bed[2]], [bed[0], lid + 0.03, -bed[2]], [bed[1], lid + 0.03, -bed[2]], [bed[1], lid + 0.03, bed[2]], tones.bed)
    return s.geometry()
  }
  const ribs = hull.map(([x, w, sill, waist, lid, top]): V[] => [[x, sill, w - 0.05], [x, sill + (waist - sill) * 0.45, w], [x, waist, w - 0.015], [x, lid - 0.025, top + 0.07], [x, lid, top], [x, lid + 0.02, 0]])
  s.skin(ribs)
  s.end(ribs[0])
  s.end(ribs[ribs.length - 1])
  // The cabin: glass between its posts, the roof with its edges turned down.
  const side = (x: number, k: number, proud = 0): V => {
    // A place on the cabin's side: along at the waist, and as far up.
    const lean = x > (back + front) / 2 ? (roofFront - front) * clamp01((x - posts[posts.length - 1]) / (front - posts[posts.length - 1])) : (roofBack - back) * clamp01((posts[0] - x) / (posts[0] - back))
    return [x + lean * k, base + (roof - 0.07 - base) * k, low + (narrow + 0.03 - low) * k + proud]
  }
  s.pair(side(back, 0), side(back, 1), side(front, 1), side(front, 0), tones.white, coat)
  const stops = [back + 0.2, ...posts.flatMap((p) => [p - 0.045, p + 0.045]), front - 0.17]
  for (let i = 0; i + 1 < stops.length; i += 2) s.pair(side(stops[i], 0.06, 0.006), side(stops[i], 0.93, 0.006), side(stops[i + 1], 0.93, 0.006), side(stops[i + 1], 0.06, 0.006), tones.pane, glass)
  const line = (x: number, y: number, w: number): V[] => [[x, y - 0.07, w + 0.03], [x, y - 0.015, w - 0.05], [x, y + 0.015, w * 0.5], [x, y + 0.025, 0]]
  const tops = [line(roofBack, roof - 0.02, narrow), line((roofBack * 2 + roofFront) / 3, roof, narrow), line((roofBack + roofFront * 2) / 3, roof, narrow), line(roofFront, roof - 0.02, narrow)]
  s.skin(tops)
  for (const [x, top, ahead] of [[front, tops[3], true], [back, tops[0], false]] as const) {
    // The two screens bow outward across the car.
    const bow = ahead ? 0.13 : -0.07
    const foot: V[] = [[x - bow, base - 0.01, low], [x - bow * 0.3, base, low * 0.6], [x, base + 0.005, 0]]
    const head: V[] = [top[0], [top[1][0], top[1][1], low * 0.45], top[3]]
    for (const k of [0, 1]) s.pair(foot[k], head[k], head[k + 1], foot[k + 1], tones.pane, glass)
  }
  const [nose, brow] = [hull[hull.length - 1], hull[hull.length - 2]]
  const [tail, rump] = [hull[0], hull[1]]
  // Lamps wrapped round the corners, a dark grille, and the trim along the foot.
  s.pair([nose[0] + 0.012, nose[4] - 0.13, nose[1] - 0.16], [nose[0] + 0.012, nose[4] - 0.01, nose[1] - 0.18], [brow[0] + 0.03, brow[4] - 0.05, brow[1] - 0.05], [brow[0] + 0.03, brow[3] - 0.06, brow[1] + 0.012], tones.lamp)
  s.pair([nose[0] + 0.012, nose[2] + 0.02, 0], [nose[0] + 0.012, nose[3] - 0.02, 0], [nose[0] + 0.012, nose[3] - 0.02, nose[1] - 0.2], [nose[0] + 0.012, nose[2] + 0.02, nose[1] - 0.12], tones.grille)
  s.pair([rump[0] - 0.02, rump[3] - 0.12, rump[1] + 0.012], [rump[0] - 0.02, rump[4] - 0.08, rump[1] - 0.05], [tail[0] - 0.012, tail[4] - 0.05, tail[1] - 0.1], [tail[0] - 0.012, tail[3] - 0.06, tail[1] - 0.06], tones.red)
  if (bed) {
    const [a, b, w] = bed
    const y = hull[2][4]
    s.quad([a, y + 0.026, w], [a, y + 0.026, -w], [b, y + 0.026, -w], [b, y + 0.026, w], tones.bed)
  } else {
    // A door mirror each side.
    const [x, w] = [front - 0.42, low + 0.05]
    s.pair([x - 0.09, base + 0.1, w + 0.15], [x - 0.09, base + 0.18, w + 0.15], [x + 0.05, base + 0.17, w + 0.13], [x + 0.05, base + 0.1, w + 0.13], tones.white, coat)
    s.quad([x - 0.09, base + 0.18, w + 0.15], [x - 0.09, base + 0.18, w - 0.08], [x + 0.05, base + 0.17, w - 0.08], [x + 0.05, base + 0.17, w + 0.13], tones.white, coat)
    s.quad([x + 0.05, base + 0.17, -w - 0.13], [x + 0.05, base + 0.17, -w + 0.08], [x - 0.09, base + 0.18, -w + 0.08], [x - 0.09, base + 0.18, -w - 0.15], tones.white, coat)
  }
  for (const x of axles) {
    const z = Math.max(...hull.map((h) => h[1])) + 0.004
    s.disc(x, wheel, z, wheel + 0.055, 9, tones.arch, -0.12, Math.PI + 0.12)
    s.disc(x, wheel, z + 0.012, wheel, 14, tones.tire)
    s.disc(x, wheel, z + 0.022, wheel * 0.66, 10, tones.rim)
    s.disc(x, wheel, z + 0.026, wheel * 0.2, 6, tones.trim)
  }
  return s.geometry()
}
/** An empty trailer for a boat, its tongue toward +x: two rails that close to a tongue, four cross bars, the two long bunks a hull lies on, and one axle. */
export function trailer(near: boolean) {
  const s = new Body()
  const [steel, bunk] = ['#aeb2b0', '#5d605e']
  for (const k of [1, -1]) {
    s.bar([-2.9, 0.56, 0.86 * k], [0.7, 0.56, 0.86 * k], 0.12, 0.12, steel, near)
    s.bar([0.7, 0.56, 0.86 * k], [2.7, 0.56, 0.03 * k], 0.12, 0.12, steel, near)
    s.bar([-3, 0.78, 0.42 * k], [0.4, 0.74, 0.42 * k], 0.2, 0.08, bunk, near)
    // A fender over each wheel.
    s.bar([-1.75, 0.74, 1.06 * k], [-0.75, 0.74, 1.06 * k], 0.26, 0.2, '#8d9190', near)
  }
  for (const x of [-2.8, -1.9, -0.5, 0.7]) s.bar([x, 0.55, -0.86], [x, 0.55, 0.86], 0.11, 0.1, steel, near)
  s.bar([2.5, 0.57, 0], [3.35, 0.55, 0], 0.13, 0.12, steel, near)
  // The post with its winch, that the bow is drawn up to.
  s.bar([1.5, 1.0, 0], [1.8, 1.0, 0], 0.16, 0.44, '#7d8180', near)
  if (near) s.disc(-1.25, 0.3, 1.18, 0.3, 12, tones.tire), s.disc(-1.25, 0.3, 1.19, 0.17, 8, tones.rim)
  return s.geometry()
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Paint and glass with a little of the sky in them, and the car's own color on its paint only. */
function lacquer() {
  const m = new T.MeshLambertMaterial({ vertexColors: true })
  m.onBeforeCompile = (shader) => {
    shadowed(shader)
    Object.assign(shader.uniforms, { atlasSky: shared.atlasSky, atlasGlow: shared.atlasGlow })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float coat;\nvarying vec2 vCoat;')
      .replace('#include <color_vertex>', 'vColor = vec4(color, 1.0);\n#ifdef USE_INSTANCING_COLOR\nif (abs(coat - 1.0) < 0.5) vColor.rgb *= instanceColor.rgb;\n#endif\nvCoat = vec2(coat, normal.y);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCoat;\nuniform vec3 atlasSky;\nuniform float atlasGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float skyward = max(0.0, vCoat.y);
float mirror = vCoat.x > 1.5 ? 0.1 + 0.16 * skyward : vCoat.x > 0.5 ? 0.07 * skyward * skyward : 0.0;
diffuseColor.rgb *= 1.0 - mirror;
totalEmissiveRadiance += atlasSky * mirror * (1.0 - atlasGlow * 0.85);`,
      )
  }
  m.customProgramCacheKey = () => 'atlas-parked'
  return m
}

/** A car that stands: where, on ground how high, which way its nose points in degrees, which body (3 is an empty trailer for a boat, its tongue the nose), and the number of its paint. */
export type Standing = { x: number; z: number; floor: number; bearing: number; body: number; paint: number }
/** Under so many pixels to the meter no car is drawn, and from so many on its whole model is. */
const [seen, close] = [0.95, 9]
/** On the street, how many meters off a car still has its whole model. */
const beside = 45

/** All the cars that stand on the island. `detail` draws those a view shows, in the form it can show. */
export function parkedCars(list: Standing[]) {
  const group = new T.Group()
  group.name = 'Parked cars'
  const material = lacquer()
  const [turn, up, at, size, way] = [new T.Matrix4(), new T.Vector3(0, 1, 0), new T.Vector3(), new T.Vector3(), new T.Quaternion()]
  const paint = new T.Color()
  const makes = [...shapes.map((shape) => (near: boolean) => modeled(shape, near)), trailer]
  const forms = [false, true].map((near) =>
    makes.flatMap((make, body) => {
      const mine = list.filter((c) => (makes[c.body] ? c.body : 0) === body)
      if (!mine.length) return []
      const m = new T.InstancedMesh(make(near), material, mine.length)
      mine.forEach((c, i) => {
        // No two are quite one length or one shade.
        const own = [81, 82, 83].map((salt) => chance(Math.round(c.x * 10), Math.round(c.z * 10), salt) - 0.5)
        way.setFromAxisAngle(up, (-(c.bearing - 90) * Math.PI) / 180)
        m.setMatrixAt(i, turn.compose(at.set(c.x, c.floor, c.z), way, size.set(1 + own[0] * 0.09, 1 + own[1] * 0.08, 1 + own[2] * 0.04)))
        m.setColorAt(i, paint.set(paintOf(c.paint)).multiplyScalar(1 + own[1] * 0.14))
      })
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      m.visible = false
      m.raycast = () => {}
      group.add(m)
      return [m]
    }),
  )
  const views = forms.map(inView)
  let held = -1
  return {
    group,
    count: list.length,
    /**
     * Draws what `frame` shows round `centre` at `sharp` pixels to the meter, or, where the eye stands on the street and there is no such
     * number, the cars beside it whole and the rest plain. True when that changed what throws a shadow.
     */
    detail(sharp: number, frame: Frame | undefined, centre: T.Vector3 | undefined) {
      // A phone packs its pixels closer than the eye tells apart, so a car is there by the size it is seen at.
      const street = sharp === Infinity && !!frame && !!centre
      const form = street ? 2 : sharp < seen * packed.pixels ? -1 : sharp < close * packed.pixels ? 0 : 1
      const changed = form !== held
      if (changed && (street || held === 2)) for (const view of views) view(undefined, at)
      held = form
      if (street) {
        const moved = views.map((view, k) => view(frame, centre, (away) => away < beside === (k === 1))).includes(true)
        if (moved) for (const m of forms.flat()) m.visible = m.count > 0
        return changed || moved
      }
      forms.forEach((meshes, k) => meshes.forEach((m) => (m.visible = k === form && m.count > 0)))
      if (form < 0) return changed
      const moved = views[form](centre && frame, centre ?? at.set(0, 0, 0))
      if (moved) forms[form].forEach((m) => (m.visible = m.count > 0))
      return changed || moved
    },
    dispose() {
      for (const m of forms.flat()) m.geometry.dispose(), m.dispose()
      material.dispose()
    },
  }
}
/** The bodies, for the tests. */
export const carShapes = shapes
