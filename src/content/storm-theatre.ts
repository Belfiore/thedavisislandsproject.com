// The record behind the storm replay on /storms, compiled from research/datasets/storms by
// scripts/compile-storm-theatre.mjs (run by compile-storms.mjs). Times are UTC, radii nautical
// miles, levels feet above NAVD88. A lot is a position and two day counts, nothing else.
import data from './storm-theatre.generated.json'

export type StormKey = 'helene' | 'milton'
/** Wind radii by quadrant: north-east, south-east, south-west, north-west. */
export type Quadrants = [number, number, number, number]
export type Fix = {
  time: string
  lon: number
  lat: number
  wind: number
  pressure: number | null
  nm: number
  status: string
  landfall: boolean
  r34: Quadrants
  r50: Quadrants
  r64: Quadrants
  rmw: number | null
}
export type OutageReport = { time: string; pct: number; out: number }
/** [metres east, metres south, days from `from` to the permit's issue, days to a new-house permit or -1]. */
export type Lot = [x: number, z: number, issued: number, rebuild: number]
export type TheatreRecord = {
  asOf: string
  origin: [number, number]
  windows: Record<StormKey, [string, string]>
  tracks: Record<StormKey, Fix[]>
  outages: Record<StormKey, { utility: string; county: string; reports: OutageReport[] }>
  /** Parcels whose median ground the bay has passed, at each tenth of a foot from 0 to 12. */
  parcels: { count: number; reached: number[]; depth: number[] }
  demolitions: { from: string; to: string; lots: Lot[] }
  /** Scene metres to a pixel of the flood raster: px = a·x + b·z + c, py = d·x + e·z + f. */
  raster: { frame: [number, number, number, number, number, number] }
}

export const theatre = data as unknown as TheatreRecord
