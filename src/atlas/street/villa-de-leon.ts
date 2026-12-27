// The Villa de Leon (the Spanish Apartments of 1925), drawn by hand from what is recorded of it.
//
// Plan and heights: USGS lidar of 2025 (every mass read on its own) and the County aerial of
// January 2023. The court front, its windows, loggia, tower and fountain: two photographs on
// Wikimedia Commons, of 2006 and 2013 (Spanish_apartments_davis_island.jpg, CC BY 2.5, and
// Villa_de_Leon.jpg). The street sides: Burgert Brothers views of 1926 and 1931 (Hillsborough
// County Public Library, hcplc-4270 and hcplc-9047). Rose pink with white trim: the owner,
// December 2026, and the photographs. The photographs were looked at, and are not in the map.
//
// Not photographed since 1931 are the two street sides, and since 1925 the back: windows there
// follow the old views, and on the back are believable and no more. The full reading, part by
// part with its source, is in data/scene/looks-by-hand-2026.json.
//
// Coordinates are metres east and north in the scene (north is -z), and heights are metres above
// the sidewalk on the west. The court is a level platform 0.68 m over it, held by the garden wall.
import { ShapeUtils, Vector2 } from 'three'
import { glass, type Face, type Finish, type Model, type Part, type Provenance, Tools } from './parts'
import { bars, dark, grown, hoop, level, parapet, sill as molded, wall as walled, type Hole, type XY } from './masonry'
import { Side, shaded } from './house'
import type { V } from './route'
import { chance, type Plant } from '../flora'
import { laid } from '../surface'

export const villaDeLeon = 'osm-522963576'
const from: Provenance = {
  source: 'USGS lidar, FL Hillsborough Pinellas B24',
  date: '2025',
  confidence: 'measured',
  basis: 'Masses from the lidar. Court front from photographs of 2006 and 2013, street sides from views of 1926 and 1931, back estimated.',
}
/** The height of the lawn in the scene: y is up. */
const lawn = 0.5
const frame = (x: number, y: number, z: number): V => [x, lawn + z, -y]
/** How far the court lies above the sidewalk (lidar: 0.65 to 0.69 all over it). */
export const terrace = 0.68

export type Tint = { wall: string; trim: string; tile: string; deck: string }
/**
 * Molded cornices, the iron of gate and rails, sashes and French doors a pale blue-gray beside the warm
 * white of the trim (photographs of 2006 and 2013: #afb6cf and #c1cbc8 in the shade, where the scene's
 * light is the darker, so the paint is near the brightest such blue), flagstone and its joints. The cast
 * stone round the doors is painted the white of the sills.
 */
export const paints = { cornice: '#ede2ce', iron: '#edebe4', sash: '#dcecff', flag: '#b9ad9a', joint: '#cbc2b0', brick: '#7a463c', step: '#a4705c' }
/**
 * The glass, near black behind its pale frames in both photographs (#2c2833 to #434145): the lower
 * lights of a window, the top ones, which take a little of the sky, and a curtain behind some. So dark
 * a paint also shows less of the yard before it (surface.ts). `depth` is an opening without a window.
 */
const panes = { low: '#1d1622', high: '#262534', curtain: '#8e9196', depth: '#434757' }
/**
 * The pink, as shares of the tone read from the photographs, channel by channel. The photographs show
 * shade as a colder and deeper pink (2006: #b77189 to #c185a2) and not as a gray one, and sun as a pale
 * rose (#d5a9ac to #e6a3a9), so a wall is painted by how far it is turned to the map's fixed sun: `sun`
 * and `shade` are to be nudged here when the scene's light changes. On screen they give about #e8a5ae and
 * #ab7180: red is at its limit in the shade, so a lighter shade is the light's to give.
 * `rise` is the change from the ground to the eave, read on the shaded and the sunlit wall of the center:
 * paler and colder the more sky it has, deeper and warmer toward the ground (2006: #cba3c2 under the
 * eave, #c383a0 at the third floor, #b87084 at the first; 2013: #d0abb7 to #d1a5a8). About a third of it is
 * painted: up to each height, in metres above the sidewalk, that share of each channel. The middle of a
 * wall keeps the pink as it is. `reveal` is the side and head of an opening.
 */
export const rose = {
  sun: [0.97, 0.985, 1.05] as Rgb,
  shade: [1.067, 1.03, 1.13] as Rgb,
  rise: [[0.9, [0.972, 0.945, 0.95]], [2.1, [0.982, 0.963, 0.967]], [3.6, [0.991, 0.982, 0.984]], [8.9, [1, 1, 1]], [10.6, [1, 1.012, 1.016]], [99, [1, 1.026, 1.034]]] as [number, Rgb][],
  reveal: -0.24,
}
/**
 * The roof tiles, as shares of the tone read from the aerial, which is that of tiles and gaps together:
 * the crowns are paler than it. `lit` is a slope turned to the sun (aerial of 2023: #dec0a8, #dfba9d),
 * `turned` one turned from it, much darker and redder there. `gap` is the red-brown between two rows.
 * The south slope of the center is bleached nearly white in the aerial (#d7b8a3 to #e8d1bb).
 */
const clay = { lit: [1.24, 1.34, 1.39] as Rgb, turned: [1.06, 1.03, 0.99] as Rgb, bleached: [1.3, 1.44, 1.52] as Rgb, gap: '#80503f', pale: '#c39c88' }
type Rgb = [number, number, number]
/** The way to the sun of the map's fixed light (light.ts, `fixedSun`): east, north and up. */
const sunward: V = [0.649, 0.162, 0.743]
/** From 0, turned from that sun, to 1, turned to it, for a face with the normal n (east, north, up). */
const facing = (n: V, from: number, to: number) => Math.min(1, Math.max(0, ((n[0] * sunward[0] + n[1] * sunward[1] + n[2] * sunward[2]) / (Math.hypot(...n) || 1) - from) / (to - from)))
const normal = (a: V, b: V, c: V): V => {
  const [u, v] = [b.map((p, i) => p - a[i]), c.map((p, i) => p - a[i])]
  return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
}

// Corners of the walls. A tiled eave reaches 0.45 m past them.
const front = (m: number, back = 0): XY => [-161.55 + 0.968 * m + 0.25 * back, 1490.06 + 0.25 * m - 0.968 * back]
const P: Record<string, XY> = {
  // The boulevard side, from the gable to the east corner, and round the back.
  g2: [-152, 1510], a1: [-150.9, 1508.8], a2: [-144.35, 1501.8], a3: [-148.3, 1498], a4: [-148.45, 1494.6], a5: [-157.4, 1482.2],
  a6: [-160.3, 1481], a7: [-159.8, 1479.4], a8: [-164.2, 1478.2], a9: [-165.2, 1482], a10: [-171.9, 1484.7], a11: [-172.1, 1483.9], a12: [-180.45, 1487.75],
  // The side street, going north.
  s0: [-178.6, 1500], s1: [-178.25, 1502.2], w1: [-177.05, 1509.25], w2: [-170.95, 1508.25],
  // The court, from the north block round to the gable.
  c1: [-171.8, 1501.5], c2: [-172.3, 1495.6], c3: [-168.55, 1490.35], e1: [-155.3, 1494.35], e2: [-155.25, 1501.85], g1: [-158.35, 1504.95],
}
const [west, east] = [front(-3.6), front(4.2)]
/** The width of the tower. It stands on the west third of the center and half a metre over the bay beside it. */
const share = 3.45
/** The belvedere over the west wing, from its northwest corner by way of the street and the court. */
const room: XY[] = [[-176.1, 1501.9], [-176.95, 1496.6], P.c2, P.c1]
const storey = [1.1, 4.15, 7.2, 10.35]
const eave = 10.05,
  roof = 10.65,
  coping = 11.5,
  /** The high edge of the tiled slopes along the court. */
  crest = 10.95,
  over = 0.45
const high = 13.1,
  top = 16.05

/** Every eave that faces the court, from left to right as seen from it, with its height: a molded cornice runs along each. */
export const courtEaves: { name: string; line: XY[]; z: number }[] = [
  { name: 'east wing', line: [P.g1, P.e2, P.e1], z: eave },
  { name: 'west wing', line: [P.c3, P.c2], z: eave },
  { name: 'center', line: [east, front(-4.2 + share)], z: high },
  { name: 'belvedere', line: [room[2], room[3]], z: 12.85 },
  { name: 'north block', line: [P.c1, P.w2, P.w1], z: 7 },
  { name: 'low wing', line: [[-162.9, 1509.4], P.g1], z: 4.07 },
]

const long = (a: XY, b: XY) => Math.hypot(b[0] - a[0], b[1] - a[1])
const mix = (a: XY, b: XY, k: number): XY => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
/** A tone with each of its channels multiplied. */
const times = (hex: string, by: Rgb) => '#' + by.map((k, i) => Math.round(Math.min(255, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k)).toString(16).padStart(2, '0')).join('')
const mixed = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
const blend = (a: Rgb, b: Rgb, k: number) => a.map((v, i) => v + (b[i] - v) * k) as Rgb
/** The crowns of the tiles as the roof's shader lights them (surface.ts), no two fired alike. */
const crowns = (tile: string) => [times(tile, [1.25, 1.15, 1.06]), times(tile, [1.15, 1.02, 0.92]), times(tile, [1.31, 1.23, 1.14]), times(tile, [1.06, 0.92, 0.83])]

// ---- The pink walls.
/**
 * Gives every pink face the pink of its side, sun or shade, and the foot of each wall its light from the
 * ground. Faces wind as seen from outside. The shades of the pink that plinths, pipes and reveals are
 * drawn in follow it.
 */
function blush(part: Part, pink: string) {
  const kin = new Map([0, -0.022, -0.05, -0.08, -0.13, -0.2, rose.reveal, -0.3].map((k) => [shaded(pink, k), k]))
  part.faces = part.faces.flatMap((face) => {
    const [paint, a, b, c, d] = face
    const k = kin.get(paint)
    if (k === undefined) return [face]
    // The scene's y is up and its z is south.
    const [x, y, z] = normal(a, b, c)
    const level = Math.abs(y) > 0.3 * Math.hypot(x, y, z)
    const side = times(pink, blend(rose.shade, rose.sun, level ? 1 : facing([x, -z, y], 0.02, 0.4)))
    const tone = (by?: Rgb) => {
      const made = shaded(by ? times(side, by) : side, k)
      part.finish![made] = 'stucco'
      return made
    }
    // An upright stretch of wall, where a and b are its two lower corners and d stands over a, is cut where the pink changes.
    const upright = !k && !level && d && Math.abs(a[1] - b[1]) < 1e-6 && Math.hypot(a[0] - d[0], a[2] - d[2]) < 1e-6 && Math.hypot(b[0] - c[0], b[2] - c[2]) < 1e-6
    const [low, tall] = [Math.min(a[1], b[1]) - lawn, Math.min(c[1], (d ?? c)[1]) - lawn]
    const band = (z: number) => rose.rise.find(([high]) => z < high)![1]
    if (!upright) return [[tone(level ? undefined : band((low + tall) / 2)), a, b, c, d]] as Face[]
    const up = (p: V, z: number): V => [p[0], z + lawn, p[2]]
    const cuts: Face[] = []
    let [p, q] = [a, b]
    for (const [high, by] of rose.rise) {
      // Not for a sliver: what is left of less than a hand goes with the stretch under it.
      if (high < low + 0.25) continue
      if (tall <= high + 0.25) return [...cuts, [tone(by), p, q, c, d]] as Face[]
      const [r, s] = [up(q, high), up(p, high)]
      cuts.push([tone(by), p, q, r, s])
      ;[p, q] = [s, r]
    }
    return cuts
  })
}
/** A wall with its openings (masonry.ts), the sides and heads of these in the shade that lies in them, so that their depth shows. */
function wall(t: Tools, pink: string, a: XY, b: XY, foot: number, top: number | [number, number], holes: Hole[] = []) {
  const s = walled(t, pink, a, b, foot, top, holes)
  const faces = t.part.faces
  // The reveals come last, hole by hole: the foot, which lies open to the sky, the two sides, and the head in one piece or in eight.
  let i = faces.length - holes.reduce((n, h) => n + 3 + (h.arch ? 8 : 1), 0)
  for (const h of holes) for (let k = 0; k < 3 + (h.arch ? 8 : 1); k++, i++) if (k) faces[i] = [shaded(pink, rose.reveal), ...(faces[i].slice(1) as [V, V, V, V])]
  return s
}

// ---- Tiles.
/**
 * The tile ends along the eave from a to b (outside on the right), a row of half rounds with dark
 * mouths over the pale cornice (photograph of 2013). Each carries on a crown that the roof's shader
 * draws, as wide as it, a hand past the edge; the bed of the slope covers what lies under it. The slope
 * climbs `rise` metres for every metre inward. The mouth is a dark face before the pale one of the tile,
 * so that the tile keeps its edge round it.
 */
function ends(t: Tools, tile: string, a: XY, b: XY, z: number, rise: number, clear = 0.12) {
  const l = long(a, b),
    u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    pitch = laid['barrel-tile']!.piece[0],
    tones = crowns(tile),
    n = 4
  const start = a[0] * -u[0] - a[1] * u[1]
  for (let k = Math.floor((start - l) / pitch) - 1; k * pitch < start; k++) {
    const m = start - pitch * (k + 0.5)
    if (m < clear || m > l - clear) continue
    // `out` is measured from the edge, outward, and `by` is a share of the tile's own round.
    const at = (out: number, i: number, by = 1): V => {
      const [c, s] = [Math.cos((Math.PI * i) / n) * by, Math.sin((Math.PI * i) / n) * by]
      return [a[0] + u[0] * (m + 0.4 * pitch * c) + u[1] * out, a[1] + u[1] * (m + 0.4 * pitch * c) - u[0] * out, z - 0.09 - out * rise + 0.135 * s]
    }
    const tone = tones[Math.floor(chance(k, Math.round(a[0] * 10), 5) * tones.length)]
    for (let i = 0; i < n; i++) {
      t.quad(tone, at(0.09, i), at(0.09, i + 1), at(-0.03, i + 1), at(-0.03, i))
      if (!i) continue
      t.quad(shaded(tone, -0.12), at(0.09, 0), at(0.09, i), at(0.09, i + 1))
      t.quad(shaded(clay.gap, -0.55), at(0.094, 0, 0.74), at(0.094, i, 0.74), at(0.094, i + 1, 0.74))
    }
  }
}
/** Half-round tiles laid one over the next along a line where slopes meet, or along an edge. */
function ridge(t: Tools, tile: string, a: V, b: V, r = 0.14) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    flat = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const side: XY = [(b[1] - a[1]) / flat, -(b[0] - a[0]) / flat],
    tones = crowns(tile),
    count = Math.max(1, Math.round(l / 0.42)),
    n = 4
  for (let k = 0; k < count; k++) {
    const at = (along: number, r: number, i: number): V => {
      const [c, s, m] = [Math.cos((Math.PI * i) / n) * r, Math.sin((Math.PI * i) / n) * r, along / count]
      return [a[0] + (b[0] - a[0]) * m + side[0] * c, a[1] + (b[1] - a[1]) * m + side[1] * c, a[2] + (b[2] - a[2]) * m + s - 0.03]
    }
    const tone = tones[Math.floor(chance(k, Math.round(a[0] * 10), Math.round(a[1] * 10)) * tones.length)]
    for (let i = 0; i < n; i++) {
      t.quad(tone, at(k, r, i), at(k, r, i + 1), at(k + 1, r * 0.82, i + 1), at(k + 1, r * 0.82, i))
      if (i) t.quad(clay.gap, at(k, r, 0), at(k, r, i), at(k, r, i + 1))
    }
  }
}
/**
 * A tiled slope over three or four corners in a plane: a bed of red-brown, and on it a row of crowns from
 * eave to ridge for every row that the roof's shader draws (surface.ts, whose rows are counted from the
 * scene's zero across the fall of the roof), a hand of the bed showing between two. The shader rounds the
 * crowns, laps them and varies tile by tile; the rows differ by up to 7 percent, and here and there one
 * was relaid with other tiles halfway.
 */
function slope(t: Tools, tile: string, corners: V[], bleached = false) {
  const [a, b, c, d] = corners
  // Where the four corners lie a little out of one plane, the upper two are moved onto the one through the eave and the middle between them.
  const across = normal(a, b, d ? (c.map((v, i) => (v + d[i]) / 2) as V) : c)
  const way = (Math.sign(across[2]) || 1) / Math.hypot(...across)
  const n = across.map((v) => v * way) as V,
    flat = Math.hypot(n[0], n[1])
  const ring = corners.map(([x, y]): V => [x, y, a[2] - (n[0] * (x - a[0]) + n[1] * (y - a[1])) / n[2]])
  const row = (p: V) => (n[1] * p[0] - n[0] * p[1]) / flat / pitch,
    pitch = laid['barrel-tile']!.piece[0]
  const tone = times(tile, bleached ? clay.bleached : blend(clay.turned, clay.lit, facing(n, 0.5, 0.88)))
  t.quad(bleached ? clay.pale : clay.gap, ring[0], ring[1], ring[2], ring[3])
  const cut = (shape: V[], far: (p: V) => number) =>
    shape.flatMap((p, i): V[] => {
      const q = shape[(i + 1) % shape.length]
      const [u, v] = [far(p), far(q)]
      return [...(u <= 0 ? [p] : []), ...(u * v < 0 ? [p.map((w, k) => w + ((q[k] - w) * u) / (u - v)) as V] : [])]
    })
  const salt = Math.round(ring[0][0] * 10) + Math.round(ring[1][1] * 7)
  const lay = (shape: V[], k: number, turn: number) => {
    if (shape.length < 3) return
    const by = 1 + [0, 0.035, -0.04, 0.065, -0.07, 0.015, -0.02][Math.floor(chance(k, salt, turn) * 7)]
    const made = times(tone, [by, by * (chance(k, salt, turn + 1) < 0.5 ? 1 : 0.98), by])
    t.part.finish![made] = 'barrel-tile'
    const up = shape.map((p) => p.map((v, i) => v + n[i] * 0.035) as V)
    for (let i = 1; i + 1 < up.length; i += 2) t.quad(made, up[0], up[i], up[i + 1], up[i + 2])
  }
  const rows = ring.map(row)
  for (let k = Math.floor(Math.min(...rows)); k < Math.max(...rows); k++) {
    const strip = cut(cut(ring, (p) => k + 0.11 - row(p)), (p) => row(p) - k - 0.89)
    if (strip.length < 3) continue
    const [low, high] = [Math.min(...strip.map((p) => p[2])), Math.max(...strip.map((p) => p[2]))]
    if (high - low > 0.35 && chance(k, salt, 3) < 0.3) {
      const z = low + (high - low) * (0.25 + 0.5 * chance(k, salt, 4))
      lay(cut(strip, (p) => p[2] - z), k, 5)
      lay(cut(strip, (p) => z - p[2]), k, 7)
    } else lay(strip, k, 5)
  }
}
/** A single slope, or several in a row: the low edge from left to right as seen from outside, the high edge in the same order. */
function shed(t: Tools, tile: string, low: XY[], z0: number, high: XY[], z1: number) {
  for (let i = 0; i + 1 < low.length; i++) slope(t, tile, [[...low[i], z0], [...low[i + 1], z0], [...high[i + 1], z1], [...high[i], z1]])
  hoop(t, shaded(clay.gap, -0.2), low, z0 - 0.07, low, z0, true)
}
/** The edge of the tiles along an eave: the shade under them and their ends. */
function edge(t: Tools, tile: string, line: XY[], z: number, rise: number, open = true) {
  hoop(t, shaded(clay.gap, -0.2), line, z - 0.05, line, z, open)
  for (let i = 0; i < line.length - (open ? 1 : 0); i++) ends(t, tile, line[i], line[(i + 1) % line.length], z, rise)
}
/**
 * A hipped roof over four corners (counter-clockwise from above), its ridge along the first side,
 * as in masonry.ts, with the ends of its tiles and laid ridges. `hips` is 0 where an end runs into
 * a taller wall. `bleached` is said of the slope along the first side.
 */
function hipped(t: Tools, tile: string, ring: XY[], z: number, peak: number, hips: [number, number] = [1, 1], bleached = false) {
  const [a, b, c, d] = grown(ring, over)
  const [m0, m1] = [mix(a, d, 0.5), mix(b, c, 0.5)]
  const run = long(m0, m1),
    half = Math.min(0.49, long(a, d) / 2 / run),
    rise = (peak - z) / (long(a, d) / 2)
  const [p, q]: V[] = [[...mix(m0, m1, half * hips[0]), peak], [...mix(m1, m0, half * hips[1]), peak]]
  const low = (at: XY): V => [...at, z]
  slope(t, tile, [low(a), low(b), q, p], bleached)
  slope(t, tile, [low(c), low(d), p, q])
  edge(t, tile, [a, b], z, rise)
  edge(t, tile, [c, d], z, rise)
  for (const [from, to, tip, on] of [[d, a, p, hips[0]], [b, c, q, hips[1]]] as [XY, XY, V, number][]) {
    if (!on) continue
    slope(t, tile, [low(from), low(to), tip])
    edge(t, tile, [from, to], z, (peak - z) / (half * run))
    for (const corner of [from, to]) ridge(t, tile, low(corner), tip)
  }
  if (long([p[0], p[1]], [q[0], q[1]]) > 0.3) ridge(t, tile, p, q)
}

// ---- Moldings.
/** The cornice from the wall to its front edge: how far out, how far below the eave, and how light the step is. */
const molding: [out: number, down: number, light?: number][] = [[0.005, 0.52], [0.08, 0.5, -0.16], [0.085, 0.41], [0.13, 0.38, -0.12], [0.2, 0.3, -0.05], [0.32, 0.24, -0.09], [0.38, 0.22, -0.14], [0.42, 0.05]]
/** The deep molded cornice under a tiled eave, half a metre high, leaning out over the wall to a front edge that the tiles stand on. */
function crown(t: Tools, ring: XY[], z: number, open = true) {
  const rows = molding.map(([out, down]) => ({ line: grown(ring, out, open), z: z - down }))
  for (let i = 1; i < rows.length; i++) hoop(t, shaded(paints.cornice, molding[i][2] ?? 0), rows[i - 1].line, rows[i - 1].z, rows[i].line, rows[i].z, open)
  // Its cut ends, and its top, which the tiles reach a little past.
  const last = rows[rows.length - 1]
  if (open) for (const k of [0, ring.length - 1]) for (let i = 1; i < rows.length; i++) t.quad(paints.cornice, [...ring[k], last.z], [...rows[i - 1].line[k], rows[i - 1].z], [...rows[i].line[k], rows[i].z])
}
/** A row of small brackets under a boarded eave, and the white edge of the boards. */
function bracketed(t: Tools, color: string, ring: XY[], z: number, pace: number) {
  const out = grown(ring, over - 0.03)
  hoop(t, color, out, z - 0.17, out, z - 0.05)
  hoop(t, shaded(color, -0.08), ring, z - 0.17, out, z - 0.17)
  ring.forEach((a, i) => {
    const s = new Side(t, a, ring[(i + 1) % ring.length])
    const n = Math.round(s.long / pace)
    for (let k = 0; k < n; k++) {
      const [l, r] = [(s.long * (k + 0.5)) / n - 0.07, (s.long * (k + 0.5)) / n + 0.07]
      // Each is a block with its foot cut back to the wall.
      s.pane(color, l, r, z - 0.29, z - 0.17, 0.35)
      t.quad(shaded(color, -0.1), s.at(l, z - 0.29, 0.35), s.at(r, z - 0.29, 0.35), s.at(r, z - 0.45, 0.02), s.at(l, z - 0.45, 0.02))
      for (const m of [l, r]) t.quad(shaded(color, -0.05), s.at(m, z - 0.17), s.at(m, z - 0.17, 0.35), s.at(m, z - 0.29, 0.35), s.at(m, z - 0.45, 0.02))
    }
  })
}
/** A molded sill: a slab with a hollow under it. */
function ledge(s: Side, l: number, r: number, z: number, color: string, proud = 0.2, tall = 0.16) {
  const lip = tall * 0.45,
    foot = proud * 0.35
  s.block(color, l, r, z - lip, z, proud)
  s.t.quad(shaded(color, -0.14), s.at(l, z - lip, proud), s.at(r, z - lip, proud), s.at(r - 0.05, z - tall, foot), s.at(l + 0.05, z - tall, foot))
  for (const [m, k] of [[l, 0.05], [r, -0.05]]) s.t.quad(shaded(color, -0.08), s.at(m, z - lip), s.at(m, z - lip, proud), s.at(m + k, z - tall, foot), s.at(m + k, z - tall))
}
/**
 * A turned post standing against a wall: its middle, how far it stands out, and its radius at each
 * height. The court front lies in the shade, where light alone would not round it, so its sides and
 * undersides are a shade darker. Its back is left out.
 */
function turned(s: Side, color: string, m: number, out: number, shape: [z: number, r: number][], n = 6) {
  const at = (i: number, k: number) => s.at(m + shape[k][1] * Math.cos((i * 2 * Math.PI) / n), shape[k][0], out + shape[k][1] * Math.sin((i * 2 * Math.PI) / n))
  for (let i = 0; i < n; i++) {
    const face = Math.sin(((i + 0.5) * 2 * Math.PI) / n)
    if (face < -0.6) continue
    for (let k = 0; k + 1 < shape.length; k++) s.t.quad(shaded(color, -0.2 * (1 - Math.max(0, face)) - (shape[k + 1][1] - shape[k][1] > 0.02 ? 0.1 : 0)), at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1))
  }
}
/** An oval plate standing off a wall. */
function plate(s: Side, color: string, m: number, z: number, wide: number, tall: number, proud: number, back = 0, n = 12) {
  const at = (i: number, out: number) => s.at(m + (wide / 2) * Math.cos((i * 2 * Math.PI) / n), z + (tall / 2) * Math.sin((i * 2 * Math.PI) / n), out)
  for (let i = 0; i < n; i++) {
    s.t.quad(color, s.at(m, z, proud), at(i, proud), at(i + 1, proud))
    s.t.quad(shaded(color, -0.1), at(i, back), at(i + 1, back), at(i + 1, proud), at(i, proud))
  }
}
/** An S scroll of flat bar, its upper hook open to the right, or its mirror image where `wide` is negative. */
function scroll(s: Side, color: string, m: number, z: number, wide: number, tall: number, proud: number, bar = 0.022) {
  const r = Math.abs(wide) / 2,
    flip = Math.sign(wide),
    up = tall / 2 - r
  const path = [...[-60, 0, 55, 110, 165].map((a) => [a, up]), ...[-15, -70, -125, -180, -240].map((a) => [a, -up])].map(([a, c]): XY => [m + flip * r * Math.cos((a * Math.PI) / 180), z + c + r * Math.sin((a * Math.PI) / 180)])
  for (let i = 0; i + 1 < path.length; i++) {
    const [[a, b], [c, d]] = [path[i], path[i + 1]]
    const l = Math.hypot(c - a, d - b) || 1,
      [x, y] = [((d - b) / l) * (bar / 2), (-(c - a) / l) * (bar / 2)]
    s.t.quad(color, s.at(a - x, b - y, proud), s.at(c - x, d - y, proud), s.at(c + x, d + y, proud), s.at(a + x, b + y, proud))
  }
}

// ---- What is set in the walls.
/** A room air conditioner hung in a window, on two struts. */
function cooler(s: Side, m: number, z: number) {
  s.block('#cfcec6', m - 0.31, m + 0.31, z, z + 0.42, 0.44, -0.1)
  s.t.quad('#8f918b', s.at(m - 0.31, z), s.at(m + 0.31, z), s.at(m + 0.31, z, 0.44), s.at(m - 0.31, z, 0.44))
  s.pane('#83867f', m - 0.26, m + 0.26, z + 0.05, z + 0.37, 0.445)
  for (let i = 0; i < 4; i++) s.pane('#b4b5ad', m - 0.26, m + 0.26, z + 0.09 + i * 0.08, z + 0.115 + i * 0.08, 0.45)
  for (const k of [-0.31, 0.31]) s.t.quad('#8c8f88', s.at(m + k * 1.01, z + 0.08, 0.1), s.at(m + k * 1.01, z + 0.08, 0.38), s.at(m + k * 1.01, z + 0.34, 0.38), s.at(m + k * 1.01, z + 0.34, 0.1))
}
/** A window in an opening: its frame in the shade of the head, its leaves and their lights, the top ones paler, and a curtain behind some of them. */
function casement(s: Side, h: Hole, frame: string, leaves = 2, rows = 3, drawn = 0, border = 0.07) {
  const d = -(h.deep ?? 0.16)
  const [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2],
    [lo, hi] = [h.z + border, h.z + h.high - (h.arch ? 0 : border)],
    bar = (i: number) => lo + ((hi - lo) * i) / rows
  s.pane(frame, l, r, h.z, h.z + h.high, d)
  s.pane(panes.low, l + border, r - border, lo, bar(rows - 1), d + 0.012)
  s.pane(panes.high, l + border, r - border, bar(rows - 1), hi, d + 0.012)
  if (h.arch) {
    s.arch(frame, l, r, h.z + h.high, h.arch, d, 8)
    s.arch(panes.high, l + border, r - border, h.z + h.high, h.arch - border, d + 0.012, 8)
  } else s.pane(shaded(frame, -0.42), l, r, hi + border * 0.4, h.z + h.high, d + 0.006)
  if (drawn) s.pane(panes.curtain, l + border, r - border, hi - (hi - lo) * drawn, hi, d + 0.018)
  for (let i = 1; i < leaves; i++) {
    const m = l + border + ((r - l - 2 * border) * i) / leaves,
      k = (m - h.m) / (h.wide / 2)
    s.pane(frame, m - border * 0.55, m + border * 0.55, lo, h.arch ? h.z + h.high + h.arch * Math.sqrt(1 - k * k) - border : hi, d + 0.03)
  }
  for (let i = 1; i < rows; i++) s.pane(frame, l + border, r - border, bar(i) - 0.018, bar(i) + 0.018, d + 0.026)
}
/** A pair of French doors: one light over a barred panel in each leaf, a flat white rail before them, and their molded sill. */
function doors(s: Side, h: Hole, trim: string, railed = true) {
  const back = -(h.deep ?? 0.2),
    { sash } = paints
  dark(s, h, sash)
  const leaf = (h.wide - 0.12) / 2,
    mid = h.z + h.high * 0.5
  for (const k of [-1, 1]) {
    const [l, r] = [h.m + (k < 0 ? -leaf : 0.02) + 0.09, h.m + (k < 0 ? -0.02 : leaf) - 0.09]
    s.pane(panes.low, l, r, mid + 0.05, mid + (h.high * 0.5 - 0.12) / 2, back + 0.015)
    s.pane(panes.high, l, r, mid + (h.high * 0.5 - 0.12) / 2, h.z + h.high - 0.17, back + 0.015)
    s.pane(sash, l, r, mid + (h.high * 0.5 - 0.12) / 2 - 0.015, mid + (h.high * 0.5 - 0.12) / 2 + 0.015, back + 0.025)
    s.pane(shaded(sash, -0.16), l, r, h.z + 0.24, mid - 0.09, back + 0.015)
    for (let i = 1; i < 5; i++) s.pane(sash, l + ((r - l) * i) / 5 - 0.018, l + ((r - l) * i) / 5 + 0.018, h.z + 0.24, mid - 0.09, back + 0.025)
  }
  s.pane(shaded(sash, -0.4), h.m - 0.012, h.m + 0.012, h.z + 0.04, h.z + h.high - 0.06, back + 0.02)
  const [l, r] = [h.m - h.wide / 2, h.m + h.wide / 2]
  ledge(s, l - 0.18, r + 0.18, h.z, trim, 0.22, 0.17)
  if (railed) grille(s, mixed(paints.iron, sash, 0.6), l - 0.03, r + 0.03, h.z + 0.01, h.z + 0.98, 0.14, 0.095)
}
/** Upright bars of white iron between two rails, returned to the wall at both ends. */
function grille(s: Side, color: string, l: number, r: number, z0: number, z1: number, out: number, pace: number) {
  bars(s, l, r, z0, z1, out, color, pace)
  for (const m of [l, r]) for (const z of [z0 + 0.05, z1 - 0.045]) s.t.quad(color, s.at(m, z), s.at(m, z, out), s.at(m, z + 0.045, out), s.at(m, z + 0.045))
}
/** The line where a wall meets the ground: a low plinth, left out at the doors. */
function plinth(t: Tools, wallTone: string, a: XY, b: XY, ground: number, gaps: [from: number, to: number][] = []) {
  const s = new Side(t, a, b)
  let m = 0
  for (const [l, r] of [...gaps, [s.long, s.long]]) {
    if (l - m > 0.05) {
      // It turns the corners of the wall.
      const [p, q] = [m ? m : -0.045, l < s.long ? l : l + 0.045]
      s.block(shaded(wallTone, -0.13), p, q, ground - 0.2, ground + 0.26, 0.045)
      s.pane(shaded(wallTone, -0.3), p, q, ground - 0.2, ground + 0.06, 0.05)
    }
    m = r
  }
}
/** Brick steps down from a door a little under a metre wide: `rises` of them from its threshold to the ground. */
function steps(s: Side, m: number, wide: number, floor: number, ground: number, rises = 2, tread = 0.32) {
  s.block(paints.step, m - 0.5, m + 0.5, floor - 0.04, floor + 0.015, 0.05, -0.36)
  for (let k = 0; k < rises; k++) s.block(k % 2 ? shaded(paints.step, -0.08) : paints.step, m - wide / 2, m + wide / 2, ground - 0.2, floor - ((floor - ground) * k) / rises, 0.62 + tread * k)
}

/** Cast stone lining the sides and head of a doorway. */
function lining(s: Side, h: Hole, color: string, foot: number) {
  const [l, r, top, back] = [h.m - h.wide / 2 + 0.006, h.m + h.wide / 2 - 0.006, h.z + h.high - 0.006, -(h.deep ?? 0.16)]
  for (const m of [l, r]) s.t.quad(color, s.at(m, foot), s.at(m, foot, back), s.at(m, top, back), s.at(m, top))
  s.t.quad(color, s.at(l, top), s.at(r, top), s.at(r, top, back), s.at(l, top, back))
}

export function drawVillaDeLeon(model: Model, id: number, tint: Tint) {
  const { wall: pink, tile, deck } = tint
  // The light that comes up from the ground is warm: the white is painted a little cold, or it would be beige in the shade.
  const trim = times(tint.trim, [1.03, 1.05, 1.09])
  const { sash } = paints
  // The stone round the doors is as white as the sills in both photographs.
  const stone = trim
  const made: Record<string, Finish> = { [pink]: 'stucco', [tile]: 'barrel-tile', [deck]: 'membrane', [panes.low]: 'glass', [panes.high]: 'glass' }
  // Tiles that are modeled carry no drawn ones, and neither does the bed under them.
  for (const tone of [...crowns(tile), ...crowns(tile).map((c) => shaded(c, -0.12)), clay.gap, clay.pale, shaded(clay.gap, -0.2), shaded(clay.gap, -0.55)]) made[tone] = 'concrete'
  const drawn: Part[] = []
  const tools = (name: string, ground = 0) => {
    const t = new Tools(model, 'Villa de Leon • ' + name, id, ground ? (x, y, z) => frame(x, y, z + ground) : frame)
    t.part.from = from
    t.part.finish = { ...made }
    drawn.push(t.part)
    return t
  }
  const foot = -0.35
  /**
   * The sill of a window, and under its two ends the faint runs that rain leaves on old stucco. The runs are
   * drawn for the look of the wall: no photograph shows where they are.
   */
  const sill = (s: Side, l: number, r: number, z: number, color: string, proud: number, tall: number) => {
    molded(s, l, r, z, color, proud, tall)
    for (const [m, k] of [[l + 0.04, 1], [r - 0.04, -1]]) {
      const wide = k * (0.13 + 0.12 * chance(Math.round(m * 10), Math.round(z * 10), 3)),
        down = z - tall - 0.45 - 0.75 * chance(Math.round(m * 10), Math.round(z * 10), 4)
      s.t.quad(shaded(pink, -0.022), s.at(m + wide * 0.25, down, 0.004), s.at(m + wide * 0.6, down, 0.004), s.at(m + wide, z - tall, 0.004), s.at(m, z - tall, 0.004))
    }
  }

  // ---- The three-storey ring under its white roofs.
  const t = tools('walls')
  const plain = (a: XY, b: XY, high: number | [number, number], holes: Hole[] = []) => wall(t, pink, a, b, foot, high, holes)
  /** Windows given by their middle, a storey and a size, set in a wall and filled. */
  const windows = (a: XY, b: XY, high: number | [number, number], list: [m: number, floor: number, wide: number, high: number, up?: number][], leaves = 2) => {
    const holes = list.map(([m, floor, wide, high, up = 0.95]): Hole => ({ m, z: storey[floor] + up, wide, high, deep: 0.2 }))
    const s = plain(a, b, high, holes)
    holes.forEach((h, i) => {
      casement(s, h, sash, h.wide > 1.3 ? leaves * 2 : h.wide < 0.6 ? 1 : leaves, 3, i % 3 === 1 ? 0.45 : i % 5 === 0 ? 0.3 : 0)
      sill(s, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.13, 0.14)
    })
    return s
  }

  // The boulevard front, flat on the sidewalk: four axes of narrow windows, a pair near the south
  // end, and a small balcony on the second floor. Seen from outside, left is the east corner.
  {
    const w = long(P.a2, P.a1)
    const s = windows(P.a2, P.a1, coping, [
      ...[0, 1, 2].flatMap((f): [number, number, number, number, number?][] => [[1.7, f, 1.5, 1.45], [4.1, f, 0.8, 1.45], [w - 0.9, f, 0.8, 1.45]]),
      [6.4, 0, 0.8, 1.45], [6.4, 2, 0.8, 1.45], [6.4, 1, 1.1, 2.3, 0.05],
    ])
    s.block(trim, 5.6, 7.2, storey[1] - 0.12, storey[1] + 0.02, 0.62)
    grille(s, '#3d3a36', 5.62, 7.18, storey[1] + 0.02, storey[1] + 1, 0.6, 0.13)
  }
  windows(P.a3, P.a2, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.5, f, 0.8, 1.45], [3.9, f, 0.8, 1.45]]))
  windows(P.a4, P.a3, coping, [0, 1, 2].map((f): [number, number, number, number] => [1.7, f, 0.75, 1.2]))
  windows(P.a5, P.a4, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.9, f, 0.85, 1.45], [4.6, f, 1.55, 1.45], [7.6, f, 0.7, 0.95], [10.2, f, 0.85, 1.45], [13.3, f, 1.55, 1.45]]))
  windows(P.a6, P.a5, coping, [0, 1, 2].map((f): [number, number, number, number] => [1.5, f, 0.8, 1.45]))
  plain(P.a7, P.a6, coping)
  windows(P.a8, P.a7, coping, [0, 1, 2].map((f): [number, number, number, number] => [2.2, f, 1.4, 1.4]))
  windows(P.a9, P.a8, coping, [[1.9, 1, 0.7, 1.2], [1.9, 2, 0.7, 1.2]])
  windows(P.a10, P.a9, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.6, f, 0.85, 1.45], [4.4, f, 1.55, 1.45]]))
  plain(P.a11, P.a10, coping)
  windows(P.a12, P.a11, coping, [[1.6, 1, 0.85, 1.45], [1.6, 2, 0.85, 1.45], ...[0, 1, 2].flatMap((f): [number, number, number, number][] => [[5, f, 1.5, 1.45], [7.7, f, 0.8, 1.45]])])
  // The side street: four axes on each floor, single, single, pair, single, from the north.
  windows(P.s0, P.a12, coping, [0, 1, 2].flatMap((f): [number, number, number, number][] => [[1.3, f, 0.8, 1.35], [4, f, 0.8, 1.35], [7.3, f, 1.5, 1.45], [10.6, f, 0.8, 1.35]]))
  // The stair bay beside them: a door under a hood, two landing windows, a tall arched one above.
  {
    const holes: Hole[] = [{ m: 1.1, z: 0.12, wide: 1, high: 1.75, arch: 0.45 }, { m: 1.1, z: 3.7, wide: 0.62, high: 1.5 }, { m: 1.1, z: 6.7, wide: 0.62, high: 1.5 }, { m: 1.1, z: 9, wide: 0.72, high: 1.7, arch: 0.36 }]
    const s = plain(P.s1, P.s0, 11.95, holes)
    dark(s, holes[0], '#5a4334')
    holes.slice(1).forEach((h) => {
      casement(s, h, sash, 1, 4)
      sill(s, h.m - h.wide / 2 - 0.1, h.m + h.wide / 2 + 0.1, h.z, trim, 0.12, 0.12)
    })
    slope(t, tile, [s.at(0.3, 2.6, 0.62), s.at(1.9, 2.6, 0.62), s.at(1.9, 2.88), s.at(0.3, 2.88)])
    s.pane(shaded(clay.gap, -0.2), 0.3, 1.9, 2.54, 2.6, 0.62)
    for (const m of [0.42, 1.78]) s.block(trim, m - 0.05, m + 0.05, 2.3, 2.58, 0.4)
  }
  for (const [a, b] of [[P.a2, P.a1], [P.a1, P.g2], [P.a3, P.a2], [P.a4, P.a3], [P.a5, P.a4], [P.a6, P.a5], [P.a7, P.a6], [P.a8, P.a7], [P.a9, P.a8], [P.a10, P.a9], [P.a11, P.a10], [P.a12, P.a11], [P.s0, P.a12], [P.w1, P.s1]]) plinth(t, pink, a, b, 0)
  plinth(t, pink, P.s1, P.s0, 0, [[0.6, 1.6]])

  // ---- The court front of the wings.
  /** A group of three windows on one sill between white piers, plain or round-arched. */
  const trio = (s: Side, m: number, z: number, wide: number, high: number, gap: number, arch = 0) => {
    const at = [-1, 0, 1].map((k): Hole => ({ m: m + k * (wide + gap), z, wide, high, arch: arch || undefined, deep: 0.2 }))
    const total = wide * 3 + gap * 2
    sill(s, m - total / 2 - 0.16, m + total / 2 + 0.16, z, trim, 0.17, 0.22)
    for (const k of [-0.5, 0.5]) {
      const p = m + k * (wide + gap)
      s.block(trim, p - gap / 2 + 0.02, p + gap / 2 - 0.02, z, z + high - 0.1, 0.05)
      // The pier's cap, molded in two steps.
      s.block(trim, p - gap / 2 - 0.02, p + gap / 2 + 0.02, z + high - 0.16, z + high - 0.06, 0.09)
      s.block(trim, p - gap / 2 - 0.07, p + gap / 2 + 0.07, z + high - 0.06, z + high + 0.02, 0.14)
    }
    if (arch) for (const k of [-1, 1]) s.block(trim, m + k * (total / 2 + 0.07) - 0.07, m + k * (total / 2 + 0.07) + 0.07, z + high - 0.06, z + high + 0.02, 0.1)
    return at
  }
  type Wing = { group: number; low: [wide: number, gap: number, high: number]; arched: [wide: number, gap: number, z: number, high: number]; single?: number; door: number; cool: number[] }
  const wing = (a: XY, b: XY, at: Wing) => {
    const probe = new Side(t, a, b)
    const low = trio(probe, at.group, 1.9, at.low[0], at.low[2], at.low[1]),
      high = trio(probe, at.group, at.arched[2], at.arched[0], at.arched[3], at.arched[1], at.arched[0] / 2)
    const rest: Hole[] = [{ m: at.group, z: 8.1, wide: 1.74, high: 1.4, deep: 0.2 }]
    if (at.single) rest.push({ m: at.single, z: 8.2, wide: 0.85, high: 1.35, deep: 0.2 }, { m: at.single, z: 4.95, wide: 0.85, high: 1.5, deep: 0.2 })
    const door: Hole = { m: at.door, z: storey[0], wide: 0.9, high: 2.2, deep: 0.3 }
    const s = plain(a, b, eave, [...low, ...high, ...rest, door])
    low.forEach((h, i) => casement(s, h, sash, 2, 3, i === 1 ? 1 : 0))
    high.forEach((h) => casement(s, h, sash, 2, 3))
    rest.forEach((h, i) => {
      casement(s, h, sash, i ? 2 : 4, 3, i === 1 ? 0.4 : 0)
      sill(s, h.m - h.wide / 2 - 0.13, h.m + h.wide / 2 + 0.13, h.z, trim, 0.17, 0.18)
    })
    // The side door under its white hood, on brick steps.
    dark(s, door, '#4a3b31')
    s.pane(panes.low, door.m - 0.28, door.m + 0.28, door.z + 1.05, door.z + 2.05, -0.28)
    s.block(trim, door.m - 0.62, door.m + 0.62, 3.58, 3.8, 0.1)
    ledge(s, door.m - 0.78, door.m + 0.78, 3.98, trim, 0.46, 0.24)
    steps(s, door.m, 1.3, storey[0], terrace)
    at.cool.forEach((m, i) => cooler(s, m, [2, 4.95, 8.2][i]))
    plinth(t, pink, a, b, terrace, [[door.m - 0.65, door.m + 0.65]])
    return s
  }
  // Seen from the court, the east wing has its grouped windows at the right, the west wing at the left.
  const eastWing = long(P.e2, P.e1)
  wing(P.e2, P.e1, { group: eastWing - 2.33, low: [0.8, 0.42, 1.45], arched: [0.8, 0.42, 5, 1.05], single: 1.2, door: 1.8, cool: [eastWing - 2.33, eastWing - 2.3, eastWing - 1.95] })
  const westWing = wing(P.c3, P.c2, { group: 3.25, low: [0.85, 0.5, 1.3], arched: [0.88, 0.48, 4.8, 0.93], door: 5.85, cool: [3.05, 4.45] })
  // The white stair rail beside the west door: a sloped hand rail, a row of small scrolls and thin bars under it.
  {
    const s = new Side(t, westWing.at(5.17, 0, 0).slice(0, 2) as XY, westWing.at(5.17, 0, 1.35).slice(0, 2) as XY)
    const rail = (m: number) => terrace + 0.98 + 0.42 * (1 - Math.min(1, Math.max(0, (m - 0.3) / 0.95)))
    const strip = (m0: number, m1: number, down: number, deep: number) => t.quad(paints.iron, s.at(m0, rail(m0) - down - deep), s.at(m1, rail(m1) - down - deep), s.at(m1, rail(m1) - down), s.at(m0, rail(m0) - down))
    for (const [down, deep] of [[0, 0.05], [0.2, 0.025], [0.88, 0.025]]) for (const [m0, m1] of [[0, 0.3], [0.3, 1.25]]) strip(m0, m1, down, deep)
    for (let i = 0; i <= 10; i++) {
      const m = 0.02 + 0.123 * i,
        thick = i % 10 ? 0.011 : 0.026
      s.block(paints.iron, m - thick, m + thick, i === 10 ? terrace : rail(m) - 0.9, rail(m), thick, -thick)
      if (i) scroll(s, paints.iron, m - 0.0615, rail(m - 0.0615) - 0.115, i % 2 ? 0.07 : -0.07, 0.14, 0, 0.014)
    }
  }
  windows(P.g1, P.e2, eave, [0, 1, 2].map((f): [number, number, number, number] => [2.2, f, 0.9, 1.5]))
  plinth(t, pink, P.g1, P.e2, terrace)
  // The slanted bay on each side of the center: pairs of square casements over two barred windows.
  const slant = (a: XY, b: XY, cool = false) => {
    const l = long(a, b),
      m = l / 2
    const up = [5.4, 8.45].flatMap((z) => [-0.64, 0.64].map((k): Hole => ({ m: m + k, z, wide: 0.84, high: 0.98, deep: 0.2 })))
    const down = [-0.86, 0.86].map((k): Hole => ({ m: m + k, z: 2.3, wide: 0.85, high: 1, deep: 0.2 }))
    const s = plain(a, b, coping, [...up, ...down])
    up.forEach((h) => casement(s, h, sash, 2, 2))
    for (const z of [5.4, 8.45]) {
      sill(s, m - 1.24, m + 1.24, z, trim, 0.17, 0.2)
      s.block(trim, m - 0.2, m + 0.2, z, z + 0.94, 0.05)
      s.block(trim, m - 0.26, m + 0.26, z + 0.88, z + 0.98, 0.12)
    }
    s.block(trim, m - 1.3, m + 1.3, 9.43, 9.62, 0.07)
    down.forEach((h) => {
      casement(s, h, sash, 1, 2)
      sill(s, h.m - 0.57, h.m + 0.57, h.z, trim, 0.15, 0.18)
      bars(s, h.m - 0.4, h.m + 0.4, h.z + 0.02, h.z + 0.98, -0.05, paints.iron, 0.12)
    })
    if (cool) cooler(s, down[0].m + 0.02, 2.36)
    plinth(t, pink, a, b, terrace)
  }
  slant(P.e1, east)
  slant(west, P.c3, true)
  // Drain pipes, painted with the wall. The one on the east goes on past the eave as a vent.
  const pipe = shaded(pink, -0.08)
  grown([west, P.c3, P.c2], 0.1, true).slice(1, 2).forEach(([x, y]) => t.rod(pipe, [x, y, terrace], [x, y, eave - 0.5], 0.055, 0.055, 6))
  grown([P.e2, P.e1, east], 0.12, true).slice(1, 2).forEach(([x, y]) => {
    t.rod(pipe, [x, y, terrace], [x, y, 12.2], 0.055, 0.055, 6)
    t.rod(shaded(pink, -0.2), [x, y, 12.2], [x, y, 12.34], 0.09, 0.09, 6)
  })

  // ---- The gable over the low wing: three round arches in its court half, tiles to either side.
  const peak: XY = [-155.2, 1507.45]
  const tiles = tools('tiles')
  {
    const s = new Side(t, P.g2, P.g1)
    const three = trio(s, 5.7, 8.2, 0.82, 0.9, 0.36, 0.41)
    // Its top runs up to the peak and down to the court, so it is built in two parts.
    const cut = long(P.g2, peak),
      crestOf = eave + ((crest - eave) * (s.long - cut)) / long(peak, P.g1),
      middle = mix(P.g2, P.g1, cut / s.long)
    wall(t, pink, P.g2, middle, foot, [9.05, crestOf])
    wall(t, pink, middle, P.g1, foot, [crestOf, eave], three.map((h) => ({ ...h, m: h.m - cut })))
    three.forEach((h) => casement(s, h, sash, 2, 3))
    plain(P.a1, P.g2, [9.05, 9.05])
    // Its slope to the boulevard, and the end of the taller block above that.
    const [lo, hi]: [XY, XY] = [grown([P.a1, P.g2], 0.4, true)[0], grown([P.a1, P.g2], 0.4, true)[1]]
    const inner: XY = [-154, 1506.2]
    slope(tiles, tile, [[...lo, 8.95], [...hi, 8.95], [...peak, crest], [...inner, crest]])
    edge(tiles, tile, [lo, hi], 8.95, 0.6)
    ridge(tiles, tile, [...hi, 8.97], [...peak, crest], 0.12)
    t.quad(pink, [...P.a1, 8.9], [...inner, 8.9], [...inner, coping], [...P.a1, coping])
    // A blue-gray skylight let into it, lying with the tiles.
    const run = [inner[0] - lo[0], inner[1] - lo[1]],
      along = [hi[0] - lo[0], hi[1] - lo[1]]
    const on = (u: number, v: number, up: number): V => [lo[0] + along[0] * u + run[0] * v, lo[1] + along[1] * u + run[1] * v, 8.95 + (crest - 8.95) * v + up]
    const lights = (u0: number, u1: number, v0: number, v1: number, up: number, color: string) => tiles.quad(color, on(u0, v0, up), on(u1, v0, up), on(u1, v1, up), on(u0, v1, up))
    lights(0.36, 0.86, 0.38, 0.72, 0.07, '#7b8488')
    lights(0.41, 0.81, 0.42, 0.68, 0.1, '#8fa9b0')
  }

  // ---- The tiled slopes along the court, and the white roofs behind them.
  const inEast: XY[] = [[-155.6, 1505.4], [-152.85, 1502.7], [-152.75, 1494.3]],
    outEast = grown([P.g1, P.e2, P.e1], over, true)
  shed(tiles, tile, outEast, eave, inEast, crest)
  slope(tiles, tile, [[...outEast[0], eave], [...inEast[0], crest], [...peak, crest]])
  const inWest: XY[] = [[-171.35, 1488.75], [-175.5, 1495.55]],
    outWest = grown([P.c3, P.c2], over, true)
  shed(tiles, tile, outWest, eave, inWest, crest)
  /** The edges of a slope: tile ends along the eave, a row of ridge tiles along its high edge, and closed ends. */
  const finish = (low: XY[], up: XY[], closed: number[]) => {
    edge(tiles, tile, low, eave, 0.29)
    for (let i = 0; i + 1 < up.length; i++) ridge(tiles, tile, [...up[i], crest], [...up[i + 1], crest], 0.17)
    for (const i of closed) {
      ridge(tiles, tile, [...low[i], eave + 0.02], [...up[i], crest], 0.15)
      t.quad(paints.cornice, [...low[i], eave - 0.2], [...up[i], crest - 0.2], [...up[i], crest], [...low[i], eave])
      t.quad(pink, [...mix(low[i], up[i], 0.14), eave - 0.4], [...up[i], roof - 0.05], [...up[i], crest - 0.2], [...mix(low[i], up[i], 0.14), eave - 0.08])
    }
  }
  finish(outEast, inEast, [2])
  finish(outWest, inWest, [0, 1])
  ridge(tiles, tile, [...outEast[0], eave + 0.02], [...peak, crest], 0.12)
  ridge(tiles, tile, [...outEast[1], eave + 0.02], [...inEast[1], crest], 0.13)
  for (const i of [0, 1]) crown(t, courtEaves[i].line, eave)
  // Behind each slope a low curb stands on the white roof.
  hoop(t, deck, grown(inEast, -0.1, true), roof, grown(inEast, -0.1, true), crest, true)
  hoop(t, deck, grown(inWest, -0.1, true), roof, grown(inWest, -0.1, true), crest, true)
  const roofs = tools('roofs')
  const rim: XY[] = [P.s0, P.a12, P.a11, P.a10, P.a9, P.a8, P.a7, P.a6, P.a5, P.a4, P.a3, P.a2, P.a1]
  // The roof ends inside its walls, so that its edge never shows through them.
  const inside = (line: XY[]) => grown(line, -0.15, true)
  level(roofs, deck, [...inside(rim), [-154, 1506.2], ...inEast, ...inside([P.e1, east]), ...inside([west, P.c3]), ...inWest, [-172.4, 1495.6]], roof)
  level(tiles, tile, [inEast[0], peak, [-154, 1506.2]], crest)
  t.quad(deck, [...inEast[0], roof], [-154, 1506.2, roof], [-154, 1506.2, crest], [...inEast[0], crest])
  ridge(tiles, tile, [-154, 1506.2, crest], [...inEast[0], crest], 0.15)
  parapet(roofs, rim, roof, coping, deck, deck)
  parapet(roofs, [P.e1, east], roof, coping, pink, deck)
  parapet(roofs, [west, P.c3], roof, coping, pink, deck)

  // ---- The center: four storeys and three axes, and the tower out of its west third.
  const main = tools('center')
  {
    // Seen from the court the east end is at the left.
    const pairs = [1.24, 6.76].flatMap((m) => storey.slice(0, 3).map((z): Hole => ({ m, z, wide: 1.24, high: 2.2, deep: 0.22 })))
    const entry: Hole = { m: 4, z: 0.75, wide: 0.98, high: 2.5, deep: 0.4 },
      upper: Hole = { m: 4, z: 4.93, wide: 0.82, high: 1.47, deep: 0.2 },
      third: Hole = { m: 4, z: 7.9, wide: 0.88, high: 1.45, deep: 0.2 }
    const loggia: Hole = { m: 2.58, z: 10.36, wide: 4.2, high: 1.86, deep: 1.15 }
    const s = wall(main, pink, east, west, foot, high, [...pairs, entry, upper, third, loggia])
    pairs.forEach((h) => doors(s, h, trim))
    casement(s, upper, sash, 2, 3)
    casement(s, third, sash, 2, 3)
    sill(s, 3.42, 4.58, 7.9, trim, 0.17, 0.18)
    plinth(main, pink, east, west, terrace, [[3.24, 4.76]])
    portal(s, pink, trim, entry, upper)
    arcade(s, trim)
    crown(main, [front(4.2, 5.1), east, front(-4.2 + share - 0.4)], high)
  }
  const body: XY[] = [front(-4.2 + share), front(-4.2 + share, 5.1), front(4.2, 5.1), east]
  wall(main, pink, front(4.2, 5.1), east, roof - 0.2, high)
  wall(main, pink, front(-4.2 + share, 5.1), front(4.2, 5.1), roof - 0.2, high, [])
  crown(main, [front(-4.2 + share, 5.1), front(4.2, 5.1)], high)
  const roofing = tools('tiles')
  // Hipped at the east, and running into the tower at the west.
  const beside = [front(-4.2 + share + over, 5.1), front(-4.2 + share + over)]
  hipped(roofing, tile, [beside[0], body[2], body[3], beside[1]], high, 13.95, [0, 1], true)
  // The quarter curve where the bays' parapets sweep up to the center, as thick as they are.
  for (const [a, b, side, start] of [[west, P.c3, 1, 0.58], [east, P.e1, -1, 0]] as [XY, XY, number, number][]) {
    const s = new Side(main, a, b)
    const on = (i: number): [number, number] => [start + 0.95 * (1 - Math.cos((Math.PI * i) / 16)), coping + 0.95 * (1 - Math.sin((Math.PI * i) / 16))]
    for (let i = 0; i < 8; i++) {
      const [[p, z], [q, y]] = [on(i), on(i + 1)]
      for (const out of [0, -0.28 * side]) main.quad(pink, s.at(p, coping - 0.1, out), s.at(q, coping - 0.1, out), s.at(q, y, out), s.at(p, z, out))
      main.quad(pink, s.at(p, z, 0.03 * side), s.at(q, y, 0.03 * side), s.at(q, y, -0.28 * side), s.at(p, z, -0.28 * side))
    }
  }

  // ---- The tower: three arches to a side under its own low tiled roof.
  const tower = tools('tower')
  const deep = 5.3
  const plan: XY[] = [front(-4.2), front(-4.2, deep), front(-4.2 + share, deep), front(-4.2 + share)]
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % 4]
    const l = long(a, b),
      m = l / 2
    const arches = [-0.76, 0, 0.76].map((k): Hole => ({ m: m + k, z: 13.95, wide: 0.57, high: 1.22, arch: 0.285, deep: 0.45 }))
    const s = wall(tower, pink, a, b, roof - 0.2, top - 0.05, arches)
    arches.forEach((h) => dark(s, h, panes.depth))
    ledge(s, m - 1.24, m + 1.24, 13.95, trim, 0.2, 0.2)
    for (const k of [-0.38, 0.38]) {
      // White colonnettes between them, on the face of the piers.
      s.pane(shaded(trim, -0.12), m + k - 0.095, m + k + 0.095, 13.95, 15.1, 0.006)
      for (const q of [-0.095, 0.095]) s.t.quad(shaded(trim, -0.2), s.at(m + k + q * 1.02, 13.95), s.at(m + k + q * 1.02, 13.95, -0.44), s.at(m + k + q * 1.02, 15.1, -0.44), s.at(m + k + q * 1.02, 15.1))
      turned(s, trim, m + k, 0.02, [[13.95, 0.1], [14.05, 0.1], [14.09, 0.072], [14.92, 0.064], [14.95, 0.08], [15.08, 0.115]], 8)
      s.block(trim, m + k - 0.14, m + k + 0.14, 15.06, 15.18, 0.12, -0.2)
    }
    if (i === 3) {
      // The round cartouche under the sill, on the court side: a boss in a ring between two small ears.
      plate(s, trim, m, 13.45, 0.6, 0.66, 0.1)
      plate(s, shaded(trim, -0.13), m, 13.45, 0.46, 0.5, 0.115, 0.1)
      plate(s, trim, m, 13.45, 0.34, 0.38, 0.14, 0.11)
      for (const k of [-1, 1]) scroll(s, shaded(trim, -0.05), m + k * 0.35, 13.42, k * 0.13, 0.32, 0.07, 0.045)
    }
  })
  bracketed(tower, trim, plan, top, 0.45)
  hipped(roofing, tile, plan, top, 16.72)

  // ---- The belvedere over the west wing, with its three open bays to the north and the court.
  const look = tools('belvedere')
  room.forEach((a, i) => {
    const b = room[(i + 1) % 4]
    const l = long(a, b),
      m = l / 2
    const open: Hole[] = i === 1 ? [] : [-1.25, 0, 1.25].map((k): Hole => ({ m: m + k, z: 11.3, wide: 0.88, high: 1.1, deep: 0.2 }))
    const below: Hole[] = i === 3 ? [-0.68, 0.68].map((k): Hole => ({ m: m + k, z: 8.6, wide: 0.9, high: 1.15, deep: 0.2 })) : i === 2 ? [-1.5, 1.5].map((k): Hole => ({ m: m + k, z: 8.1, wide: 0.9, high: 1.45, deep: 0.2 })) : []
    const lower: Hole[] = i === 2 ? [0, 1].flatMap((f) => [-1.5, 1.5].map((k): Hole => ({ m: m + k, z: storey[f] + 0.9, wide: 0.9, high: 1.45, deep: 0.2 }))) : []
    const s = wall(look, pink, a, b, i === 2 ? foot : i === 3 ? 7 : roof - 0.3, 12.8, [...open, ...below, ...lower])
    // Open to the air in the view of 1931. No later picture reaches them: they are drawn glazed, as every other room of the house is.
    open.forEach((h) => casement(s, h, sash, 2, 2))
    ;[...below, ...lower].forEach((h) => {
      casement(s, h, sash, 2, 3)
      sill(s, h.m - 0.58, h.m + 0.58, h.z, trim, 0.15, 0.16)
    })
    if (open.length) sill(s, m - 1.85, m + 1.85, 11.3, trim, 0.16, 0.16)
    if (i === 2) plinth(look, pink, a, b, terrace)
    if (i === 3) s.block(trim, m - 1.25, m + 1.25, 9.75, 9.92, 0.08)
  })
  crown(look, room, 12.85, false)
  hipped(roofing, tile, room, 12.85, 13.55)
  // The roof of the stair bay beside it, falling to the west.
  const stair: XY[] = [P.s1, P.s0, [-176.5, 1499.6], [-176.1, 1501.95]]
  for (const i of [1, 3]) wall(look, pink, stair[i], stair[(i + 1) % 4], roof - 0.3 - (i === 3 ? 4 : 0), i === 1 ? [11.9, 12.3] : [12.3, 11.9])
  const lean = grown([P.s1, P.s0], 0.3, true),
    head: XY[] = [[-176.05, 1502], [-176.55, 1499.4]]
  shed(roofing, tile, lean, 11.9, head, 12.4)
  edge(roofing, tile, lean, 11.9, 0.2)
  for (const i of [0, 1]) ridge(roofing, tile, [...lean[i], 11.9], [...head[i], 12.38], 0.11)

  // ---- The two-storey block at the north end of the west wing.
  const block = tools('north block')
  {
    // The door stands a little east of the middle: past it the garden wall meets the block, and the rest is on the street.
    const at = 2.35
    const entry: Hole = { m: at, z: storey[0], wide: 1, high: 2.2, deep: 0.35 },
      above: Hole = { m: at, z: 4.2, wide: 1.05, high: 2.15, deep: 0.22 }
    const s = wall(block, pink, P.w2, P.w1, foot, 6.95, [entry, above])
    dark(s, entry, '#4a3527')
    lining(s, entry, shaded(stone, -0.12), storey[0])
    for (const k of [-0.21, 0.21]) {
      s.pane('#5d4433', at + k - 0.15, at + k + 0.15, 1.25, 2.0, -0.335)
      s.pane(panes.low, at + k - 0.15, at + k + 0.15, 2.12, 3.12, -0.335)
    }
    // Flat piers with a carved panel at their heads, brackets beside the door, and a deep molded top.
    for (const k of [-1, 1]) {
      const m = at + k * 0.86
      s.block(stone, m - 0.3, m + 0.3, terrace - 0.1, 3.72, 0.12)
      s.block(shaded(stone, -0.03), m - 0.33, m + 0.33, terrace - 0.1, 0.98, 0.16)
      s.pane(shaded(stone, -0.16), m - 0.2, m + 0.2, 3.04, 3.6, 0.125)
      // A leafy stem: three pairs of leaves under a bud.
      s.pane(stone, m - 0.015, m + 0.015, 3.08, 3.52, 0.14)
      for (const q of [0, 1, 2]) for (const e of [-1, 1]) plate(s, stone, m + e * (0.1 - q * 0.02), 3.16 + q * 0.13, 0.13 - q * 0.02, 0.09, 0.15, 0.12, 6)
      plate(s, stone, m, 3.54, 0.07, 0.1, 0.15, 0.12, 6)
      turned(s, stone, at + k * 0.62, 0.16, [[2.62, 0.02], [2.72, 0.07], [2.86, 0.09], [2.95, 0.05], [3.1, 0.12], [3.16, 0.13]])
      // The lanterns: a white glass under a green cap.
      turned(s, '#e9ebe4', at + k * 1.4, 0.2, [[2.5, 0.075], [2.78, 0.085]])
      turned(s, '#7fa294', at + k * 1.4, 0.2, [[2.78, 0.12], [2.93, 0.02]])
      s.block('#7fa294', at + k * 1.4 - 0.015, at + k * 1.4 + 0.015, 2.9, 2.95, 0.2)
    }
    s.block(stone, at - 0.57, at + 0.57, 3.28, 3.72, 0.1)
    for (const k of [-1, 1]) s.pane(shaded(stone, -0.12), at + k * 0.53 - 0.045, at + k * 0.53 + 0.045, terrace, 3.3, 0.006)
    s.block(shaded(stone, -0.04), at - 1.18, at + 1.18, 3.16, 3.24, 0.15)
    ledge(s, at - 1.42, at + 1.42, 4, stone, 0.42, 0.3)
    steps(s, at, 1.9, storey[0], terrace)
    doors(s, above, trim, false)
    s.block(trim, at - 1, at + 1, 4.02, 4.18, 0.66)
    grille(s, '#3d3a36', at - 0.98, at + 0.98, 4.18, 5.14, 0.62, 0.12)
    plinth(block, pink, P.w2, mix(P.w2, P.w1, 3.45 / s.long), terrace, [[at - 1.2, at + 1.1]])
    plinth(block, pink, mix(P.w2, P.w1, 3.6 / s.long), P.w1, 0)
    const side = (a: XY, b: XY, ground: number, at: [number, number][]) => {
      const holes = at.flatMap(([m, wide]) => [0, 1].map((f): Hole => ({ m, z: storey[f] + 1.05, wide, high: 1.25, deep: 0.2 })))
      const w = wall(block, pink, a, b, foot, 6.95, holes)
      holes.forEach((h) => {
        casement(w, h, sash, h.wide > 1.2 ? 4 : 2, 3)
        sill(w, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.13, 0.14)
      })
      if (ground) plinth(block, pink, a, b, ground)
    }
    side(P.w1, P.s1, 0, [[1.9, 0.9], [4.9, 1.5]])
    side(P.c1, P.w2, terrace, [[1.7, 0.95], [4.9, 0.95]])
    crown(block, [P.c1, P.w2, P.w1, P.s1], 7)
    // Hipped at the street, and running into the belvedere at the south.
    hipped(roofing, tile, [P.w1, mix(P.s1, P.w1, over / long(P.s1, P.w1)), mix(P.c1, P.w2, over / long(P.c1, P.w2)), P.w2], 7, 8.2, [1, 0])
  }

  // ---- The low wing and the corner pavilion at the boulevard end.
  const low = tools('corner pavilion')
  {
    const n: XY = [-157.25, 1515.3],
      k: XY = [-160, 1512.45],
      c: XY = [-162.9, 1509.4]
    const eaves = 4.15,
      spine = 5.55
    const holes = [2, 4.6].map((m): Hole => ({ m, z: 2, wide: 0.85, high: 1.35, deep: 0.2 }))
    const s = wall(low, pink, P.g2, n, foot, eaves, holes)
    const court: Hole[] = [{ m: 1.7, z: storey[0], wide: 1, high: 2.15, deep: 0.3 }, { m: 4.4, z: 2, wide: 0.95, high: 1.35, deep: 0.2 }]
    const q = wall(low, pink, c, P.g1, foot, eaves, court)
    for (const [w, h] of [[s, holes[0]], [s, holes[1]], [q, court[1]]] as [Side, Hole][]) {
      casement(w, h, sash, 2, 3)
      sill(w, h.m - h.wide / 2 - 0.12, h.m + h.wide / 2 + 0.12, h.z, trim, 0.13, 0.14)
    }
    dark(q, court[0], '#4a3527')
    steps(q, 1.7, 1.2, storey[0], terrace, 2, 0.26)
    plinth(low, pink, P.g2, n, 0)
    plinth(low, pink, c, P.g1, terrace, [[1.05, 2.35]])
    wall(low, pink, k, c, foot, [spine - 0.03, eaves])
    const past = (a: XY, b: XY) => grown([a, b], over, true)
    const [b0, b1] = past(P.g2, n),
      [c0, c1] = past(c, P.g1)
    slope(tiles, tile, [[...b0, eaves - 0.08], [...b1, eaves - 0.08], [...k, spine], [...peak, spine]])
    slope(tiles, tile, [[...c0, eaves - 0.08], [...c1, eaves - 0.08], [...peak, spine], [...k, spine]])
    ridge(tiles, tile, [...k, spine + 0.01], [...peak, spine + 0.01])
    ridge(tiles, tile, [...c0, eaves - 0.06], [...k, spine], 0.12)
    edge(tiles, tile, [b0, b1], eaves - 0.08, 0.3)
    edge(tiles, tile, [c0, c1], eaves - 0.08, 0.3)
    crown(low, [c, P.g1], eaves - 0.08)
    // The pavilion: three square openings on the two street sides over one long sill.
    const square: XY[] = [[-160.15, 1518.1], [-162.75, 1515.3], [-160, 1512.45], [-157.25, 1515.3]]
    square.forEach((a, i) => {
      const b = square[(i + 1) % 4]
      const l = long(a, b),
        m = l / 2
      const street = i === 0 || i === 3
      const up = street ? [-1.12, 0, 1.12].map((d): Hole => ({ m: m + d, z: 5.3, wide: 0.84, high: 1.02, deep: 0.2 })) : i === 1 ? [{ m, z: 5.3, wide: 0.9, high: 1.02, deep: 0.2 }] : []
      const down: Hole[] = i === 0 ? [{ m, z: 1.15, wide: 1, high: 2.2, deep: 0.22 }] : i === 3 ? [{ m, z: 2.05, wide: 0.85, high: 1.4, deep: 0.2 }] : []
      const w = wall(low, pink, a, b, foot, 6.8, [...up, ...down])
      up.forEach((h) => casement(w, h, sash, 2, 2))
      if (street) sill(w, m - 1.66, m + 1.66, 5.3, trim, 0.16, 0.17)
      if (i === 0) doors(w, down[0], trim)
      else
        down.forEach((h) => {
          casement(w, h, sash, 2, 3)
          sill(w, h.m - 0.55, h.m + 0.55, h.z, trim, 0.13, 0.14)
        })
      if (i !== 2) plinth(low, pink, a, b, street ? 0 : terrace)
    })
    bracketed(low, trim, square, 6.85, 0.5)
    hipped(roofing, tile, square, 6.85, 7.55)
  }

  // ---- What stands on the roofs, and the low rooms at the back.
  const upper = tools('rooftop')
  const stack = (x: number, y: number, size: number, base: number, to: number, turn: number) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const at = (u: number, v: number): XY => [x + u * c - v * s, y + u * s + v * c]
    const ring = (r: number): XY[] => [at(-r, -r), at(r, -r), at(r, r), at(-r, r)]
    upper.slab(pink, ring(size / 2), base, to - 0.42)
    upper.slab(shaded(pink, -0.05), ring(size / 2 + 0.05), to - 0.52, to - 0.42)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) upper.slab(pink, [at((u * size) / 2.4 - 0.07, (v * size) / 2.4 - 0.07), at((u * size) / 2.4 + 0.07, (v * size) / 2.4 - 0.07), at((u * size) / 2.4 + 0.07, (v * size) / 2.4 + 0.07), at((u * size) / 2.4 - 0.07, (v * size) / 2.4 + 0.07)], to - 0.42, to - 0.14)
    upper.slab('#3a3532', ring(size / 2 - 0.16), to - 0.42, to - 0.2)
    upper.slab('#b9a28c', ring(size / 2 + 0.17), to - 0.14, to)
  }
  stack(-156.35, 1488.95, 1.05, roof, 16.25, 0.25)
  stack(-153.75, 1505.95, 1.05, roof, 12.4, 0.78)
  stack(-177.75, 1490.9, 0.8, roof, 12.75, 0.1)
  /**
   * A row of flat panels on a low rack, leaning south: its foot from left to right, how deep, and how many.
   * The aerial of 2023 shows pale green-gray panels (#a2a297 in its light) in thin pale frames, six in the long row and two in the short one,
   * their shade on the roof behind them, so they stand off it: 0.15 m at the foot and 0.4 m at the back.
   */
  const panels = (a: XY, b: XY, deepness: number, n: number) => {
    const s = new Side(upper, a, b),
      rim = '#e9ece4',
      leg = '#a9afae'
    const up = (back: number, over = 0) => roof + 0.15 + (0.25 * back) / deepness + over
    /** A plate lying with the panels: from left to right, from front to back, and how high over their undersides. */
    const plate = (color: string, l: number, r: number, f: number, k: number, over: number) => upper.quad(color, s.at(l, up(f, over), -f), s.at(r, up(f, over), -f), s.at(r, up(k, over), -k), s.at(l, up(k, over), -k))
    for (let i = 0; i < n; i++) {
      const [l, r] = [(s.long * i) / n + 0.02, (s.long * (i + 1)) / n - 0.02]
      plate(rim, l, r, 0, deepness, 0.05)
      plate(i % 2 ? '#959a90' : '#8f948b', l + 0.045, r - 0.045, 0.045, deepness - 0.045, 0.056)
      plate('#4b5052', l, r, 0, deepness, 0)
      for (const back of [0, deepness]) upper.quad(rim, s.at(l, up(back), -back), s.at(r, up(back), -back), s.at(r, up(back, 0.05), -back), s.at(l, up(back, 0.05), -back))
      for (const m of [l, r]) upper.quad(rim, s.at(m, up(0)), s.at(m, up(0, 0.05)), s.at(m, up(deepness, 0.05), -deepness), s.at(m, up(deepness), -deepness))
    }
    // Two rails under them, on a leg at every joint.
    for (const back of [0.3, deepness - 0.25]) {
      upper.quad(leg, s.at(0, up(back, -0.04), -back), s.at(s.long, up(back, -0.04), -back), s.at(s.long, up(back), -back), s.at(0, up(back), -back))
      for (let i = 0; i <= n; i++) {
        const m = Math.min(s.long - 0.06, Math.max(0.06, (s.long * i) / n))
        upper.quad(leg, s.at(m - 0.025, roof, -back), s.at(m + 0.025, roof, -back), s.at(m + 0.025, up(back), -back), s.at(m - 0.025, up(back), -back))
        upper.quad(leg, s.at(m, roof, -back - 0.025), s.at(m, roof, -back + 0.025), s.at(m, up(back), -back + 0.025), s.at(m, up(back), -back - 0.025))
      }
    }
  }
  panels([-178.8, 1487.6], [-171.8, 1485.9], 1.9, 6)
  panels([-176.5, 1490.1], [-174, 1489.5], 2.2, 2)
  // The screened plant west of them: a lattice round the machines.
  const pen: XY[] = [[-178.6, 1498.2], [-179.6, 1491], [-176.95, 1490.8], [-176.55, 1497.9]]
  pen.forEach((a, i) => bars(new Side(upper, a, pen[(i + 1) % 4]), 0, long(a, pen[(i + 1) % 4]), roof + 0.05, roof + 1.15, 0, '#8d8f8a', 0.2))
  for (const [x, y] of [[-178.1, 1496.4], [-178.4, 1494.2], [-178.7, 1492.1]]) upper.box('#b6b9b4', x, y, roof + 0.1, 1, 0.9, 0.85)
  for (const [x, y] of [[-151, 1504.4], [-150, 1500], [-153.4, 1492.6], [-169, 1485.6]]) upper.rod('#d8d8d2', [x, y, roof], [x, y, roof + 0.55], 0.09, 0.09, 8)
  const annex: XY[] = [[-180.7, 1487.6], [-181.35, 1484.75], [-178.2, 1483.3], [-177.1, 1486.15]]
  annex.forEach((a, i) => wall(upper, pink, a, annex[(i + 1) % 4], foot, 2.95))
  level(upper, deck, annex, 2.95)
  hoop(upper, trim, grown(annex, 0.08), 2.8, grown(annex, 0.08), 2.96)

  court(tools('court', terrace))
  wallAndGate(tools('garden wall'), tools('gate'), tint)
  forecourt(tools('forecourt'))
  for (const part of drawn) blush(part, pink)
}

/**
 * The main door in its cast stone, from the photographs of 2006 and 2013: a wide flat panel hung
 * round the head of the door, a half column on a pendant at each end, two carved shields, a carved
 * frieze under a flaring top, and the window over it in a frame that stands on two scrolls.
 */
function portal(s: Side, pink: string, stone: string, door: Hole, above: Hole) {
  // The court front is turned from the map's sun, so its relief is drawn in the shade that lies beside and under it.
  const shade = shaded(stone, -0.2),
    soft = shaded(stone, -0.06),
    gloom = shaded(stone, -0.36),
    field = shaded(stone, -0.13),
    m = door.m
  // Two leaves of dark wood with barred lights.
  dark(s, door, '#3f2a22')
  for (const k of [-0.22, 0.22]) {
    s.pane('#241b18', m + k - 0.16, m + k + 0.16, door.z + 0.95, door.z + 2.3, -0.385)
    s.pane('#54382d', m + k - 0.16, m + k + 0.16, door.z + 0.15, door.z + 0.8, -0.385)
    for (const z of [1.38, 1.82]) s.pane('#54382d', m + k - 0.16, m + k + 0.16, door.z + z, door.z + z + 0.03, -0.375)
  }
  lining(s, door, shade, terrace)
  s.block(soft, m - 0.5, m + 0.5, terrace - 0.1, 0.77, 0.14, -0.4)
  // The panel, stepped at its foot where it meets the frame of the door.
  s.block(stone, m - 1.5, m - 0.62, 2.98, 4.5, 0.1)
  s.block(stone, m + 0.62, m + 1.5, 2.98, 4.5, 0.1)
  s.block(stone, m - 0.62, m + 0.62, 3.25, 4.5, 0.1)
  for (const k of [-1, 1]) {
    s.t.quad(gloom, s.at(m + k * 0.62, 2.98), s.at(m + k * 1.5, 2.98), s.at(m + k * 1.5, 2.98, 0.1), s.at(m + k * 0.62, 2.98, 0.1))
    // The shade that it throws on the wall under it.
    s.pane(shaded(pink, -0.2), Math.min(m + k * 0.75, m + k * 1.46), Math.max(m + k * 0.75, m + k * 1.46), 2.88, 2.98, 0.004)
  }
  // The molded frame of the door, in two steps, with a small cornice over it.
  for (const k of [-1, 1]) {
    const [l, r] = k < 0 ? [m - 0.75, m - 0.49] : [m + 0.49, m + 0.75]
    s.block(soft, l, r, terrace - 0.1, 3.4, 0.15)
    s.block(stone, k < 0 ? l : r - 0.1, k < 0 ? l + 0.1 : r, terrace - 0.1, 3.4, 0.22)
    s.pane(gloom, k < 0 ? l + 0.1 : r - 0.135, k < 0 ? l + 0.135 : r - 0.1, terrace, 3.38, 0.155)
    s.pane(shade, k < 0 ? r - 0.07 : l + 0.04, k < 0 ? r - 0.04 : l + 0.07, terrace, 3.25, 0.155)
  }
  s.block(soft, m - 0.65, m + 0.65, 3.25, 3.4, 0.15)
  s.block(stone, m - 0.75, m + 0.75, 3.4, 3.52, 0.22)
  s.pane(gloom, m - 0.65, m + 0.65, 3.37, 3.4, 0.155)
  ledge(s, m - 0.86, m + 0.86, 3.65, stone, 0.32, 0.13)
  for (const k of [-1, 1]) {
    // The half column, a hand clear of the panel: a pendant, a molded foot, the shaft, and a leafy capital
    // under its own block of the frieze. The panel is in its shade on both sides.
    const c = m + k * 1.28
    s.pane(shade, c - 0.19, c + 0.19, 3, 4.3, 0.104)
    turned(s, stone, c, 0.2, [[2.68, 0.01], [2.74, 0.06], [2.81, 0.035], [2.93, 0.12], [2.98, 0.165], [3.06, 0.165], [3.08, 0.13], [3.13, 0.145], [3.17, 0.1], [4.04, 0.09], [4.06, 0.12], [4.14, 0.11], [4.3, 0.18]], 8)
    for (const q of [-0.1, 0.1]) plate(s, soft, c + q, 4.23, 0.1, 0.13, 0.4, 0.22, 6)
    s.block(stone, c - 0.2, c + 0.2, 4.3, 4.38, 0.42)
    s.block(stone, c - 0.15, c + 0.15, 4.38, 4.86, 0.28)
    s.pane(gloom, c - 0.15, c + 0.15, 4.38, 4.41, 0.285)
    // The carved shield: a pointed plate with a rolled edge, a pale bar across it, and ribbons to either side.
    const h = m + k * 0.9
    const shield = (w: number, z0: number, z1: number, out: number, tone: string) => {
      s.block(tone, h - w, h + w, z0 + (z1 - z0) * 0.4, z1, out, 0.09)
      s.t.quad(tone, s.at(h - w, z0 + (z1 - z0) * 0.4, out), s.at(h, z0, out), s.at(h + w, z0 + (z1 - z0) * 0.4, out))
    }
    shield(0.18, 3.74, 4.27, 0.125, gloom)
    shield(0.145, 3.8, 4.24, 0.17, stone)
    s.pane(shade, h - 0.025, h + 0.025, 3.88, 4.2, 0.174)
    for (const q of [-1, 1]) scroll(s, shade, h + q * 0.2, 4.03, q * 0.1, 0.34, 0.13, 0.045)
    // The lantern beside the door.
    const at = m + k * 0.86
    s.block('#4c4a44', at - 0.02, at + 0.02, 3.18, 3.22, 0.2)
    turned(s, '#4c4a44', at, 0.2, [[2.88, 0.02], [2.94, 0.07], [3.12, 0.085], [3.2, 0.02]])
    s.block(stone, c - 0.14, c + 0.14, 4.95, 5.08, 0.3)
  }
  // The frieze: carving in low relief between two moldings, under a hollow that flares to the top.
  s.block(stone, m - 1.5, m + 1.5, 4.38, 4.45, 0.2)
  s.pane(shade, m - 1.09, m + 1.09, 4.3, 4.38, 0.104)
  s.block(field, m - 1.5, m + 1.5, 4.45, 4.76, 0.12)
  for (let i = 0; i < 12; i++) scroll(s, stone, m - 0.99 + i * 0.18, 4.6, i % 2 ? 0.155 : -0.155, 0.21, 0.15, 0.045)
  for (const i of [-1, 0, 1]) plate(s, stone, m + i * 0.72, 4.6, 0.15, 0.17, 0.18, 0.12, 8)
  const flare: [number, number][] = [[0.12, 4.74], [0.17, 4.8], [0.26, 4.85], [0.4, 4.88]]
  for (let i = 0; i + 1 < flare.length; i++) {
    const [[p, y], [q, z]] = [flare[i], flare[i + 1]]
    s.t.quad(shaded(stone, -0.3 + i * 0.06), s.at(m - 1.4 - p, y, p), s.at(m + 1.4 + p, y, p), s.at(m + 1.4 + q, z, q), s.at(m - 1.4 - q, z, q))
    for (const k of [-1, 1]) s.t.quad(soft, s.at(m + k * (1.4 + p), y), s.at(m + k * (1.4 + p), y, p), s.at(m + k * (1.4 + q), z, q), s.at(m + k * (1.4 + q), z))
  }
  s.block(stone, m - 1.8, m + 1.8, 4.88, 4.95, 0.41)
  // The frame of the window over it, and the scrolls it stands on.
  for (const k of [-1, 1]) {
    const [l, r] = k < 0 ? [m - 0.65, m - 0.41] : [m + 0.41, m + 0.65]
    s.block(soft, l, r, 4.95, 6.4, 0.1)
    s.block(stone, k < 0 ? l : r - 0.1, k < 0 ? l + 0.1 : r, 4.95, 6.4, 0.18)
    s.pane(shade, k < 0 ? l + 0.1 : r - 0.13, k < 0 ? l + 0.13 : r - 0.1, 4.95, 6.48, 0.105)
    const c = m + k * 0.69
    plate(s, stone, c, 5.2, 0.33, 0.48, 0.17)
    plate(s, shade, c, 5.2, 0.24, 0.36, 0.18, 0.17)
    plate(s, stone, c, 5.2, 0.13, 0.22, 0.2, 0.17, 8)
    // The neck that runs from the scroll up into the frame.
    for (const [z0, z1, w0, w1] of [[5.38, 5.52, 0.2, 0.12], [5.52, 5.75, 0.12, 0]]) s.t.quad(stone, s.at(m + k * 0.6, z0, 0.14), s.at(m + k * (0.65 + w0), z0, 0.14), s.at(m + k * (0.65 + w1), z1, 0.14), s.at(m + k * 0.6, z1, 0.14))
  }
  s.block(soft, m - 0.65, m + 0.65, above.z + above.high, 6.64, 0.1)
  s.block(stone, m - 0.65, m + 0.65, 6.5, 6.6, 0.18)
  ledge(s, m - 0.7, m + 0.7, 6.68, stone, 0.2, 0.09)
}

/**
 * The loggia of the fourth floor: three bays of flat, round-shouldered openings between slender
 * columns with leafy capitals, a long lintel over them, turned balusters before a row of windows,
 * and a molded sill on two carved brackets.
 */
function arcade(s: Side, trim: string) {
  const { sash } = paints,
    shade = shaded(trim, -0.12),
    dusk = '#6e7981'
  const [l, r, foot, head, spring] = [0.48, 4.68, 10.36, 12.22, 11.88]
  const back = -1.05
  // Behind: floor, sides, ceiling and wall in the shade, and in each bay a pair of windows with their blinds,
  // set well back. Between the balusters there is only dark: the floor lies over the white roof that runs
  // on under the center, with a step up to it behind the rail.
  const floor = roof + 0.02
  s.pane(dusk, l, r, foot, floor, -0.15)
  s.t.quad(dusk, s.at(l, foot + 0.01), s.at(r, foot + 0.01), s.at(r, foot + 0.01, -0.15), s.at(l, foot + 0.01, -0.15))
  for (const z of [floor, head - 0.01]) s.t.quad(dusk, s.at(l, z, -0.15), s.at(r, z, -0.15), s.at(r, z, back - 0.03), s.at(l, z, back - 0.03))
  for (const m of [l + 0.01, r - 0.01]) s.t.quad(dusk, s.at(m, foot, -0.16), s.at(m, head, -0.16), s.at(m, head, back - 0.03), s.at(m, foot, back - 0.03))
  s.pane(dusk, l, r, foot, head, back - 0.03)
  for (const k of [0, 1, 2]) {
    const m = 1.18 + 1.4 * k
    s.pane(sash, m - 0.64, m + 0.64, 10.98, 11.95, back)
    s.pane('#8a95a0', m - 0.64, m + 0.64, 12, 12.18, back)
    for (const q of [-1, 1]) {
      const [a, b] = [m + q * 0.31 - 0.265, m + q * 0.31 + 0.265]
      s.pane(glass, a, b, 11.05, 11.88, back + 0.012)
      for (let i = 0; i < 6; i++) s.pane('#b9c6d2', a + 0.02 + i * 0.086, a + 0.066 + i * 0.086, 11.05, 11.88, back + 0.02)
    }
  }
  // The lintel, and under it a second step that ends in a block on either side.
  s.block(trim, l - 0.15, r + 0.15, 12.2, 12.54, 0.08, -0.25)
  s.block(trim, l - 0.22, l, 11.96, 12.2, 0.05)
  s.block(trim, r, r + 0.3, 11.96, 12.2, 0.05)
  const posts = [l, 1.88, 3.28, r]
  posts.slice(0, 3).forEach((p, i) => {
    // The round shoulders of each opening, as thick as the columns.
    const [a, b] = [p + (i ? 0.09 : 0), posts[i + 1] - (i < 2 ? 0.09 : 0)]
    const n = 5,
      reach = 0.34
    for (const [edge, way] of [[a, 1], [b, -1]]) {
      const on = (j: number): [number, number] => [edge + way * reach * (1 - Math.cos((Math.PI / 2) * (j / n))), spring + (head - spring) * Math.sin((Math.PI / 2) * (j / n))]
      for (let j = 0; j < n; j++) {
        const [[p0, z0], [p1, z1]] = [on(j), on(j + 1)]
        s.t.quad(trim, s.at(edge, head, 0.03), s.at(p0, z0, 0.03), s.at(p1, z1, 0.03))
        s.t.quad(shade, s.at(p0, z0, 0.03), s.at(p1, z1, 0.03), s.at(p1, z1, -0.2), s.at(p0, z0, -0.2))
      }
    }
  })
  for (const m of posts.slice(1, 3)) {
    s.block(trim, m - 0.1, m + 0.1, foot, 11.02, 0.08, -0.16)
    turned(s, trim, m, -0.05, [[11.02, 0.1], [11.08, 0.1], [11.11, 0.072], [11.66, 0.062], [11.68, 0.085], [11.72, 0.07], [11.84, 0.13]], 8)
    for (const q of [-0.07, 0.07]) plate(s, shade, m + q, 11.78, 0.07, 0.1, 0.09, 0, 6)
    s.block(trim, m - 0.15, m + 0.15, 11.84, 11.92, 0.09, -0.2)
    s.block(trim, m - 0.1, m + 0.1, 11.92, 12.2, 0.04, -0.2)
  }
  // The balustrade: eight turned balusters a bay.
  s.block(trim, l, r, 11, 11.09, 0.06, -0.14)
  s.block(trim, l, r, foot, foot + 0.08, 0.06, -0.14)
  for (const k of [0, 1, 2])
    for (let i = 0; i < 8; i++) {
      const m = 0.58 + 1.4 * k + (1.2 * (i + 0.5)) / 8
      turned(s, trim, m, -0.04, [[10.44, 0.05], [10.5, 0.032], [10.62, 0.058], [10.76, 0.034], [10.86, 0.028], [11, 0.05]], 5)
    }
  // The sill and its brackets, each in three rolls.
  ledge(s, l - 0.12, r + 0.12, foot, trim, 0.3, 0.28)
  for (const m of [1.88, 3.28]) {
    s.block(trim, m - 0.13, m + 0.13, 10.02, foot - 0.12, 0.29)
    s.block(trim, m - 0.11, m + 0.11, 9.88, 10.02, 0.22)
    s.t.quad(shade, s.at(m - 0.11, 9.88, 0.22), s.at(m + 0.11, 9.88, 0.22), s.at(m + 0.05, 9.68, 0.03), s.at(m - 0.05, 9.68, 0.03))
    for (const q of [-1, 1]) s.t.quad(shade, s.at(m + q * 0.11, 9.88), s.at(m + q * 0.11, 9.88, 0.22), s.at(m + q * 0.05, 9.68, 0.03))
    plate(s, shade, m, 10.12, 0.16, 0.16, 0.31, 0.29, 8)
  }
}

/** An outline with its corners rounded: each takes how far from it the curve begins. */
const curved = (corners: [x: number, y: number, r?: number][]): XY[] =>
  corners.flatMap(([x, y, r = 0], i) => {
    if (!r) return [[x, y] as XY]
    const toward = (k: number): XY => {
      const [a, b] = corners[(i + k + corners.length) % corners.length]
      const l = long([x, y], [a, b])
      return mix([x, y], [a, b], Math.min(0.5, r / l))
    }
    const [p, q] = [toward(-1), toward(1)]
    return [0, 1, 2, 3, 4, 5].map((k): XY => mix(mix(p, [x, y], k / 5), mix([x, y], q, k / 5), k / 5))
  })
/** Whether a point lies in an outline, and at least `clear` from its sides. */
export const inside = ([x, y]: XY, ring: XY[], clear = 0) => {
  let odd = false
  for (let i = 0; i < ring.length; i++) {
    const [[a, b], [c, d]] = [ring[i], ring[(i + 1) % ring.length]]
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) odd = !odd
    const k = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)))
    if (clear && Math.hypot(x - a - (c - a) * k, y - b - (d - b) * k) < clear) return false
  }
  return odd
}
const round = (x: number, y: number, r: number, n: number, turn = 0): XY[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos(turn + (i * 2 * Math.PI) / n), y + r * Math.sin(turn + (i * 2 * Math.PI) / n)])

/**
 * Irregular flagstones laid over an outline: the cells round scattered points, cut to it, on a bed
 * of pale mortar that shows between them. The stones differ by a shade and no more, so that the
 * floor reads as one.
 */
function flags(t: Tools, ring: XY[], z: number, size = 0.78) {
  level(t, paints.joint, ring, z)
  hoop(t, shaded(paints.flag, -0.2), ring, 0, ring, z)
  const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  const site = (i: number, j: number): XY => [(i + 0.5 + 0.8 * (chance(i, j, 3) - 0.5)) * size, (j + 0.5 + 0.8 * (chance(i, j, 4) - 0.5)) * size]
  /** What is left of an outline on the near side of the line halfway between two points, less half a joint. */
  const cut = (shape: XY[], a: XY, b: XY): XY[] => {
    const l = long(a, b),
      off = (p: XY) => ((p[0] - (a[0] + b[0]) / 2) * (b[0] - a[0]) + (p[1] - (a[1] + b[1]) / 2) * (b[1] - a[1])) / l + 0.014
    return shape.flatMap((p, i) => {
      const q = shape[(i + 1) % shape.length]
      const [u, v] = [off(p), off(q)]
      return [...(u <= 0 ? [p] : []), ...(u * v < 0 ? [mix(p, q, u / (u - v))] : [])]
    })
  }
  /** Cutting a bent outline leaves threads of no width along the cuts, which would tear the stone: they are dropped. */
  const tidy = (shape: XY[]): XY[] => {
    const i = shape.findIndex((q, i) => {
      const [p, r] = [shape[(i + shape.length - 1) % shape.length], shape[(i + 1) % shape.length]]
      return Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) < 1e-5
    })
    return i < 0 || shape.length < 3 ? shape : tidy(shape.filter((_, k) => k !== i))
  }
  for (let i = Math.floor(Math.min(...xs) / size); i * size < Math.max(...xs); i++)
    for (let j = Math.floor(Math.min(...ys) / size); j * size < Math.max(...ys); j++) {
      let stone = ring
      for (let a = -2; a <= 2 && stone.length; a++) for (let b = -2; b <= 2 && stone.length; b++) if (a || b) stone = cut(stone, site(i, j), site(i + a, j + b))
      stone = tidy(stone)
      if (stone.length < 3 || Math.abs(ShapeUtils.area(stone.map(([x, y]) => new Vector2(x, y)))) < 0.02) continue
      level(t, shaded(paints.flag, [0, -0.035, 0.05, -0.06, 0.025][Math.floor(chance(i, j, 5) * 5)]), stone, z + 0.012)
    }
}

/**
 * The floor of the court, corner by corner from the County aerial of 2023, whose pixels are 8 cm: an
 * angular plaza round the fountain with straight walks off its corners, 1.7 m wide to the east wing and
 * to the main door and 1.4 m to the west wing. The walk to the gate is straight too: the oaks hide its
 * east edge but for one pale line, 2.4 m from the west edge. Past the oak bed the paving goes along the
 * garden wall to the north block's door, as in the photograph of 2006.
 */
export const walks: XY[] = curved([
  [-168.5, 1518.98], [-171.2, 1518.12], [-172.5, 1516.75, 0.5], [-173.45, 1514.3, 1], [-174, 1511.6, 0.8], [-174.1, 1508.95],
  // The bed round the oak, then the west edge of the walk.
  [-172.25, 1508.63], [-171.95, 1511.3, 1.6], [-171.1, 1513.5, 1], [-169.45, 1513.55, 0.7], [-168.5, 1510.2], [-166.45, 1502.9], [-165.96, 1501.7], [-167.6, 1498.1],
  [-172, 1496.15], [-171.3, 1494.85], [-167.6, 1496.6], [-163.8, 1495.2], [-162.55, 1490.05], [-160.8, 1490.5], [-162.04, 1495.76], [-160.2, 1498.74],
  [-155.3, 1499.42], [-155.3, 1501.12], [-160.2, 1500.52], [-164.25, 1503.2], [-165.64, 1508.6],
])
/** The round patio. */
export const patio = { x: -166.85, y: 1493.35, r: 1.65 }
/**
 * The court: lawn cut by the walks, the tiled fountain where they meet, and the round patio, all on the
 * platform. The fountain and its tiles are from the photographs of 2006 and 2013. Heights here are above
 * the court's own ground.
 */
function court(t: Tools) {
  // The green of the verges outside, which are drawn from the survey of the island's lawns.
  const turf = '#879a5c',
    soil = '#5f5540'
  // Under the oaks it thins to straw: in the aerial #908366 to #aca876 beside the walk.
  const dry = [0.3, 0.6, 0.85].map((k) => mixed(turf, '#a3966c', k)),
    tufts = [times(turf, [1.05, 1.04, 1]), times(turf, [0.945, 0.96, 0.95]), times(turf, [1.03, 1, 0.95])]
  const stones = [0, -0.035, 0.05, -0.06, 0.025].map((k) => shaded(paints.flag, k))
  t.part.finish = { ...t.part.finish, ...Object.fromEntries([...stones, paints.joint].map((c) => [c, 'concrete' as Finish])), ...Object.fromEntries([turf, ...dry, ...tufts].map((c) => [c, 'grass' as Finish])), [soil]: 'sand', '#4f8f8c': 'pool' }
  const held: XY[] = [[-162.75, 1515.3], ...gardenWall.east.slice().reverse(), [-168.55, 1518.95], [-171.2, 1518], ...gardenWall.west]
  const ground: XY[] = [...held, P.w2, P.c1, P.c2, P.c3, west, east, P.e1, P.e2, P.g1, [-162.9, 1509.4], [-160, 1512.45]]
  level(t, turf, ground, 0)
  /** An uneven patch of grass. */
  const patch = (color: string, x: number, y: number, r: number, z: number, n: number, salt: number) => level(t, color, round(0, 0, 1, n, salt).map(([u, v], k): XY => { const far = r * (0.72 + 0.5 * chance(Math.round(x * 10) + k, salt, 21)); return [x + u * far, y + v * far] }), z)
  // Tufts, a shade lighter or darker, as the lawns outside have them, and dry patches, each worn from its rim to its middle. The floor lies over both.
  for (let i = 0; i < 17; i++)
    for (let k = 0; k < 24; k++) {
      const [x, y] = [-172 + i + 0.9 * chance(i, k, 31), 1490 + k + 0.9 * chance(i, k, 32)]
      if (inside([x, y], ground, 0.7) && chance(i, k, 33) < 0.32) patch(tufts[Math.floor(chance(i, k, 34) * 3)], x, y, 0.3 + 0.3 * chance(i, k, 35), 0.004 + 0.002 * (k % 2), 6, i + k)
    }
  for (const [x, y, r] of [[-164.2, 1507.9, 1.75], [-167.6, 1503.9, 1.5], [-169.6, 1507.2, 1.9], [-158.6, 1502, 0.95], [-164.9, 1513, 1.9], [-158.1, 1496.4, 1.3], [-169.4, 1500.2, 1.1]])
    dry.forEach((tone, i) => patch(tone, x, y, r * (1 - 0.36 * i), 0.01 + 0.005 * i, 11, i))
  // Planted beds along the foot of the walls.
  const beds = (line: XY[], wide: number) => {
    const rim = grown(line, wide, true)
    for (let i = 0; i + 1 < line.length; i++) t.quad(soil, [...line[i], 0.026], [...line[i + 1], 0.026], [...rim[i + 1], 0.026], [...rim[i], 0.026])
  }
  beds([P.g1, P.e2, P.e1, east, west, P.c3, P.c2, P.c1, P.w2], 0.95)
  flags(t, walks, 0.04, 0.86)
  flags(t, round(patio.x, patio.y, patio.r, 28), 0.034, 0.62)

  // The fountain: eight sides of patterned tile, blue on white, between rows of dark tile, under a rim of tan stone.
  const [fx, fy] = [-164.15, 1498.95]
  const basin = round(fx, fy, 1.38, 8, 0.13)
  const navy = '#37313a',
    ivory = '#aea491',
    border = '#4b3b3a',
    rim = '#aa9f8d'
  hoop(t, navy, basin, 0, basin, 0.86)
  basin.forEach((a, i) => {
    const s = new Side(t, a, basin[(i + 1) % 8])
    const n = 3,
      each = s.long / n
    for (let k = 0; k < n; k++)
      for (const z of [0.25, 0.59]) {
        const m = each * (k + 0.5)
        // A pale ring, dark inside it, and in that a star of eight points.
        const spoke = (r: number, turn: number, out: number) => s.at(m + r * Math.cos(turn), z + r * Math.sin(turn), out)
        for (let q = 0; q < 12; q++) s.t.quad(i % 2 ? '#7c7d88' : ivory, spoke(0.15, (q * Math.PI) / 6, 0.012), spoke(0.15, ((q + 1) * Math.PI) / 6, 0.012), spoke(0.122, ((q + 1) * Math.PI) / 6, 0.012), spoke(0.122, (q * Math.PI) / 6, 0.012))
        for (let q = 0; q < 8; q++) s.t.quad(q % 2 ? ivory : '#6f7a92', s.at(m, z, 0.014), spoke(0.045, ((q - 0.5) * Math.PI) / 4, 0.014), spoke(0.108, (q * Math.PI) / 4, 0.014), spoke(0.045, ((q + 0.5) * Math.PI) / 4, 0.014))
      }
    s.block(border, 0, s.long, 0.02, 0.08, 0.02)
    s.block(border, 0, s.long, 0.76, 0.86, 0.02)
  })
  hoop(t, shaded(rim, -0.1), grown(basin, 0.05), 0.84, grown(basin, 0.05), 0.92)
  hoop(t, rim, grown(basin, 0.05), 0.92, grown(basin, -0.24), 0.92)
  hoop(t, navy, grown(basin, -0.24), 0.92, grown(basin, -0.24), 0.6)
  level(t, '#4f8f8c', grown(basin, -0.23), 0.78)
  const tan = '#ac9f89'
  const bowls: [z: number, r: number][] = [[0.74, 0.34], [0.96, 0.36], [1.04, 0.2], [1.36, 0.15], [1.46, 0.24], [1.55, 0.62], [1.66, 0.7], [1.68, 0.62], [1.62, 0.2], [1.88, 0.1], [1.98, 0.13], [2.07, 0.36], [2.14, 0.38], [2.15, 0.3], [2.12, 0.08], [2.28, 0.06], [2.38, 0.09], [2.45, 0.02]]
  for (let i = 0; i + 1 < bowls.length; i++) hoop(t, tan, round(fx, fy, bowls[i][1], 14), bowls[i][0], round(fx, fy, bowls[i + 1][1], 14), bowls[i + 1][0])
  level(t, '#6fa3a0', round(fx, fy, 0.6, 14), 1.67)

  // Garden furniture on the patio, and the white iron chair in front of the fountain.
  const chair = (x: number, y: number, turn: number, color: string, legs = color) => {
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const at = (u: number, v: number, z: number): V => [x + u * c - v * n, y + u * n + v * c, z]
    t.quad(color, at(-0.24, -0.24, 0.48), at(0.24, -0.24, 0.48), at(0.24, 0.24, 0.48), at(-0.24, 0.24, 0.48))
    t.quad(color, at(-0.24, 0.24, 0.48), at(0.24, 0.24, 0.48), at(0.24, 0.32, 0.96), at(-0.24, 0.32, 0.96))
    for (const u of [-0.25, 0.25]) t.quad(legs, at(u, -0.22, 0.66), at(u, 0.26, 0.68), at(u, 0.26, 0.71), at(u, -0.22, 0.69))
    for (const [u, v] of [[-0.23, -0.21], [0.23, -0.21], [0.23, 0.21], [-0.23, 0.21]]) t.rod(legs, at(u, v, 0.04), at(u, v, 0.66), 0.018, 0.018, 4)
  }
  t.rod('#8b4034', [-166.85, 1493.35, 0.7], [-166.85, 1493.35, 0.74], 0.5, 0.5, 14)
  t.rod('#3d3a36', [-166.85, 1493.35, 0.04], [-166.85, 1493.35, 0.72], 0.04, 0.04, 6)
  ;['#b02f26', '#b02f26', '#c98d84', '#b02f26', '#c98d84'].forEach((c, i) => chair(-166.85 + 0.98 * Math.cos(i * 1.257 + 0.5), 1493.35 + 0.98 * Math.sin(i * 1.257 + 0.5), i * 1.257 + 0.5 - Math.PI / 2, c, i % 2 ? '#3a3836' : c))
  chair(-164.75, 1500.72, 0.2, '#f1efe8')
}

/** The garden wall's middle line on either side of the gate, from the lidar: it holds the court up along the corner of the two streets. */
const gardenWall: { east: XY[]; west: XY[] } = {
  // Its tiles run from (-167.4, 1519.1) by (-164.4, 1517.2) to the corner pavilion in the aerial of 2023: it dies into the wall of that, a hand past the corner.
  east: [[-168.1, 1519.25], [-167.2, 1519], [-166.3, 1518.72], [-165.35, 1518.2], [-164.6, 1517.5], [-164, 1516.75], [-163.35, 1516], [-162.3, 1515.35]],
  west: [[-171.75, 1518.12], [-172.35, 1517.55], [-172.9, 1516.8], [-173.35, 1515.85], [-173.72, 1514.5], [-173.98, 1513.1], [-174.15, 1511.8], [-174.25, 1510.3], [-174.28, 1508.8]],
}
/**
 * The wall under its row of tiles, two square piers, the steps up between them, and the gate of the
 * photograph of 2006: white iron, plain bars in the upper half and three rows of S scrolls in the
 * lower. Its east leaf stands open inward, then and in the lidar of 2025.
 */
function wallAndGate(t: Tools, g: Tools, { wall: pink, trim, tile }: Tint) {
  const line = (points: XY[], tall: number) => {
    // Outside is on the left of the west line and of the east one, both drawn from the gate.
    const rims = (by: number) => [grown(points, by, true), grown(points, -by, true).reverse()]
    for (const rim of rims(0.15)) hoop(t, pink, rim, -0.3, rim, tall, true)
    for (const rim of rims(0.17)) hoop(t, shaded(pink, -0.13), rim, -0.3, rim, 0.24, true)
    for (const by of [-0.27, 0.27]) {
      hoop(t, shaded(clay.gap, -0.2), grown(points, by, true), tall - 0.05, grown(points, by, true), tall, true)
      hoop(t, times(tile, clay.lit), grown(points, by, true), tall, points, tall + 0.13, true)
    }
    for (let i = 0; i + 1 < points.length; i++) ridge(t, tile, [...points[i], tall + 0.12], [...points[i + 1], tall + 0.12], 0.1)
  }
  t.part.finish = { ...t.part.finish, [times(tile, clay.lit)]: 'barrel-tile' }
  line(gardenWall.east, 1.38)
  line(gardenWall.west, 1.38)
  const turn = Math.atan2(1.13, 3.65)
  const square = ([x, y]: XY, r: number): XY[] => round(x, y, r * Math.SQRT2, 4, turn + Math.PI / 4)
  const [pierE, pierW] = [gardenWall.east[0], gardenWall.west[0]]
  for (const pier of [pierE, pierW]) {
    t.slab(shaded(pink, -0.13), square(pier, 0.42), -0.3, 0.26)
    t.slab(pink, square(pier, 0.38), -0.3, 2.06)
    t.slab(trim, square(pier, 0.44), 2.06, 2.13)
    t.slab(trim, square(pier, 0.5), 2.13, 2.24)
    t.slab(trim, square(pier, 0.3), 2.24, 2.32)
  }
  // Four steps from the sidewalk to the court.
  const [right, left]: [XY, XY] = [mix(pierW, pierE, 0.105), mix(pierE, pierW, 0.105)]
  const s = new Side(t, left, right)
  const gray = '#aaa496'
  t.part.finish = { ...t.part.finish, [gray]: 'concrete', [shaded(gray, -0.14)]: 'concrete' }
  for (let k = 0; k < 4; k++) {
    s.block(shaded(gray, -0.14), 0, s.long, -0.2, terrace + 0.035 - 0.178 * k, 0.05 + 0.3 * k)
    t.quad(gray, s.at(0, terrace + 0.037 - 0.178 * k, 0.3 * k - 0.3), s.at(s.long, terrace + 0.037 - 0.178 * k, 0.3 * k - 0.3), s.at(s.long, terrace + 0.037 - 0.178 * k, 0.05 + 0.3 * k), s.at(0, terrace + 0.037 - 0.178 * k, 0.05 + 0.3 * k))
  }
  // The leaves, each hung on its pier.
  const { iron } = paints
  const leaf = (a: XY, b: XY) => {
    const w = new Side(g, a, b)
    const [z0, mid, z1] = [terrace + 0.09, terrace + 1.2, terrace + 2.3]
    for (const m of [0.03, w.long - 0.03]) w.block(iron, m - 0.03, m + 0.03, z0, z1 + 0.03, 0.03, -0.03)
    for (const z of [z0, mid, z1 - 0.05]) w.block(iron, 0, w.long, z, z + 0.05, 0.022, -0.022)
    const gaps = Math.round((w.long - 0.06) / 0.135),
      pace = (w.long - 0.06) / gaps
    for (let i = 0; i < gaps; i++) {
      const m = 0.03 + pace * i
      if (i) w.block(iron, m - 0.016, m + 0.016, z0, z1, 0.012, -0.012)
      for (const row of [0, 1, 2]) scroll(w, iron, m + pace / 2, z0 + 0.235 + row * 0.355, pace - 0.03, 0.33, 0, 0.028)
    }
  }
  const half = mix(right, left, 0.5)
  leaf(half, right)
  leaf(left, [left[0] - 0.12, left[1] - 1.36])
}

/** Outside the gate: the round of brick let into the gray paving, and the six bins at the head of the shell lot behind. */
function forecourt(t: Tools) {
  const { brick } = paints
  const [x, y] = [-171.4, 1523.6],
    rim = '#9d988c'
  const tones = [0, -0.14, 0.09, -0.24, 0.16].map((k) => shaded(brick, k))
  t.part.finish = { ...t.part.finish, ...Object.fromEntries([...tones, rim, shaded(brick, -0.35)].map((c) => [c, 'concrete' as Finish])) }
  level(t, rim, round(x, y, 1.27, 32), 0.125)
  level(t, shaded(brick, -0.35), round(x, y, 1.13, 32), 0.13)
  // Bricks in six rings, no two fired alike, with dark joints.
  level(t, tones[0], round(x, y, 0.13, 10), 0.136)
  for (let ring = 0; ring < 6; ring++) {
    const [r0, r1] = [0.15 + ring * 0.163, 0.15 + ring * 0.163 + 0.148]
    const n = Math.round((2 * Math.PI * (r0 + 0.08)) / 0.23)
    const at = (r: number, k: number): V => [x + r * Math.cos((k * 2 * Math.PI) / n + ring), y + r * Math.sin((k * 2 * Math.PI) / n + ring), 0.136]
    for (let k = 0; k < n; k++) t.quad(tones[Math.floor(chance(ring, k, 11) * tones.length)], at(r0, k + 0.03), at(r1, k + 0.03), at(r1, k + 0.97), at(r0, k + 0.97))
  }
  for (let i = 0; i < 6; i++) {
    const [x, y, c] = [-176.7 + i * 1.12, 1481 + i * -0.06, i < 3 ? '#2f4a86' : '#3c7a4a']
    t.box(c, x, y, 0.12, 0.62, 0.7, 0.92)
    t.box(shaded(c, -0.22), x, y, 1.04, 0.68, 0.78, 0.08)
  }
}

/** A row of shrubs along the foot of a wall: where on it from left to right, how far off it, how tall above the court from the least to the most, and how broad. */
function row(a: XY, b: XY, from: number, to: number, [least, most]: [number, number], size: number, out = 0.55): [x: number, y: number, size: number, tall: number][] {
  const l = long(a, b),
    n = Math.max(1, Math.round((to - from) / (size * 1.35)))
  return Array.from({ length: n }, (_, i) => {
    const pick = (k: number) => chance(Math.round(a[0] * 10) + i, Math.round(a[1] * 10), k)
    const [m, off, r] = [from + ((to - from) * (i + 0.25 + 0.5 * pick(1))) / n, out + 0.3 * (pick(2) - 0.4), size * (0.8 + 0.45 * pick(3))]
    const [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    return [a[0] + u * m + v * off, a[1] + v * m - u * off, r, least + (most - least) * pick(4)]
  })
}
/**
 * What grows in the court, from the two photographs and the lidar. Along the walls shrubs 0.6 to 1.5 m
 * tall, close together: bird of paradise under the bays, low ferns by the French doors, darker and
 * denser ones along the west wing. By the gate the photograph of 2006 shows a broad glossy bush of 2.5 m
 * on the left and leafy ground cover of about 1 m beside the walk, which is kept clear, as the piers are.
 * Planted at the level of the street, so each is as much taller as the court is high.
 */
export const courtPlants: Plant[] = [
  ...row([-162.9, 1509.4], P.g1, 2.7, 6.2, [0.6, 1.1], 0.5),
  ...row(P.g1, P.e2, 0.4, 3.6, [0.6, 1.2], 0.48),
  ...row(P.e2, P.e1, 3.1, 7.3, [0.6, 1.3], 0.46),
  ...row(P.e1, east, 0.4, 3.5, [0.9, 1.5], 0.55, 0.7),
  ...row(east, west, 0.2, 2.8, [0.45, 0.7], 0.42),
  ...row(east, west, 5.8, 7.6, [0.5, 0.75], 0.42),
  ...row(west, P.c3, 0.3, 3.5, [0.6, 1.1], 0.48),
  ...row(P.c3, P.c2, 0.4, 4.7, [0.6, 1.2], 0.48),
  ...row(P.c2, P.c1, 1.2, 5.8, [0.8, 1.5], 0.55, 0.65),
  ...row(P.c1, P.w2, 0.2, 6.3, [0.9, 1.5], 0.6, 0.7),
  // Beside the gate: the bush, three stems of it, then the ground cover, and the leaves at the foot of the west oak.
  ...([[-163.6, 1511.1, 1.35, 2.5], [-164.7, 1510.3, 0.95, 2.1], [-162.3, 1512.2, 1.1, 2.2], [-164.1, 1512.7, 1, 1.9]] as const),
  ...([[-165.7, 1512.4, 0.62, 0.9], [-165.4, 1513.8, 0.8, 1], [-164.3, 1514.5, 0.85, 1.1], [-166.2, 1514.9, 0.62, 0.8], [-165.3, 1515.7, 0.8, 1], [-166.5, 1516.4, 0.6, 0.75], [-165.6, 1517, 0.55, 0.8]] as const),
  ...([[-170.2, 1510.9, 0.75, 1], [-170.9, 1512.1, 0.6, 0.9], [-170, 1512.4, 0.6, 0.7], [-171, 1510, 0.65, 0.8], [-169.7, 1509.6, 0.65, 0.7]] as const),
].map(([x, y, size, tall], i) => ({ kind: 'shrub', x, z: -y, size, tall: tall + terrace, turn: i * 1.9, tone: (i * 0.37) % 1 }))

/**
 * The cars at the curb of the side street and one on the forecourt, as the aerial of winter
 * 2022 to 2023 saw them, in the figures of the cars in the drives (content/grounds.ts).
 */
export const kerbside = [
  [-1829, -15142, 11, 0, 76], [-1844, -15067, 11, 2, 4], [-1857, -14999, 11, 1, 9], [-1866, -14944, 11, 1, 12], [-1876, -14897, 11, 0, 50], [-1889, -14839, 12, 0, 2],
  [-1745, -15181, 4, 0, 62],
].flat()
