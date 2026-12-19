// The dated land of Davis Islands, drawn for the year shown on the island atlas.
//
// What the reader sees, and what it means:
// - Land drawn from a dated map or chart: a solid warm ground with a pale shore edge.
// - Land carried from the last map: the same ground. The year panel and the map note say it is carried.
// - Inferred land (1928 to 1941): a paler ground with a dashed shore edge.
// - Natural islands during the dredging: a muted ground, under hatching for the land being made.
// - Land being made: terracotta hatching. Land a later map shows changed: gold hatching (made) or
//   blue hatching (lost to water). When it happened between the two maps is not known.
// - The 1927 plan: a dashed terracotta line. Today's coast, when compared: a forest-green line on an ivory halo.
// - Bridges: a deck along the mapped line; the temporary 1924 bridge, whose line is not mapped, dashed.
// Nothing here is moved, stretched or fitted: each outline is drawn where its source puts it.
import * as T from 'three'
import { local, type Point } from './geo'
import { Surface } from './geometry'
import { waterLevel } from './water'
import type { LandView, BridgeView } from '@/content/island-state'

export type XY = [number, number]
export type Outline = { id: string; polygons?: Point[][][]; lines?: Point[][] }
export type Geography = { outlines: Outline[] }

const tone = {
  land: '#cfc99f',
  inferred: '#ddd6b4',
  muted: '#bdb99d',
  shore: '#efe6c8',
  bank: '#a49d80',
  making: '#b0532f',
  gained: '#b8892b',
  lost: '#3f7fae',
  plan: '#a65032',
  today: '#114933',
  deck: '#8d8678',
  approximate: '#8d8678',
}

/** A diagonal hatch that repeats without a seam. */
function hatch(hex: string, base = 'rgba(232, 222, 190, 0.5)') {
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  // A pale ground under the stripes: land partly made. Transparent texels would bleed black when filtered.
  g.fillStyle = base
  g.fillRect(0, 0, size, size)
  g.strokeStyle = hex
  g.lineWidth = 7
  g.lineCap = 'square'
  for (const k of [-size, 0, size]) {
    g.beginPath()
    g.moveTo(k, size)
    g.lineTo(k + size, 0)
    g.stroke()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** The flat fill of a polygon with its holes, as triangles at height `y`. */
export function fill(surface: Surface, rings: XY[][], y: number, hex: string) {
  const open = rings.map((r) => r.slice(0, -1))
  const [outer, ...holes] = open
  if (!outer || outer.length < 3) return
  const v = (r: XY[]) => r.map(([x, z]) => new T.Vector2(x, -z))
  const all = open.flat()
  const color = new T.Color(hex)
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(v(outer), holes.map(v))) {
    surface.tri([all[i][0], y, all[i][1]], [all[j][0], y, all[j][1]], [all[k][0], y, all[k][1]], color)
  }
}

/** The bank of a shore: a wall from the land's top down into the water, so the edge reads as solid ground. */
function bank(surface: Surface, ring: XY[], top: number) {
  const color = new T.Color(tone.bank)
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      b = ring[i]
    surface.tri([a[0], top, a[1]], [a[0], waterLevel - 3, a[1]], [b[0], waterLevel - 3, b[1]], color)
    surface.tri([a[0], top, a[1]], [b[0], waterLevel - 3, b[1]], [b[0], top, b[1]], color)
  }
}

/** A line broken into dashes of `on` metres with gaps of `off`, each dash a strip of `width`. */
function dashes(surface: Surface, line: XY[], width: number, y: number, hex: string, on = 22, off = 14) {
  let carry = 0
  let drawing = true
  for (let i = 1; i < line.length; i++) {
    let [ax, az] = line[i - 1]
    const [bx, bz] = line[i]
    let left = Math.hypot(bx - ax, bz - az)
    while (left > 0) {
      const want = (drawing ? on : off) - carry
      const step = Math.min(want, left)
      const t = step / left
      const nx = ax + (bx - ax) * t,
        nz = az + (bz - az) * t
      if (drawing && step > 0.01)
        surface.strip(
          [
            [ax, az],
            [nx, nz],
          ],
          width,
          y,
          hex,
        )
      left -= step
      ax = nx
      az = nz
      if (step >= want) {
        drawing = !drawing
        carry = 0
      } else carry += step
    }
  }
}

/** Polygons filled with a diagonal hatch, one stripe every `period` metres. */
export function hatched(rings: XY[][][], hex: string, y: number, period = 36, base?: string) {
  const surface = new Surface()
  for (const polygon of rings) fill(surface, polygon, y, '#ffffff')
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(surface.positions, 3))
  const uv = new Float32Array((surface.positions.length / 3) * 2)
  for (let i = 0; i < uv.length / 2; i++) {
    uv[i * 2] = surface.positions[i * 3] / period
    uv[i * 2 + 1] = surface.positions[i * 3 + 2] / period
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const material = new T.MeshBasicMaterial({
    map: hatch(hex, base),
    transparent: true,
    opacity: 0.95,
    fog: false,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.renderOrder = 2
  return mesh
}

export function eras(geography: Geography) {
  const group = new T.Group()
  group.visible = false
  const byId = new Map(geography.outlines.map((o) => [o.id, o]))
  const rings = (id: string): XY[][][] => (byId.get(id)?.polygons ?? []).map((polygon) => polygon.map((ring) => ring.map(local) as XY[]))
  const lines = (id: string): XY[][] => (byId.get(id)?.lines ?? []).map((line) => line.map(local) as XY[])
  const built = new Map<string, T.Object3D>()
  /** One drawing of one outline in one style, made the first time it is needed and kept. */
  function drawing(key: string, make: () => T.Object3D) {
    let obj = built.get(key)
    if (!obj) {
      obj = make()
      obj.name = key
      built.set(key, obj)
      group.add(obj)
    }
    return obj
  }
  const ground = (id: string, style: 'land' | 'inferred' | 'muted') =>
    drawing(style + ':' + id, () => {
      const surface = new Surface()
      const top = 0.5
      for (const polygon of rings(id)) {
        fill(surface, polygon, top, tone[style])
        for (const ring of polygon) {
          bank(surface, ring, top)
          if (style === 'inferred') dashes(surface, ring, 2.6, top + 0.08, tone.plan, 16, 12)
          else surface.ribbon(ring, -1.4, 1.4, top + 0.06, style === 'muted' ? tone.muted : tone.shore)
        }
      }
      const mesh = surface.mesh()
      mesh.receiveShadow = true
      return mesh
    })
  const hatching = (id: string, kind: 'making' | 'gained' | 'lost') => drawing(kind + ':' + id, () => hatched(rings(id), tone[kind], 0.62))
  const outline = (id: string, kind: 'plan' | 'today') =>
    drawing(kind + ':' + id, () => {
      const surface = new Surface()
      for (const polygon of rings(id))
        for (const ring of polygon) {
          if (kind === 'plan') dashes(surface, ring, 5, 0.9, tone.plan)
          else {
            // An ivory halo under the green line, so today's coast reads over dark water as well as land.
            surface.strip(ring, 9, 0.93, '#f7f3e8')
            surface.strip(ring, 4.5, 0.96, tone.today)
          }
        }
      const mesh = surface.mesh()
      mesh.renderOrder = 3
      return mesh
    })
  const deck = (id: string, approximate: boolean) =>
    drawing('bridge:' + id, () => {
      const surface = new Surface()
      for (const line of lines(id)) {
        if (approximate) dashes(surface, line, 7, 1.4, tone.approximate, 14, 10)
        else {
          surface.ribbon(line, -6, 6, 1.5, tone.deck)
          surface.ribbon(line, -6.8, -6, 1.9, '#efe6c8')
          surface.ribbon(line, 6, 6.8, 1.9, '#efe6c8')
        }
      }
      const mesh = surface.mesh()
      mesh.castShadow = true
      return mesh
    })

  /** Shows the land of a year, or nothing (today, or the Village, which draw the modern island). */
  function show(land: LandView | null, bridges: BridgeView[], compare: boolean) {
    for (const obj of built.values()) obj.visible = false
    group.visible = !!land
    if (!land) return
    const solid = land.status === 'dredging' ? ground(land.solid.id, 'muted') : ground(land.solid.id, land.status === 'inferred' ? 'inferred' : 'land')
    solid.visible = true
    for (const m of land.making) hatching(m.id, 'making').visible = true
    for (const c of land.changes) hatching(c.id, c.kind === 'lost' ? 'lost' : 'gained').visible = true
    if (land.plan) outline(land.plan.id, 'plan').visible = true
    if (compare) outline('land-2026', 'today').visible = true
    for (const { bridge } of bridges) deck(bridge.id, bridge.geometry_class === 'location_marker').visible = true
  }
  return { group, show }
}
