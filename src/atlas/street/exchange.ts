// The street for one year as plain data, for the editable Blender scene (scripts/east_davis.py).
import type { Building } from '../geo'
import { building, present } from '../../content/village'
import { buildings } from './fronts'
import { promenade } from './promenade'
import { surroundings } from './surround'
import { surveyed } from '../../content/streetscape'
import { world, type V } from './route'
import type { Model } from './parts'

export type Camera = [name: string, position: V, target: V, lens: number]
export const cameras: Camera[] = [
  ['Little Palm Café', world(47.35, 7, 1.8), world(44.45, 19, 2.43), 39],
  // Codex's view of the Davis front, moved 4.8 m south to the measured front (stations 136.8 to 148.4).
  ['Bay Isle', world(153.8, 5, 2.6), world(142.8, -14, 4.05), 36],
  ['Bank OZK', world(31, 2, 2.15), world(30, -28, 3), 44],
  ['South to Biscayne', world(74, -1, 3.05), world(124, -2, 2.55), 33],
  ['KIKI', world(314, 2, 2.7), world(318, -22, 2.6), 34],
  ['Bird’s eye', world(-50, -64, 103), world(149, 0, 0), 35],
  ['Crosswalk to crosswalk', world(173, -1, 393), world(173, 0, 0), 34],
]
/** Every part of the street, and what each building is drawn from, so the scene carries its provenance. */
export function exchange(year = present, osm: Building[] = []) {
  const parts: Model = []
  const drawn = buildings(parts, year, osm)
  promenade(parts, year)
  // The blocks around the Village belong to the present day alone.
  const around = surveyed(year) ? surroundings(parts) : []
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
