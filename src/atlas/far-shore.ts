// The far shores: Harbour Island and the mainland and port shores the ship channel runs between, as land with a wall at the
// water, and the cruise terminals as plain blocks.
//
// It is the setting of a model, not a survey, and quieter than the island so that it is not taken for part of what the atlas
// records. What stands on it, and the tones of its ground, are far-city.ts's, once public/far.json has come: without that file
// the land is one plain tone. It is today's shore and is shown for today only: the scene adds it to the group that an earlier
// year hides (ADR-3202).
//
// Where the ground of Bayshore was measured (bayshore.ts draws it), the mainland comes with that cut out of it, and the
// two share an edge: no wall is drawn along it, since no water is there. The chart the shores were read from ends in straight
// lines, and there the land runs on, by the coastline of OpenStreetMap, to where the haze takes it.
import * as T from 'three'
import type { Landing } from '../content/bridges'
import { farCity, plan, type FarData } from './far-city'
import { Surface } from './geometry'
import type { Port } from './port'
import type { XZ } from './paths'
import { waterLevel } from './water'

/** The far land's tones: its ground (the mean of what the photographs show where it meets the landing, `plain` in data/scene/far-2026.json) and its streets there, the wall at the water and its wet foot, and a terminal's walls and roof. */
export const farTone = { land: '#898b72', road: '#a8a499', wall: '#d6cfbd', wet: '#8f8a76', terminal: '#ece7da', roof: '#a9aeae' }
/** How high the far land stands, a little under the island's own, and the top of its wall. */
export const farTop = 0.44
const top = farTop,
  lip = 0.52

const open = (ring: XZ[]) => (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring)

/** How near, in metres, the edge of the landing has to lie to the mainland's for the two to be one. */
const joined = 0.3
/** Whether no land lies across the edge of the landing from one of its corners to the next: the mainland has no edge of its own there. */
export function isWater(landing: Pick<Landing, 'mainland'>, a: XZ, b: XZ) {
  return !along(landing.mainland, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
}
/** Whether a place lies on one of the rings. */
function along(rings: Landing['mainland'], x: number, z: number, shared = joined) {
  for (const ring of rings)
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length
      const [ax, az, dx, dz] = [ring[i], ring[i + 1], ring[j] - ring[i], ring[j + 1] - ring[i + 1]]
      // Most sides are far off, and are passed over without a root.
      if ((ax < x - shared && ax + dx < x - shared) || (ax > x + shared && ax + dx > x + shared) || (az < z - shared && az + dz < z - shared) || (az > z + shared && az + dz > z + shared)) continue
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < shared) return true
    }
  return false
}
const within = (ring: XZ[], [x, z]: XZ) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > z !== ring[j][1] > z && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) inside = !inside
  return inside
}
/**
 * The far lands as they are drawn, each its outline and then the water inside it: with the landing, its mainland in
 * place of the port's. Which of the port's shores that is can not be told by name, since the one it calls 'mainland' is
 * Hookers Point across the channel, and the land Bayshore runs along is 'land-1': it is the one whose outline the
 * landing's own follows.
 */
export function farRings(port: Pick<Port, 'shores'>, landing?: Landing | null): XZ[][][] {
  const replaced = (shore: Port['shores'][number]) => !!landing && !!shore.rings[0] && shore.rings[0].filter(([x, z]) => along(landing.mainland, x, z, 2)).length > shore.rings[0].length / 3
  const rest = port.shores.filter((shore) => !replaced(shore)).map((shore) => shore.rings.map(open).filter((ring) => ring.length >= 3))
  if (!landing) return rest.filter((rings) => rings.length)
  const rings = landing.mainland.map((flat) => open(Array.from({ length: flat.length / 2 }, (_, i): XZ => [flat[i * 2], flat[i * 2 + 1]]))).filter((ring) => ring.length >= 3)
  // A ring that lies in another is water in it, and one that does not is a piece of land.
  const lands = rings.filter((ring, i) => !rings.some((other, j) => j !== i && within(other, ring[0])))
  return [...lands.map((land) => [land, ...rings.filter((ring) => ring !== land && within(land, ring[0]))]), ...rest.filter((rings) => rings.length)]
}

/** How many metres one tile of the mottle covers, and how many texels it is across. */
const tile = 560,
  texels = 256
/** Broad soft patches, a little warmer or cooler than the land's own tone and up to a tenth darker. It repeats without a seam. */
export function mottle() {
  const hash = (x: number, z: number, n: number) => {
    let h = (Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(n, 2246822519)) >>> 0
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  /** Smooth noise of `cells` to the tile. */
  const noise = (u: number, v: number, cells: number, n: number) => {
    const [x, z] = [u * cells, v * cells]
    const [i, j] = [Math.floor(x), Math.floor(z)]
    const ease = (t: number) => t * t * (3 - 2 * t)
    const [s, t] = [ease(x - i), ease(z - j)]
    const at = (a: number, b: number) => hash((i + a) % cells, (j + b) % cells, n)
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t
  }
  const data = new Uint8Array(texels * texels * 4)
  for (let j = 0; j < texels; j++)
    for (let i = 0; i < texels; i++) {
      const [u, v] = [i / texels, j / texels]
      const broad = noise(u, v, 5, 1) * 0.6 + noise(u, v, 13, 2) * 0.4,
        fine = noise(u, v, 37, 3) * 0.6 + noise(u, v, 83, 4) * 0.4
      const tone = 0.9 + 0.07 * broad + 0.05 * fine,
        warm = (noise(u, v, 9, 5) - 0.5) * 0.05
      data.set([tone + warm, tone, tone - warm * 1.4].map((c) => Math.round(255 * Math.min(1, c))).concat(255), (j * texels + i) * 4)
    }
  const map = new T.DataTexture(data, texels, texels, T.RGBAFormat, T.UnsignedByteType)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

/** The window of the chart the port's shores were cut from, whose straight sides are no shore. */
export function windowOf(port: Pick<Port, 'shores'>) {
  const all = port.shores.flatMap((s) => s.rings.flat())
  const [xs, zs] = [all.map((p) => p[0]), all.map((p) => p[1])]
  const [least, most] = [(v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity), (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity)]
  const sides = [least(xs), most(xs), least(zs), most(zs)]
  return {
    sides,
    /** Whether a stretch of an outline is where the chart was cut. */
    cut: (a: XZ, b: XZ) => sides.some((at, i) => Math.abs(a[i >> 1] - at) < 1 && Math.abs(b[i >> 1] - at) < 1),
  }
}

/** The land, and with `data` the city on it, which is made a piece at a time (`prepare`). */
export function farShore(port: Port, landing?: Landing | null, data?: FarData | null) {
  const land = new Surface(),
    sheet = new Surface()
  const ground = new T.Color(farTone.land),
    wall = new T.Color(farTone.wall),
    wet = new T.Color(farTone.wet)
  const stain = waterLevel + 0.38
  const lay = (rings: XZ[][], y: number) => {
    const [outer, ...holes] = rings
    const flat = rings.flat()
    const contour = (ring: XZ[]) => ring.map(([x, z]) => new T.Vector2(x, -z))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour(outer), holes.map(contour))) sheet.tri([flat[i][0], y, flat[i][1]], [flat[j][0], y, flat[j][1]], [flat[k][0], y, flat[k][1]], ground)
  }
  // The land past the chart's window laps a little under what lies in it.
  for (const rings of data?.coast ?? []) lay(rings.map((ring) => plan(ring)), top - 0.04)
  const chart = windowOf(port)
  // Where the chart's line follows a deck and not the seawall, the land is as wide as it is (far.py, LEDGE).
  const off = ([x, z]: XZ) => !!data?.ledge.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5)
  for (const rings of farRings(port, landing).map((all) => all.map((ring) => ring.filter((p) => !off(p))))) {
    lay(rings, top)
    // The wall at the water, round the outside and round every water inside: concrete above, stained below.
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
        if (landing && along(landing.region, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue
        if (data && chart.cut(a, b)) continue
        land.tri([a[0], lip, a[1]], [a[0], stain, a[1]], [b[0], stain, b[1]], wall)
        land.tri([a[0], lip, a[1]], [b[0], stain, b[1]], [b[0], lip, b[1]], wall)
        land.tri([a[0], stain, a[1]], [a[0], -5, a[1]], [b[0], -5, b[1]], wet)
        land.tri([a[0], stain, a[1]], [b[0], -5, b[1]], [b[0], stain, b[1]], wet)
      }
  }
  for (const terminal of port.terminals) {
    const ring = open(terminal.ring)
    if (ring.length >= 3) land.solid([...ring, ring[0]], top, top + terminal.height, farTone.roof, farTone.terminal)
  }
  const mesh = land.mesh()
  mesh.name = 'far shore'
  const city = data ? farCity(data, top, sheet.positions) : undefined
  const cover = city ? undefined : mottle()
  if (cover) {
    const plain = sheet.mesh({ map: cover, every: tile })
    plain.name = 'far land'
    plain.matrixAutoUpdate = false
    mesh.add(plain)
  }
  if (city) mesh.add(city.group)
  mesh.matrixAutoUpdate = false
  return {
    group: mesh,
    get triangles() {
      return (land.positions.length + sheet.positions.length) / 9 + (city?.triangles ?? 0)
    },
    city,
    dispose() {
      cover?.dispose()
      city?.dispose()
      for (const m of [mesh, ...(cover ? (mesh.children as T.Mesh[]) : [])]) {
        m.geometry.dispose()
        ;(m.material as T.Material).dispose()
      }
    },
  }
}
export type FarShore = ReturnType<typeof farShore>
