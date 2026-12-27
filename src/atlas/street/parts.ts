import { ShapeUtils, Vector2, Vector3 } from 'three'
import { world, type V } from './route'

// One source of geometry for the modern atlas and the editable Blender scene.
// A face is a planar triangle or quad, in the web scene's metre coordinate system.
export type Face = [paint: string, a: V, b: V, c: V, d?: V]
export type Letters = { text: string; color: string; corners: V[] }
/** How firmly a thing in the scene is established. */
export type Confidence = 'measured' | 'estimated' | 'interpreted'
/** Where a building or prop comes from: a research row or dataset, its date and how sure it is. */
export type Provenance = {
  source: string
  date: string
  confidence: Confidence
  /** The research evidence class, or a short note on what was assumed. */
  basis?: string
  refs?: string[]
}
/** One placed copy of a part whose faces are drawn once, in its own frame, base at the origin. */
export type Instance = {
  at: V
  scale: V
  turn: number
  from: Provenance
  /**
   * A tree's crown radius and height in metres, as placed. The web map draws it as the island's
   * trees are drawn (flora.ts) at these sizes, an oak unless `kind` names a palm, in place of the
   * prototype's own faces, which the exchange still receives.
   */
  plant?: { radius: number; height: number; kind?: 'sabal' | 'date' }
}
// `ref` is the research building. `ghost` marks a mass whose form is unknown for the year drawn.
// A part with `instances` is a prototype: its faces are local, and each instance places a copy.
export type Part = {
  name: string
  id: number
  /** The building it belongs to, where it was drawn for one. */
  of?: string
  faces: Face[]
  signs: Letters[]
  ref?: string
  ghost?: boolean
  from?: Provenance
  instances?: Instance[]
  /** What surfaces of a given colour are made of, where a source says so. */
  finish?: Record<string, Finish>
  /**
   * How a flat part lies on the ground. `paint` is a film on the surface under it: the web scene
   * draws it over that surface, so the two never fight for one depth. `pavers` are laid in courses
   * along the street. Neither says what a thing is made of, and the exchange ignores both.
   */
  lay?: 'paint' | 'pavers'
  /**
   * The part's plain upright walls may show lit windows after dark, drawn by the wall's shader
   * (surface.ts, `baysOf`): `floor` is the height its storeys are counted from, as the mesh has
   * it. Scene dressing for a building whose windows are not modelled. The exchange ignores it.
   */
  bays?: { floor: number }
  /** A shop of today: its windows are lit first, and after closing three times the share of the others stays lit. */
  shop?: true
  /** Nobody is in yet: its windows stay dark at night. */
  vacant?: true
  /**
   * Which way some of the faces look, in the scene's axes, for runs of them in their order: `from` the first of a run
   * and `to` the one after its last. Corners are kept in whole centimetres, and a long sliver of a roof laid
   * through three of them leans a degree away from the rest and shows as a band. `outer` marks the outside of a
   * building's wall, which is never seen from behind.
   */
  facings?: { from: number; to: number; way: V; outer?: true }[]
}
/**
 * What a surface can be made of, for the renderer: how it takes the light and what is drawn on it
 * (surface.ts). A surface's number is its place in this list, one byte a corner of the mesh, so
 * the order is part of the shader and a new one goes at the end. The first says nothing is known.
 */
export const stuffs = [
  'plain',
  'stucco',
  'barrel-tile',
  'flat-tile',
  'shingle',
  'metal-seam',
  'membrane',
  'gravel',
  'slate',
  'concrete',
  'siding',
  'block',
  'brick',
  'stone',
  'glass',
  'metal',
  'asphalt',
  'paver',
  'grass',
  'pool',
  'wood',
  'sand',
] as const
/**
 * What one surface is made of. Brick and stucco are set on the street only where its survey names
 * them, a roof's covering where the County's record or the aerial gives it. Glass and metal follow
 * the element drawn.
 */
export type Finish = (typeof stuffs)[number]
export type Model = Part[]
export const dark = '#262c30',
  chalk = '#faf6e9',
  bronze = '#6e5641',
  glass = '#294047',
  curb = '#d0cabe'
const glazing = new Set([glass, '#354d53', '#537075', '#2e3a40', '#1c2a30', '#4a6560'])
// Window frames, railings, lamp posts and rooftop plant.
const metals = new Set([dark, bronze, '#43484d', '#3b342e', '#34373a', '#b4b7b6'])
/** The finish of one face: the part's own, else glass or metal by the element's colour, else none. */
export const finishOf = (part: Pick<Part, 'finish'>, paint: string): Finish | undefined =>
  part.finish?.[paint] ?? (glazing.has(paint) ? 'glass' : metals.has(paint) ? 'metal' : undefined)
export const circle = (i: number, n: number) => (i * 2 * Math.PI) / n

export class Tools {
  part: Part
  constructor(
    readonly model: Model,
    name: string,
    readonly id = 0,
    readonly point: (x: number, y: number, z: number) => V = world,
  ) {
    this.part = { name, id, faces: [], signs: [] }
    model.push(this.part)
  }
  // Lettering reads left to right for a viewer in the street. On the even side that runs north.
  mirror = false
  group(name: string) {
    const t = new Tools(this.model, name, this.id, this.point)
    t.mirror = this.mirror
    t.part.ref = this.part.ref
    return t
  }
  quad(color: string, a: V, b: V, c: V, d?: V) {
    const p = this.point
    const f: Face = [color, p(...a), p(...b), p(...c)]
    if (d) f.push(p(...d))
    this.part.faces.push(f)
  }
  /** Says of the faces drawn since there were `from` of them that they look the way that leads from one place to another. */
  look(from: number, [x, y, z]: V, [dx, dy, dz]: V, outer = false) {
    const to = this.part.faces.length
    if (to === from) return
    const [p, q] = [this.point(x, y, z), this.point(x + dx, y + dy, z + dz)]
    const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1
    ;(this.part.facings ??= []).push({ from, to, way: [(q[0] - p[0]) / long, (q[1] - p[1]) / long, (q[2] - p[2]) / long], ...(outer ? { outer } : {}) })
  }
  box(color: string, x: number, y: number, z: number, w: number, depth: number, h: number) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - depth / 2,
      d = y + depth / 2,
      e = z + h
    const q = this.quad.bind(this, color)
    q([a, c, z], [b, c, z], [b, c, e], [a, c, e])
    q([b, d, z], [a, d, z], [a, d, e], [b, d, e])
    q([b, c, z], [b, d, z], [b, d, e], [b, c, e])
    q([a, d, z], [a, c, z], [a, c, e], [a, d, e])
    q([a, c, e], [b, c, e], [b, d, e], [a, d, e])
    q([a, d, z], [b, d, z], [b, c, z], [a, c, z])
  }
  slab(color: string, points: number[][], z: number, top: number, cap = color) {
    const ring = points.map(([x, y]) => new Vector2(x, y))
    const bottom = points.map(([x, y]): V => [x, y, z]),
      upper = points.map(([x, y]): V => [x, y, top])
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length
      this.quad(color, bottom[i], bottom[j], upper[j], upper[i])
    }
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring, []))
      this.quad(cap, upper[a], upper[b], upper[c])
  }
  // A rectangular stroke on the pavement.
  line(color: string, x: number, y: number, X: number, Y: number, w = 0.1, z = 0.012) {
    const k = w / 2 / Math.hypot(Y - y, X - x),
      a = (Y - y) * k,
      b = (x - X) * k
    this.quad(color, [x + a, y + b, z], [X + a, Y + b, z], [X - a, Y - b, z], [x - a, y - b, z])
  }
  rod(color: string, a: V, b: V, r: number, end = r, n = 8) {
    const axis = new Vector3(...b).sub(new Vector3(...a)).normalize()
    const u = axis
      .clone()
      .cross(Math.abs(axis.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0))
      .normalize()
    const v = axis.clone().cross(u)
    const ring = (pt: V, radius: number) =>
      Array.from({ length: n }, (_, i): V =>
        new Vector3(...pt)
          .addScaledVector(u, radius * Math.cos(circle(i, n)))
          .addScaledVector(v, radius * Math.sin(circle(i, n)))
          .toArray(),
      )
    const lo = ring(a, r),
      hi = ring(b, end)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      this.quad(color, lo[i], lo[j], hi[j], hi[i])
      this.quad(color, b, hi[i], hi[j])
    }
  }
  /** `lean` tips the lettering back, as on a sloped awning: its top stands that far behind its foot. */
  label(text: string, color: string, x: number, y: number, z: number, w: number, h: number, lean = 0) {
    const p = this.point,
      k = this.mirror ? -w / 2 : w / 2,
      l = lean / 2
    this.part.signs.push({
      text,
      color,
      corners: [p(x - k, y + l, z - h / 2), p(x + k, y + l, z - h / 2), p(x + k, y - l, z + h / 2), p(x - k, y - l, z + h / 2)],
    })
  }
}
