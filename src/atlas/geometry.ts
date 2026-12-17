import * as T from 'three'
import { isFront, facing } from './street/outline'
import { inside } from './street/promenade'
import { inScope, replaced } from './street/surround'
import { appendPool, atPool } from './pool'
import { local, heightOf, centre, type AtlasData, type Building } from './geo'

type Vertex = [number, number, number]
type XY = [number, number]
const xyz = ([x, z]: XY, y: number): Vertex => [x, y, z]

// Non-indexed triangles keep side normals crisp. One draw per surface group,
// with a triangle-to-feature index for picking individual walls and roofs.
export class Surface {
  positions: number[] = []
  shades: number[] = []
  ids: number[] = []
  tri(a: Vertex, b: Vertex, c: Vertex, color: T.Color, id = 0) {
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.shades.push(color.r, color.g, color.b)
    this.ids.push(id)
  }
  solid(points: XY[], base: number, top: number, roof: string, wall?: string, id = 0) {
    const contour = points.slice(0, -1).map(([x, z]) => new T.Vector2(x, -z))
    const cap = new T.Color(roof)
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour, [])) {
      this.tri(xyz(points[i], top), xyz(points[j], top), xyz(points[k], top), cap, id)
    }
    if (!wall) return
    const paint = new T.Color(wall)
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      this.tri(xyz(a, top), xyz(a, base), xyz(b, base), paint, id)
      this.tri(xyz(a, top), xyz(b, base), xyz(b, top), paint, id)
    }
  }
  strip(points: XY[], width: number, y: number, hex: string) {
    const color = new T.Color(hex)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const len = Math.hypot(dx, dz)
      if (!len) continue
      const r = (width * 0.5) / len
      const a: Vertex = [x - dz * r, y, z + dx * r],
        b: Vertex = [x + dz * r, y, z - dx * r]
      const c: Vertex = [a[0] + dx, y, a[2] + dz],
        d: Vertex = [b[0] + dx, y, b[2] + dz]
      this.tri(a, c, b, color)
      this.tri(b, c, d, color)
    }
  }
  mesh() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    geometry.computeVertexNormals()
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const mesh = new T.Mesh(geometry, material)
    mesh.userData.ids = this.ids
    return mesh
  }
}
const palette = [
  '#c27350',
  '#d39b72',
  '#e3c998',
  '#afb0a0',
  '#c75d3a',
  '#e49c73',
  '#e8d8b7',
  '#bc7959',
]
const fills: Record<string, string> = {
  park: '#91af76',
  garden: '#8da876',
  pitch: '#6ea884',
  playground: '#ebcc92',
  swimming_pool: '#24b4be',
  water: '#75b6b2',
  runway: '#858985',
  apron: '#bcb7a6',
  pier: '#daba85',
}
const widths: Record<string, number> = {
  service: 4,
  tertiary: 9,
  primary: 11,
  secondary: 10,
  footway: 1.8,
  cycleway: 2,
  path: 1.5,
  taxiway: 10,
  pier: 3,
}
function building(batch: Surface, b: Building, selected = false) {
  // East Davis blocks take the surveyed height. Raw map tags there run to 18 m for one storey.
  const h = facing(b.id)?.height ?? heightOf(b)
  const p = b.p.map(local)
  const roof = b.levels && b.levels >= 5 ? '#cbc5ae' : palette[b.id % palette.length]
  batch.solid(p, 0.5, h + 0.5, selected ? '#ff8649' : roof, selected ? '#f6ac5c' : '#f8e9cb', b.id)
}
export function highlight(b: Building) {
  const surface = new Surface()
  building(surface, b, true)
  const obj = surface.mesh()
  obj.material.polygonOffset = true
  obj.material.polygonOffsetFactor = -2
  obj.material.polygonOffsetUnits = -2
  return obj
}
export function geometry(data: AtlasData) {
  const shore = new Surface(),
    modern = new Surface(),
    coarse = new Surface(),
    streetBlocks = new Surface(),
    buildings = new Surface()
  const green: XY[] = []
  for (const polygon of data.land) {
    const p = polygon.map(local)
    shore.solid(p, -5, 0.5, '#c9cf9c', '#d5c18d')
    shore.strip(p, 44, -2.2, '#8ccbc2')
    shore.strip(p, 16, -1.9, '#a6d7c7')
    shore.strip(p, 5, 0.56, '#f7e6bc')
  }
  for (const a of data.areas) {
    const points = a.p.map(local)
    if (a.kind === 'swimming_pool') {
      const water = atPool(a.id) ? coarse : modern
      water.solid(points, 0.5, 4.25, '#2baaae', '#f4e8cf', a.id)
      water.strip(points, 3, 4.22, '#fff6df')
      water.strip(points, 0.38, 4.27, '#c3e4dc')
    } else modern.solid(points, 0.5, a.kind === 'runway' ? 0.88 : 0.62, fills[a.kind] ?? '#c7c3ab')
  }
  for (const { p, kind } of data.lines) {
    const points = p.map(local)
    const w = widths[kind] ?? 7
    modern.strip(points, w + 2, 0.65, '#eee5c8')
    modern.strip(
      points,
      w,
      0.7,
      kind === 'taxiway' ? '#a29f93' : kind === 'pier' ? '#b29470' : '#faf2dc',
    )
    if (!['residential', 'tertiary', 'secondary', 'primary'].includes(kind)) continue
    // Stylized canopy along mapped street edges. These are not surveyed trees.
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const length = Math.hypot(dx, dz)
      for (let dist = 8; dist < length; dist += 21) {
        const side = (green.length % 2 ? 1 : -1) * (w * 0.5 + 3)
        const tree: XY = [
          x + (dx * dist - dz * side) / length,
          z + (dz * dist + dx * side) / length,
        ]
        // Around the Village the tree crowns come from the lidar, so no stand-in trees are placed.
        if (!inside(...tree) && !inScope(...tree)) green.push(tree)
      }
    }
  }
  for (const b of data.buildings) {
    // Around the Village the mapped blocks give way to the City outlines and lidar heights.
    if (!isFront(b.id) && replaced(b)) continue
    building(atPool(b.id) ? coarse : isFront(b.id) ? streetBlocks : buildings, b)
  }
  const trees = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial(),
    green.length,
  )
  const trunk = new T.InstancedMesh(
    new T.CylinderGeometry(0.25, 0.37, 4, 5),
    new T.MeshLambertMaterial({ color: '#877151' }),
    green.length,
  )
  const m = new T.Matrix4()
  green.forEach(([x, z], i) => {
    const r = 2.1 + (i % 7) * 0.27
    trees.setMatrixAt(i, m.makeScale(r, r * 1.1, r).setPosition(x, r + 3, z))
    trees.setColorAt(i, new T.Color(['#5c8954', '#78965d', '#91af63', '#497b56'][i % 4]))
    trunk.setMatrixAt(i, m.makeTranslation(x, 2.5, z))
  })
  const terrain = shore.mesh(),
    town = new T.Group(),
    blocks = buildings.mesh()
  terrain.receiveShadow = true
  blocks.castShadow = blocks.receiveShadow = trees.castShadow = trunk.castShadow = true

  const ground = modern.mesh()
  const poolOverview = coarse.mesh()
  poolOverview.castShadow = poolOverview.receiveShadow = true
  const streetOverview = streetBlocks.mesh()
  streetOverview.castShadow = streetOverview.receiveShadow = true
  town.add(ground, blocks, trees, trunk, poolOverview, streetOverview)
  ground.receiveShadow = true
  return { terrain, town, blocks, ground, poolOverview, streetOverview }
}
export function dispose(obj: T.Object3D) {
  obj.traverse((mesh) => {
    if (mesh instanceof T.Mesh || mesh instanceof T.LineSegments) {
      mesh.geometry.dispose()
      // A street mesh carries one material for each finish.
      for (const material of [mesh.material].flat() as (T.Material & { map?: T.Texture | null })[]) {
        material.map?.dispose()
        material.dispose()
      }
    }
    if (mesh instanceof T.InstancedMesh) mesh.dispose()
  })
}

export function poolModel(data: AtlasData) {
  const pool = new Surface()
  if (!appendPool(pool, data)) return
  const mesh = pool.mesh()
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// Build a small neighborhood of illustrative facade details only at street scale.
// Exact openings, roof materials and parapets are not part of the source layer.
export function details(data: AtlasData, target: T.Vector3, customPool = false) {
  const batch = new Surface()
  for (const b of data.buildings) {
    if (isFront(b.id) || replaced(b) || (customPool && atPool(b.id))) continue
    const [x, z] = local(centre(b))
    if (Math.hypot(x - target.x, z - target.z) > 360) continue
    const p = b.p.map(local)
    const h = heightOf(b)
    const floors = Math.min(12, b.levels ?? Math.max(1, Math.round(h / 3.6)))
    const step = h / floors
    const trim = new T.Color('#ffefcf'),
      glass = new T.Color('#526965')
    batch.strip(p, 0.47, h + 0.57, '#edd6b0')
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        dx = p[i][0] - a[0],
        dz = p[i][1] - a[1],
        len = Math.hypot(dx, dz)
      if (len < 3) continue
      const count = Math.floor(len / 3)
      function at(t: number, y: number): Vertex {
        return [a[0] + t * dx, y, a[1] + t * dz]
      }
      for (let f = 0; f < floors; f++) {
        const y = 0.5 + f * step
        for (let k = 0; k < count; k++) {
          const l = (k + 0.265) / count,
            r = (k + 0.735) / count
          const bottom = y + step * 0.25,
            top = y + step * 0.76
          batch.tri(at(l, bottom), at(l, top), at(r, top), glass)
          batch.tri(at(l, bottom), at(r, bottom), at(r, top), glass)
          batch.tri(at(l, bottom), at(r, bottom), at(r, bottom - 0.13), trim)
          batch.tri(at(l, bottom), at(l, bottom - 0.13), at(r, bottom - 0.13), trim)
        }
      }
    }
  }
  const model = batch.mesh()
  model.material.polygonOffset = true
  model.material.polygonOffsetFactor = -3
  model.material.polygonOffsetUnits = -4
  model.receiveShadow = true
  return model
}
