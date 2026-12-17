// The present-day scene data: building outlines with their lidar heights and roof forms, the
// City's on-street parking spaces, the street's measured section and the tree crowns around the
// Village. Compiled from data/scene/*.json by scripts/compile-scene.mjs.
//
// Present day only (research ADR-3202). Use `surveyed(year)` before drawing anything from here.
import data from './scene.generated.json'

export type Point = [longitude: number, latitude: number]
/** How firmly a thing in the scene is established. */
export type Level = 'measured' | 'estimated' | 'interpreted'
export type RoofForm = 'flat' | 'parapet' | 'hip' | 'gable' | 'shed' | 'unknown'
export type SourceId = keyof typeof data.sources
export type SceneSource = { title: string; url?: string | null; fetched?: string | null; research?: string; rights: string; method?: string }

/** A box standing on a flat roof, in street metres: station, offset, size and height above the deck. */
export type RoofUnit = { s: number; d: number; along: number; across: number; height: number }
/** The survey's verdict on the wall between two neighbours. `closed` walls are drawn on the lot line. */
export type SceneWall = { with: string; status: string; research: string; city_gap: number | null; closed: boolean; confidence: Level | null }

export interface SceneBuilding {
  /** A research building (bld-), a City outline (city-), an OpenStreetMap way (osm-) or a roof traced from lidar (lid-). */
  id: string
  village: boolean
  /** 0: a Village building, drawn in full from the street record. 1: the blocks next to it. 2: a block away. 3: the rest of the island (src/content/island.ts). */
  lod: 0 | 1 | 2 | 3
  research?: { building: string; units: string[] }
  /** The landmark whose own model draws this building, when there is one. */
  landmark?: string
  /** The outline as its source drew it, closed: the first corner is repeated at the end. */
  ring: Point[]
  holes?: Point[][]
  area: number
  outline: { source: SourceId; date: string | null; confidence: Level }
  /** Metres above the ground beside the building. `value` is the median roof return. */
  height: { value: number; eave: number; top: number; method: 'lidar-median' | 'storeys-estimate' | 'assumed'; source: SourceId; date: string | null; confidence: Level }
  /** How clearly the lidar shows the form: high, medium or low. */
  roof: { type: RoofForm; confidence: 'high' | 'medium' | 'low'; deck?: number; lip?: number; slope?: number; units?: RoofUnit[] }
  storeys: number
  confidence: Level
  /** Metres between the outline and the roof edges in the lidar, where walls on both sides could be read. */
  off?: number
  walls?: SceneWall[]
  /** Plain statements of what is weak about this building's data. Empty when nothing is. */
  flags: string[]
}
export type ParkingSpace = { id: string; at: Point; type: 'open' | 'disabled'; source: SourceId; date: string | null; confidence: Level }
/**
 * One side of the street at a station, in metres from the centreline: where the carriageway is
 * lowest, and where the ground steps up behind it. No kerb means the paving runs flush to the
 * walk. `seen` is false where trees hid the ground and the reading is its neighbours'.
 */
export type Kerb = { gutter: number; kerb: number | null; rise: number | null; seen: boolean }
/** A straight paint line on the carriageway: both ends and its width in metres. */
export type PaintLine = [longitude: number, latitude: number, longitude2: number, latitude2: number, width: number]
export type SectionStation = { s: number; west: Kerb; east: Kerb }
export type Crown = [longitude: number, latitude: number, height: number, radius: number]

const scene = data as unknown as {
  period: 'present'
  built: string | null
  scope: { about: string; corners: Point[] } | null
  sources: Record<string, SceneSource>
  counts: Record<string, number>
  buildings: SceneBuilding[]
  removed: { id: string; source: string; ref: string | null; area: number; reason: string }[]
  gaps: { at: Point; area: number }[]
  parking: ParkingSpace[]
  section: { date: string; confidence: Level; source: SourceId; method: string; stations: SectionStation[] } | null
  paint: { source: SourceId; date: string; confidence: Level; method: string; stallAngle: number | null; lines: PaintLine[] } | null
  canopy: { source: SourceId; date: string; confidence: Level; trees: Crown[] } | null
}

export const sceneBuilt = scene.built
export const sceneScope = scene.scope
export const sceneSources = scene.sources
export const sceneCounts = scene.counts
/** Every building in the present-day scene: the Village and one block around it. */
export const sceneBuildings = scene.buildings
/** Outlines a source has but that were left out, and why. */
export const sceneRemoved = scene.removed
/** Roofs the lidar shows that no outline source has. They are not drawn. */
export const sceneGaps = scene.gaps
export const parkingSpaces = scene.parking
export const streetSection = scene.section
export const streetPaint = scene.paint
export const canopy = scene.canopy

const byId = new Map(sceneBuildings.map((b) => [b.id, b]))
export const sceneBuilding = (id: string) => byId.get(id)
/** The buildings around the Village: everything that the street record or a landmark's own model does not draw. */
export const surroundings = sceneBuildings.filter((b) => !b.village && !b.landmark)
export const sourceTitle = (id: string) => sceneSources[id]?.title ?? id

/** The buildings whose data is weak in some stated way. */
export const lowConfidence = sceneBuildings.filter((b) => b.flags.length > 0 || b.confidence !== 'measured' || b.roof.confidence === 'low')
