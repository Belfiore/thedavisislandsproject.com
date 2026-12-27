import * as T from 'three'
import { surfaced } from './surface'
import { isFront, facing, farTones } from './street/outline'
import { inside } from './street/promenade'
import { replaced } from './street/surround'
import { appendPool, atPool } from './pool'
import { local, heightOf, centre, type AtlasData, type Building } from './geo'
import { flora, planting, type Plant } from './flora'
import { waterLevel, type ShoreField } from './water'
import { courts, landmarkOfWay } from '../content/landmarks'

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
  /**
   * A band along a line, between two offsets to one side of it, with its corners mitred so that
   * a bend leaves no gap and no overlap. A line that ends where it began is closed.
   */
  ribbon(points: XY[], from: number, to: number, y: number, hex: string, id = 0) {
    const closed = points.length > 3 && points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1]
    const line = (closed ? points.slice(0, -1) : points).filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 0.01)
    const n = line.length
    if (n < 2) return
    const color = new T.Color(hex)
    // The side of each stretch, and at each corner the direction that keeps the band's width through the bend.
    const side = (i: number): XY => {
      const [ax, az] = line[i],
        [bx, bz] = line[(i + 1) % n]
      const long = Math.hypot(bx - ax, bz - az) || 1
      return [(bz - az) / long, -(bx - ax) / long]
    }
    const out = line.map((_, i): XY => {
      const before = closed || i > 0 ? side((i + n - 1) % n) : side(i),
        after = closed || i < n - 1 ? side(i) : side(i - 1)
      const mx = before[0] + after[0],
        mz = before[1] + after[1]
      const k = mx * mx + mz * mz
      // A hairpin would throw the corner far out, so the reach of a mitre is capped.
      return k < 0.15 ? after : [(mx * 2) / Math.max(k, 0.7), (mz * 2) / Math.max(k, 0.7)]
    })
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n
      const a: Vertex = [line[i][0] + out[i][0] * from, y, line[i][1] + out[i][1] * from],
        b: Vertex = [line[i][0] + out[i][0] * to, y, line[i][1] + out[i][1] * to],
        c: Vertex = [line[j][0] + out[j][0] * from, y, line[j][1] + out[j][1] * from],
        d: Vertex = [line[j][0] + out[j][0] * to, y, line[j][1] + out[j][1] * to]
      this.tri(a, c, b, color, id)
      this.tri(b, c, d, color, id)
    }
  }
  /**
   * `grain` lays a texture over the surface, repeating every so many metres of ground. `finish`
   * gives it the surfaces of the present-day scene (surface.ts): the land of an earlier year and
   * its lots are left as they were.
   */
  mesh(grain?: { map: T.Texture; every: number }, finish = false) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.shades, 3))
    if (grain) {
      const uv = new Float32Array((this.positions.length / 3) * 2)
      for (let i = 0; i < uv.length / 2; i++) {
        uv[i * 2] = this.positions[i * 3] / grain.every
        uv[i * 2 + 1] = this.positions[i * 3 + 2] / grain.every
      }
      geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
    }
    geometry.computeVertexNormals()
    const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: grain?.map ?? null })
    if (finish) surfaced(material)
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
export const fills: Record<string, string> = {
  park: '#9cba7b',
  garden: '#95b278',
  pitch: '#7bae7f',
  playground: '#e6d2a4',
  swimming_pool: '#24b4be',
  water: '#6dbcb2',
  // Dark asphalt for the runways and pale concrete for the aprons, so the airfield reads at a glance.
  runway: '#c4bba8',
  apron: '#cbc6b6',
  // The eight courts of the tennis complex are clay.
  clay: '#c27a58',
}
/** What the ground survey has in its own shapes and colours: grass, the paths and beds in it, and the courts. */
const lawnlike = new Set(['park', 'garden', 'pitch'])
/** The tones of the ground: grass, the seawall's concrete, the stain at its waterline, and paving. */
export const earth = {
  grass: '#b6c389',
  seawall: '#d9d1be',
  wet: '#8f8a76',
  cap: '#f1ecdf',
  shade: '#9aa477',
  asphalt: '#a09d94',
  lane: '#aeaaa0',
  kerb: '#e4decd',
  walk: '#e9e2d0',
  taxiway: '#8d8e88',
  line: '#dcc267',
}
/**
 * A patch of uneven tone that repeats without a seam, laid over the grass so that the island is
 * not one flat colour: broad lighter and darker stretches, and a finer mottle within them.
 */
export function mottle(size = 128) {
  const data = new Uint8Array(size * size * 4)
  // Waves that fit the patch a whole number of times, so its edges meet.
  const waves = [
    [1, 0, 0.3, 1],
    [0, 1, 1.9, 1],
    [1, 1, 4.1, 0.8],
    [2, -1, 2.2, 0.7],
    [3, 2, 0.7, 0.5],
    [-2, 3, 5.3, 0.5],
    [5, 1, 3.3, 0.32],
    [-3, 6, 1.1, 0.3],
    [9, -4, 2.7, 0.2],
    [7, 11, 0.2, 0.18],
    [-13, 5, 4.4, 0.14],
    [17, 9, 1.6, 0.1],
  ]
  const most = waves.reduce((n, w) => n + w[3], 0)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let v = 0
      for (const [kx, kz, phase, weight] of waves) v += weight * Math.sin(((kx * i + kz * j) / size) * Math.PI * 2 + phase)
      v /= most
      const at = (j * size + i) * 4
      // Lighter grass is also a little yellower.
      data[at] = Math.round(235 + 20 * v)
      data[at + 1] = Math.round(236 + 17 * v)
      data[at + 2] = Math.round(232 + 9 * v)
      data[at + 3] = 255
    }
  const map = new T.DataTexture(data, size, size, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.colorSpace = T.SRGBColorSpace
  map.needsUpdate = true
  return map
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
}
/** The streets that carry trees and a centre line. */
const streets = ['residential', 'tertiary', 'secondary', 'primary']
const inRing = (x: number, z: number, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i],
      [bx, bz] = ring[j]
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) hit = !hit
  }
  return hit
}
function building(batch: Surface, b: Building) {
  // East Davis blocks take the surveyed height. Raw map tags there run to 18 m for one storey.
  const h = facing(b.id)?.height ?? heightOf(b)
  const p = b.p.map(local)
  // A Village front keeps its own roof and walls from afar. It took a tile color by rule, and the shops' gray roofs turned red as the view drew back.
  const own = farTones(b.id)
  const roof = own?.roof ?? (b.levels && b.levels >= 5 ? '#cbc5ae' : palette[b.id % palette.length])
  batch.solid(p, 0.5, h + 0.5, roof, own?.wall ?? '#f8e9cb', b.id)
}
/** The kinds of ground that belong to the airfield. */
const airside = new Set(['runway', 'apron', 'helipad'])
/**
 * The ground of the island and what stands on it at every distance: the land behind its
 * seawall, and the mapped parks, pitches and paving. The land is the old outline's, for the earlier years. What is mapped on
 * it is shown today only, and `trim` cuts it back to today's shore (shore.ts).
 */
export function geometry(data: AtlasData, trim: (shape: XY[]) => XY[] = (shape) => shape) {
  const land = new Surface(),
    paved = new Surface(),
    strips = new Surface(),
    greens = new Surface(),
    ways = new Surface(),
    crossings = new Surface(),
    coarse = new Surface(),
    streetBlocks = new Surface()
  for (const polygon of data.land) {
    const p = polygon.map(local)
    // The seawall stands a hand above the grass, with a stained band where the water reaches.
    const lip = 0.6,
      stain = waterLevel + 0.38
    land.solid(p, 0, 0.5, earth.grass)
    const concrete = new T.Color(earth.seawall),
      wet = new T.Color(earth.wet)
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i]
      land.tri(xyz(a, lip), xyz(a, stain), xyz(b, stain), concrete)
      land.tri(xyz(a, lip), xyz(b, stain), xyz(b, lip), concrete)
      land.tri(xyz(a, stain), xyz(a, -5), xyz(b, -5), wet)
      land.tri(xyz(a, stain), xyz(b, -5), xyz(b, stain), wet)
    }
    // Its cap: a pale band along the top of the wall, on the landward side of the shore line.
    const [ax, az] = p[0],
      [bx, bz] = p[1]
    const long = Math.hypot(bx - ax, bz - az) || 1
    const inland = inRing((ax + bx) / 2 + ((bz - az) / long) * 0.5, (az + bz) / 2 - ((bx - ax) / long) * 0.5, p) ? 1 : -1
    land.ribbon(p, 0, 0.95 * inland, lip, earth.cap)
    // The cap's landward edge: a narrow shaded band at its foot, so the wall reads as a crisp line round the island.
    land.ribbon(p, 0.95 * inland, 1.22 * inland, 0.53, earth.shade)
  }
  for (const a of data.areas) {
    // The piers are built by the marina, deck and piles together.
    if (a.kind === 'pier') continue
    const points = trim(a.p.map(local))
    if (points.length < 3) continue
    if (a.kind === 'swimming_pool') {
      const water = atPool(a.id) ? coarse : paved
      water.solid(points, 0.5, 4.25, '#22bcc8', '#f4e8cf', a.id)
      water.strip(points, 3, 4.22, '#fff6df')
      water.strip(points, 0.38, 4.27, '#c3e4dc')
    } else if (courts.has(a.id)) {
      // A clay court inside a pale surround, and a click on it opens the landmark it belongs to.
      greens.solid(points, 0.5, 0.64, fills.clay, undefined, a.id)
    } else {
      // The one piece of water inside the shore is a garden's pool, which the surveyed pools take the place of as the surveyed streets do of the mapped ones.
      const sheet = lawnlike.has(a.kind) ? greens : airside.has(a.kind) ? strips : a.kind === 'water' ? ways : paved
      sheet.solid(points, 0.5, a.kind === 'runway' ? 0.88 : 0.62, fills[a.kind] ?? '#c7c3ab', undefined, landmarkOfWay(a.id) ? a.id : 0)
    }
  }
  // Parks, gardens and pitches lie in a mesh of their own, for the same reason as the streets below.
  // The streets as the map has them, one width to a kind. They are kept apart from the rest of the
  // ground because the surveyed streets take their place where there are any (yards.ts). What
  // leaves the shore, a bridge, is kept apart too: the measured bridges take its place (bridges.ts).
  const shores = data.land.map((ring) => ring.map(local))
  const ashore = ([x, z]: XY) => shores.some((ring) => inRing(x, z, ring))
  for (const { p, kind } of data.lines) {
    if (kind === 'pier') continue
    const points = p.map(local)
    const w = widths[kind] ?? 7
    const modern = kind === 'taxiway' ? strips : points.every(ashore) ? ways : crossings
    if (kind === 'footway' || kind === 'path' || kind === 'cycleway') {
      modern.ribbon(points, -w / 2, w / 2, 0.66, earth.walk)
      continue
    }
    // A kerb and walk either side of the carriageway, then the asphalt itself.
    if (kind !== 'taxiway') modern.ribbon(points, -w / 2 - 1.1, w / 2 + 1.1, 0.65, earth.kerb)
    modern.ribbon(points, -w / 2, w / 2, 0.7, kind === 'taxiway' ? earth.taxiway : kind === 'service' ? earth.lane : earth.asphalt)
    if (kind !== 'residential' && streets.includes(kind)) modern.ribbon(points, -0.14, 0.14, 0.725, earth.line)
  }
  for (const b of data.buildings) {
    // No mapped block is drawn at its tagged height any more: the island's buildings come from
    // the scene data, on City outlines at lidar heights (street/mesh.ts). The mapped forms are
    // kept only for the pool landmark and for the far view of the Village fronts, which stand
    // at their surveyed heights.
    if (!isFront(b.id) && replaced(b)) continue
    building(atPool(b.id) ? coarse : streetBlocks, b)
  }
  const grain = mottle()
  const terrain = land.mesh({ map: grain, every: 190 }),
    town = new T.Group()
  terrain.receiveShadow = true

  // Today's paving, parks and far-off blocks take the present scene's surfaces. The land has a mottle of its own.
  const ground = paved.mesh(undefined, true)
  // The mapped runways and taxiways are apart for the same reason again: the measured airfield takes their place.
  const airstrips = strips.mesh(undefined, true)
  airstrips.receiveShadow = true
  const meadows = greens.mesh(undefined, true)
  meadows.receiveShadow = true
  const mapped = ways.mesh(undefined, true)
  mapped.receiveShadow = true
  const over = crossings.mesh(undefined, true)
  over.receiveShadow = true
  const poolOverview = coarse.mesh(undefined, true)
  poolOverview.castShadow = poolOverview.receiveShadow = true
  const streetOverview = streetBlocks.mesh(undefined, true)
  streetOverview.castShadow = streetOverview.receiveShadow = true
  town.add(ground, airstrips, meadows, mapped, over, poolOverview, streetOverview)
  ground.receiveShadow = true
  return { terrain, town, ground, strips: airstrips, greens: meadows, ways: mapped, crossings: over, poolOverview, streetOverview }
}
/**
 * The shrubs and hedges against the walls. Every tree on the island comes from the lidar
 * (src/content/trees.ts); what is too low for it to tell is scene dressing still, placed by rule.
 * Nothing is planted on the outlines in `kept`: the surveyed paving and pools. `more` are the
 * hedges the survey did find, planted with the rest.
 */
export function undergrowth(data: AtlasData, shore?: ShoreField, kept: XY[][] = [], more: Plant[] = []) {
  // Where hedges and shrubs were surveyed, every one planted by rule gives way to them (`settled` in flora.ts): none is worked out.
  if (more.some((p) => !p.ruled && (p.kind === 'shrub' || p.kind === 'hedge'))) return flora(more)
  const open = (ring: XY[]) => (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring)
  const placed = planting({
    streets: data.lines.filter((l) => streets.includes(l.kind)).map((l) => ({ id: l.id, points: l.p.map(local), width: widths[l.kind] ?? 7, major: l.kind !== 'residential' })),
    ways: data.lines.filter((l) => l.kind !== 'pier').map((l) => ({ points: l.p.map(local), width: (widths[l.kind] ?? 7) + 1.6 })),
    parks: data.areas.filter((a) => a.kind === 'park' || a.kind === 'garden').map((a) => ({ id: a.id, ring: open(a.p.map(local)) })),
    kept: [...data.areas.filter((a) => a.kind !== 'park' && a.kind !== 'garden').map((a) => open(a.p.map(local))), ...kept],
    buildings: data.buildings.map((b) => ({ id: b.id, ring: open(b.p.map(local)) })),
    toWater: shore ? shore.toWater : () => Infinity,
    surveyed: () => true,
    modelled: inside,
  })
  return flora([...placed, ...more])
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

// Illustrative facade details at street scale, for a mapped block that is still drawn as one.
// Since the island's buildings come from the scene data this is only the pool, and only when
// its own model cannot be built. Exact openings are not part of the source layer.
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
