// Peter O. Knight Airport terminal, city-318208, linked to city-350201. Outline, folded
// roof and canopy from the lidar of 2025 and the County aerial of 2023. Walls, glass,
// doors and colours from Google Street View, December 2026: the panoramas were looked
// at and none is kept. No Street View image is in Git.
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
  source: 'USGS lidar, FL Hillsborough Pinellas B24, the County aerial of 2023, and Google Street View, December 2026',
  date: '2026-12',
  confidence: 'measured',
  basis: 'Outline, folded roof and canopy from the lidar and the aerial. Walls, glass, doors and colours looked at in Google Street View, December 2026; no panorama is kept.',
}

const wall = '#e9eae6',
  fascia = '#ecebe6',
  soffit = '#cfc9ba',
  tile = '#9eaab3',
  louver = '#35332e',
  glass = '#1c2a30',
  door = '#f4f3ee',
  sign = '#2a2a28',
  metal = '#c5c8c4',
  shrub = '#4d6a38',
  sail = '#c4a574',
  walk = '#d5d6d2',
  wingWall = '#e5e4dc',
  wingRoof = '#6c696b',
  wingStrip = '#ecebe6',
  crimson = '#982429',
  teal = '#4a6560',
  canopyGray = '#767b7f',
  rail = '#b7bbbe'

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

const inset = (p: XY, q: XY, k: number): XY => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]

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

function outward(a: XY, b: XY, c: XY, d = 0.08): XY {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    len = Math.hypot(dx, dz) || 1
  let nx = dz / len,
    nz = -dx / len
  const mx = (a[0] + b[0]) / 2,
    mz = (a[1] + b[1]) / 2
  if ((mx + nx - c[0]) ** 2 + (mz + nz - c[1]) ** 2 < (mx - nx - c[0]) ** 2 + (mz - nz - c[1]) ** 2) {
    nx = -nx
    nz = -nz
  }
  return [nx * d, nz * d]
}

function band(t: Tools, a: XY, b: XY, y0: number, y1: number, hex: string, from = 0.08, to = 0.92, c?: XY) {
  const p = inset(a, b, from),
    q = inset(a, b, to)
  const [ox, oz] = c ? outward(a, b, c) : [0, 0]
  t.quad(hex, [p[0] + ox, y0, p[1] + oz], [q[0] + ox, y0, q[1] + oz], [q[0] + ox, y1, q[1] + oz], [p[0] + ox, y1, p[1] + oz])
}

/** A tapered pedestal: wider at the ground, narrower under the canopy. */
function pier(t: Tools, x: number, z: number, y0: number, y1: number, base: number, top: number, hex: string) {
  const ring = (r: number, y: number): V[] => [
    [x - r, y, z - r],
    [x + r, y, z - r],
    [x + r, y, z + r],
    [x - r, y, z + r],
  ]
  const lo = ring(base, y0),
    hi = ring(top, y1)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    t.quad(hex, lo[i], lo[j], hi[j], hi[i])
  }
}

function louvers(t: Tools, a: XY, b: XY, y0: number, y1: number, c: XY) {
  const n = 7
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * (i + 0.15)) / n
    band(t, a, b, y, y + 0.08, louver, 0.18, 0.82, c)
  }
}

const canopyTip = (p: XY) => p[1] > 1058 && p[0] > 792 && p[0] < 802

/** Draws the terminal in place of its hangar mass, close to. */
export function drawTerminal(model: Model, id: number, _tint: Tint) {
  const t = new Tools(model, 'Airport terminal • city-318208', id, (x, y, z) => [x, y, z])
  t.part.from = from
  t.part.finish = {
    [wall]: 'stucco',
    [fascia]: 'stucco',
    [soffit]: 'stucco',
    [tile]: 'stucco',
    [glass]: 'glass',
    [door]: 'glass',
    [metal]: 'metal-seam',
    [wingWall]: 'stucco',
    [wingRoof]: 'membrane',
    [teal]: 'glass',
    [crimson]: 'stucco',
  }

  const ring = ringOf(terminalId)
  if (ring.length < 3) return
  const eave = lawn + 3.7,
    ridge = lawn + 4.2
  const c = mid(ring)
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    if (canopyTip(a) && canopyTip(b)) continue
    t.quad(wall, [a[0], lawn, a[1]], [b[0], lawn, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]])
  }
  // Close the wall behind the open canopy.
  const entryA: XY = [794.53, 1055.37],
    entryB: XY = [800.39, 1057.02]
  t.quad(wall, [entryA[0], lawn, entryA[1]], [entryB[0], lawn, entryB[1]], [entryB[0], eave, entryB[1]], [entryA[0], eave, entryA[1]])
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1])
  const longX = Math.max(...xs) - Math.min(...xs) > Math.max(...zs) - Math.min(...zs)
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    if (canopyTip(a) && canopyTip(b)) continue
    const ra: V = longX ? [a[0], ridge, c[1]] : [c[0], ridge, a[1]]
    const rb: V = longX ? [b[0], ridge, c[1]] : [c[0], ridge, b[1]]
    t.quad(fascia, [a[0], eave, a[1]], [b[0], eave, b[1]], rb, ra)
  }
  // Roof over the entrance bay, behind the open canopy.
  t.quad(fascia, [entryA[0], eave, entryA[1]], [entryB[0], eave, entryB[1]], [entryB[0], ridge, c[1]], [entryA[0], ridge, c[1]])

  // Entrance wall behind the canopy: glass, tile bays, louvers, doors and the sign.
  {
    const a = entryA,
      b = entryB
    band(t, a, b, lawn + 0.2, eave - 0.12, glass, 0.04, 0.32, c)
    band(t, a, b, lawn + 0.2, eave - 0.12, glass, 0.68, 0.96, c)
    band(t, a, b, lawn + 0.2, eave - 0.18, tile, 0.32, 0.42, c)
    band(t, a, b, lawn + 0.2, eave - 0.18, tile, 0.58, 0.68, c)
    louvers(t, inset(a, b, 0.28), inset(a, b, 0.34), lawn + 0.45, eave - 0.28, c)
    louvers(t, inset(a, b, 0.66), inset(a, b, 0.72), lawn + 0.45, eave - 0.28, c)
    const left = inset(a, b, 0.4),
      right = inset(a, b, 0.6)
    const [ox, oz] = outward(a, b, c, 0.12)
    t.quad(door, [left[0] + ox, lawn + 0.08, left[1] + oz], [right[0] + ox, lawn + 0.08, right[1] + oz], [right[0] + ox, lawn + 2.45, right[1] + oz], [left[0] + ox, lawn + 2.45, left[1] + oz])
    t.quad(sign, [left[0] + ox - 0.18, lawn + 2.52, left[1] + oz], [right[0] + ox + 0.18, lawn + 2.52, right[1] + oz], [right[0] + ox + 0.18, lawn + 3.02, right[1] + oz], [left[0] + ox - 0.18, lawn + 3.02, left[1] + oz])
  }

  // Full-height glass on the other long faces, including the ramp side.
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    if (canopyTip(a) || canopyTip(b)) continue
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3.2) continue
    band(t, a, b, lawn + 0.28, eave - 0.18, glass, 0.12, 0.88, c)
  }

  // Butterfly canopy on a single tapered pedestal, toward the parking lot.
  const canopy: XY[] = [
    [793.4, 1056.2],
    [798.6, 1057.4],
    [800.2, 1066.2],
    [794.6, 1065.0],
  ]
  const high = lawn + 3.75,
    valley = lawn + 3.15
  const midNear: XY = [(canopy[0][0] + canopy[1][0]) / 2, (canopy[0][1] + canopy[1][1]) / 2]
  const midFar: XY = [(canopy[2][0] + canopy[3][0]) / 2, (canopy[2][1] + canopy[3][1]) / 2]
  // Wings rise at the outer edges; the valley runs down the middle.
  t.quad(fascia, [canopy[0][0], high, canopy[0][1]], [midNear[0], valley, midNear[1]], [midFar[0], valley, midFar[1]], [canopy[3][0], high, canopy[3][1]])
  t.quad(fascia, [midNear[0], valley, midNear[1]], [canopy[1][0], high, canopy[1][1]], [canopy[2][0], high, canopy[2][1]], [midFar[0], valley, midFar[1]])
  t.quad(soffit, [canopy[3][0], high - 0.1, canopy[3][1]], [midFar[0], valley - 0.1, midFar[1]], [midNear[0], valley - 0.1, midNear[1]], [canopy[0][0], high - 0.1, canopy[0][1]])
  t.quad(soffit, [midFar[0], valley - 0.1, midFar[1]], [canopy[2][0], high - 0.1, canopy[2][1]], [canopy[1][0], high - 0.1, canopy[1][1]], [midNear[0], valley - 0.1, midNear[1]])
  t.quad(fascia, [canopy[3][0], valley, canopy[3][1]], [canopy[2][0], valley, canopy[2][1]], [canopy[2][0], high, canopy[2][1]], [canopy[3][0], high, canopy[3][1]])
  pier(t, midFar[0], midFar[1], lawn, valley, 0.42, 0.22, wall)

  // Low curved blue-gray planter walls on the parking side, with hedges.
  const bed: XY[] = [
    [786.5, 1057.2],
    [803.2, 1059.4],
    [802.4, 1064.6],
    [785.8, 1062.4],
  ]
  walls(t, bed, lawn, lawn + 0.7, tile)
  cap(t, bed, lawn + 0.7, shrub)
  // A second, shorter curved planter west of the canopy.
  const bed2: XY[] = [
    [778, 1055],
    [786, 1056.4],
    [785.2, 1060.2],
    [777.4, 1058.8],
  ]
  walls(t, bed2, lawn, lawn + 0.65, tile)
  cap(t, bed2, lawn + 0.65, shrub)

  // Covered walk west to city-350201.
  t.quad(metal, [766, lawn + 2.55, 1044.2], [792, lawn + 2.55, 1048.4], [792, lawn + 2.55, 1050.8], [766, lawn + 2.55, 1046.6])
  t.quad(walk, [766, lawn + 0.06, 1044.4], [792, lawn + 0.06, 1048.6], [792, lawn + 0.06, 1050.6], [766, lawn + 0.06, 1046.4])

  // The linked west wing: one tall storey, warm off-white, crimson alcove, teal bays.
  const wing = ringOf(terminalWing)
  if (wing.length >= 3) {
    const top = lawn + 4.85,
      parapet = lawn + 5.15
    walls(t, wing, lawn, top, wingWall)
    cap(t, wing, parapet, wingRoof)
    t.quad(wingStrip, [741, parapet + 0.03, 1042.8], [765, parapet + 0.03, 1041.2], [765, parapet + 0.03, 1045.2], [741, parapet + 0.03, 1046.6])
    // Blue-gray plinth around the wing.
    walls(t, wing, lawn, lawn + 0.45, tile)

    const wc = mid(wing)
    // Long parking facade: three teal bays. West wall: crimson alcove and ADA canopy.
    const southWall: [XY, XY] = [
      [748.4, 1052.63],
      [765.71, 1051.04],
    ]
    const westWall: [XY, XY] = [
      [735.93, 1046.72],
      [741.67, 1056.0],
    ]
    {
      const [a, b] = southWall
      for (const [fromK, toK] of [
        [0.1, 0.32],
        [0.39, 0.61],
        [0.68, 0.9],
      ] as const) {
        band(t, a, b, lawn + 1.15, lawn + 3.35, teal, fromK, toK, wc)
        const p = inset(a, b, fromK),
          q = inset(a, b, toK)
        const [ox, oz] = outward(a, b, wc, 0.55)
        t.quad(louver, [p[0], lawn + 3.42, p[1]], [q[0], lawn + 3.42, q[1]], [q[0] + ox, lawn + 3.28, q[1] + oz], [p[0] + ox, lawn + 3.28, p[1] + oz])
      }
    }
    {
      const [a, b] = westWall
      band(t, a, b, lawn + 0.45, top - 0.15, crimson, 0.12, 0.78, wc)
      band(t, a, b, lawn + 0.2, lawn + 2.45, glass, 0.32, 0.58, wc)
      const p = inset(a, b, 0.18),
        q = inset(a, b, 0.72)
      const [ox, oz] = outward(a, b, wc, 2.5)
      t.quad(canopyGray, [p[0], lawn + 3.15, p[1]], [q[0], lawn + 3.15, q[1]], [q[0] + ox, lawn + 3.15, q[1] + oz], [p[0] + ox, lawn + 3.15, p[1] + oz])
      t.quad(canopyGray, [p[0] + ox, lawn + 3.02, p[1] + oz], [q[0] + ox, lawn + 3.02, q[1] + oz], [q[0] + ox, lawn + 3.22, q[1] + oz], [p[0] + ox, lawn + 3.22, p[1] + oz])
      t.quad(rail, [p[0] + ox * 0.2, lawn + 0.95, p[1] + oz * 0.2], [p[0] + ox, lawn + 0.55, p[1] + oz], [p[0] + ox, lawn + 0.64, p[1] + oz], [p[0] + ox * 0.2, lawn + 1.04, p[1] + oz * 0.2])
      t.quad(rail, [q[0] + ox * 0.2, lawn + 0.95, q[1] + oz * 0.2], [q[0] + ox, lawn + 0.55, q[1] + oz], [q[0] + ox, lawn + 0.64, q[1] + oz], [q[0] + ox * 0.2, lawn + 1.04, q[1] + oz * 0.2])
      pier(t, (p[0] + q[0]) / 2 + ox, (p[1] + q[1]) / 2 + oz, lawn, lawn + 3.15, 0.08, 0.08, canopyGray)
    }
  }

  // Shade sails on the north-east patio.
  for (const [x, z] of [
    [809.8, 1042.4],
    [814.4, 1044],
  ] as XY[])
    t.quad(metal, [x - 0.06, lawn, z - 0.06], [x + 0.06, lawn, z - 0.06], [x + 0.06, lawn + 3.8, z - 0.06], [x - 0.06, lawn + 3.8, z - 0.06])
  t.quad(sail, [803, lawn + 3.3, 1041], [819, lawn + 3.5, 1043], [817, lawn + 3.9, 1052], [805, lawn + 3.4, 1050])
}
