// Peter O. Knight Airport terminal, city-318208, linked to city-350201. Drawn by hand from the
// lidar of 2025 and the County aerial of 2023 (data/scene/looks-by-hand-2026.json). It is no
// hangar: a one-storey folded white roof, glass on the ramp and entrance sides, a butterfly
// canopy to the parking lot, planters, and a covered walk to the older wing.
//
// Faces are in scene metres. Tools is given an identity point so the Village street frame is
// not applied twice.
import { islandBuildings } from '../../content/island'
import { local } from '../geo'
import { Tools, type Model, type Provenance } from './parts'
import type { Tint } from './villa-de-leon'

export const terminalId = 'city-318208'
export const terminalWing = 'city-350201'

const from: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24, and the County aerial of 2023',
  date: '2025',
  confidence: 'measured',
  basis: 'Outline, folded roof and canopy from the lidar and the aerial. Glass, doors and wall colour inferred: no licensed ground photograph.',
}

const wall = '#f3f1ea',
  roof = '#ecebe6',
  glass = '#2a3d44',
  metal = '#c5c8c4',
  planter = '#efeee9',
  shrub = '#4d6a38',
  sail = '#c4a574',
  walk = '#d5d6d2',
  wingWall = '#e6e5e0',
  wingRoof = '#6c696b',
  wingStrip = '#ecebe6'

const lawn = 0.5
type XY = [number, number]
type V = [number, number, number]

const ringOf = (id: string): XY[] => {
  const b = islandBuildings.find((one) => one.id === id)
  if (!b) return []
  const pts = b.ring.map((p) => local(p) as XY)
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop()
  return pts
}

const mid = (ring: XY[]): XY => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length]

function walls(t: Tools, ring: XY[], y0: number, y1: number, hex: string) {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    t.quad(hex, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]])
  }
}

function cap(t: Tools, ring: XY[], y: number, hex: string) {
  const c = mid(ring)
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    t.quad(hex, [c[0], y, c[1]], [a[0], y, a[1]], [b[0], y, b[1]])
  }
}

/** Draws the terminal in place of its hangar mass, close to. */
export function drawTerminal(model: Model, id: number, _tint: Tint) {
  const t = new Tools(model, 'Airport terminal • city-318208', id, (x, y, z) => [x, y, z])
  t.part.from = from
  t.part.finish = { [wall]: 'stucco', [roof]: 'membrane', [glass]: 'glass', [metal]: 'metal-seam', [wingWall]: 'stucco', [wingRoof]: 'membrane' }

  const ring = ringOf(terminalId)
  if (ring.length < 3) return
  const eave = lawn + 3.55,
    ridge = lawn + 4.55
  walls(t, ring, lawn, eave, wall)
  // Folded roof: each wall rises to a ridge along the building's long axis.
  const c = mid(ring)
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1])
  const longX = Math.max(...xs) - Math.min(...xs) > Math.max(...zs) - Math.min(...zs)
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    const ra: V = longX ? [a[0], ridge, c[1]] : [c[0], ridge, a[1]]
    const rb: V = longX ? [b[0], ridge, c[1]] : [c[0], ridge, b[1]]
    t.quad(roof, [a[0], eave, a[1]], [b[0], eave, b[1]], rb, ra)
  }
  // Glass band, inferred: no licensed ground photograph shows the walls.
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 2.4) continue
    const inset = (p: XY, q: XY, k: number): XY => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
    const p = inset(a, b, 0.12),
      q = inset(a, b, 0.88)
    t.quad(glass, [p[0], lawn + 0.85, p[1]], [q[0], lawn + 0.85, q[1]], [q[0], lawn + 2.55, q[1]], [p[0], lawn + 2.55, p[1]])
  }

  // Entrance canopy toward the parking lot, butterfly fold.
  const canopy: XY[] = [
    [793.4, 1056.2],
    [798.6, 1057.4],
    [800.2, 1066.2],
    [794.6, 1065.0],
  ]
  t.quad(roof, [canopy[0][0], lawn + 3.7, canopy[0][1]], [canopy[1][0], lawn + 3.7, canopy[1][1]], [canopy[2][0], lawn + 3.15, canopy[2][1]], [canopy[3][0], lawn + 3.15, canopy[3][1]])
  t.quad(roof, [canopy[3][0], lawn + 3.15, canopy[3][1]], [canopy[2][0], lawn + 3.15, canopy[2][1]], [canopy[2][0], lawn + 3.7, canopy[2][1]], [canopy[3][0], lawn + 3.7, canopy[3][1]])
  for (const p of [canopy[2], canopy[3]]) t.quad(metal, [p[0] - 0.08, lawn, p[1] - 0.08], [p[0] + 0.08, lawn, p[1] - 0.08], [p[0] + 0.08, lawn + 3.65, p[1] - 0.08], [p[0] - 0.08, lawn + 3.65, p[1] - 0.08])

  // Planters on the parking side.
  const bed: XY[] = [
    [788, 1058],
    [802, 1060],
    [801, 1064],
    [787, 1062],
  ]
  walls(t, bed, lawn, lawn + 0.55, planter)
  cap(t, bed, lawn + 0.55, shrub)

  // Covered walk west to city-350201.
  t.quad(metal, [766, lawn + 2.55, 1044.2], [792, lawn + 2.55, 1048.4], [792, lawn + 2.55, 1050.8], [766, lawn + 2.55, 1046.6])
  t.quad(walk, [766, lawn + 0.06, 1044.4], [792, lawn + 0.06, 1048.6], [792, lawn + 0.06, 1050.6], [766, lawn + 0.06, 1046.4])

  // The older wing: white walls, gray roof with a white strip on the ramp side.
  const wing = ringOf(terminalWing)
  if (wing.length >= 3) {
    walls(t, wing, lawn, lawn + 4.9, wingWall)
    cap(t, wing, lawn + 5.15, wingRoof)
    t.quad(wingStrip, [741, lawn + 5.18, 1042.8], [765, lawn + 5.18, 1041.2], [765, lawn + 5.18, 1045.2], [741, lawn + 5.18, 1046.6])
  }

  // Shade sails on the north-east patio.
  for (const [x, z] of [
    [809.8, 1042.4],
    [814.4, 1044],
  ] as XY[])
    t.quad(metal, [x - 0.06, lawn, z - 0.06], [x + 0.06, lawn, z - 0.06], [x + 0.06, lawn + 3.8, z - 0.06], [x - 0.06, lawn + 3.8, z - 0.06])
  t.quad(sail, [803, lawn + 3.3, 1041], [819, lawn + 3.5, 1043], [817, lawn + 3.9, 1052], [805, lawn + 3.4, 1050])
}
