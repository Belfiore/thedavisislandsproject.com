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

/**
 * The real shape of a roof, read off the 2025 lidar (data/scene/roofs-2026.json). `f` holds its planes: each a list
 * of rings, the outline first and then any holes, each ring a flat run of [east, south, height] for every corner.
 * `u` holds what stands on it: [east, south, length, width, bearing of the length, foot, top, kind]. Centimetres,
 * east and south of the outline's first corner and above the ground, and whole degrees; a kind is its place in
 * `unitKinds` (src/atlas/street/roof.ts). A `sheet`, which lies flat on the roof in a color of its own, has that color as a last
 * number: a white ridge cap, the white rim of a flat, canvas or plastic laid on a slope.
 * `lean` is how far the outline has to be moved to lie under this roof, in whole centimetres east and south
 * (scripts/leaning.mjs): the walls are drawn there.
 *
 * The rest was corrected by hand (data/scene/roofs-by-hand-2026.json). `dyed` holds the planes with a colour of their
 * own, by their place in `f`, and `bars` the pergolas: the four corners of each, as in `f`, and its colour. `walls` is
 * where the walls stand, rings of [east, south], in place of the outline, and `edge` how deep the edge of the roof is.
 * The homes of an attached row have such `walls` too, laid under the roofs they share (scripts/rows.mjs). The first
 * ring is the largest. One inside it is a court, and one outside it a part that stands by itself, as a garage does.
 */
export type RoofShape = { f: number[][][]; u?: number[][]; lean?: [east: number, south: number]; dyed?: Record<string, [color: string, cover?: RoofCover]>; bars?: [corners: number[], color: string][]; walls?: number[][]; edge?: number; /** The one tone of all its caps, where dark tile is capped in pale mortar. */ caps?: string }
export type RoofCover = 'barrel-tile' | 'flat-tile' | 'shingle' | 'metal-seam' | 'membrane' | 'gravel' | 'slate' | 'concrete'
export type WallMaterial = 'stucco' | 'block' | 'brick' | 'siding' | 'stone' | 'glass' | 'metal' | 'concrete'
/**
 * Where a home stands in a row of like homes, worked out in scripts/rows.mjs, so that all of them are drawn to one design.
 * `n` counts from 0 at the left end as seen from the front, `of` is how many there are. `from` and `to` are the left and
 * right ends of the home along its front, east and south in decimetres of the scene. `over` is true for a home that is the
 * mirror of the first. `bay` and `door` say how far along the first home its drive and its walk come in, from 0 at the
 * left to 1, and `back` that the drives come in from behind. `cars` is how many the door of its own garage lets in where the
 * County's record calls that garage detached. `eave` is the height of the front walls of the row, in
 * decimetres above the ground. `roofs` are the colors read for the roofs of the row, which its one paint has to stand out from.
 */
export type RowPlace = { n: number; of: number; from: [number, number]; to: [number, number]; over?: boolean; bay?: number; door?: number; back?: boolean; cars?: number; eave?: number; roofs?: string[] }
/**
 * What a building looks like (data/scene/looks-2026.json). A field is here only where a source or a measurement
 * gives it; `guess` names the fields that are a believable default or worked out from something else. The renderer
 * reads this first and falls back to its own default where a field is missing.
 */
export type Look = {
  wall?: string
  /** The wall's colour was measured on a photograph: it is what the wall reflects, as a roof's is. */
  shot?: boolean
  trim?: string
  made?: WallMaterial
  /** The colour and covering of the pitched part of the roof. */
  roof?: string
  cover?: RoofCover
  /** The same for the flat part, or for the whole of a flat roof. */
  roof2?: string
  cover2?: RoofCover
  era?: string
  built?: number
  use?: string
  storeys?: number
  /** Compass bearing of the side that faces its street. */
  front?: number
  garage?: { cars: number; attached: boolean }
  /** Where its drive meets its wall, east and south in decimetres of the scene, read off the ground's record. */
  drive?: [number, number]
  /** Where a walk meets its wall, likewise: the front door stands there. */
  path?: [number, number]
  porch?: boolean
  /** A roof on posts beside the house, for a car. */
  carport?: boolean
  balconies?: boolean
  /** The attached row it belongs to. */
  group?: string
  /** Its place in a row that was built as one. */
  row?: RowPlace
  /** The neighbours this building shares a wall with. */
  attached?: string[]
  guess?: string[]
}

export interface SceneBuilding {
  /** A research building (bld-), a City outline (city-), an OpenStreetMap way (osm-), a roof traced from lidar (lid-) or a small roof no outline has (out-). */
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
  /**
   * Metres above the ground beside the building. `value` is the median roof return, unless `method` says otherwise: the middle of planes drawn
   * by hand on the lidar (`lidar-planes`), or the lowest returns of a shed under a tree (`lidar-lowest`).
   */
  height: { value: number; eave: number; top: number; method: 'lidar-median' | 'lidar-planes' | 'lidar-lowest' | 'storeys-estimate' | 'floors on record' | 'assumed'; source: SourceId; date: string | null; confidence: Level }
  /** How clearly the lidar shows the form: high, medium or low. */
  roof: { type: RoofForm; confidence: 'high' | 'medium' | 'low'; deck?: number; lip?: number; slope?: number; units?: RoofUnit[] }
  storeys: number
  confidence: Level
  /** Metres between the outline and the roof edges in the lidar, where walls on both sides could be read. */
  off?: number
  walls?: SceneWall[]
  shape?: RoofShape
  /** Helipads on its roof, as measured: the middle of each, its height above the ground and its width. */
  pads?: { at: [number, number]; height: number; wide: number }[]
  look?: Look
  /** A roof on posts, with no walls: a boathouse, a shade roof, a pavilion (data/scene/outbuildings-2026.json). */
  open?: boolean
  /** It stands over the water, not on the land. */
  over?: 'water'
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
/**
 * A tree the lidar found, in whole decimetres of the scene's own frame (src/atlas/geo.ts): east, south, height,
 * radius of the crown and height of its lowest leaves, then its kind and its colour as places in the lists it
 * comes with. A kind or a colour of -1 is not known.
 */
export type Crown = [east: number, south: number, height: number, radius: number, base: number, kind: number, green: number, footEast?: number, footSouth?: number]
/** A list of trees, with what their kinds and colours stand for. */
export type Grove = { kinds: string[]; greens: string[]; trees: Crown[] }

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
  canopy: (Grove & { source: SourceId; date: string; confidence: Level }) | null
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
