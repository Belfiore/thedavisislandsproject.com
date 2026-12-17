// The street for one year as plain data, for the editable Blender scene (scripts/east_davis.py).
import { local, type Building } from '../geo'
import { building, present } from '../../content/village'
import { buildings } from './fronts'
import { promenade } from './promenade'
import { surroundings, scope } from './surround'
import { surveyed } from '../../content/streetscape'
import { street, world, type V } from './route'
import { Tools, finishOf, type Model } from './parts'

export type Camera = [name: string, position: V, target: V, lens: number]
export const cameras: Camera[] = [
  ['Little Palm Café', world(47.35, 7, 1.8), world(44.45, 19, 2.43), 39],
  // The Davis front (stations 136.8 to 148.4), seen from the lane between two of the surveyed kerb palms.
  ['Bay Isle', world(145.2, -2.5, 2), world(142.9, -14.5, 4.3), 24],
  ['Bank OZK', world(31, 2, 2.15), world(30, -28, 3), 44],
  ['South to Biscayne', world(74, -1, 3.05), world(124, -2, 2.55), 33],
  ['KIKI', world(314, 2, 2.7), world(318, -22, 2.6), 34],
  ['Bird’s eye', world(-50, -64, 103), world(149, 0, 0), 35],
  ['Crosswalk to crosswalk', world(173, -1, 393), world(173, 0, 0), 34],
  // From each end of the boulevard, at eye height at the inner edge of the brick crossing, and one from the air.
  ['From the north end', world(6.5, -1.6, 1.75), world(120, -0.6, 4.4), 27],
  ['From the south end', world(340.5, 1.6, 1.75), world(226, 0.6, 4.4), 27],
  ['Over the Village', world(352, 128, 142), world(160, -4, 0), 33],
]
type Way = { p: [number, number][]; kind: string }
// Carriageway widths for mapped streets, as on the island map. A stand-in, not a measurement.
const widths: Record<string, number> = { residential: 7, unclassified: 7, tertiary: 9, service: 4 }
/**
 * The ground around the Village for the Blender scene: a level plane, and the mapped streets as
 * flat strips. Neither is surveyed. The website draws its own island under the same buildings.
 */
function setting(parts: Model, ways: Way[]) {
  const [[s0, s1], [d0, d1]] = scope
  const land = new Tools(parts, 'Ground • not surveyed')
  land.part.from = { source: 'No source', date: String(present), confidence: 'interpreted', basis: 'A level plane under the blocks around the Village. Lawns, drives, yards and the fall of the ground are not drawn.' }
  land.quad('#c9cbb4', [s0, d0, -0.14], [s1, d0, -0.14], [s1, d1, -0.14], [s0, d1, -0.14])
  const roads = new Tools(parts, 'Mapped streets • OpenStreetMap')
  roads.part.from = { source: 'OpenStreetMap contributors, ODbL', date: String(present), confidence: 'interpreted', basis: 'Street centre lines as mapped, drawn at a nominal width for each class of street. Kerbs, paint and parking are drawn on East Davis Boulevard alone.' }
  // Strips that cross are kept a millimetre apart in height, so no two faces lie in one plane.
  let n = 0
  for (const { p, kind } of ways) {
    const w = widths[kind]
    if (!w) continue
    const line = p.map((at) => street(...(local(at) as [number, number])))
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const inside = ([s, d]: number[]) => s > s0 + 2 && s < s1 - 2 && d > d0 + 2 && d < d1 - 2
      if (inside(a) && inside(b) && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05) roads.line('#8f8d88', a[0], a[1], b[0], b[1], w, -0.1 + (n++ % 40) * 0.001)
    }
  }
}
/** Every part of the street, and what each building is drawn from, so the scene carries its provenance. */
export function exchange(year = present, osm: Building[] = [], ways: Way[] = []) {
  const parts: Model = []
  const drawn = buildings(parts, year, osm)
  promenade(parts, year)
  // The blocks around the Village belong to the present day alone.
  const around = surveyed(year) ? surroundings(parts) : []
  if (surveyed(year) && ways.length) setting(parts, ways)
  // Each colour's finish is written out, so the Blender scene builds the same brick, stucco, glass and metal.
  for (const part of parts)
    for (const [paint] of part.faces) {
      const finish = finishOf(part, paint)
      if (finish) (part.finish ??= {})[paint] = finish
    }
  return {
    year,
    around: around.map(({ building: b, massing }) => ({
      id: b.id,
      outline: b.outline,
      height: b.height,
      roof: b.roof.type,
      roofConfidence: b.roof.confidence,
      storeys: b.storeys,
      confidence: b.confidence,
      drawn: massing,
      flags: b.flags,
    })),
    buildings: drawn.map(({ building: id, way, appearance: a }) => ({
      id,
      way,
      name: building(id)!.name,
      address: building(id)!.address,
      shown: a.shown,
      label: a.label,
      views: a.look?.views ?? [],
      confidence: a.confidence,
      height: a.height ?? null,
      // Walls moved to the parcel line so neighbours touch: an interpretation, not a measurement.
      shared: a.shared,
    })),
    parts,
    cameras,
  }
}
