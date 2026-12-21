// The far shores: Harbour Island and the mainland and port shores the ship channel runs between,
// as plain land with a wall at the water, and the cruise terminals as plain blocks.
//
// It is the setting of a model, not a survey: no street, tree or building of the far shore is
// drawn but the terminals the ships lie at, and the land is a quieter tone than the island's so
// that it is not taken for part of what the atlas records. It is today's shore and is shown for
// today only: the scene adds it to the group that an earlier year hides (ADR-3202).
//
// One mesh, so one more draw.
import * as T from 'three'
import { Surface } from './geometry'
import type { Port } from './port'
import type { XZ } from './paths'
import { waterLevel } from './water'

/** The far land's tones: its ground, the wall at the water and its wet foot, and a terminal's walls and roof. */
export const farTone = { land: '#cdd0b4', wall: '#d6cfbd', wet: '#8f8a76', terminal: '#ece7da', roof: '#a9aeae' }
/** How high the far land stands, a little under the island's own, and the top of its wall. */
export const farTop = 0.44
const top = farTop,
  lip = 0.52

const open = (ring: XZ[]) => (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring)

export function farShore(port: Port) {
  const land = new Surface()
  const ground = new T.Color(farTone.land),
    wall = new T.Color(farTone.wall),
    wet = new T.Color(farTone.wet)
  const stain = waterLevel + 0.38
  for (const shore of port.shores) {
    const rings = shore.rings.map(open).filter((ring) => ring.length >= 3)
    if (!rings.length) continue
    const [outer, ...holes] = rings
    const flat = rings.flat()
    const contour = (ring: XZ[]) => ring.map(([x, z]) => new T.Vector2(x, -z))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour(outer), holes.map(contour)))
      land.tri([flat[i][0], top, flat[i][1]], [flat[j][0], top, flat[j][1]], [flat[k][0], top, flat[k][1]], ground)
    // The wall at the water, round the outside and round every water inside: concrete above, stained below.
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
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
  mesh.matrixAutoUpdate = false
  return {
    group: mesh,
    triangles: land.positions.length / 9,
    dispose() {
      mesh.geometry.dispose()
      ;(mesh.material as T.Material).dispose()
    },
  }
}
export type FarShore = ReturnType<typeof farShore>
