// Tennis courts, ball fields, the basketball court and the playground, today. Surfaces, lines,
// nets, bases and the ordinary furniture of each game. Present day only: the town group hides
// all of it in an earlier year. Small things are drawn close to; from afar only the clay remains.
import * as T from 'three'
import type { Diamond, Fields, Furniture, LonLat } from '../content/fields'
import { local } from './geo'
import { surfaced } from './surface'

type XY = [number, number]
type P = [number, number, number]
const lawn = 0.5
const clayY = 0.592
const lineY = 0.598

class Mesh {
  positions: number[] = []
  normals: number[] = []
  shades: number[] = []
  tri(a: P, b: P, c: P, hex: string) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n: P = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n) || 1
    const color = new T.Color(hex)
    for (const p of [a, b, c]) {
      this.positions.push(...p)
      this.normals.push(n[0] / l, n[1] / l, n[2] / l)
      this.shades.push(color.r, color.g, color.b)
    }
  }
  quad(a: P, b: P, c: P, d: P, hex: string) {
    this.tri(a, b, c, hex)
    this.tri(a, c, d, hex)
  }
  flat(ring: XY[], y: number, hex: string) {
    if (ring.length < 3) return
    const faces = T.ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new T.Vector2(x, z)),
      [],
    )
    for (const [i, j, k] of faces) this.tri([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [ring[k][0], y, ring[k][1]], hex)
  }
  ribbon(a: XY, b: XY, wide: number, y: number, hex: string) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const nx = ((b[1] - a[1]) / d) * wide,
      nz = (-(b[0] - a[0]) / d) * wide
    this.quad([a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz], hex)
  }
  rod(a: P, b: P, r: number, hex: string, sides = 6) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize()
    const w = new T.Vector3().crossVectors(d, u)
    const at = (c: P, i: number): P => {
      const t = ((i + 0.5) / sides) * Math.PI * 2
      return [c[0] + (u.x * Math.cos(t) + w.x * Math.sin(t)) * r, c[1] + (u.y * Math.cos(t) + w.y * Math.sin(t)) * r, c[2] + (u.z * Math.cos(t) + w.z * Math.sin(t)) * r]
    }
    for (let i = 0; i < sides; i++) this.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), hex)
  }
  box(x: number, z: number, w: number, d: number, y0: number, y1: number, hex: string, turn = 0) {
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const p = (dx: number, dz: number, y: number): P => [x + dx * c - dz * s, y, z + dx * s + dz * c]
    const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2]
    this.quad(p(x0, z0, y1), p(x1, z0, y1), p(x1, z1, y1), p(x0, z1, y1), hex)
    this.quad(p(x0, z0, y0), p(x0, z1, y0), p(x1, z1, y0), p(x1, z0, y0), hex)
    this.quad(p(x0, z0, y0), p(x1, z0, y0), p(x1, z0, y1), p(x0, z0, y1), hex)
    this.quad(p(x1, z1, y0), p(x0, z1, y0), p(x0, z1, y1), p(x1, z1, y1), hex)
    this.quad(p(x0, z1, y0), p(x0, z0, y0), p(x0, z0, y1), p(x0, z1, y1), hex)
    this.quad(p(x1, z0, y0), p(x1, z1, y0), p(x1, z1, y1), p(x1, z0, y1), hex)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    return g
  }
  get empty() {
    return this.positions.length === 0
  }
}

const xy = (p: LonLat): XY => local(p) as XY
const ring = (r: LonLat[]) => {
  const out = r.map(xy)
  if (out.length > 2 && out[0][0] === out.at(-1)![0] && out[0][1] === out.at(-1)![1]) out.pop()
  return out
}

function net(mesh: Mesh, line: LonLat[]) {
  const [a, b] = line.map(xy)
  mesh.rod([a[0], lawn, a[1]], [a[0], lawn + 1.07, a[1]], 0.04, '#d8d4c8')
  mesh.rod([b[0], lawn, b[1]], [b[0], lawn + 1.07, b[1]], 0.04, '#d8d4c8')
  const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  mesh.quad([a[0], lawn + 1.05, a[1]], [b[0], lawn + 1.05, b[1]], [b[0], lawn + 0.9, b[1]], [a[0], lawn + 0.9, a[1]], '#ece8dc')
  mesh.quad([a[0], lawn + 0.9, a[1]], [mid[0], lawn + 0.86, mid[1]], [mid[0], lawn + 0.12, mid[1]], [a[0], lawn + 0.18, a[1]], '#2a2e2c')
  mesh.quad([mid[0], lawn + 0.86, mid[1]], [b[0], lawn + 0.9, b[1]], [b[0], lawn + 0.18, b[1]], [mid[0], lawn + 0.12, mid[1]], '#2a2e2c')
}

function light(mesh: Mesh, piece: Furniture) {
  if (!piece.at) return
  const [x, z] = xy(piece.at)
  const h = piece.height ?? 7.25
  mesh.rod([x, lawn, z], [x, lawn + h, z], 0.09, '#6d716e', 6)
  mesh.box(x, z, 0.7, 0.28, lawn + h - 0.08, lawn + h + 0.12, '#cfd3cc')
  const n = piece.lamps ?? 2
  for (let i = 0; i < n; i++) mesh.box(x + (i - (n - 1) / 2) * 0.22, z, 0.16, 0.22, lawn + h - 0.18, lawn + h - 0.02, '#f2efe4')
}

function bench(mesh: Mesh, piece: Furniture) {
  if (!piece.at) return
  const [x, z] = xy(piece.at)
  const turn = piece.turn ?? 0
  mesh.box(x, z, 1.8, 0.42, lawn + 0.38, lawn + 0.46, '#8a7358', turn)
  mesh.box(x, z, 1.8, 0.08, lawn + 0.46, lawn + 0.82, '#8a7358', turn)
  mesh.box(x - 0.7, z, 0.08, 0.36, lawn, lawn + 0.38, '#5c5850', turn)
  mesh.box(x + 0.7, z, 0.08, 0.36, lawn, lawn + 0.38, '#5c5850', turn)
}

function diamondPaint(flat: Mesh, field: Diamond) {
  const home = xy(field.home),
    first = xy(field.first),
    second = xy(field.second),
    third = xy(field.third),
    mound = xy(field.mound)
  flat.flat(ring(field.clay), clayY, field.dirt)
  const grass = [home, first, second, third]
  flat.flat(grass, clayY + 0.003, field.grass)
  flat.ribbon(home, first, 0.06, lineY, '#f3efe4')
  flat.ribbon(home, third, 0.06, lineY, '#f3efe4')
  if (field.foul[0] && field.foul[1]) {
    flat.ribbon(home, xy(field.foul[0]), 0.05, lineY, '#f3efe4')
    flat.ribbon(home, xy(field.foul[1]), 0.05, lineY, '#f3efe4')
  }
  for (const base of [first, second, third]) flat.box(base[0], base[1], 0.38, 0.38, clayY, clayY + 0.04, '#f4f0e6')
  flat.box(home[0], home[1], 0.43, 0.43, clayY, clayY + 0.03, '#f4f0e6', Math.PI / 4)
  flat.rod([mound[0], clayY, mound[1]], [mound[0], clayY + 0.25, mound[1]], 2.7, field.dirt, 10)
  flat.box(mound[0], mound[1], 0.6, 0.15, clayY + 0.24, clayY + 0.28, '#efe8d8')
}

function hoop(mesh: Mesh, at: LonLat, toward: LonLat) {
  const [x, z] = xy(at)
  const [tx, tz] = xy(toward)
  const u = Math.hypot(tx - x, tz - z) || 1
  const dx = (tx - x) / u,
    dz = (tz - z) / u
  mesh.rod([x, lawn, z], [x, lawn + 3.05, z], 0.07, '#4a4e4c')
  mesh.box(x + dx * 0.18, z + dz * 0.18, 1.8, 0.06, lawn + 2.7, lawn + 3.75, '#e8e4d8', Math.atan2(dx, dz))
  mesh.rod([x + dx * 0.45, lawn + 3.05, z + dz * 0.45], [x + dx * 0.72, lawn + 3.05, z + dz * 0.72], 0.23, '#d4652f', 8)
}

function playground(mesh: Mesh, ringLon: LonLat[]) {
  const r = ring(ringLon)
  const c: XY = [r.reduce((n, p) => n + p[0], 0) / r.length, r.reduce((n, p) => n + p[1], 0) / r.length]
  mesh.flat(r, 0.56, '#c4a574')
  mesh.rod([c[0] - 2.2, lawn, c[1]], [c[0] - 2.2, lawn + 2.4, c[1]], 0.06, '#3d6b8a')
  mesh.rod([c[0] + 2.2, lawn, c[1]], [c[0] + 2.2, lawn + 2.4, c[1]], 0.06, '#3d6b8a')
  mesh.rod([c[0] - 2.2, lawn + 2.4, c[1]], [c[0] + 2.2, lawn + 2.4, c[1]], 0.05, '#3d6b8a')
  mesh.box(c[0] - 1.1, c[1], 0.4, 0.18, lawn + 0.7, lawn + 0.78, '#d9b24a')
  mesh.box(c[0] + 1.1, c[1], 0.4, 0.18, lawn + 0.7, lawn + 0.78, '#d9b24a')
  mesh.rod([c[0] - 1.1, lawn + 0.78, c[1]], [c[0] - 1.1, lawn + 2.35, c[1]], 0.015, '#c8c2b4')
  mesh.rod([c[0] + 1.1, lawn + 0.78, c[1]], [c[0] + 1.1, lawn + 2.35, c[1]], 0.015, '#c8c2b4')
  mesh.box(c[0] + 3.4, c[1] + 1.2, 0.7, 2.4, lawn + 0.9, lawn + 1.05, '#c45a3a', 0.4)
  mesh.rod([c[0] + 3.4, lawn, c[1] + 2.2], [c[0] + 3.4, lawn + 1.6, c[1] + 2.2], 0.05, '#3d6b8a')
  mesh.box(c[0] - 3.2, c[1] + 1.6, 2.4, 2.4, lawn + 2.3, lawn + 2.42, '#e8d7a8')
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) mesh.rod([c[0] - 3.2 + dx, lawn, c[1] + 1.6 + dz], [c[0] - 3.2 + dx, lawn + 2.3, c[1] + 1.6 + dz], 0.05, '#8a7358')
}

/** The sports grounds of the island, drawn today only. */
export function sports(data: Fields) {
  const ground = new Mesh(),
    gear = new Mesh()
  for (const court of data.courts) {
    ground.flat(ring(court.runoff), clayY - 0.004, court.surround)
    ground.flat(ring(court.ring), clayY, court.clay)
    net(gear, court.net)
  }
  for (const field of data.diamonds) diamondPaint(ground, field)
  for (const court of data.basketball) {
    ground.flat(ring(court.ring), clayY, court.surface)
    const r = ring(court.ring)
    for (let i = 0; i < r.length; i++) ground.ribbon(r[i], r[(i + 1) % r.length], 0.05, lineY, '#f4f1e6')
    const a = xy(court.hoopA),
      b = xy(court.hoopB)
    ground.ribbon(a, b, 0.04, lineY, '#f4f1e6')
    hoop(gear, court.hoopA, court.hoopB)
    hoop(gear, court.hoopB, court.hoopA)
  }
  for (const play of data.playgrounds) playground(gear, play.ring)
  for (const piece of data.furniture) {
    if (piece.kind === 'light') light(gear, piece)
    else if (piece.kind === 'bench') bench(gear, piece)
    else if (piece.kind === 'practice-wall' && piece.line) {
      const [a, b] = piece.line.map(xy)
      const y1 = lawn + (piece.height ?? 3.65)
      gear.quad([a[0], lawn, a[1]], [b[0], lawn, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], '#d8d0c0')
    } else if (piece.kind === 'dugout' && piece.at) {
      const [x, z] = xy(piece.at)
      gear.box(x, z, 6.2, 2.2, lawn, lawn + 2.3, '#d9d3c4', piece.turn ?? 0)
      gear.box(x, z, 6.4, 2.4, lawn + 2.3, lawn + 2.45, '#8a9094', piece.turn ?? 0)
    } else if (piece.kind === 'bleachers' && piece.at) {
      const [x, z] = xy(piece.at)
      for (let i = 0; i < 5; i++) gear.box(x, z + i * 0.55, 8.5, 0.48, lawn + 0.28 + i * 0.28, lawn + 0.4 + i * 0.28, '#c5c0b2')
    } else if (piece.kind === 'scoreboard' && piece.at) {
      const [x, z] = xy(piece.at)
      gear.rod([x, lawn, z], [x, lawn + 4.2, z], 0.08, '#4a4e4c')
      gear.box(x, z, 3.4, 0.16, lawn + 3.1, lawn + 5.2, '#1f3a2c')
    }
  }
  const group = new T.Group()
  group.name = 'Fields'
  const matt = surfaced(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  if (!ground.empty) {
    const m = new T.Mesh(ground.geometry(), matt)
    m.receiveShadow = true
    m.renderOrder = 0.28
    group.add(m)
  }
  const upright = new T.Group()
  if (!gear.empty) {
    const m = new T.Mesh(gear.geometry(), matt)
    m.castShadow = m.receiveShadow = true
    upright.add(m)
  }
  upright.visible = false
  group.add(upright)
  return {
    group,
    detail(close: boolean) {
      if (upright.visible === close) return false
      upright.visible = close
      return true
    },
    dispose() {
      group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose())
      matt.dispose()
    },
  }
}
