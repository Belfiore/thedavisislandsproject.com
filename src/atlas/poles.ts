// Street lamps, utility poles and the lines between them, today. The lamps stand where the City
// lists them and the lines hang where the 2025 lidar found them (data/scene/wires-2026.json). The
// shape of an arm, a crossarm or a transformer is the ordinary make of such a thing.
import * as T from 'three'
import type { Lamps } from '../content/grounds'
import type { Lamp } from './lamps'
import type { Frame } from './flora'
import { inView } from './patches'
import { surfaced } from './surface'

type P = [number, number, number]
const lawn = 0.5
/** How far a lamp's head stands out from its pole, and how far under its top it hangs, by kind. */
export const reach: Record<Lamps['k'], { out: number; drop: number }> = { al: { out: 1.9, drop: 0.12 }, concrete: { out: 2.4, drop: 0.15 }, wood: { out: 1.8, drop: 1.4 }, globe: { out: 0, drop: 0.25 } }

/** Gathers coloured triangles for one form, in metres, standing on the ground and facing +x. */
class Form {
  positions: number[] = []
  normals: number[] = []
  shades: number[] = []
  private tri(a: P, b: P, c: P, color: T.Color, n?: [P, P, P]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const f: P = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...f) || 1
    const flat: P = [f[0] / l, f[1] / l, f[2] / l]
    ;[a, b, c].forEach((p, i) => {
      this.positions.push(...p)
      this.normals.push(...(n?.[i] ?? flat))
      this.shades.push(color.r, color.g, color.b)
    })
  }
  /** A round or square bar from one point to another, narrowing from `r0` to `r1`. */
  rod(a: P, b: P, r0: number, r1: number, hex: string, sides = 6) {
    const color = new T.Color(hex)
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize()
    const w = new T.Vector3().crossVectors(d, u)
    const at = (c: P, r: number, i: number): [P, P] => {
      const t = ((i + 0.5) / sides) * Math.PI * 2
      const n: P = [0, 1, 2].map((k) => u.getComponent(k) * Math.cos(t) + w.getComponent(k) * Math.sin(t)) as P
      return [[c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n]
    }
    for (let i = 0; i < sides; i++) {
      const [[p, n], [q, m], [r, o], [s, k]] = [at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i)]
      this.tri(p, q, r, color, [n, m, o])
      this.tri(p, r, s, color, [n, o, k])
      this.tri(b, s, r, color)
    }
  }
  box([x0, y0, z0]: P, [x1, y1, z1]: P, hex: string) {
    const color = new T.Color(hex)
    const c = (i: number): P => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]
    for (const [a, b, d, e] of [
      [0, 2, 3, 1],
      [5, 7, 6, 4],
      [4, 6, 2, 0],
      [1, 3, 7, 5],
      [2, 6, 7, 3],
      [4, 0, 1, 5],
    ]) {
      this.tri(c(a), c(b), c(d), color)
      this.tri(c(a), c(d), c(e), color)
    }
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    g.setAttribute('stuff', new T.BufferAttribute(new Uint8Array(this.positions.length / 3), 1))
    return g
  }
}
const cobra = (f: Form, x: number, y: number) => {
  f.box([x - 0.42, y - 0.07, -0.15], [x + 0.28, y + 0.04, 0.15], '#8e9596')
  f.box([x - 0.3, y - 0.09, -0.12], [x + 0.22, y - 0.07, 0.12], '#e9e7da')
}
/** Each lamp as it is made, one metre of height for every metre: `high` is that of its top. */
function lampForm(kind: Lamps['k'], high: number) {
  const f = new Form()
  const { out, drop } = reach[kind]
  const head = high - drop
  if (kind === 'globe') {
    f.rod([0, 0, 0], [0, 0.5, 0], 0.16, 0.1, '#2c3733', 8)
    f.rod([0, 0.5, 0], [0, high - 0.5, 0], 0.06, 0.05, '#2c3733')
    f.rod([0, high - 0.5, 0], [0, high - 0.25, 0], 0.12, 0.23, '#f1ead6', 8)
    f.rod([0, high - 0.25, 0], [0, high, 0], 0.23, 0.08, '#f1ead6', 8)
    return f.geometry()
  }
  if (kind === 'al') f.rod([0, 0, 0], [0, high - 0.45, 0], 0.1, 0.06, '#b4b9b8')
  if (kind === 'concrete') f.rod([0, 0, 0], [0, high - 0.4, 0], 0.21, 0.13, '#c9c6ba', 4)
  // On a wooden pole there is only the bracket: the pole stands with the lines.
  const foot = kind === 'wood' ? head - 0.45 : high - 0.5
  f.rod([0, foot, 0], [out * 0.45, head - 0.04, 0], 0.035, 0.032, '#a3a9a8', 5)
  f.rod([out * 0.45, head - 0.04, 0], [out - 0.3, head, 0], 0.032, 0.03, '#a3a9a8', 5)
  cobra(f, out, head)
  return f.geometry()
}
const timber = '#6e6255'
/** A wooden pole of a given height, with its crossarm across the line where it carries one, and its transformer. */
function poleForm(high: number, arm: boolean, can: boolean) {
  const f = new Form()
  f.rod([0, 0, 0], [0, high, 0], 0.17, 0.115, timber, 7)
  if (arm) {
    f.box([-0.06, high - 0.62, -1.2], [0.06, high - 0.5, 1.2], '#7c7062')
    for (const z of [-1.1, -0.45, 1.1]) f.rod([0, high - 0.5, z], [0, high - 0.24, z], 0.05, 0.035, '#8d9a9c', 5)
  }
  if (can) {
    f.rod([0.36, high - 2.6, 0], [0.36, high - 1.75, 0], 0.24, 0.24, '#9aa1a1', 9)
    f.rod([0.36, high - 1.75, 0], [0.36, high - 1.68, 0], 0.26, 0.2, '#868d8d', 9)
  }
  return f.geometry()
}
/** Every lamp's head and where its light falls, for the glow after dark (lamps.ts). */
export function headsOf(lamps: Lamps[]): Lamp[] {
  return lamps.flatMap(({ k, p }) => {
    const out: Lamp[] = []
    for (let i = 0; i < p.length; i += 4) {
      const [x, z, high, turn] = [p[i] / 10, p[i + 1] / 10, p[i + 2] / 10, (p[i + 3] * Math.PI) / 180]
      const { out: far, drop } = reach[k]
      // `turn` is a bearing: north is away from us, and a head that hangs to the east stands at +x.
      const [hx, hz] = [x + Math.sin(turn) * far, z - Math.cos(turn) * far]
      out.push({ id: `${k}-${i / 4}`, form: k === 'globe' ? 'lantern' : 'cobra', head: [hx, lawn + high - drop, hz], pool: [hx, 0.72, hz], reach: 1.35 * high })
    }
    return out
  })
}

/** Stands the lamps, the poles and the lines. `detail(near)` shows them only where they can be told apart. */
export function poles({ lamps = [], poles: stems = [], wires = [] }: { lamps?: Lamps[]; poles?: number[]; wires?: number[] }) {
  const group = new T.Group()
  group.name = 'Lamps, poles and lines'
  group.visible = false
  const material = surfaced(new T.MeshLambertMaterial({ vertexColors: true }))
  const turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    one = new T.Vector3(1, 1, 1)
  const stood: T.InstancedMesh[] = []
  const stand = (geometry: T.BufferGeometry, rows: number[][], name: string) => {
    const mesh = new T.InstancedMesh(geometry, material, rows.length)
    // A form faces +x, which is east: a bearing of 90 degrees.
    rows.forEach(([x, z, bearing], i) => mesh.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x / 10, lawn, z / 10), turn.setFromAxisAngle(up, ((90 - bearing) * Math.PI) / 180), one)))
    mesh.castShadow = true
    mesh.name = name
    mesh.raycast = () => {}
    mesh.computeBoundingSphere()
    group.add(mesh)
    stood.push(mesh)
  }
  // One form to a kind and a height, to the half metre.
  const sorted = <R extends { key: string }>(rows: R[]) => Object.values(Object.groupBy(rows, (r) => r.key)) as R[][]
  const heads = lamps.flatMap(({ k, p }) => Array.from({ length: p.length / 4 }, (_, i) => ({ k, high: Math.round(p[i * 4 + 2] / 5) / 2, row: [p[i * 4], p[i * 4 + 1], p[i * 4 + 3]], key: k + Math.round(p[i * 4 + 2] / 5) })))
  for (const same of sorted(heads)) stand(lampForm(same[0].k, same[0].high), same.map((s) => s.row), 'Lamps • ' + same[0].k)
  const wood = Array.from({ length: stems.length / 5 }, (_, i) => {
    const [x, z, h, t, what] = stems.slice(i * 5, i * 5 + 5)
    return { high: Math.round(h / 5) / 2, what, row: [x, z, t], key: `${Math.round(h / 5)}-${what}` }
  })
  for (const same of sorted(wood)) stand(poleForm(same[0].high, !!(same[0].what & 1), !!(same[0].what & 2)), same.map((s) => s.row), 'Utility poles')
  const at: number[] = []
  for (let i = 0; i < wires.length; i += 7) {
    const [x0, z0, h0, x1, z1, h1, sag] = wires.slice(i, i + 7).map((v) => v / 10)
    const n = Math.max(1, Math.min(10, Math.round(Math.hypot(x1 - x0, z1 - z0) / 5)))
    const p = (t: number): P => [x0 + (x1 - x0) * t, lawn + h0 + (h1 - h0) * t - 4 * sag * t * (1 - t), z0 + (z1 - z0) * t]
    for (let k = 0; k < n; k++) at.push(...p(k / n), ...p((k + 1) / n))
  }
  const line = new T.LineBasicMaterial({ color: '#2d3133', transparent: true, opacity: 0.5, depthWrite: false })
  const strung = new T.BufferGeometry()
  strung.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  const strands = new T.LineSegments(strung, line)
  strands.name = 'Overhead lines'
  strands.raycast = () => {}
  if (at.length) group.add(strands)
  const sift = inView(stood)
  return {
    group,
    /** Shows them in a close view, and of a view of the map only those it holds. Says whether this changed what is drawn. */
    detail(near: boolean, frame?: Frame, centre = new T.Vector3()) {
      const was = group.visible
      group.visible = near
      return (near && sift(frame, centre)) || was !== near
    },
    dispose() {
      group.traverse((o) => (o as T.Mesh).geometry?.dispose())
      material.dispose()
      line.dispose()
    },
  }
}
