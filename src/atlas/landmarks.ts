// The five waterfront landmarks the map can fly to, and the view each is shown from. This file
// carries no record: the facts, dates and photographs of a landmark are compiled from research
// (src/content/landmarks.ts) and are fetched with its card. A view is an editorial choice, made
// so that the measured buildings, the mapped piers or the runways of the place fill the frame
// with the morning sun on the walls that face the reader.
import type { Pose } from './controls'

export type LandmarkId = 'tgh' | 'marjorie-park' | 'yacht-club' | 'seaplane-basin' | 'airport'
export type Preset = {
  id: LandmarkId
  /** The name on the strip and on the map. */
  label: string
  /** The ground point at the middle of the view: metres east and south of the scene origin. */
  at: [east: number, south: number]
  /** Metres of ground the view must hold, across and up the screen. */
  span: number
  /** The compass bearing looked along, in degrees. */
  bearing: number
  /** Degrees from straight down. */
  tilt: number
  /** Where the label stands on the map, as [longitude, latitude]. */
  point: [number, number]
  /** The site's own place record, which keeps its own label on the map. */
  place?: string
}
export const presets: Preset[] = [
  { id: 'tgh', label: 'Tampa General', at: [-90, -1765], span: 480, bearing: 318, tilt: 56, point: [-82.4592, 27.9382] },
  { id: 'marjorie-park', label: 'Marjorie Park Marina', at: [378, -948], span: 235, bearing: 332, tilt: 57, point: [-82.4541, 27.9306] },
  { id: 'yacht-club', label: 'Yacht Club', at: [745, 1495], span: 330, bearing: 325, tilt: 58, point: [-82.4501, 27.9085] },
  { id: 'seaplane-basin', label: 'Seaplane Basin', at: [985, 1330], span: 520, bearing: 20, tilt: 54, point: [-82.4488, 27.9102] },
  { id: 'airport', label: 'Knight Airport', at: [905, 745], span: 1160, bearing: 28, tilt: 52, point: [-82.4493889, 27.9154444], place: 'P003' },
]
const byId = new Map<string, Preset>(presets.map((p) => [p.id, p]))
export const preset = (id: string | null | undefined) => (id ? byId.get(id) : undefined)
/** How long the camera takes to reach a landmark, in milliseconds: slow enough to see the island pass. */
export const flightTime = 1400

/**
 * The camera pose of a preset in a view of a given size. The span is fitted to the shorter side,
 * so a phone held upright sees the same ground as a desktop, from farther back.
 */
export function poseOf(p: Pick<Preset, 'at' | 'span' | 'bearing' | 'tilt'>, width: number, height: number): Pose {
  const aspect = width / Math.max(1, height)
  return {
    x: p.at[0],
    z: p.at[1],
    y: 0,
    zoom: Math.min(2400 / p.span, (2400 * aspect) / p.span),
    // A pose turns the other way from a compass: the camera stands opposite the bearing it looks along.
    turn: (-p.bearing * Math.PI) / 180,
    tilt: (p.tilt * Math.PI) / 180,
  }
}
