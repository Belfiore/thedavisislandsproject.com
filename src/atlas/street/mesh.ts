import * as T from 'three'
import type { AtlasData } from '../geo'
import { buildings, type Drawn } from './fronts'
import { record } from './record'
import { appearance, furnished, signed } from './looks'
import { walls } from './outline'
import { depthAt } from '../../content/village'
import { surveyed } from '../../content/streetscape'
import { promenade } from './promenade'
import { surroundings } from './surround'
import { scaleFigures } from './ground'
import { Tools, type Model, type Letters, type Part } from './parts'
import { length } from './route'

// One shared text atlas. Source photographs never become web textures.
function lettering(signs: Letters[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 2 ** Math.ceil(Math.log2(signs.length * 64))
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const verts: number[] = [],
    uv: number[] = []
  signs.forEach(({ corners, text, color }, i) => {
    ctx.fillStyle = color
    ctx.font = (text.includes('P A L M') ? '500' : 'bold') + ' 62px Arial, sans-serif'
    ctx.save()
    ctx.translate(512, i * 64 + 32)
    ctx.scale(990 / ctx.measureText(text).width, 1)
    ctx.fillText(text, 0, 2)
    ctx.restore()
    for (const k of [0, 1, 2, 0, 2, 3]) {
      verts.push(...corners[k])
      uv.push(k === 1 || k === 2 ? 1 : 0, 1 - (64 * (i + (k < 2 ? 1 : 0))) / canvas.height)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: true, depthWrite: false }),
  )
}

// Triangles for one set of parts, with the picking id of each triangle.
function triangles(parts: Model) {
  const positions: number[] = [],
    shades: number[] = [],
    ids: number[] = [],
    palette = new Map<string, T.Color>()
  for (const { faces, id } of parts)
    for (const [color, a, b, c, d] of faces) {
      let tint = palette.get(color)
      if (!tint) palette.set(color, (tint = new T.Color(color)))
      positions.push(...a, ...b, ...c)
      ids.push(id)
      if (d) {
        positions.push(...a, ...c, ...d)
        ids.push(id)
      }
      for (let i = 0; i < (d ? 6 : 3); i++) shades.push(tint.r, tint.g, tint.b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  geo.computeVertexNormals()
  return { geo, ids }
}

const solid = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
/** One draw call for every copy of a repeated prop, such as a street tree. */
function copies(part: Part) {
  const mesh = new T.InstancedMesh(triangles([part]).geo, solid(), part.instances!.length)
  const matrix = new T.Matrix4(),
    spin = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0)
  part.instances!.forEach(({ at, scale, turn }, i) => {
    matrix.compose(new T.Vector3(...at), spin.setFromAxisAngle(up, turn), new T.Vector3(...scale))
    mesh.setMatrixAt(i, matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.castShadow = mesh.receiveShadow = true
  // Props are not records a visitor can open, so a click passes through them.
  mesh.raycast = () => {}
  return mesh
}
function layer(parts: Model) {
  const { geo, ids } = triangles(parts.filter((p) => !p.ghost && !p.instances))
  const mesh = new T.Mesh(geo, solid())
  mesh.userData.ids = ids
  mesh.castShadow = mesh.receiveShadow = true
  const signs = parts.flatMap((p) => p.signs)
  if (signs.length) mesh.add(lettering(signs))
  for (const p of parts) if (p.instances?.length) mesh.add(copies(p))
  return mesh
}
/** A 1.8 m person and a 4.5 m car by the kerb, for checking the scene's scale. */
export function figureMesh() {
  const parts: Model = []
  scaleFigures(parts)
  return layer(parts)
}
/** The blocks around the Village today, as one mesh, with the lidar's tree crowns as instances. */
export function surroundMesh() {
  const parts: Model = []
  surroundings(parts)
  return layer(parts)
}
/** What decides how the buildings are drawn: two years with the same key share one mesh. */
export function streetKey(year: number) {
  return record
    .map((f) => {
      const a = appearance(f.building, year)
      const signs = a.look
        ? a.look.faces.flatMap((face) => face.items.flatMap((i) => (i.kind === 'sign' && signed(i.business, f.building, year) ? i.business : [])))
        : []
      return [a.shown, a.look?.from ?? '', a.height?.value ?? '', a.shared.length ? 'met' : '', a.survey ? 'surveyed' : '', ...signs].join(':')
    })
    .join('|')
}
/**
 * The street through time. `show(year)` swaps in the buildings and roadway for that year and
 * returns the meshes a click may land on. Buildings of unknown form are a separate see-through
 * mesh, so they never read as surveyed. Each distinct state is built once.
 */
export function streetMesh(data: AtlasData) {
  const group = new T.Group()
  const states = new Map<string, { group: T.Group; pick: T.Mesh[]; drawn: Drawn[] }>()
  // The roadway has three states: bare, furnished from dated views, and today's surveyed street.
  const roads = new Map<string, T.Mesh>()
  let pick: T.Mesh[] = [],
    drawn: Drawn[] = []
  // A plain sheet under the Village for years when the surrounding town is not drawn.
  const sheet: Model = []
  new Tools(sheet, 'Village ground').box('#e6e3d2', length / 2, 0, -0.32, length + 70, 150, 0.2)
  const plate = layer(sheet)
  plate.castShadow = false
  group.add(plate)
  // Modelled flood depth, drawn as a band on each building up to its own depth.
  const water = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      color: '#3f7fae',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  )
  water.renderOrder = 3
  group.add(water)
  /** Shows the modelled depth at each building for a gauge level in feet, or clears it. */
  function flood(level?: number) {
    const parts: Model = []
    if (level !== undefined)
      for (const f of record) {
        const depth = depthAt(f.building, level)
        if (!depth) continue
        // Spread the band a little past the walls so it wraps canopies and shopfronts.
        const ring = walls(f)
        const cs = ring.reduce((n, p) => n + p[0], 0) / ring.length,
          cd = ring.reduce((n, p) => n + p[1], 0) / ring.length
        const wide = ring.map(([s, d]): [number, number] => {
          const reach = Math.hypot(s - cs, d - cd) || 1
          return [s + ((s - cs) / reach) * 1.4, d + ((d - cd) / reach) * 1.4]
        })
        new Tools(parts, 'Water').slab('#3f7fae', wide, 0.1, 0.16 + depth * 0.3048)
      }
    water.geometry.dispose()
    water.geometry = triangles(parts).geo
    water.visible = parts.length > 0
  }
  /** `context` is true when the modern town around the Village is drawn. */
  function show(year: number, context: boolean) {
    plate.visible = !context
    const key = streetKey(year)
    let state = states.get(key)
    if (!state) {
      const parts: Model = []
      const list = buildings(parts, year, data.buildings)
      const mesh = layer(parts)
      const unknown = triangles(parts.filter((p) => p.ghost))
      const ghost = new T.Mesh(
        unknown.geo,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }),
      )
      ghost.userData.ids = unknown.ids
      ghost.renderOrder = 2
      state = { group: new T.Group(), pick: [mesh, ghost], drawn: list }
      state.group.add(mesh, ghost)
      states.set(key, state)
      group.add(state.group)
    }
    const fitted = surveyed(year) ? 'surveyed' : furnished(year) ? 'furnished' : 'bare'
    let road = roads.get(fitted)
    if (!road) {
      const parts: Model = []
      promenade(parts, year)
      road = layer(parts)
      roads.set(fitted, road)
      group.add(road)
    }
    for (const other of states.values()) other.group.visible = other === state
    for (const [kind, mesh] of roads) mesh.visible = kind === fitted
    pick = [...state.pick, road]
    drawn = state.drawn
  }
  return {
    group,
    show,
    flood,
    get pick() {
      return pick
    },
    get drawn() {
      return drawn
    },
  }
}
